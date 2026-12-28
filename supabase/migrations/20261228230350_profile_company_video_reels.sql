begin;

-- NULL keeps unconverted rows on their original readers. [] is an explicit removal.
alter table public.profiles add column video_reels jsonb;
alter table public.companies add column video_reels jsonb;

-- Old clients can still edit legacy rows. Once a list has been saved, it owns
-- the compatibility fields, so an older editor cannot restore a removed link.
create function public.sync_video_reels() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
declare
  item jsonb;
  urls text[] := '{}';
  destination text;
  first_vimeo text;
  links jsonb;
begin
  if new.video_reels is null then
    if tg_op='UPDATE' and old.video_reels is not null then
      raise check_violation using message='Use an empty array to clear video reels';
    end if;
    return new;
  end if;
  if jsonb_typeof(new.video_reels) is distinct from 'array' then
    raise check_violation using message='Invalid video reel list';
  end if;
  if jsonb_array_length(new.video_reels)>12 then
    raise check_violation using message='Too many video reels';
  end if;
  for item in select * from jsonb_array_elements(new.video_reels) loop
    if jsonb_typeof(item) is distinct from 'object'
       or jsonb_typeof(item->'url') is distinct from 'string'
       or jsonb_typeof(item->'title') is distinct from 'string' then
      raise check_violation using message='Invalid video reel';
    end if;
    destination := item->>'url';
    if (item - 'url' - 'title') <> '{}'::jsonb
       or length(item->>'title')>100 or item->>'title' ~ '[[:cntrl:]]'
       or destination !~ '^https://(www[.]youtube[.]com/watch[?]v=[A-Za-z0-9_-]{11}|vimeo[.]com/[1-9][0-9]{0,14}(/[A-Za-z0-9]{1,64})?)$'
       or destination=any(urls) then
      raise check_violation using message='Invalid video reel fields';
    end if;
    urls := array_append(urls, destination);
    if first_vimeo is null and destination like 'https://vimeo.com/%' then
      first_vimeo := destination;
    end if;
  end loop;

  if tg_table_name='profiles' then
    new.video_links := urls;
    new.reel_url := urls[1];
    new.showreel_url := urls[1];
  else
    links := coalesce(new.social_links::jsonb,'{}'::jsonb);
    if jsonb_typeof(links) is distinct from 'object' then
      raise check_violation using message='Invalid company social links';
    end if;
    new.social_links := case when first_vimeo is null then links - 'vimeo_showreel'
      else jsonb_set(links,'{vimeo_showreel}',to_jsonb(first_vimeo)) end;
  end if;
  return new;
end $$;
revoke all on function public.sync_video_reels() from public,anon,authenticated;
grant execute on function public.sync_video_reels() to service_role;
create trigger sync_video_reels before insert or update of video_reels,video_links,reel_url,showreel_url
  on public.profiles for each row execute function public.sync_video_reels();
create trigger sync_video_reels before insert or update of video_reels,social_links
  on public.companies for each row execute function public.sync_video_reels();

-- Keep the installed atomic writers, permissions and version checks. Only
-- extend their field lists with the new list and the older showreel mirror.
do $art$
declare signature text; definition text; needle text := $old$'filmography','video_links'$old$;
begin
  foreach signature in array array[
    'public.profile_art_save_profile(text,jsonb,jsonb,timestamptz,uuid,boolean)',
    'public.profile_art_save_profile_v2(text,jsonb,jsonb,timestamptz,uuid,boolean,jsonb)'
  ] loop
    definition := pg_get_functiondef(signature::regprocedure);
    if array_length(string_to_array(definition,needle),1) is distinct from 2
       or position('''video_reels''' in definition)>0 or position('''showreel_url''' in definition)>0 then
      raise exception 'Unknown profile art save allowlist';
    end if;
    execute replace(definition,needle,needle||$extra$,'video_reels','showreel_url'$extra$);
  end loop;
end $art$;

notify pgrst,'reload schema';
commit;

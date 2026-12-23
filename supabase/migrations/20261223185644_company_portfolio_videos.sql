begin;

alter table public.companies add column portfolio_videos jsonb not null default '[]'::jsonb,
  add constraint company_portfolio_videos_array check (
    jsonb_typeof(portfolio_videos) = 'array' and jsonb_array_length(portfolio_videos) <= 6
  );
alter table public.profiles add column portfolio_videos jsonb not null default '[]'::jsonb,
  add constraint profile_portfolio_videos_array check (
    jsonb_typeof(portfolio_videos) = 'array' and jsonb_array_length(portfolio_videos) <= 6
  );

-- Use the existing private, erasure-aware owner/uuid.mp4 layout. Only the
-- server marks a poster after both immutable uploads have succeeded.
alter table public.media_assets
  add column portfolio_clip_scope text,
  add column portfolio_clip_bytes integer,
  add column portfolio_clip_sha256 text,
  add constraint portfolio_clip_poster check (
    (portfolio_clip_scope is null and portfolio_clip_bytes is null and portfolio_clip_sha256 is null) or
    (portfolio_clip_scope is not null and portfolio_clip_scope in ('company','profile')
      and portfolio_clip_bytes is not null and portfolio_clip_bytes between 128 and 3145728
      and portfolio_clip_sha256 is not null and portfolio_clip_sha256 ~ '^[a-f0-9]{64}$'
      and mime_type='image/webp' and storage_path ~ '^[A-Za-z0-9_-]{1,128}/[a-f0-9]{32}[.]webp$'
      and split_part(storage_path,'/',1)=owner_user_id and (source_type is null or source_type=portfolio_clip_scope))
  );

-- Extend only the profile and company branches of the installed projector. Preserve the
-- current school, gallery, message and other source rules and existing grants.
do $patch$
declare definition text;
  needle text;
begin
  definition := pg_get_functiondef('public.source_image_urls(text,jsonb)'::regprocedure);
  foreach needle in array array[
    $old$when 'company' then jsonb_build_array(item->'logo_url',item->'cover_url')||coalesce(item->'portfolio_images','[]')$old$,
    $old$when 'profile' then jsonb_build_array(item->'avatar_url',item->'cover_image_url')||coalesce(item->'profile_images','[]')||coalesce(item->'portfolio_images','[]')$old$
  ] loop
    if array_length(string_to_array(definition,needle),1) is distinct from 2 then
      raise exception 'Unknown portfolio media projector';
    end if;
    definition:=replace(definition,needle,needle||$extra$
      ||jsonb_path_query_array(item,'$.portfolio_videos[*].after')
      ||jsonb_path_query_array(item,'$.portfolio_videos[*].before')$extra$);
  end loop;
  execute definition;
end $patch$;

-- A simultaneous avatar or cover selection uses one of these atomic profile
-- writers. Extend their allowlists without replacing current claim/retry logic.
do $art$
declare signature text; definition text; needle text := $old$'portfolio_images','profile_images'$old$;
begin
  foreach signature in array array[
    'public.profile_art_save_profile(text,jsonb,jsonb,timestamptz,uuid,boolean)',
    'public.profile_art_save_profile_v2(text,jsonb,jsonb,timestamptz,uuid,boolean,jsonb)'
  ] loop
    definition:=pg_get_functiondef(signature::regprocedure);
    if array_length(string_to_array(definition,needle),1) is distinct from 2
       or position('''portfolio_videos''' in definition)>0 then
      raise exception 'Unknown profile art save allowlist';
    end if;
    execute replace(definition,needle,needle||$extra$,'portfolio_videos'$extra$);
  end loop;
end $art$;

create function public.guard_portfolio_videos() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
declare
  item jsonb;
  asset public.media_assets;
  ref text;
  urls text[] := '{}';
  previous text[] := '{}';
  hashes jsonb := '{}';
  kind text;
  parent text;
  controller text;
begin
  if tg_table_name='profiles' then
    kind:='profile'; parent:=new.user_id; controller:=new.user_id;
  else
    kind:='company'; parent:=new.id::text; controller:=new.owner_user_id;
  end if;
  -- A poster must not remain visible via a second image field after removal.
  if exists (
    select 1 from media_assets a where a.portfolio_clip_bytes is not null
      and a.reference_url = any(public.source_image_urls(kind, to_jsonb(new)-'portfolio_videos'))
  ) then raise sqlstate 'PT400' using message='portfolio_clip_field'; end if;
  if tg_op='UPDATE' and old.portfolio_videos=new.portfolio_videos then return new; end if;
  if jsonb_typeof(new.portfolio_videos) is distinct from 'array' or jsonb_array_length(new.portfolio_videos)>6 then
    raise sqlstate 'PT400' using message='company_videos';
  end if;
  if new.portfolio_videos='[]'::jsonb then return new; end if;
  if tg_op='UPDATE' then
    previous:=public.source_image_urls(kind,jsonb_build_object('portfolio_videos',old.portfolio_videos));
  elsif kind='profile' then
    -- Profile saves use INSERT ... ON CONFLICT UPDATE. The first trigger pass
    -- must recognize retained clips. The update pass checks the locked row.
    select public.source_image_urls(kind,jsonb_build_object('portfolio_videos',p.portfolio_videos))
      into previous from profiles p where p.user_id=parent;
  end if;
  for item in select value from jsonb_array_elements(new.portfolio_videos) loop
    if jsonb_typeof(item) is distinct from 'object' or item - array['title','after','before'] <> '{}'::jsonb
       or jsonb_typeof(item->'title') is distinct from 'string' or char_length(item->>'title') > 100
       or item->>'title' ~ '[[:cntrl:]]'
       or jsonb_typeof(item->'after') is distinct from 'string'
       or (item ? 'before' and jsonb_typeof(item->'before') is distinct from 'string') then
      raise sqlstate 'PT400' using message='company_video';
    end if;
    foreach ref in array array[item->>'after', item->>'before'] loop
      if ref is null then continue; end if;
      if ref !~ '^/api/media/[A-Za-z0-9_-]{1,128}/[a-f0-9]{32}[.]webp$' or ref=any(urls) then
        raise sqlstate 'PT400' using message='portfolio_clip';
      end if;
      urls := array_append(urls, ref);
    end loop;
  end loop;
  -- Lock in a fixed order. A second save cannot claim the same upload while
  -- bind_private_media is assigning its canonical parent in the first save.
  for asset in select a.* from media_assets a where a.reference_url=any(urls) order by a.storage_path for update loop
    if asset.portfolio_clip_scope is distinct from kind or (kind='profile' and asset.owner_user_id<>controller) or ((
      asset.source_type=kind and asset.source_id=parent and asset.reference_url=any(previous)
    ) or (
      asset.source_type is null and asset.source_id is null and
      (asset.owner_user_id=controller or (kind='company' and tg_op='UPDATE' and public.media_company_editor(parent,asset.owner_user_id)))
    )) is distinct from true then raise sqlstate 'PT403' using message='portfolio_clip_owner'; end if;
    if not exists (select 1 from storage.objects where bucket_id='school-clips-v1' and name=left(asset.storage_path,-5)||'.mp4')
       or not exists (select 1 from storage.objects where bucket_id='protected-media' and name=asset.storage_path) then
      raise sqlstate 'PT400' using message='portfolio_clip_missing';
    end if;
    hashes:=hashes||jsonb_build_object(asset.reference_url,asset.portfolio_clip_sha256);
  end loop;
  if not (hashes ?& urls) then raise sqlstate 'PT400' using message='portfolio_clip_missing'; end if;
  if exists (select 1 from jsonb_array_elements(new.portfolio_videos) v
              where hashes->>(v->>'before')=hashes->>(v->>'after')) then
    raise sqlstate 'PT400' using message='portfolio_clip_duplicate';
  end if;
  return new;
end $$;
create trigger guard_portfolio_videos before insert or update of portfolio_videos,logo_url,cover_url,portfolio_images
  on public.companies for each row execute function public.guard_portfolio_videos();
create trigger guard_portfolio_videos before insert or update of portfolio_videos,avatar_url,cover_image_url,profile_images,portfolio_images
  on public.profiles for each row execute function public.guard_portfolio_videos();

-- Same rights as the current protected poster, plus an exact video reference.
-- Detached uploads are private. Removing a clip does not unbind its origin.
create function public.readable_portfolio_clip(p_poster text,p_viewer text default null) returns integer
language sql stable security invoker set search_path=public,pg_temp as $$
  select a.portfolio_clip_bytes from media_assets a
  where a.reference_url=p_poster and a.portfolio_clip_bytes is not null
    and ((a.source_type is null and a.owner_user_id=p_viewer) or
      (a.source_type='company' and exists (
        select 1 from companies c, lateral jsonb_array_elements(c.portfolio_videos) v
        where c.id::text=a.source_id and p_poster in (v->>'before', v->>'after')
      )) or
      (a.source_type='profile' and exists (
        select 1 from profiles p, lateral jsonb_array_elements(p.portfolio_videos) v
        where p.user_id=a.source_id and p_poster in (v->>'before', v->>'after')
      )))
    and exists (select 1 from public.readable_media_asset(a.storage_path,p_viewer));
$$;
revoke all on function public.guard_portfolio_videos(), public.readable_portfolio_clip(text,text) from public,anon,authenticated;
grant execute on function public.guard_portfolio_videos(), public.readable_portfolio_clip(text,text) to service_role;
notify pgrst,'reload schema';
commit;

-- Resolve the author only for an accessible publication, never by display name.
-- Keep recipient identifiers out of the browse and home page payloads.
create function focus_private.focus_public_author(p_viewer text, p_id uuid)
returns table(profile_key text, recipient text)
language sql stable security definer set search_path='' as $$
  select case when pub.slug ~ '^[a-zA-Z0-9_-]{1,128}$' then pub.slug
              when not exists(select 1 from public.profiles other
                 where other.slug=f.owner_id and other.user_id<>f.owner_id) then f.owner_id end,
         case when p_viewer is not null and p_viewer<>f.owner_id then f.owner_id end
  from focus_private.focus_publications(p_viewer,p_id,false) pub
  join public.focus_submissions f on f.id=pub.id
  where pub.id=p_id;
$$;
create function public.focus_public_author(p_viewer text, p_id uuid)
returns table(profile_key text, recipient text)
language sql stable security invoker set search_path='' as $$
  select * from focus_private.focus_public_author(p_viewer,p_id);
$$;
revoke all on function focus_private.focus_public_author(text,uuid),public.focus_public_author(text,uuid) from public,anon,authenticated;
grant execute on function focus_private.focus_public_author(text,uuid),public.focus_public_author(text,uuid) to service_role;

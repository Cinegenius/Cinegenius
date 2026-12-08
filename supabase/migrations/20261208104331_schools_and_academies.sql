-- Schools share existing organization ownership, country review, moderation,
-- invitations and erasure. No new public grants or copies of member identities.
alter table public.organizations add column school_details jsonb;
alter table public.organizations add constraint school_details_object check (
  school_details is null or (jsonb_typeof(school_details)='object' and octet_length(school_details::text)<=65536)
);

create function public.school_details_guard() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
declare asset public.media_assets; urls text[];
begin
 if new.school_details is not null then
  if new.school_details->>'kind' not in ('university','academy','vocational','training')
   or new.school_details->>'kind' is null
   or jsonb_typeof(new.school_details->'images') is distinct from 'array'
   or jsonb_typeof(new.school_details->'courses') is distinct from 'array' then
   raise sqlstate 'PT400' using message='school';
  end if;
  if jsonb_array_length(new.school_details->'images')>8 or jsonb_array_length(new.school_details->'courses')>30 then
   raise sqlstate 'PT400' using message='school';
  end if;
  urls:=array(select distinct u from (
   select value #>> '{}' u from jsonb_array_elements(new.school_details->'images')
   union all select new.school_details->>'cover') s where nullif(u,'') is not null);
  if cardinality(urls)>8 then raise sqlstate 'PT400' using message='media'; end if;
  for asset in select * from media_assets where reference_url=any(urls) order by storage_path for update loop
   if ((asset.source_type='organization' and asset.source_id=new.id::text) or
     (asset.source_type is null and asset.source_id is null and asset.owner_user_id=new.last_actor_user_id
      and (new.last_actor_user_id=new.owner_user_id or public.media_organization_editor(new.id::text,new.last_actor_user_id)))) is distinct from true then
    raise sqlstate 'PT403' using message='media_origin';
   end if;
  end loop;
  if cardinality(urls)<>(select count(*) from media_assets where reference_url=any(urls)) then raise sqlstate 'PT400' using message='media'; end if;
 end if;
 if tg_op='UPDATE' and new.school_details is distinct from old.school_details
    and old.moderation_status='approved' and new.moderation_status='approved' then
  new.moderation_status:='submitted';new.submitted_at:=clock_timestamp();new.reviewed_by:=null;new.reviewed_at:=null;
 end if;
 return new;
end $$;
create trigger school_details_guard before insert or update on public.organizations
 for each row execute function public.school_details_guard();
revoke all on function public.school_details_guard() from public,anon,authenticated;
grant execute on function public.school_details_guard() to service_role;

-- Preserve current projector (including galleries, messages and all ACLs).
do $patch$
declare definition text; original text := $old$when 'organization' then jsonb_build_array(item->'logo_url')$old$;
begin
 definition:=pg_get_functiondef('public.source_image_urls(text,jsonb)'::regprocedure);
 if position(original in definition)=0 then raise exception 'Unknown media projector; review required'; end if;
 execute replace(definition,original,original||$new$||jsonb_build_array(item->'school_details'->'cover')||coalesce(item->'school_details'->'images','[]'::jsonb)$new$);
end $patch$;

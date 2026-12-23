-- One inventory item owns exactly one personal prop. Only an explicit market
-- action publishes that prop. The shelf never enters listings or its metadata.
begin;
create table public.personal_fundus (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  owner_id text not null,
  visibility text not null check (visibility in ('private','profile','marketplace')),
  presentation text not null check (presentation in ('display','crew','rent','sale','both')),
  collection text not null default '' check (length(collection)<=80),
  shelf text not null default '' check (length(shelf)<=180),
  specs jsonb not null default '{}' check (jsonb_typeof(specs)='object'),
  revision integer not null check (revision>0),
  listing_revision bigint not null,
  last_request uuid not null,
  created_at timestamptz not null default now(),
  constraint fundus_market_mode check (visibility<>'marketplace' or presentation in ('rent','sale','both'))
);
create index personal_fundus_owner on public.personal_fundus(owner_id, created_at desc, listing_id);
alter table public.personal_fundus enable row level security;
revoke all on public.personal_fundus from public,anon,authenticated;
grant select,insert,update,delete on public.personal_fundus to service_role;

-- Use the existing blocked-account write barrier and inventory. Deletion of
-- the canonical personal listing also removes this private row via its FK.
insert into account_erasure_private.guarded_tables values ('public','personal_fundus',array['owner_id']);
create trigger account_erasure_activity before insert or update on public.personal_fundus
for each row execute function account_erasure_private.write_guard('owner_id');

-- External publication controls cannot turn an inventory-only item into an
-- advert. Preserve administrative withdrawals, expiry and account erasure.
create function public.guard_personal_fundus() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
declare f public.personal_fundus;
begin
  select * into f from public.personal_fundus where listing_id=new.id;
  if not found then return new; end if;
  if new.user_id is distinct from f.owner_id or new.company_id is not null or new.type is distinct from 'prop'
     or (new.published and f.visibility<>'marketplace')
     or (new.content_revision is distinct from old.content_revision and
          current_setting('cinegenius.fundus_write',true) is distinct from new.id::text) then
    raise sqlstate 'PT409' using message='fundus_editor_required';
  end if;
  return new;
end $$;
revoke all on function public.guard_personal_fundus() from public,anon,authenticated;
grant execute on function public.guard_personal_fundus() to service_role;
create trigger guard_personal_fundus after update on public.listings
for each row when (old.metadata->>'fundus_item'='true') execute function public.guard_personal_fundus();

-- A profile preview is independent of marketplace publication. Do not revive
-- hidden or restricted inventory through the profile or direct photo URLs.
create view public.profile_fundus_items with (security_invoker=true) as
select l.id,l.user_id,l.title,l.description,l.category,l.image_url,l.extra_images,
  l.metadata->'marketplace' as marketplace,l.metadata->>'price_currency' as price_currency,
  l.created_at,l.published,f.collection,f.presentation,f.specs
from public.personal_fundus f join public.listings l on l.id=f.listing_id and l.user_id=f.owner_id
where l.company_id is null and l.type='prop' and l.content_revision=f.listing_revision
  and ((f.visibility='profile' and not l.published and l.moderation_status='draft')
       or (f.visibility='marketplace' and exists(select 1 from public.privacy_visible_listings v where v.id=l.id)))
  and coalesce((select e.event from public.offer_moderation_events e
    where e.offer_kind='listing' and e.offer_id=l.id and e.event in ('approve','hide','reject','changes_requested')
    order by e.created_at desc,e.id desc limit 1),'approve')='approve';
revoke all on public.profile_fundus_items from public,anon,authenticated;
grant select on public.profile_fundus_items to service_role;

-- Only this profile surface may read a private listing image. Re-evaluate
-- membership, Ghost, blocks, the item, attachment and audience on every read.
create function public.readable_fundus_photo(p_key text,p_viewer text)
returns table(storage_path text,mime_type text)
language sql stable security invoker set search_path=public,pg_temp as $$
  select a.storage_path,a.mime_type from public.media_assets a
  join public.profile_fundus_items x on x.id::text=a.source_id and x.user_id=a.owner_user_id
  join public.profiles p on p.user_id=x.user_id
  left join public.user_settings s on s.user_id=p.user_id
  where a.storage_path=p_key and a.source_type='listing' and not x.published and nullif(trim(p.display_name),'') is not null
    and (x.image_url=a.reference_url or to_jsonb(x.extra_images) ? a.reference_url)
    and not coalesce(s.ghost_mode,false)
    and not exists(select 1 from public.blocks b where (b.blocker_id=p_viewer and b.blocked_id=x.user_id)
        or (b.blocker_id=x.user_id and b.blocked_id=p_viewer))
    and (coalesce(s.profile_visibility,'public')='public'
      or (s.profile_visibility='members' and nullif(p_viewer,'') is not null)
      or (s.profile_visibility='private' and exists(select 1 from public.friendships r where r.status='accepted'
        and ((r.sender_id=p_viewer and r.receiver_id=x.user_id) or (r.sender_id=x.user_id and r.receiver_id=p_viewer)))))
$$;
revoke all on function public.readable_fundus_photo(text,text) from public,anon,authenticated;
grant execute on function public.readable_fundus_photo(text,text) to service_role;

-- Each save is atomic, including marketplace publication and the media binding
-- trigger. An upload retry cannot duplicate an entry or overwrite a newer edit.
create function public.save_personal_fundus(p_owner text,p_id uuid,p_revision integer,p_request uuid,p_data jsonb)
returns text language plpgsql security invoker set search_path=public,pg_temp as $$
declare
  oldrow public.listings; written public.listings; f public.personal_fundus;
  data public.listings; target text:=p_data->>'visibility'; result text; ref text;
  previous text:=current_setting('cinegenius.fundus_write',true);
begin
  if nullif(trim(p_owner),'') is null or p_id is null or p_request is null or p_revision is null
     or p_revision<0 or target is null or target not in ('private','profile','marketplace') then return 'invalid';end if;
  perform pg_advisory_xact_lock(hashtextextended('fundus:'||p_id::text,0));
  select * into oldrow from public.listings where id=p_id for update;
  if found then
    select * into f from public.personal_fundus where listing_id=p_id and owner_id=p_owner for update;
    if not found or oldrow.user_id is distinct from p_owner or oldrow.company_id is not null
       or oldrow.type is distinct from 'prop' then return 'conflict';end if;
    if f.last_request=p_request then return 'unchanged';end if;
    if f.revision<>p_revision or f.listing_revision<>oldrow.content_revision then return 'conflict';end if;
    if target<>'private' and (oldrow.moderation_status in ('pending','rejected','changes_requested')
       or (oldrow.moderation_status='hidden' and oldrow.reviewed_by is not null)
       or coalesce((select event from public.offer_moderation_events where offer_kind='listing' and offer_id=p_id
          and event in ('approve','hide','reject','changes_requested') order by created_at desc,id desc limit 1),'approve')<>'approve')
       then return 'restricted';end if;
  elsif p_revision<>0 then return 'conflict';end if;
  if target<>'private' then
    perform 1 from public.profiles where user_id=p_owner and nullif(trim(display_name),'') is not null
        and position('@' in display_name)=0 and nullif(trim(location),'') is not null for share;
    if not found then return 'profile_required';end if;
  end if;
  data:=jsonb_populate_record(null::public.listings,p_data->'listing');
  if nullif(trim(data.title),'') is null or nullif(trim(data.category),'') is null
     or data.image_url is null or coalesce(jsonb_array_length(to_jsonb(data.extra_images)),0)>9
     or data.metadata->>'fundus_item' is distinct from 'true' then return 'invalid';end if;
  for ref in select jsonb_array_elements_text(jsonb_build_array(data.image_url)||coalesce(to_jsonb(data.extra_images),'[]')) loop
    perform 1 from public.media_assets a where a.owner_user_id=p_owner and a.reference_url=ref
      and (a.source_type is null or (p_revision>0 and a.source_type='listing' and a.source_id=p_id::text)) for update;
    if not found then return 'invalid';end if;
  end loop;
  perform set_config('cinegenius.fundus_write',p_id::text,true);
  if p_revision=0 then
    insert into public.listings(id,user_id,type,category,title,description,price,city,image_url,extra_images,
      metadata,responsible_person,last_editor_id,published,moderation_status,place_original,place_country_code,
      place_region_id,place_city_id,place_city_name,place_region_name,place_status)
    values(p_id,p_owner,'prop',data.category,data.title,data.description,data.price,data.city,data.image_url,
      data.extra_images,data.metadata,data.responsible_person,p_owner,false,'draft',data.place_original,data.place_country_code,
      data.place_region_id,data.place_city_id,data.place_city_name,data.place_region_name,data.place_status) returning * into written;
  else
    update public.listings set title=data.title,description=data.description,category=data.category,price=data.price,
      city=data.city,image_url=data.image_url,extra_images=data.extra_images,metadata=data.metadata,
      responsible_person=data.responsible_person,last_editor_id=p_owner,published=false,
      place_original=data.place_original,place_country_code=data.place_country_code,place_region_id=data.place_region_id,
      place_city_id=data.place_city_id,place_city_name=data.place_city_name,place_region_name=data.place_region_name,
      place_status=data.place_status where id=p_id returning * into written;
  end if;
  insert into public.personal_fundus(listing_id,owner_id,visibility,presentation,collection,shelf,specs,revision,listing_revision,last_request)
    values(p_id,p_owner,target,p_data->>'mode',p_data->>'collection',p_data->>'storage',p_data->'specs',p_revision+1,written.content_revision,p_request)
    on conflict(listing_id) do update set visibility=excluded.visibility,presentation=excluded.presentation,
      collection=excluded.collection,shelf=excluded.shelf,specs=excluded.specs,revision=excluded.revision,
      listing_revision=excluded.listing_revision,last_request=excluded.last_request;
  if target='marketplace' then
    result:=public.marketplace_publish_transition(p_id,to_jsonb(written),p_owner);
    if result is null or result not in ('saved','unchanged') then
      raise sqlstate 'PT409' using message='fundus_market_unavailable';
    end if;
  elsif target='profile' and written.moderation_status<>'draft' then
    raise sqlstate 'PT409' using message='fundus_not_visible';
  end if;
  perform set_config('cinegenius.fundus_write',coalesce(previous,''),true);
  return 'saved';
end $$;
revoke all on function public.save_personal_fundus(text,uuid,integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_personal_fundus(text,uuid,integer,uuid,jsonb) to service_role;
create function public.delete_personal_fundus(p_owner text,p_id uuid,p_revision integer)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('fundus:'||p_id::text,0));
  delete from public.listings l using public.personal_fundus f
    where l.id=p_id and l.id=f.listing_id and l.type='prop' and l.user_id=p_owner and l.company_id is null
      and f.owner_id=p_owner and f.revision=p_revision;
  if not found then return false; end if;
  -- The editor no longer has permission to clear this copy once the FK cascades.
  update public.private_form_drafts set draft_data=null,revision=revision+1,updated_at=now()
    where user_id=p_owner and form_key='fundus:'||p_id::text and draft_data is not null;
  return true;
end $$;
revoke all on function public.delete_personal_fundus(text,uuid,integer) from public,anon,authenticated;
grant execute on function public.delete_personal_fundus(text,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;

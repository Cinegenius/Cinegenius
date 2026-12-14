-- One equipment record, two discovery surfaces. Existing moderation/media remain authoritative.
-- Entitlements are server-managed; the free launch does not create a subscription or charge.
create table public.company_catalog_entitlements (
 company_id uuid primary key references public.companies(id) on delete cascade,
 plan_key text not null default 'free',
 catalog_limit integer not null default 200 check(catalog_limit between 1 and 5000),
 marketplace_limit integer not null default 50 check(marketplace_limit between 0 and 200),
 storage_limit integer not null default 5000 check(storage_limit between 200 and 5000),
 constraint catalog_entitlement_bounds check(marketplace_limit<=catalog_limit and catalog_limit<=storage_limit)
);
alter table public.company_catalog_entitlements enable row level security;
revoke all on public.company_catalog_entitlements from public,anon,authenticated;
grant select,insert,update,delete on public.company_catalog_entitlements to service_role;

alter table public.company_equipment
 add column catalog_reference text check(length(catalog_reference) between 1 and 120),
 add column catalog_mode text not null default 'rent' check(catalog_mode in ('rent','sale','both')),
 add column catalog_sale_price numeric check(catalog_sale_price>0 and catalog_sale_price<=1000000),
 add column catalog_rent_unit text not null default 'day' check(catalog_rent_unit in ('hour','day','week','month','project'));
create unique index company_catalog_reference_unique on public.company_equipment(company_id,catalog_reference) where catalog_reference is not null;
create index company_catalog_public_name on public.company_equipment(company_id,name,id) where published=true;

create table public.company_catalog_marketplace (
 equipment_id uuid primary key references public.company_equipment(id) on delete cascade,
 company_id uuid not null references public.companies(id) on delete cascade
);
create index company_catalog_marketplace_company on public.company_catalog_marketplace(company_id);
alter table public.company_catalog_marketplace enable row level security;
revoke all on public.company_catalog_marketplace from public,anon,authenticated;
grant select,insert,delete on public.company_catalog_marketplace to service_role;

create function public.company_catalog_limits(p_company uuid) returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
 select jsonb_build_object('plan',coalesce(e.plan_key,'free'),'catalog',coalesce(e.catalog_limit,200),'marketplace',coalesce(e.marketplace_limit,50),'storage',coalesce(e.storage_limit,5000))
 from (select 1) seed left join company_catalog_entitlements e on e.company_id=p_company
$$;

-- Non-blocking company lock avoids lock-order deadlocks with existing row-level moderation.
create function public.company_catalog_lock(p_company uuid) returns void language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if not pg_try_advisory_xact_lock(hashtextextended('company-catalog:'||p_company::text,0)) then
  raise exception using errcode='PT409',message='catalog_busy';
 end if;
end $$;
create function public.company_catalog_editor(p_company uuid,p_actor text) returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare owner_id text; membership_id uuid;
begin
 perform company_catalog_lock(p_company);
 select c.owner_user_id into owner_id from companies c where c.id=p_company for share;
 if p_actor is null or owner_id is null then raise exception using errcode='42501',message='catalog_forbidden';end if;
 if owner_id=p_actor then return;end if;
 select m.id into membership_id from company_members m where m.company_id=p_company and m.user_id=p_actor and m.status='accepted' and m.role in ('admin','editor','manager') for share;
 if membership_id is null then raise exception using errcode='42501',message='catalog_forbidden';end if;
end $$;

create function public.company_catalog_quota_guard() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare limits jsonb; published_count integer; stored_count integer;
begin
 perform company_catalog_lock(new.company_id);
 limits:=company_catalog_limits(new.company_id);
 if tg_table_name='company_catalog_marketplace' then
  if not exists(select 1 from company_equipment e where e.id=new.equipment_id and e.company_id=new.company_id) then raise exception using errcode='23514',message='catalog_item_mismatch';end if;
  if not exists(select 1 from company_catalog_marketplace m where m.equipment_id=new.equipment_id)
    and (select count(*) from company_catalog_marketplace m where m.company_id=new.company_id)>=(limits->>'marketplace')::int then
   raise exception using errcode='PT409',message='catalog_marketplace_limit';
  end if;
 else
  if tg_op='INSERT' or new.company_id is distinct from old.company_id then
   select count(*) into stored_count from company_equipment where company_id=new.company_id;
   if stored_count>=(limits->>'storage')::int then raise exception using errcode='PT409',message='catalog_storage_limit';end if;
  end if;
  if new.published is true and (tg_op='INSERT' or old.published is not true or new.company_id is distinct from old.company_id) then
   select count(*) into published_count from company_equipment where company_id=new.company_id and published and id<>new.id;
   if published_count>=(limits->>'catalog')::int then raise exception using errcode='PT409',message='catalog_publish_limit';end if;
  end if;
  if tg_op='UPDATE' and new.company_id is distinct from old.company_id and exists(select 1 from company_catalog_marketplace where equipment_id=new.id) then
   raise exception using errcode='23514',message='catalog_item_mismatch';
  end if;
 end if;
 return new;
end $$;
-- Alphabetically after offer_moderation_guard: count the resulting publication state.
create trigger zzz_company_catalog_quota before insert or update on public.company_equipment for each row execute function public.company_catalog_quota_guard();
create trigger company_catalog_marketplace_quota before insert or update on public.company_catalog_marketplace for each row execute function public.company_catalog_quota_guard();

create function public.company_catalog_select(p_company uuid,p_actor text,p_item uuid,p_selected boolean) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 perform company_catalog_editor(p_company,p_actor);
 if not exists(select 1 from company_equipment where company_id=p_company and id=p_item) then raise exception using errcode='42501',message='catalog_forbidden';end if;
 if p_selected then insert into company_catalog_marketplace(equipment_id,company_id) values(p_item,p_company) on conflict(equipment_id) do nothing;
 else delete from company_catalog_marketplace where equipment_id=p_item and company_id=p_company;end if;
 return jsonb_build_object('selected',p_selected);
end $$;

create function public.company_catalog_import(p_company uuid,p_actor text,p_rows jsonb,p_expected text default null,p_apply boolean default false) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare r jsonb; existing company_equipment; snapshot text; new_count int:=0; changed_count int:=0; unchanged_count int:=0; limits jsonb;
begin
 perform company_catalog_editor(p_company,p_actor);
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)<1 or jsonb_array_length(p_rows)>5000 then raise exception using errcode='22023',message='catalog_invalid';end if;
 if (select count(distinct x->>'catalog_reference') from jsonb_array_elements(p_rows) x)<>jsonb_array_length(p_rows) then raise exception using errcode='22023',message='catalog_duplicate';end if;
 -- Lock only the referenced articles; previews and apply both compare the complete content snapshot.
 perform 1 from company_equipment e where e.company_id=p_company and e.catalog_reference in(select x->>'catalog_reference' from jsonb_array_elements(p_rows) x) order by e.id for update;
 select md5(coalesce(jsonb_agg(to_jsonb(e) order by e.id)::text,'[]')||p_rows::text) into snapshot
 from company_equipment e where e.company_id=p_company and e.catalog_reference in(select x->>'catalog_reference' from jsonb_array_elements(p_rows) x);
 if p_apply and p_expected is distinct from snapshot then raise exception using errcode='PT409',message='catalog_stale';end if;
 limits:=company_catalog_limits(p_company);
 for r in select value from jsonb_array_elements(p_rows) loop
  if nullif(trim(r->>'name'),'') is null or length(r->>'name')>200 or nullif(trim(r->>'catalog_reference'),'') is null or nullif(trim(r->>'category'),'') is null then raise exception using errcode='22023',message='catalog_invalid';end if;
  select * into existing from company_equipment where company_id=p_company and catalog_reference=r->>'catalog_reference';
  if not found then
   new_count:=new_count+1;
   if p_apply then
    insert into company_equipment(company_id,catalog_reference,name,category,catalog_mode,currency,price_day,catalog_sale_price,catalog_rent_unit,quantity,brand,model,description,price_on_request,moderation_status,published,last_editor_id)
    values(p_company,r->>'catalog_reference',r->>'name',r->>'category',r->>'catalog_mode',r->>'currency',(r->>'price_day')::numeric,(r->>'catalog_sale_price')::numeric,r->>'catalog_rent_unit',(r->>'quantity')::int,r->>'brand',r->>'model',r->>'description',(r->>'price_on_request')::boolean,'draft',false,p_actor);
   end if;
  elsif (select jsonb_object_agg(k,to_jsonb(existing)->k) from jsonb_object_keys(r) k) is not distinct from r then unchanged_count:=unchanged_count+1;
  else
   changed_count:=changed_count+1;
   if p_apply then update company_equipment set name=r->>'name',category=r->>'category',catalog_mode=r->>'catalog_mode',currency=r->>'currency',price_day=(r->>'price_day')::numeric,catalog_sale_price=(r->>'catalog_sale_price')::numeric,catalog_rent_unit=r->>'catalog_rent_unit',quantity=(r->>'quantity')::int,brand=r->>'brand',model=r->>'model',description=r->>'description',price_on_request=(r->>'price_on_request')::boolean,last_editor_id=p_actor where id=existing.id and company_id=p_company;end if;
  end if;
 end loop;
 if not p_apply and new_count+(select count(*) from company_equipment where company_id=p_company)>(limits->>'storage')::int then raise exception using errcode='PT409',message='catalog_storage_limit';end if;
 return jsonb_build_object('revision',snapshot,'created',new_count,'updated',changed_count,'unchanged',unchanged_count,'applied',p_apply,'limits',limits);
end $$;

revoke all on function public.company_catalog_limits(uuid),public.company_catalog_lock(uuid),public.company_catalog_editor(uuid,text),public.company_catalog_quota_guard(),public.company_catalog_select(uuid,text,uuid,boolean),public.company_catalog_import(uuid,text,jsonb,text,boolean) from public,anon,authenticated;
grant execute on function public.company_catalog_limits(uuid),public.company_catalog_lock(uuid),public.company_catalog_editor(uuid,text),public.company_catalog_quota_guard(),public.company_catalog_select(uuid,text,uuid,boolean),public.company_catalog_import(uuid,text,jsonb,text,boolean) to service_role;

-- A projection, never a second listing. Base privacy rules and current company publication apply on every read.
create view public.marketplace_catalog_offers with(security_invoker=true) as
 with offers as (
 select l.*, 'listing'::text catalog_source, c.slug company_slug, c.name vendor_name,
  case when l.company_id is null then 'private' else 'company' end provider_kind, null::boolean catalog_map_visible
 from public.privacy_visible_listings l left join public.companies c on c.id=l.company_id
 union all
 select projected.*, 'company_catalog'::text,c.slug,c.name,'company'::text,
  case when to_jsonb(c)->'location_settings' is null or to_jsonb(c)->'location_settings'='null'::jsonb then true else coalesce(to_jsonb(c)->'location_settings'->>'version'='1' and to_jsonb(c)->'location_settings'->'primary'->>'mapVisible'='true',false) end
 from public.company_catalog_marketplace selected
 join public.company_equipment e on e.id=selected.equipment_id and e.company_id=selected.company_id and e.published=true
 join public.companies c on c.id=e.company_id and c.published=true
 cross join lateral jsonb_populate_record(null::public.privacy_visible_listings,
  jsonb_build_object('id',e.id,'company_id',c.id,'user_id',c.owner_user_id,'type',case when e.category like 'fahrzeuge-%' then 'vehicle' else 'prop' end,
   'title',e.name,'description',e.description,'category',e.category,'city',c.city,'published',true,'created_at',e.created_at,
   'image_url',to_jsonb(e.images)->>0,'extra_images',coalesce(to_jsonb(e.images),'[]'::jsonb),
   'price',case when e.catalog_mode='sale' then e.catalog_sale_price else e.price_day end,
   'place_country_code',to_jsonb(c)->'place_country_code','place_region_id',to_jsonb(c)->'place_region_id','place_city_id',to_jsonb(c)->'place_city_id',
   'place_city_name',to_jsonb(c)->'place_city_name','place_region_name',to_jsonb(c)->'place_region_name','place_status',to_jsonb(c)->'place_status',
   'metadata',jsonb_build_object('price_currency',e.currency,'price_on_request',case when e.catalog_mode='sale' then e.catalog_sale_price is null else e.price_on_request end,
    'rental_type',case e.catalog_mode when 'both' then 'beides' when 'sale' then 'kauf' else 'miete' end,
    'marketplace',jsonb_build_object('mode',e.catalog_mode,'rent_mode',case when e.price_on_request or e.price_day is null then 'request' else 'fixed' end,
     'sale_mode',case when e.catalog_sale_price is null then 'request' else 'fixed' end,'rent_price',e.price_day,'sale_price',e.catalog_sale_price,
     'unit',e.catalog_rent_unit,'bundle','single','quantity',e.quantity::text,'fulfilment','[]'::jsonb,'specs','{}'::jsonb)))) projected
 ) select offers.*, row_number() over(partition by coalesce(company_id::text,user_id,id::text) order by created_at desc,id) provider_rank,
 case when metadata->'marketplace'->>'sale_price' ~ '^([0-9]+([.][0-9]+)?)$' then (metadata->'marketplace'->>'sale_price')::numeric when metadata->>'rental_type'='kauf' then price else null end sale_sort_price
 from offers;
revoke all on public.marketplace_catalog_offers from public,anon,authenticated;
grant select on public.marketplace_catalog_offers to service_role;
notify pgrst,'reload schema';

create function public.company_catalog_summary(p_company uuid,p_private boolean default false) returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
 select jsonb_build_object('limits',case when p_private then company_catalog_limits(p_company) else null end,
 'total',count(*),'published',count(*) filter(where e.published),
 'categories',coalesce(jsonb_agg(distinct e.category) filter(where e.category is not null),'[]'::jsonb),
 'selected',case when p_private then (select coalesce(jsonb_agg(m.equipment_id),'[]'::jsonb) from company_catalog_marketplace m where m.company_id=p_company) else '[]'::jsonb end)
 from company_equipment e join companies c on c.id=e.company_id
 where c.id=p_company and (p_private or (c.published and e.published))
$$;
revoke all on function public.company_catalog_summary(uuid,boolean) from public,anon,authenticated;
grant execute on function public.company_catalog_summary(uuid,boolean) to service_role;
notify pgrst,'reload schema';

create function public.company_catalog_save(p_company uuid,p_actor text,p_id uuid,p_revision integer,p_values jsonb,p_images text[]) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare existing company_equipment; saved company_equipment;
begin
 perform company_catalog_editor(p_company,p_actor);
 select * into existing from company_equipment where id=p_id for update;
 if found then
  if existing.company_id<>p_company then raise exception using errcode='42501',message='catalog_forbidden';end if;
  -- Explicitly reject stale changes, including a retried create. A refresh recovers a confirmed write.
  if p_revision is distinct from existing.content_revision then raise exception using errcode='PT409',message='catalog_stale';end if;
  update company_equipment set catalog_reference=coalesce(catalog_reference,p_values->>'catalog_reference'),name=p_values->>'name',category=p_values->>'category',catalog_mode=p_values->>'catalog_mode',currency=p_values->>'currency',price_day=(p_values->>'price_day')::numeric,catalog_sale_price=(p_values->>'catalog_sale_price')::numeric,catalog_rent_unit=p_values->>'catalog_rent_unit',quantity=(p_values->>'quantity')::int,brand=p_values->>'brand',model=p_values->>'model',description=p_values->>'description',price_on_request=(p_values->>'price_on_request')::boolean,images=p_images,last_editor_id=p_actor where id=p_id returning * into saved;
 else
  if p_revision is not null then raise exception using errcode='PT409',message='catalog_stale';end if;
  insert into company_equipment(id,company_id,catalog_reference,name,category,catalog_mode,currency,price_day,catalog_sale_price,catalog_rent_unit,quantity,brand,model,description,price_on_request,images,moderation_status,published,last_editor_id)
  values(p_id,p_company,p_values->>'catalog_reference',p_values->>'name',p_values->>'category',p_values->>'catalog_mode',p_values->>'currency',(p_values->>'price_day')::numeric,(p_values->>'catalog_sale_price')::numeric,p_values->>'catalog_rent_unit',(p_values->>'quantity')::int,p_values->>'brand',p_values->>'model',p_values->>'description',(p_values->>'price_on_request')::boolean,p_images,'draft',false,p_actor) returning * into saved;
 end if;
 return to_jsonb(saved);
end $$;
revoke all on function public.company_catalog_save(uuid,text,uuid,integer,jsonb,text[]) from public,anon,authenticated;
grant execute on function public.company_catalog_save(uuid,text,uuid,integer,jsonb,text[]) to service_role;
notify pgrst,'reload schema';

-- A provider may withdraw its own publication, never approve it through this function.
create function public.company_catalog_hide(p_company uuid,p_actor text,p_id uuid,p_revision bigint) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare existing company_equipment;
begin
 perform company_catalog_editor(p_company,p_actor);
 select * into existing from company_equipment where company_id=p_company and id=p_id for update;
 if not found then raise exception using errcode='42501',message='catalog_forbidden';end if;
 if existing.content_revision is distinct from p_revision then raise exception using errcode='PT409',message='catalog_stale';end if;
 update company_equipment set published=false,last_editor_id=p_actor where id=p_id;
 return jsonb_build_object('hidden',true);
end $$;
revoke all on function public.company_catalog_hide(uuid,text,uuid,bigint) from public,anon,authenticated;
grant execute on function public.company_catalog_hide(uuid,text,uuid,bigint) to service_role;
notify pgrst,'reload schema';

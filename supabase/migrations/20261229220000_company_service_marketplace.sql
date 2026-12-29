-- The same service is edited in the company dashboard and shown on both
-- surfaces. Selection never creates a second listing or changes earlier opt-ins.
alter table public.company_services add column marketplace_visible boolean not null default false;
create index company_services_selected on public.company_services(company_id) where marketplace_visible;

-- Both types share the existing per-company allocation and transaction lock.
-- Re-saving a selected row does not require an additional place.
create function public.company_service_marketplace_guard() returns trigger
 language plpgsql security invoker set search_path=public,pg_temp as $$
declare occupied integer;
begin
 perform company_catalog_lock(new.company_id);
 if tg_table_name='company_services' then
  perform 1 from companies c where c.id=new.company_id and nullif(btrim(c.city),'') is not null
   and c.place_country_code ~ '^[A-Z]{2}$' for share;
  if not found then raise exception using errcode='PT422',message='marketplace_place';end if;
  if tg_op='UPDATE' and old.company_id=new.company_id and old.marketplace_visible then return new;end if;
 elsif exists(select from company_catalog_marketplace m where m.company_id=new.company_id and m.equipment_id=new.equipment_id) then
  return new;
 end if;
 select (select count(*) from company_catalog_marketplace where company_id=new.company_id)
      + (select count(*) from company_services where company_id=new.company_id and marketplace_visible)
 into occupied;
 if occupied >= (company_catalog_limits(new.company_id)->>'marketplace')::int then
  raise exception using errcode='PT422',message='catalog_marketplace_limit';
 end if;
 return new;
end $$;
revoke all on function public.company_service_marketplace_guard() from public,anon,authenticated;
grant execute on function public.company_service_marketplace_guard() to service_role;
create trigger company_service_selection before insert or update on public.company_services
 for each row when(new.marketplace_visible) execute function public.company_service_marketplace_guard();
create trigger company_catalog_shared_limit before insert or update on public.company_catalog_marketplace
 for each row execute function public.company_service_marketplace_guard();

create or replace function public.company_catalog_summary(p_company uuid,p_private boolean default false) returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
 select jsonb_build_object('limits',case when p_private then company_catalog_limits(p_company) else null end,
 'total',count(*),'published',count(*) filter(where e.published),
 'categories',coalesce(jsonb_agg(distinct e.category) filter(where e.category is not null),'[]'::jsonb),
 'service_selected',case when p_private then (select count(*) from company_services where company_id=p_company and marketplace_visible) else 0 end,
 'selected',case when p_private then (select coalesce(jsonb_agg(m.equipment_id),'[]'::jsonb) from company_catalog_marketplace m where m.company_id=p_company) else '[]'::jsonb end)
 from company_equipment e join companies c on c.id=e.company_id
 where c.id=p_company and (p_private or (c.published and e.published))
$$;

create or replace view public.marketplace_catalog_offers with(security_invoker=true) as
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
 union all
 -- A service is always a catalogue offer. Do not expose use cases, price notes
 -- or management fields. Only a validated structured project price is sortable.
 select projected.*, 'company_catalog'::text,c.slug,c.name,'company'::text,
  case when c.location_settings is null or c.location_settings='null'::jsonb then true
   else coalesce(c.location_settings->>'version'='1' and c.location_settings->'primary'->>'mapVisible'='true',false) end
 from public.company_services s
 join public.companies c on c.id=s.company_id and c.published=true and nullif(btrim(c.slug),'') is not null
  and nullif(btrim(c.city),'') is not null and c.place_country_code ~ '^[A-Z]{2}$'
 cross join lateral (select regexp_match(s.price_note,'^([0-9]{1,7}(?:\.[0-9]{1,6})?) ([A-Z]{3}) / project$') parts) parsed
 cross join lateral (select case when s.price_on_request is false and parsed.parts[1]::numeric>0
    and parsed.parts[1]::numeric<=1000000 and parsed.parts[2]=any(string_to_array(
    'AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VED VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG',' '))
   then parsed.parts[1]::numeric end amount) price
 cross join lateral jsonb_populate_record(null::public.privacy_visible_listings,
  jsonb_build_object('id',s.id,'company_id',c.id,'user_id',c.owner_user_id,'type','prop',
   'title',s.title,'description',s.description,'category',case s.type
    when 'animation_production' then 'dienstleistungen-animation'
    when 'creative_development' then 'dienstleistungen-kreativentwicklung'
    when 'collaborations' then 'dienstleistungen-kooperationen'
    when 'post_production' then 'dienstleistungen-postproduktion'
    when 'full_production' then 'dienstleistungen-produktion'
    when 'service_production' then 'dienstleistungen-produktion'
    when 'crew_supply' then 'dienstleistungen-produktion'
    when 'location_supply' then 'dienstleistungen-locations'
    when 'sfx' then 'dienstleistungen-sfx'
    when 'stunts' then 'dienstleistungen-stunts'
    when 'catering' then 'dienstleistungen-catering'
    when 'transport' then 'dienstleistungen-transport'
    else 'dienstleistungen-sonstige' end,
   'city',c.city,'published',true,'created_at',s.created_at,'extra_images','[]'::jsonb,
   'price',price.amount,'place_country_code',c.place_country_code,
   'place_region_id',to_jsonb(c)->'place_region_id','place_city_id',to_jsonb(c)->'place_city_id',
   'place_city_name',to_jsonb(c)->'place_city_name','place_region_name',to_jsonb(c)->'place_region_name','place_status',to_jsonb(c)->'place_status',
   'metadata',jsonb_build_object('price_currency',case when price.amount is not null then parsed.parts[2] end,
    'price_on_request',price.amount is null,'rental_type','dienstleistung',
    'marketplace',jsonb_build_object('mode','service','rent_mode',case when price.amount is null then 'request' else 'fixed' end,
     'sale_mode','request','rent_price',price.amount,'sale_price',null,'unit','project',
     'bundle','single','fulfilment','[]'::jsonb,'specs','{}'::jsonb)))) projected
 where s.marketplace_visible
 ) select offers.*, row_number() over(partition by coalesce(company_id::text,user_id,id::text) order by created_at desc,id) provider_rank,
 case when metadata->'marketplace'->>'sale_price' ~ '^([0-9]+([.][0-9]+)?)$' then (metadata->'marketplace'->>'sale_price')::numeric when metadata->>'rental_type'='kauf' then price else null end sale_sort_price
 from offers;
revoke all on public.marketplace_catalog_offers from public,anon,authenticated;
grant select on public.marketplace_catalog_offers to service_role;
notify pgrst,'reload schema';

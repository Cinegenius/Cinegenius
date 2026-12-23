-- An anniversary belongs to a published company or to a shared personal
-- collection. No recipients, copies of profile data or reminders are stored.
begin;
create table public.inventory_review_state (
  owner_id text unique references public.profiles(user_id) on delete cascade,
  company_id uuid unique references public.companies(id) on delete cascade,
  confirmed_at timestamptz not null,
  check (num_nonnulls(owner_id,company_id)=1)
);
alter table public.inventory_review_state enable row level security;
revoke all on public.inventory_review_state from public,anon,authenticated;
grant select,insert,update,delete on public.inventory_review_state to service_role;
insert into account_erasure_private.guarded_tables values ('public','inventory_review_state',array['owner_id']);
create trigger account_erasure_activity before insert or update on public.inventory_review_state
for each row execute function account_erasure_private.write_guard('owner_id');

-- The category map is supplied by the server, never by the browser. As on
-- the profile, a standalone offer can only complement a shared section.
create function public.inventory_review_read(p_actor text,p_company uuid,p_detail boolean,p_kinds jsonb)
returns jsonb language sql stable security invoker set search_path=public,pg_temp set timezone='UTC' as $$
with owned as (
  select c.id,c.name,c.created_at,
    case when p_detail then jsonb_build_object('city',c.city,'website',c.website,'description',c.description) end as info,
    case when p_detail then c.updated_at end as edited
  from public.companies c
  where c.published and c.owner_user_id=p_actor and (not p_detail or c.id=p_company)
), shared as (
  select x.id,x.title,x.image_url,x.category,f.revision,f.created_at
  from public.profile_fundus_items x join public.personal_fundus f on f.listing_id=x.id
  where (not p_detail or p_company is null) and x.user_id=p_actor and f.owner_id=p_actor
), stock as (
  select null::uuid as company_id,'personal' as source,s.id,s.title as name,s.image_url as image,s.category,
    s.revision::bigint as revision from shared s
  union all
  select e.company_id,'catalog',e.id,e.name,case when p_detail then to_jsonb(e.images)->>0 end,e.category,e.content_revision
  from public.company_equipment e join owned o on o.id=e.company_id where e.published
  union all
  select l.company_id,'listing',l.id,l.title,l.image_url,l.category,l.content_revision
  from public.privacy_visible_listings l
  where l.published and l.type in ('prop','vehicle') and l.metadata#>>'{marketplace,mode}' is distinct from 'service'
    and ((l.company_id is not null and l.company_id in (select id from owned))
      or (l.company_id is null and l.user_id=p_actor and l.type='prop' and l.metadata->>'fundus_item' is null
          and p_kinds->>lower(trim(normalize(l.category,NFKC))) in (select p_kinds->>category from shared)))
), sections as (
  select o.id,o.name,o.info,o.edited,o.created_at,r.confirmed_at
  from owned o left join public.inventory_review_state r on r.company_id=o.id
  union all
  select null::uuid,'',null,null,min(s.created_at),r.confirmed_at
  from shared s left join public.inventory_review_state r on r.owner_id=p_actor
  group by r.confirmed_at
), grouped as (
  select company_id,count(*) as n,
    jsonb_agg(jsonb_build_object('id',source||':'||id,'source',source,'name',name,
      'image',image,'category',coalesce(category,'')) order by name,source,id) filter(where p_detail) as items,
    string_agg(source||':'||id||':'||revision,',' order by source,id) filter(where p_detail) as revisions
  from stock group by company_id
), result as (
  select s.id,g.items,g.revisions,s.info,s.edited,
    jsonb_build_object('companyId',s.id,'name',s.name,'count',coalesce(g.n,0),'confirmedAt',s.confirmed_at,
      'dueAt',anniversary,'due',anniversary<=now()) as scope
  from sections s left join grouped g on g.company_id is not distinct from s.id
  cross join lateral (select greatest(s.created_at,s.confirmed_at)+interval '1 year' as anniversary) d
  where nullif(trim(p_actor),'') is not null
)
select case when p_detail then
  (select jsonb_build_object('review',scope||jsonb_build_object('company',info,'items',coalesce(items,'[]'::jsonb),
     'version',md5(jsonb_build_array(p_actor,scope-'due',info,edited,revisions,items)::text))) from result)
  else jsonb_build_object('scopes',coalesce((select jsonb_agg(scope order by scope->>'dueAt',id) from result),'[]'::jsonb))
end;
$$;
revoke all on function public.inventory_review_read(text,uuid,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.inventory_review_read(text,uuid,boolean,jsonb) to service_role;

-- Revalidate the exact displayed inventory after locking. A stale editor,
-- repeated submit or foreign id cannot withdraw even one item. Only the
-- selected items change publication state. Existing moderation triggers run.
create function public.inventory_review_confirm(p_actor text,p_company uuid,p_version text,p_remove text[],p_kinds jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp set timezone='UTC' as $$
declare
  review jsonb;
  stamp timestamptz;
  stock_ids uuid[];
  listing_ids uuid[];
  catalog_ids uuid[];
  affected integer;
begin
  if nullif(trim(p_actor),'') is null or p_version is null or p_remove is null
     or not pg_try_advisory_xact_lock(hashtextextended('inventory-review:'||coalesce(p_company::text,p_actor),0)) then
    raise sqlstate 'PT409' using message='review_busy';
  end if;
  -- A company confirmation has no personal FK. Enforce the same account
  -- deletion barrier as a personal write, including a check without edits.
  if not pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||p_actor,0))
     or public.workspace_team_file_actor_blocked(p_actor) then
    raise sqlstate 'PT409' using message='review_unavailable';
  end if;
  if p_company is not null then
    perform public.company_catalog_lock(p_company);
    perform 1 from public.companies where id=p_company and owner_user_id=p_actor and published for share;
    if not found then raise sqlstate 'PT409' using message='review_unavailable';end if;
    perform 1 from public.company_equipment where company_id=p_company and published order by id for update;
    perform 1 from public.listings where company_id=p_company and type in ('prop','vehicle') and published order by id for update;
  else
    perform 1 from public.listings l where l.user_id=p_actor and l.company_id is null and l.type='prop'
      and (l.published or exists(select 1 from public.personal_fundus f
        where f.listing_id=l.id and f.owner_id=p_actor and f.visibility='profile')) order by l.id for update;
    perform 1 from public.personal_fundus where owner_id=p_actor and visibility<>'private' order by listing_id for update;
  end if;

  review:=public.inventory_review_read(p_actor,p_company,true,p_kinds)->'review';
  if review is null or review->>'version' is distinct from p_version then
    raise sqlstate 'PT409' using message='review_stale';
  end if;
  select array_agg(id) filter(where source='personal'),array_agg(id) filter(where source='listing'),
         array_agg(id) filter(where source='catalog') into stock_ids,listing_ids,catalog_ids
    from (select split_part(item->>'id',':',2)::uuid as id,item->>'source' as source
      from jsonb_array_elements(review->'items') item where item->>'id'=any(p_remove)) chosen;
  if coalesce(cardinality(stock_ids),0)+coalesce(cardinality(listing_ids),0)+coalesce(cardinality(catalog_ids),0)
     <>cardinality(p_remove) then raise sqlstate 'PT409' using message='review_selection_changed';end if;

  if catalog_ids is not null then
    update public.company_equipment set published=false,last_editor_id=p_actor
      where id=any(catalog_ids) and company_id=p_company and published;
    get diagnostics affected=row_count;
    if affected<>cardinality(catalog_ids) then raise sqlstate 'PT409' using message='catalog_changed';end if;
    delete from public.company_catalog_marketplace where company_id=p_company and equipment_id=any(catalog_ids);
  end if;
  if listing_ids is not null then
    update public.listings set published=false,last_editor_id=p_actor
      where id=any(listing_ids) and published and type in ('prop','vehicle')
        and company_id is not distinct from p_company and (p_company is not null or user_id=p_actor);
    get diagnostics affected=row_count;
    if affected<>cardinality(listing_ids) then raise sqlstate 'PT409' using message='listing_changed';end if;
  end if;
  if stock_ids is not null then
    update public.listings set published=false,last_editor_id=p_actor
      where id=any(stock_ids) and user_id=p_actor and company_id is null and type='prop' and published;
    update public.personal_fundus f set visibility='private',revision=f.revision+1,last_request=gen_random_uuid()
      from public.listings l where f.listing_id=any(stock_ids) and f.owner_id=p_actor and f.visibility<>'private'
        and l.id=f.listing_id and l.user_id=f.owner_id and l.company_id is null and not l.published
        and l.content_revision=f.listing_revision;
    get diagnostics affected=row_count;
    if affected<>cardinality(stock_ids) then raise sqlstate 'PT409' using message='collection_changed';end if;
  end if;
  stamp:=clock_timestamp();
  if p_company is null then
    insert into public.inventory_review_state(owner_id,confirmed_at) values(p_actor,stamp)
      on conflict(owner_id) do update set confirmed_at=excluded.confirmed_at;
  else
    insert into public.inventory_review_state(company_id,confirmed_at) values(p_company,stamp)
      on conflict(company_id) do update set confirmed_at=excluded.confirmed_at;
  end if;
  return jsonb_build_object('ok',true,'confirmedAt',stamp,'dueAt',stamp+interval '1 year','removed',cardinality(p_remove));
end $$;
revoke all on function public.inventory_review_confirm(text,uuid,text,text[],jsonb) from public,anon,authenticated;
grant execute on function public.inventory_review_confirm(text,uuid,text,text[],jsonb) to service_role;
commit;

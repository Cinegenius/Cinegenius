-- Account setup reminders are separate from marketing, support conversations and offer expiry.
-- All data/API functions are service-only. Clerk account IDs need not have a profile row.
create table public.setup_reminder_settings (
 id boolean primary key default true check(id), enabled boolean not null default false,
 first_days integer not null default 3 check(first_days between 1 and 90),
 second_days integer not null default 10 check(second_days>first_days and second_days<=180),
 revision integer not null default 0, cutoff_at timestamptz, templates jsonb not null default '{}',
 updated_by text, updated_at timestamptz not null default now(), scan_offset integer not null default 0 check(scan_offset>=0),
 worker uuid, lease_until timestamptz
);
insert into public.setup_reminder_settings(id) values(true);
create table public.setup_reminder_members (
 user_id text primary key, registered_at timestamptz not null,
 approved_by text, approved_at timestamptz, eligible boolean not null default false,
 checked_at timestamptz not null default now(), opted_out_at timestamptz,
 unsubscribe_token text not null unique default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','')
);
create table public.setup_reminder_deliveries (
 id uuid primary key default gen_random_uuid(), user_id text not null references public.setup_reminder_members(user_id) on delete cascade,
 stage integer not null check(stage in (1,2)), status text not null check(status in ('sending','retry','sent','skipped','unknown')),
 payload jsonb, first_attempt_at timestamptz not null default now(), attempts integer not null default 1,
 claim_token uuid not null default gen_random_uuid(), lease_until timestamptz not null,
 sent_at timestamptz, provider_id text, error_code text, updated_at timestamptz not null default now(),
 unique(user_id,stage)
);
create index setup_reminder_deliveries_status on public.setup_reminder_deliveries(status,updated_at);
create index setup_reminder_members_scan on public.setup_reminder_members(registered_at,user_id) where eligible and opted_out_at is null;
alter table public.setup_reminder_settings enable row level security;
alter table public.setup_reminder_members enable row level security;
alter table public.setup_reminder_deliveries enable row level security;
revoke all on public.setup_reminder_settings,public.setup_reminder_members,public.setup_reminder_deliveries from public,anon,authenticated;
grant select,insert,update,delete on public.setup_reminder_settings,public.setup_reminder_members,public.setup_reminder_deliveries to service_role;

create function public.configure_setup_reminders(p_revision integer,p_enabled boolean,p_first integer,p_second integer,p_templates jsonb,p_actor text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare s setup_reminder_settings; k text;
begin
 select * into s from setup_reminder_settings where id for update;
 if s.revision is distinct from p_revision then return jsonb_build_object('status','stale'); end if;
 if p_actor is null or length(p_actor)<1 or p_enabled is null or p_first is null or p_second is null or p_first not between 1 and 90 or p_second<=p_first or p_second>180 or p_templates is null then raise exception 'invalid'; end if;
 foreach k in array array['first','second'] loop
  if jsonb_typeof(p_templates->k)<>'object' or coalesce(length(p_templates->k->>'subject'),0) not between 1 and 160 or coalesce(length(p_templates->k->>'body'),0) not between 1 and 3000 or (p_templates->k->>'subject') ~ E'[\r\n]' then raise exception 'invalid'; end if;
 end loop;
 update setup_reminder_settings set enabled=p_enabled,first_days=p_first,second_days=p_second,templates=p_templates,
  cutoff_at=case when p_enabled then coalesce(cutoff_at,clock_timestamp()) else cutoff_at end,
  revision=revision+1,updated_by=p_actor,updated_at=clock_timestamp() where id returning * into s;
 insert into admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome,metadata)
 values(p_actor,'setup_reminders.configure','setup_reminders','settings','Admin changed setup reminder settings','succeeded',jsonb_build_object('enabled',p_enabled,'revision',s.revision,'first_days',p_first,'second_days',p_second));
 return jsonb_build_object('status','saved');
end $$;

create function public.observe_setup_reminder(p_user text,p_registered timestamptz,p_eligible boolean,p_actor text default null,p_revision integer default null)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare s setup_reminder_settings; m setup_reminder_members;
begin
 select * into s from setup_reminder_settings where id for share;
 if p_user is null or length(p_user) not between 1 and 200 or p_eligible is null or p_registered is null or p_registered>clock_timestamp() then raise exception 'invalid'; end if;
 if p_actor is not null and (p_revision is distinct from s.revision or length(p_actor)<1) then return false; end if;
 select * into m from setup_reminder_members where user_id=p_user for update;
 if found then
  update setup_reminder_members set eligible=p_eligible,checked_at=clock_timestamp(),
   approved_by=coalesce(approved_by,p_actor),approved_at=case when p_actor is not null then coalesce(approved_at,clock_timestamp()) else approved_at end where user_id=p_user;
 elsif p_eligible and (p_actor is not null or (s.enabled and s.cutoff_at is not null and p_registered>=s.cutoff_at)) then
  insert into setup_reminder_members(user_id,registered_at,eligible,approved_by,approved_at)
   values(p_user,p_registered,true,p_actor,case when p_actor is not null then clock_timestamp() end)
   on conflict(user_id) do update set eligible=excluded.eligible,checked_at=clock_timestamp();
 else return false;
 end if;
 if p_actor is not null then
  insert into admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome,metadata)
   values(p_actor,'setup_reminders.enroll','account',p_user,'Admin selected account from reminder preview','succeeded','{}');
 end if;
 return true;
end $$;

create function public.lease_setup_reminders(p_worker uuid,p_offset integer default null)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare s setup_reminder_settings;
begin
 select * into s from setup_reminder_settings where id for update;
 if p_offset is not null then
  if s.worker=p_worker then update setup_reminder_settings set scan_offset=greatest(0,p_offset),worker=null,lease_until=null where id; end if;
  return null;
 end if;
 if not s.enabled or s.cutoff_at is null or (s.lease_until>clock_timestamp()) then return null; end if;
 update setup_reminder_settings set worker=p_worker,lease_until=clock_timestamp()+interval '90 seconds' where id;
 return to_jsonb(s)-'worker'-'lease_until';
end $$;

create function public.claim_setup_reminder(p_user text,p_stage integer,p_payload jsonb,p_revision integer)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare s setup_reminder_settings; m setup_reminder_members; d setup_reminder_deliveries; first_sent timestamptz; stamp timestamptz:=clock_timestamp();
begin
 select * into s from setup_reminder_settings where id for share;
 select * into m from setup_reminder_members where user_id=p_user for update;
 if not found or not s.enabled or s.cutoff_at is null or s.revision is distinct from p_revision or not m.eligible or m.opted_out_at is not null or m.checked_at<stamp-interval '30 seconds'
  or (m.registered_at<s.cutoff_at and m.approved_at is null) then return null; end if;
 if p_stage is null or p_stage not in (1,2) or p_payload is null or jsonb_typeof(p_payload)<>'object' then return null; end if;
 if p_stage=1 and m.registered_at+make_interval(days=>s.first_days)>stamp then return null; end if;
 if p_stage=2 then
  select sent_at into first_sent from setup_reminder_deliveries where user_id=p_user and stage=1 and status='sent';
  if first_sent is null or greatest(m.registered_at+make_interval(days=>s.second_days),first_sent+make_interval(days=>s.second_days-s.first_days))>stamp then return null; end if;
 end if;
 select * into d from setup_reminder_deliveries where user_id=p_user and stage=p_stage for update;
 if found then
  if d.status not in ('retry','sending') or d.lease_until>stamp then return null; end if;
  if d.first_attempt_at<stamp-interval '23 hours' or d.attempts>=5 then
   update setup_reminder_deliveries set status='unknown',payload=null,error_code='retry_window_closed',updated_at=stamp where id=d.id;
   return null;
  end if;
  if d.payload is distinct from p_payload then return null; end if;
  update setup_reminder_deliveries set status='sending',claim_token=gen_random_uuid(),lease_until=stamp+interval '2 minutes',attempts=attempts+1,updated_at=stamp where id=d.id returning * into d;
 else
  insert into setup_reminder_deliveries(user_id,stage,status,payload,lease_until) values(p_user,p_stage,'sending',p_payload,stamp+interval '2 minutes') returning * into d;
 end if;
 return to_jsonb(d);
end $$;

create function public.finish_setup_reminder(p_id uuid,p_token uuid,p_status text,p_provider text default null,p_code text default null)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if p_status is null or p_status not in ('sent','retry','skipped','unknown') then raise exception 'invalid'; end if;
 if p_status='sent' and (p_provider is null or length(p_provider) not between 1 and 200) then raise exception 'invalid'; end if;
 update setup_reminder_deliveries set status=p_status,provider_id=p_provider,error_code=left(p_code,80),
  sent_at=case when p_status='sent' then clock_timestamp() else sent_at end,
  payload=case when p_status in ('sent','skipped','unknown') then null else payload end,
  lease_until=clock_timestamp(),updated_at=clock_timestamp()
 where id=p_id and claim_token=p_token and status='sending';
 return found;
end $$;

create function public.unsubscribe_setup_reminders(p_token text)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return; end if;
 update setup_reminder_members set opted_out_at=coalesce(opted_out_at,clock_timestamp()) where unsubscribe_token=p_token;
end $$;

revoke all on function public.configure_setup_reminders(integer,boolean,integer,integer,jsonb,text),public.observe_setup_reminder(text,timestamptz,boolean,text,integer),public.lease_setup_reminders(uuid,integer),public.claim_setup_reminder(text,integer,jsonb,integer),public.finish_setup_reminder(uuid,uuid,text,text,text),public.unsubscribe_setup_reminders(text) from public,anon,authenticated;
grant execute on function public.configure_setup_reminders(integer,boolean,integer,integer,jsonb,text),public.observe_setup_reminder(text,timestamptz,boolean,text,integer),public.lease_setup_reminders(uuid,integer),public.claim_setup_reminder(text,integer,jsonb,integer),public.finish_setup_reminder(uuid,uuid,text,text,text),public.unsubscribe_setup_reminders(text) to service_role;

create function public.setup_reminder_candidates(p_limit integer default 10)
returns table(user_id text,stage integer) language sql security invoker set search_path=public,pg_temp as $$
 select m.user_id,case when a.id is null or a.status in ('sending','retry') then 1 else 2 end
 from setup_reminder_members m cross join setup_reminder_settings s
 left join setup_reminder_deliveries a on a.user_id=m.user_id and a.stage=1
 left join setup_reminder_deliveries b on b.user_id=m.user_id and b.stage=2
 where s.enabled and m.eligible and m.opted_out_at is null and s.cutoff_at is not null
 and (m.registered_at>=s.cutoff_at or m.approved_at is not null)
 and ((m.registered_at+make_interval(days=>s.first_days)<=clock_timestamp() and (a.id is null or (a.status in ('sending','retry') and a.lease_until<=clock_timestamp())))
  or (a.status='sent' and greatest(m.registered_at+make_interval(days=>s.second_days),a.sent_at+make_interval(days=>s.second_days-s.first_days))<=clock_timestamp()
   and (b.id is null or (b.status in ('sending','retry') and b.lease_until<=clock_timestamp()))))
 order by m.registered_at,m.user_id limit least(greatest(p_limit,1),10)
$$;
revoke all on function public.setup_reminder_candidates(integer) from public,anon,authenticated;
grant execute on function public.setup_reminder_candidates(integer) to service_role;

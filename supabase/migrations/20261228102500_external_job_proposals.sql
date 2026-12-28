-- Separate from listings and their application inbox. Only service-side RPCs can write.
create table public.job_proposals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  employer text not null check (length(trim(employer)) between 1 and 160),
  country text not null check (country ~ '^[A-Z]{2}$'),
  city text not null check (length(trim(city)) between 1 and 120),
  source_url text not null check (source_url like 'https://%' and length(source_url)<=1500),
  source_identity text not null check (source_identity like 'https://%' and length(source_identity)<=2000),
  source_key text check (length(trim(source_key)) between 1 and 160),
  apply_url text not null check (apply_url like 'https://%' and length(apply_url)<=1500),
  permission text not null check (permission in ('link','required','granted')),
  evidence text check (length(evidence)<=500),
  pay text not null check (pay in ('paid','unpaid','unknown')),
  last_checked_at timestamptz not null check (isfinite(last_checked_at)),
  deadline date not null check (isfinite(deadline)),
  created_by text not null check (length(trim(created_by))>0),
  created_by_agent boolean not null,
  agent_source text not null check (agent_source in ('editorial','job_agent')),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','approved','hidden','rejected','revoked','expired')),
  revision integer not null default 1,
  check (created_by_agent = (agent_source='job_agent')),
  check (permission <> 'granted' or length(trim(coalesce(evidence,'')))>=5),
  check (status <> 'approved' or permission <> 'required')
);
create table public.job_proposal_log (
  proposal_id uuid not null references public.job_proposals(id),
  revision integer not null, status text not null, actor text not null, reason text not null,
  happened_at timestamptz not null default now(), permission text not null, evidence text,
  primary key(proposal_id,revision)
);
alter table public.job_proposals enable row level security;
alter table public.job_proposal_log enable row level security;
revoke all on public.job_proposals, public.job_proposal_log from public, anon, authenticated, service_role;
grant select on public.job_proposals, public.job_proposal_log to service_role;

-- The unique indexes also serialize concurrent submissions.
create unique index job_proposal_source on public.job_proposals (source_identity)
  where status in ('pending','approved');
create unique index job_proposal_key on public.job_proposals (lower(split_part(source_identity,'/',3)), lower(source_key))
  where source_key is not null and status in ('pending','approved');
create unique index job_proposal_position on public.job_proposals (lower(employer),lower(title),lower(city),country,deadline)
  where status in ('pending','approved');
create index job_proposal_queue on public.job_proposals(status,created_at desc);
create view public.external_job_notices with (security_invoker=true) as
  select id,title,employer,city,country,deadline,source_url,apply_url,pay
  from public.job_proposals where status='approved' and permission in ('link','granted')
    and deadline >= (now() at time zone 'UTC')::date;
revoke all on public.external_job_notices from public, anon, authenticated, service_role;
grant select on public.external_job_notices to service_role;

create function public.expire_job_proposals() returns void language sql security definer set search_path='' as $$
  with expired as (
    update public.job_proposals set status='expired', revision=revision+1
    where status in ('pending','approved') and deadline < (now() at time zone 'UTC')::date
    returning *
  )
  insert into public.job_proposal_log(proposal_id,revision,status,actor,reason,permission,evidence)
    select id,revision,status,'system','deadline',permission,evidence from expired;
$$;

create function public.submit_job_proposal(p_data jsonb, p_actor text, p_agent boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.job_proposals;
begin
  perform public.expire_job_proposals();
  if (p_data->>'deadline')::date < (now() at time zone 'UTC')::date
     or (p_data->>'last_checked_at')::timestamptz > clock_timestamp() then
    raise exception 'invalid_job_dates' using errcode='22023';
  end if;
  insert into public.job_proposals(title,employer,country,city,source_url,source_identity,source_key,
    apply_url,pay,permission,evidence,last_checked_at,deadline,created_by,created_by_agent,agent_source)
  values(p_data->>'title',p_data->>'employer',p_data->>'country',p_data->>'city',p_data->>'source_url',
    p_data->>'source_identity',p_data->>'source_key',p_data->>'apply_url',p_data->>'pay',p_data->>'permission',
    p_data->>'evidence',(p_data->>'last_checked_at')::timestamptz,(p_data->>'deadline')::date,p_actor,p_agent,
    case when p_agent then 'job_agent' else 'editorial' end) returning * into j;
  insert into public.job_proposal_log(proposal_id,revision,status,actor,reason,permission,evidence)
  values(j.id,j.revision,j.status,p_actor,'submitted',j.permission,j.evidence);
  return j.id;
end $$;

create function public.review_job_proposal(p_id uuid,p_revision integer,p_action text,p_actor text,p_reason text,p_evidence text)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.job_proposals; next_status text;
begin
  select * into j from public.job_proposals where id=p_id for update;
  if not found or j.revision is distinct from p_revision or length(trim(coalesce(p_reason,''))) not between 5 and 500
    or length(trim(coalesce(p_actor,'')))=0 or (p_action<>'approve' and p_evidence is not null)
    or j.deadline < (now() at time zone 'UTC')::date then return false; end if;
  next_status := case
    when p_action='approve' and j.status='pending' and j.created_by<>p_actor
      and (j.permission<>'required' or length(trim(coalesce(p_evidence,'')))>=5) then 'approved'
    when p_action='reject' and j.status='pending' then 'rejected'
    when p_action='hide' and j.status='approved' then 'hidden'
    when p_action='revoke' and j.status in ('pending','approved','hidden') then 'revoked'
    end;
  if next_status is null then return false; end if;
  update public.job_proposals set status=next_status, revision=revision+1,
    permission=case when p_evidence is null then permission else 'granted' end,
    evidence=coalesce(p_evidence,evidence),
    last_checked_at=case when next_status='approved' then now() else last_checked_at end
    where id=p_id returning * into j;
  insert into public.job_proposal_log(proposal_id,revision,status,actor,reason,permission,evidence)
  values(j.id,j.revision,j.status,p_actor,p_reason,j.permission,j.evidence);
  return true;
end $$;
revoke execute on function public.submit_job_proposal(jsonb,text,boolean), public.review_job_proposal(uuid,integer,text,text,text,text), public.expire_job_proposals() from public,anon,authenticated;
grant execute on function public.submit_job_proposal(jsonb,text,boolean), public.review_job_proposal(uuid,integer,text,text,text,text), public.expire_job_proposals() to service_role;
-- The public view enforces expiry immediately even if the scheduled audit is delayed.
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('cg-expire-job-proposals','2 0 * * *','select public.expire_job_proposals()');
  end if;
end $$;

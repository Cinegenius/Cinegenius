-- An automatic notice can only be visible while its independent check is fresh.
-- NULL preserves the existing editorial workflow and all prior decisions.
alter table public.job_proposals add column auto_until timestamptz,
  add constraint job_desk_managed check (auto_until is null or
    (created_by_agent and created_by='service:job-search-se' and country='SE'
     and permission='link' and isfinite(auto_until)));

create or replace view public.external_job_notices with (security_invoker=true) as
  select id,title,employer,city,country,deadline,source_url,apply_url,pay
  from public.job_proposals where status='approved' and permission in ('link','granted')
    and deadline >= (now() at time zone 'UTC')::date
    and (auto_until is null or (auto_until>now() and deadline >= (now() at time zone 'Europe/Stockholm')::date));

-- p_data is reconstructed by the web verifier. NULL means a confirmed withdrawal
-- or a failed content check, never a network timeout. No generic decision input.
create function public.sync_jobsearch_notice(p_key text, p_data jsonb, p_until timestamptz)
returns text language plpgsql security definer set search_path='' as $$
declare
  j public.job_proposals;
  src text := 'https://arbetsformedlingen.se/platsbanken/annonser/' || p_key;
  expiry timestamptz := least(p_until,now()+interval '36 hours');
  item uuid;
begin
  if p_key is null or p_key !~ '^[1-9][0-9]{6,9}$' or p_until is null
    or p_until<=now() or not isfinite(p_until) then raise exception 'invalid_grant'; end if;
  -- Serialize this small feed, including different IDs for the same application.
  perform pg_advisory_xact_lock(64281228);
  select * into j from public.job_proposals
    where source_identity=src and source_key=p_key and auto_until is not null
    and status='approved' and revision=2 for update;
  if p_data is not null and (
      (p_data->>'source_key',p_data->>'source_url',p_data->>'source_identity',p_data->>'country',
       p_data->>'language',p_data->>'pay',p_data->>'permission',p_data->>'evidence')
      is distinct from (p_key,src,src,'SE'::text,'sv'::text,'paid'::text,'link'::text,'https://data.arbetsformedlingen.se/dataset/job-ads/'::text)
      or coalesce(p_data->>'apply_url','') !~ '^https://((goteborgsstad|su|hasab)\.varbi\.com|candidate\.hr-manager\.net|bmc\.rjl\.se)/'
      or coalesce(p_data->>'trade','') not in ('kostuem','theater','veranstaltungstechnik','content-creation')
      or (p_data->>'deadline')::date < (now() at time zone 'Europe/Stockholm')::date
      or (p_data->>'last_checked_at')::timestamptz not between now()-interval '5 minutes' and clock_timestamp()
    ) then raise exception 'invalid_notice'; end if;
  if j.id is not null then
    if j.deadline < (now() at time zone 'UTC')::date then
      perform public.expire_job_proposals();
      return 'expired';
    end if;
    if p_data is null or (j.title,j.city,j.employer,j.apply_url,j.deadline,j.trade,j.review_note)
        is distinct from (p_data->>'title',p_data->>'city',p_data->>'employer',p_data->>'apply_url',
          (p_data->>'deadline')::date,p_data->>'trade',p_data->>'review_note') then
      perform public.review_job_proposal(j.id,2,'hide','policy:jobsearch-se-v1','source_changed_or_closed',null);
      return 'hidden';
    end if;
    update public.job_proposals set last_checked_at=now(),auto_until=expiry where id=j.id;
    return 'confirmed';
  end if;
  if p_data is null then return 'skipped'; end if;
  -- Include closed, hidden, pending and manually rejected records in this veto.
  if exists (select 1 from public.job_proposals where source_identity=src
     or (split_part(source_identity,'/',3)='arbetsformedlingen.se' and source_key=p_key)
     or apply_url=p_data->>'apply_url'
     or (country='SE' and lower(employer)=lower(p_data->>'employer') and lower(city)=lower(p_data->>'city')
       and lower(title)=lower(p_data->>'title') and deadline=(p_data->>'deadline')::date))
    then return 'blocked'; end if;
  item := public.submit_job_proposal(p_data,'service:job-search-se',true);
  -- Explicit automated policy decision. No administrator is impersonated.
  update public.job_proposals set status='approved',revision=2,auto_until=expiry
    where id=item returning * into j;
  insert into public.job_proposal_log(proposal_id,revision,status,actor,reason,permission,evidence)
    values(item,2,'approved','policy:jobsearch-se-v1','CC0 JobSearch SE · independent portal check',j.permission,j.evidence);
  return 'published';
exception when unique_violation then return 'blocked';
end $$;
revoke execute on function public.sync_jobsearch_notice(text,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.sync_jobsearch_notice(text,jsonb,timestamptz) to service_role;

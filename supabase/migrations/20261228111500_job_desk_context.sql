-- Private review context only. The public view retains its existing allowlist.
alter table public.job_proposals
  add column trade text,
  add column language text,
  add column review_note text,
  add constraint job_desk_context check (
    (trade is null and language is null and review_note is null) or
    (trade is not null and language is not null and review_note is not null
      and length(trim(trade)) between 1 and 100 and length(trim(review_note)) between 1 and 400
      and language ~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-[A-Z]{2})?$')
  );

create or replace function public.submit_job_proposal(p_data jsonb, p_actor text, p_agent boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.job_proposals;
begin
  perform public.expire_job_proposals();
  if (p_data->>'deadline')::date < (now() at time zone 'UTC')::date
     or (p_data->>'last_checked_at')::timestamptz > clock_timestamp() then
    raise exception 'invalid_job_dates' using errcode='22023';
  end if;
  insert into public.job_proposals(title,employer,country,city,source_url,source_identity,source_key,
    apply_url,pay,permission,evidence,last_checked_at,deadline,created_by,created_by_agent,agent_source,trade,language,review_note)
  values(p_data->>'title',p_data->>'employer',p_data->>'country',p_data->>'city',p_data->>'source_url',
    p_data->>'source_identity',p_data->>'source_key',p_data->>'apply_url',p_data->>'pay',p_data->>'permission',
    p_data->>'evidence',(p_data->>'last_checked_at')::timestamptz,(p_data->>'deadline')::date,p_actor,p_agent,
    case when p_agent then 'job_agent' else 'editorial' end,p_data->>'trade',p_data->>'language',p_data->>'review_note') returning * into j;
  insert into public.job_proposal_log(proposal_id,revision,status,actor,reason,permission,evidence)
  values(j.id,j.revision,j.status,p_actor,'submitted',j.permission,j.evidence);
  return j.id;
end $$;

-- Member approval of the submitted edition is optional on the wire. Old clients
-- only agreed to review. Never infer publication rights from that agreement.
do $migration$
declare
  source text:=pg_get_functiondef('focus_private.apply_focus_command(text,boolean,jsonb)'::regprocedure);
  needle text;
  replacement text;
begin
  needle:=$old$  if target='new' then$old$;
  replacement:=$new$  if p_command ? 'publicationConsent' and
    (p_editor or target<>'new' or p_command->'publicationConsent' is distinct from 'true'::jsonb)
    then raise exception 'invalid' using errcode='PT422'; end if;
  if target='new' then$new$;
  if array_length(string_to_array(source,needle),1) is distinct from 2
    then raise exception 'focus_consent_contract_changed'; end if;
  source:=replace(source,needle,replacement);

  -- The existing member lock serializes retries. Keep review-only submissions
  -- separate and do not mistake a subsequent editorial version for a retry.
  needle:=$old$s.owner_id=p_actor and s.status='new'$old$;
  replacement:=$new$s.owner_id=p_actor
      and ((not (p_command ? 'publicationConsent') and s.status='new')
        or (p_command ? 'publicationConsent' and s.status='ok' and s.revision=2))$new$;
  if array_length(string_to_array(source,needle),1) is distinct from 2
    then raise exception 'focus_consent_retry_changed'; end if;
  source:=replace(source,needle,replacement);

  -- Keep the original submission history (including one-use PDFs). Record
  -- consent in the same transaction, after all source and media checks.
  -- Only a different, authorized editor can release this edition.
  needle:=$old$  if p_editor then
    insert into public.admin_audit_log$old$;
  replacement:=$new$  if target='new' and p_command->'publicationConsent'='true'::jsonb then
    if not focus_private.focus_profile_public(f.owner_id)
      then raise exception 'source_unavailable' using errcode='PT422'; end if;
    update public.focus_submissions set status='ok',approved_at=now(),approved_content=content,
      highlight=true,revision=revision+1 where id=f.id returning * into f;
    insert into public.focus_history(submission_id,revision,status,actor_id,editorial,acknowledged_content)
      values(f.id,f.revision,'ok',p_actor,false,f.content);
  end if;
  if p_editor then
    insert into public.admin_audit_log$new$;
  if array_length(string_to_array(source,needle),1) is distinct from 2
    then raise exception 'focus_consent_history_changed'; end if;
  execute replace(source,needle,replacement);
end $migration$;

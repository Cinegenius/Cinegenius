-- Confirm only completed ACTIVE deletion without inventing provider/backup expiry.
-- Final completion and final mail still require the unchanged reviewed closure policy.
BEGIN;
DO $patch$
DECLARE original text; needle text; replacement text;
BEGIN
 original=pg_get_functiondef('public.account_erasure(text,text,uuid,jsonb)'::regprocedure);
 IF position('shots_status' IN original)=0 OR position('account_erasure_private.active_ready()' IN original)=0
 OR position('activeNoticeVersion' IN original)>0 THEN RAISE EXCEPTION 'current_notice_dispatcher_required';END IF;
 needle=$old$ if p_action in('notice','notice_sent') AND NOT account_erasure_private.closure_ready() then
  if p_action='notice' then return jsonb_build_object('review','provider_review');end if;
  raise exception 'closure_required' using errcode='PT409';
 end if;$old$;
 replacement=$new$ if p_action in('notice','notice_sent') AND NOT account_erasure_private.closure_ready() then
  -- Old runtimes promise reviewed retention. Only v2 can send the factual active notice.
  if p_payload->>'activeNoticeVersion' IS DISTINCT FROM '2' OR r.state<>'waiting'
   OR r.active_notice_at IS NOT NULL OR r.identity_ready_at IS NULL
   OR r.identity_deleted_at IS NULL OR r.active_removed_at IS NULL
   OR (p_action='notice_sent' AND p_payload->>'kind' IS DISTINCT FROM 'active') then
   if p_action='notice' then return jsonb_build_object('review','provider_review');end if;
   raise exception 'closure_required' using errcode='PT409';
  end if;
 end if;
 -- Recheck the active proof for BOTH delivery and acknowledgement. No final closure here.
 if p_action in('notice','notice_sent') AND r.state='waiting' AND r.active_notice_at IS NULL then
  if r.identity_ready_at IS NULL OR r.identity_deleted_at IS NULL OR r.active_removed_at IS NULL
   OR r.notification_email IS NULL
   OR jsonb_array_length(account_erasure_private.inventory(r.owner_id))>0
   OR EXISTS(SELECT 1 FROM account_erasure_private.files WHERE request_id=r.id AND removed_at IS NULL) then
   raise exception 'active_notice_not_ready' using errcode='PT409';
  end if;
 end if;$new$;
 IF (length(original)-length(replace(original,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'notice_guard_dependency';END IF;
 original=replace(original,needle,replacement);
 original=replace(original,E' -- Unknown closure can never send the old active/complete promises or acknowledge\n -- either notice, including a stale notice claim that predates policy rollback.',E' -- Unknown closure blocks final notices and all legacy unqualified notices.\n -- The separately versioned active-only acknowledgement requires durable deletion proof.');
 needle=$old$and(state<>'waiting' or active_notice_at is null or clock_timestamp()>=active_removed_at+make_interval(days=>greatest(backup_days,provider_days,cfg.backup_days,cfg.provider_days)))$old$;
 replacement=$new$and(state<>'waiting' or active_notice_at is null or (account_erasure_private.closure_ready() AND clock_timestamp()>=active_removed_at+make_interval(days=>greatest(backup_days,provider_days,cfg.backup_days,cfg.provider_days))))$new$;
 IF (length(original)-length(replace(original,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'notice_claim_dependency';END IF;
 original=replace(original,needle,replacement);
 needle=$old$set active_notice_at=clock_timestamp(),due_at=active_removed_at+make_interval(days=>greatest(backup_days,provider_days)),lease=null,lease_until=null,attempts=0$old$;
 replacement=$new$set active_notice_at=clock_timestamp(),due_at=CASE WHEN account_erasure_private.closure_ready() THEN active_removed_at+make_interval(days=>greatest(backup_days,provider_days)) ELSE clock_timestamp() END,lease=null,lease_until=null,attempts=0,revision=revision+1$new$;
 IF (length(original)-length(replace(original,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'notice_ack_dependency';END IF;
 original=replace(original,needle,replacement);
 needle=$old$select id,owner_id,state,requested_at,response_due_at,revision,reason,attempts,active_removed_at,completed_at from account_erasure_private.requests$old$;
 replacement=$new$select id,owner_id,state,requested_at,response_due_at,revision,reason,attempts,active_removed_at,active_notice_at,completed_at from account_erasure_private.requests$new$;
 IF (length(original)-length(replace(original,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'notice_list_dependency';END IF;
 EXECUTE replace(original,needle,replacement);
END $patch$;
-- Function identity/ACLs, runtime flags, reviews, request states and closure periods untouched.
COMMIT;

-- An authenticated user.deleted event can arrive before the address checkpoint.
-- Record an unavailable notice separately. Never fabricate an address, a send
-- timestamp, a successful provider deletion, or a retention policy.
BEGIN;
DO $migration$
DECLARE
  body text := pg_get_functiondef('public.account_erasure(text,text,uuid,jsonb)'::regprocedure);
  queue text := pg_get_functiondef('public.account_review_queue(text,uuid)'::regprocedure);
  change record;
BEGIN
  IF position('activeNoticeVersion' in body)=0 OR position('shots_erasure_pending' in body)=0
    OR position('team_erasure_pending' in body)=0 OR position('account_restore_ack_required' in body)=0
    OR position('notice_unavailable' in body)>0 THEN
    RAISE EXCEPTION 'external_cleanup_dispatcher_dependency';
  END IF;
  FOR change IN SELECT * FROM (VALUES
    ($old$days integer;$old$, $new$days integer; no_contact boolean := false;$new$),
    -- A skipped notice must not keep a waiting request in the five-minute queue.
    ($old$and(state<>'waiting' or active_notice_at is null or (account_erasure_private.closure_ready()$old$,
     $new$and(state<>'waiting' or (active_notice_at is null and not exists(
     select 1 from account_erasure_private.events e where e.request_id=requests.id and e.actor_id='erasure_worker' and e.action='notice_unavailable'
   )) or (account_erasure_private.closure_ready()$new$),
    ($old$'identityReady',r.identity_ready_at is not null);$old$,
     $new$'identityReady',r.identity_ready_at is not null,
   'externalDeletedConfirmed',r.identity_deleted_at is not null and exists(
    select 1 from account_erasure_private.events e where e.request_id=r.id
     and e.actor_id=r.owner_id and e.action='external_identity_deleted'));$new$),
    -- The worker must have independently read a provider "resource_not_found".
    -- Recheck the durable, account-bound webhook under the existing lease.
    ($old$if r.identity_ready_at is null then raise exception 'provider_review' using errcode='PT409';end if;$old$,
     $new$if r.identity_ready_at is null or p_payload ? 'externalMissing' then
   if p_actor<>'erasure_worker' or r.state<>'running' or p_payload->'externalMissing' is distinct from 'true'::jsonb
    or r.identity_deleted_at is null or r.identity_ready_at is not null or r.notification_email is not null
    or r.active_removed_at is not null or r.active_notice_at is not null
    or not exists(select 1 from account_erasure_private.events e where e.request_id=r.id
      and e.actor_id=r.owner_id and e.action='external_identity_deleted') then
    raise exception 'provider_review' using errcode='PT409';
   end if;
   -- The existing inventory and file checks below roll this back on any residue.
   insert into account_erasure_private.events(request_id,actor_id,action) values(r.id,p_actor,'notice_unavailable');
  end if;$new$),
    -- Only a reviewed, elapsed retention policy permits final closure. Keep
    -- the ordinary inventory, attachment, schema, team and Shots checks.
    ($old$if r.identity_ready_at IS NULL OR r.identity_deleted_at IS NULL OR r.active_removed_at IS NULL
   OR r.notification_email IS NULL$old$,
     $new$no_contact := r.identity_ready_at is null and r.notification_email is null
   and account_erasure_private.closure_ready() and exists(
     select 1 from account_erasure_private.events e where e.request_id=r.id
       and e.actor_id='erasure_worker' and e.action='notice_unavailable');
  if r.identity_deleted_at IS NULL OR r.active_removed_at IS NULL
   OR (not no_contact and (r.identity_ready_at IS NULL OR r.notification_email IS NULL))$new$),
    ($old$if r.notification_email is null or r.active_removed_at is null then raise exception 'notice_missing'$old$,
     $new$if (r.notification_email is null and not no_contact) or r.active_removed_at is null then raise exception 'notice_missing'$new$),
    ($old$'kind',case when r.active_notice_at is null then 'active' else 'complete' end,$old$,
     $new$'kind',case when r.active_notice_at is null and not no_contact then 'active' else 'complete' end,$new$),
    ($old$'ready',r.active_notice_at is null or clock_timestamp()>=r.active_removed_at$old$,
     $new$'ready',(r.active_notice_at is null and not no_contact) or clock_timestamp()>=r.active_removed_at$new$),
    ($old$if p_payload->>'kind'='active' and r.active_notice_at is null then$old$,
     $new$if p_payload->>'kind'='active' and r.active_notice_at is null and not no_contact then$new$),
    ($old$if p_payload->>'kind' is distinct from 'complete' or r.active_notice_at is null or clock_timestamp()<$old$,
     $new$if p_payload->>'kind' is distinct from 'complete' or (r.active_notice_at is null and not no_contact) or clock_timestamp()<$new$)
  ) AS edits(needle,replacement)
  LOOP
    IF (length(body)-length(replace(body,change.needle,'')))/length(change.needle)<>1 THEN
      RAISE EXCEPTION 'external_cleanup_dependency %',left(change.needle,40);
    END IF;
    body := replace(body,change.needle,change.replacement);
  END LOOP;
  EXECUTE body;

  IF position('notice_unavailable' in queue)>0 OR position($old$'owned',(SELECT jsonb_build_object($old$ in queue)=0 THEN
    RAISE EXCEPTION 'external_cleanup_queue_dependency';
  END IF;
  EXECUTE replace(queue,$old$'owned',(SELECT jsonb_build_object($old$,
    $new$'notice_unavailable',EXISTS(SELECT 1 FROM account_erasure_private.events e
          WHERE e.request_id=p.id AND e.action='notice_unavailable' AND e.actor_id='erasure_worker'),
      'owned',(SELECT jsonb_build_object($new$);
END
$migration$;
COMMIT;

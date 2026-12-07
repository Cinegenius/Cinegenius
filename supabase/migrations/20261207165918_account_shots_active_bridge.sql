-- Current active-cleanup successor. Deliberately does not replay the historical bridge.
-- No provider call, policy approval, retention change or feature activation.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

CREATE TABLE account_erasure_private.shot_domains(
 request_id uuid PRIMARY KEY REFERENCES account_erasure_private.requests(id) ON DELETE CASCADE
);
CREATE TABLE account_erasure_private.shot_targets(
 request_id uuid NOT NULL REFERENCES account_erasure_private.shot_domains(request_id) ON DELETE CASCADE,
 shot_id uuid NOT NULL, PRIMARY KEY(request_id,shot_id)
);
-- Only the existing repair lifetime; no new retention period or client identity.
CREATE TABLE account_erasure_private.shot_pending_owners(
 shot_id uuid PRIMARY KEY REFERENCES shots_private.closed_requests(shot_id),
 actor_digest text NOT NULL CHECK(actor_digest ~ '^[a-f0-9]{32}$')
);
CREATE TABLE account_erasure_private.shot_review(fingerprint text PRIMARY KEY);
ALTER TABLE account_erasure_private.shot_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_erasure_private.shot_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_erasure_private.shot_pending_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_erasure_private.shot_review ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON account_erasure_private.shot_domains,account_erasure_private.shot_targets,
 account_erasure_private.shot_pending_owners,account_erasure_private.shot_review FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION account_erasure_private.shot_monotone_update(previous jsonb,next_value jsonb)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT (previous-ARRAY['state','upload_token','upload_until'])=(next_value-ARRAY['state','upload_token','upload_until'])
 AND next_value->>'state'='deleted' AND next_value->>'upload_token' IS NULL
 AND (previous->'upload_until'=next_value->'upload_until' OR
   (next_value->>'upload_until' IS NULL AND (previous->>'upload_until')::timestamptz+interval '2 minutes'<=clock_timestamp()))
 AND EXISTS(SELECT 1 FROM account_erasure_private.shot_targets t
   JOIN account_erasure_private.requests r ON r.id=t.request_id
   WHERE t.shot_id=(previous->>'id')::uuid AND r.owner_id=previous->>'owner_id')
$$;

-- Add one exact exception; retain the CURRENT Working and both receipt scrubs.
DO $patch$ DECLARE original text;needle text=E'begin\n';addition text=$insertion$ IF TG_OP='UPDATE' AND TG_TABLE_SCHEMA='shots_private' AND TG_TABLE_NAME='shots' THEN
  IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||OLD.owner_id,0)) THEN RAISE EXCEPTION 'busy' USING ERRCODE='PT409';END IF;
  IF account_erasure_private.shot_monotone_update(to_jsonb(OLD),to_jsonb(NEW)) THEN RETURN NEW;END IF;
  IF public.workspace_team_file_actor_blocked(OLD.owner_id) THEN RAISE EXCEPTION 'erasure_pending' USING ERRCODE='PT409';END IF;
 END IF;
$insertion$;BEGIN
 original=pg_get_functiondef('account_erasure_private.write_guard()'::regprocedure);
 IF position('workspace_team_file_working_scrub_allowed' IN original)=0
 OR position('account_erasure_private.team_receipt_scrub_allowed' IN original)=0
 OR position('workspace_team_file_purge_private.receipt_scrub_allowed' IN original)=0
 OR position('shot_monotone_update' IN original)>0
 OR (length(original)-length(replace(original,needle,'')))/length(needle)<>1
 THEN RAISE EXCEPTION 'current_account_write_guard_required';END IF;
 EXECUTE replace(original,needle,needle||addition);
END $patch$;

-- Shots v2 can be installed after the old Account migration. Register its actual
-- current identities explicitly instead of assuming the historical scan saw it.
DO $$ BEGIN
 INSERT INTO account_erasure_private.guarded_tables VALUES('shots_private','shots',ARRAY['owner_id'])
 ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields;
 INSERT INTO account_erasure_private.guarded_tables VALUES('shots_private','member_actions',ARRAY['actor_id'])
 ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields;
 DROP TRIGGER IF EXISTS account_erasure_activity ON shots_private.shots;
 CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON shots_private.shots
 FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('owner_id');
 DROP TRIGGER IF EXISTS account_erasure_activity ON shots_private.member_actions;
 CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON shots_private.member_actions
 FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('actor_id');
END $$;

-- Called by the atomic new-request trigger and, under a current worker lease,
-- by shots_status for requests accepted before this migration. Never invent an
-- owner for an already closed, unbound repair entry.
CREATE FUNCTION account_erasure_private.shot_bind_request(request uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE account text;result jsonb;
BEGIN
 SELECT owner_id INTO account FROM account_erasure_private.requests WHERE id=request;
 IF account IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='PT404';END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||account,0))
 OR NOT pg_try_advisory_xact_lock(hashtextextended('shots:'||account,0)) THEN RAISE EXCEPTION 'busy' USING ERRCODE='PT409';END IF;
 PERFORM 1 FROM account_erasure_private.requests WHERE id=request FOR UPDATE NOWAIT;
 IF EXISTS(SELECT 1 FROM account_erasure_private.shot_domains WHERE request_id=request) THEN RETURN;END IF;
 INSERT INTO account_erasure_private.shot_domains VALUES(request);
 INSERT INTO account_erasure_private.shot_targets
 SELECT request,id FROM shots_private.shots WHERE owner_id=account
 UNION SELECT request,shot_id FROM account_erasure_private.shot_pending_owners WHERE actor_digest=md5(account);
 result=public.shots_v1('erase_owner',account,'{}');
 IF result->>'status' IS DISTINCT FROM 'ok' THEN RAISE EXCEPTION 'shots_unavailable' USING ERRCODE='PT503';END IF;
END $$;
CREATE FUNCTION account_erasure_private.shot_capture_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM account_erasure_private.shot_bind_request(new.id);
 RETURN new;
END $$;
CREATE TRIGGER shot_account_capture AFTER INSERT ON account_erasure_private.requests
 FOR EACH ROW EXECUTE FUNCTION account_erasure_private.shot_capture_request();

CREATE FUNCTION account_erasure_private.shot_capture_pending() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE expected jsonb;
BEGIN
 IF NOT pg_try_advisory_xact_lock(hashtextextended('shots:'||old.owner_id,0)) THEN RAISE EXCEPTION 'busy' USING ERRCODE='PT409';END IF;
 SELECT coalesce(jsonb_agg(object_key ORDER BY object_key),'[]'::jsonb) INTO expected FROM shots_private.assets WHERE shot_id=old.id;
 IF old.state NOT IN('deleted','expired') OR old.upload_token IS NOT NULL OR old.upload_until IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM shots_private.cleanup WHERE shot_id=old.id AND token IS NOT NULL AND lease_until>clock_timestamp())
 OR NOT EXISTS(SELECT 1 FROM shots_private.closed_requests WHERE shot_id=old.id AND request_scope=old.request_scope AND status=old.state)
 OR NOT EXISTS(SELECT 1 FROM shots_private.purge_rechecks WHERE shot_id=old.id AND paths=expected AND checks=0)
 OR EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='shots-ephemeral-v1' AND expected ? name)
 THEN RAISE EXCEPTION 'shots_manifest_required' USING ERRCODE='PT409';END IF;
 INSERT INTO account_erasure_private.shot_pending_owners VALUES(old.id,md5(old.owner_id)) ON CONFLICT DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM account_erasure_private.shot_pending_owners WHERE shot_id=old.id AND actor_digest=md5(old.owner_id))
 THEN RAISE EXCEPTION 'shots_owner_changed' USING ERRCODE='PT409';END IF;
 RETURN old;
END $$;
CREATE TRIGGER shot_pending_owner BEFORE DELETE ON shots_private.shots
 FOR EACH ROW EXECUTE FUNCTION account_erasure_private.shot_capture_pending();

CREATE FUNCTION account_erasure_private.shot_finish_pending() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF old.checks<3 OR old.last_error OR old.token IS NOT NULL OR old.lease_until IS NOT NULL
 OR EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='shots-ephemeral-v1' AND old.paths ? name)
 THEN RAISE EXCEPTION 'shots_repair_pending' USING ERRCODE='PT409';END IF;
 DELETE FROM account_erasure_private.shot_pending_owners WHERE shot_id=old.shot_id;
 RETURN old;
END $$;
CREATE TRIGGER shot_pending_complete AFTER DELETE ON shots_private.purge_rechecks
 FOR EACH ROW EXECUTE FUNCTION account_erasure_private.shot_finish_pending();

-- Structural review binds executable bodies AND ownership, privileges and guards.
-- It excludes review/runtime row values, so approval cannot change its own hash.
CREATE FUNCTION account_erasure_private.shot_fingerprint() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH relations AS (
  SELECT c.* FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE c.relkind IN('r','p') AND (n.nspname='shots_private' OR n.nspname='account_erasure_private' AND c.relname LIKE 'shot_%')
 ),parts AS (
  SELECT 'function:'||p.oid::regprocedure||':'||pg_get_functiondef(p.oid)||':'||p.proowner::regrole||':'||coalesce(p.proacl::text,'') value
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='shots_private' OR n.nspname='account_erasure_private' AND p.proname LIKE 'shot_%'
    OR n.nspname='public' AND p.proname='shots_v1'
  UNION ALL SELECT 'schema:'||nspname||':'||nspowner::regrole||':'||coalesce(nspacl::text,'') FROM pg_namespace WHERE nspname IN('shots_private','account_erasure_private')
  UNION ALL SELECT 'relation:'||oid::regclass||':'||relowner::regrole||':'||coalesce(relacl::text,'')||':'||relrowsecurity||':'||relforcerowsecurity FROM relations
  UNION ALL SELECT 'column:'||c.oid::regclass||':'||a.attnum||':'||a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull||':'||a.attidentity::text||':'||a.attgenerated::text||':'||coalesce(a.attacl::text,'')||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),'')
   FROM relations c JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
   LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
  UNION ALL SELECT 'constraint:'||c.oid::regclass||':'||k.conname||':'||k.convalidated||':'||pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN relations c ON c.oid=k.conrelid
  UNION ALL SELECT 'index:'||i.indexrelid::regclass||':'||i.indisvalid||':'||pg_get_indexdef(i.indexrelid) FROM pg_index i JOIN relations c ON c.oid=i.indrelid
  UNION ALL SELECT 'policy:'||p.polrelid::regclass||':'||p.polname||':'||p.polcmd::text||':'||p.polpermissive||':'||p.polroles::text||':'||coalesce(pg_get_expr(p.polqual,p.polrelid),'')||':'||coalesce(pg_get_expr(p.polwithcheck,p.polrelid),'') FROM pg_policy p JOIN relations c ON c.oid=p.polrelid
  UNION ALL SELECT 'trigger:'||t.tgrelid::regclass||':'||t.tgenabled::text||':'||pg_get_triggerdef(t.oid)||':'||pg_get_functiondef(t.tgfoid)
   FROM pg_trigger t WHERE NOT t.tgisinternal AND (t.tgrelid IN(SELECT oid FROM relations) OR t.tgrelid='account_erasure_private.requests'::regclass)
 ) SELECT md5(coalesce(string_agg(value,',' ORDER BY value),'')) FROM parts
$$;

CREATE FUNCTION account_erasure_private.shot_domain_state(request uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE account text;
BEGIN
 SELECT owner_id INTO account FROM account_erasure_private.requests WHERE id=request;
 IF account IS NULL OR NOT EXISTS(SELECT 1 FROM account_erasure_private.shot_domains WHERE request_id=request)
 OR NOT EXISTS(SELECT 1 FROM account_erasure_private.shot_review WHERE fingerprint=account_erasure_private.shot_fingerprint())
 OR EXISTS(SELECT 1 FROM shots_private.purge_rechecks r LEFT JOIN account_erasure_private.shot_pending_owners b USING(shot_id) WHERE b.shot_id IS NULL)
 THEN RETURN 'review';END IF;
 IF EXISTS(SELECT 1 FROM shots_private.shots WHERE owner_id=account)
 OR EXISTS(SELECT 1 FROM account_erasure_private.shot_pending_owners WHERE actor_digest=md5(account))
 OR EXISTS(SELECT 1 FROM account_erasure_private.shot_targets t WHERE t.request_id=request
   AND (EXISTS(SELECT 1 FROM shots_private.shots WHERE id=t.shot_id)
     OR EXISTS(SELECT 1 FROM shots_private.purge_rechecks WHERE shot_id=t.shot_id)
     OR NOT EXISTS(SELECT 1 FROM shots_private.closed_requests WHERE shot_id=t.shot_id)))
 THEN RETURN 'pending';END IF;
 RETURN 'done';
END $$;

-- Keep current function OIDs, signatures, owner, ACL and all unrelated bytes.
-- Existing prepared function calls therefore cannot retain an old unguarded alias.
DO $patch$
DECLARE original text;needle text;addition text;
BEGIN
 original=pg_get_functiondef('account_erasure_private.inventory(text)'::regprocedure);
 needle=' return result;';
 addition=$insert$ IF EXISTS(SELECT 1 FROM account_erasure_private.requests r WHERE r.owner_id=account AND account_erasure_private.shot_domain_state(r.id)<>'done') THEN
  result=result||jsonb_build_array(jsonb_build_object('schema','shots_private','table','account_erasure_pending','matchingRows',1));
 END IF;
$insert$;
 IF position('shot_domain_state' IN original)>0 OR (length(original)-length(replace(original,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'current_inventory_required';END IF;
 EXECUTE replace(original,needle,addition||needle);

 original=pg_get_functiondef('account_erasure_private.active_ready()'::regprocedure);
 needle=$needle$ AND EXISTS(SELECT 1 FROM account_erasure_private.team_review WHERE fingerprint=account_erasure_private.team_fingerprint())$needle$;
 addition=$insert$
 AND EXISTS(SELECT 1 FROM account_erasure_private.shot_review WHERE fingerprint=account_erasure_private.shot_fingerprint())$insert$;
 IF position('shot_fingerprint' IN original)>0 OR (length(original)-length(replace(original,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'current_active_ready_required';END IF;
 EXECUTE replace(original,needle,needle||addition);

 original=pg_get_functiondef('public.account_erasure(text,text,uuid,jsonb)'::regprocedure);
 needle=$needle$ if p_action='prepare' then$needle$;
 addition=$insert$ if p_action='shots_status' then
  PERFORM account_erasure_private.team_assert_lease(r.id,(p_payload->>'token')::uuid);
  IF NOT EXISTS(SELECT 1 FROM account_erasure_private.shot_review WHERE fingerprint=account_erasure_private.shot_fingerprint()) THEN
   RETURN jsonb_build_object('requestId',r.id,'state','review');
  END IF;
  PERFORM account_erasure_private.shot_bind_request(r.id);
  RETURN jsonb_build_object('requestId',r.id,'state',account_erasure_private.shot_domain_state(r.id));
 end if;
 -- Also protect waiting requests and direct calls, including notice acknowledgement.
 if p_action in('prepare','cleanup','identity_prepare','identity_deleted','notice','notice_sent')
 AND account_erasure_private.shot_domain_state(r.id)<>'done' then
  raise exception 'shots_erasure_pending' using errcode='PT409';
 end if;
$insert$;
 IF position('account_restore_ack_required' IN original)=0 OR position('account_erasure_private.active_ready()' IN original)=0
 OR position('closure_required' IN original)=0 OR position('shots_status' IN original)>0
 OR (length(original)-length(replace(original,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'current_account_dispatcher_required';END IF;
 EXECUTE replace(original,needle,addition||needle);
END $patch$;

-- Only new functions: do not rewrite unrelated current grants/default privileges.
REVOKE ALL ON FUNCTION account_erasure_private.shot_monotone_update(jsonb,jsonb),
 account_erasure_private.shot_bind_request(uuid),account_erasure_private.shot_capture_request(),
 account_erasure_private.shot_capture_pending(),account_erasure_private.shot_finish_pending(),
 account_erasure_private.shot_fingerprint(),account_erasure_private.shot_domain_state(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
-- No review rows, runtime flags, deadlines, user data or restore bindings changed.
COMMIT;

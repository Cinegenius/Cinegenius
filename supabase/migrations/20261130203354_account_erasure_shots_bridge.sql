-- Candidate only. Requires reviewed Account + Team files + Shots archive v2.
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

-- Keep both existing exact Team receipt-scrub exceptions intact.
CREATE OR REPLACE FUNCTION account_erasure_private.write_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE account text;field text;
BEGIN
 IF tg_op='UPDATE' AND tg_table_schema='public' AND tg_table_name='workspace_team_file_operations'
 AND (account_erasure_private.team_receipt_scrub_allowed(to_jsonb(old),to_jsonb(new))
 OR workspace_team_file_purge_private.receipt_scrub_allowed(to_jsonb(old),to_jsonb(new))) THEN RETURN new;END IF;
 IF tg_op='UPDATE' AND tg_table_schema='shots_private' AND tg_table_name='shots'
 AND account_erasure_private.shot_monotone_update(to_jsonb(old),to_jsonb(new)) THEN RETURN new;END IF;
 FOREACH field IN ARRAY tg_argv LOOP
  account=to_jsonb(new)->>field;
  IF account IS NULL OR account='erased-team-actor' THEN CONTINUE;END IF;
  IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||account,0)) THEN RAISE EXCEPTION 'busy' USING ERRCODE='PT409';END IF;
  IF public.workspace_team_file_actor_blocked(account) THEN RAISE EXCEPTION 'erasure_pending' USING ERRCODE='PT409';END IF;
 END LOOP;
 RETURN new;
END $$;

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

CREATE FUNCTION account_erasure_private.shot_capture_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF NOT pg_try_advisory_xact_lock(hashtextextended('shots:'||new.owner_id,0)) THEN RAISE EXCEPTION 'busy' USING ERRCODE='PT409';END IF;
 INSERT INTO account_erasure_private.shot_domains VALUES(new.id);
 INSERT INTO account_erasure_private.shot_targets
 SELECT new.id,id FROM shots_private.shots WHERE owner_id=new.owner_id
 UNION SELECT new.id,shot_id FROM account_erasure_private.shot_pending_owners WHERE actor_digest=md5(new.owner_id);
 result=public.shots_v1('erase_owner',new.owner_id,'{}');
 IF result->>'status' IS DISTINCT FROM 'ok' THEN RAISE EXCEPTION 'shots_unavailable' USING ERRCODE='PT503';END IF;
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

CREATE FUNCTION account_erasure_private.shot_fingerprint() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS (
  SELECT 'function:'||p.oid::regprocedure||':'||pg_get_functiondef(p.oid) value FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='shots_private' OR n.nspname='account_erasure_private' AND (p.proname LIKE 'shot_%' OR p.proname IN('inventory','inventory_team_v1','account_erasure_team_v1'))
    OR n.nspname='public' AND p.proname IN('shots_v1','account_erasure')
  UNION ALL SELECT 'column:'||c.oid::regclass||':'||a.attname||':'||a.atttypid||':'||a.attnotnull
   FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
   WHERE c.relkind IN('r','p') AND (n.nspname='shots_private' OR n.nspname='account_erasure_private' AND c.relname LIKE 'shot_%')
  UNION ALL SELECT 'constraint:'||c.oid::regclass||':'||k.conname||':'||pg_get_constraintdef(k.oid)
   FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='shots_private' OR n.nspname='account_erasure_private' AND c.relname LIKE 'shot_%'
  UNION ALL SELECT 'trigger:'||t.tgrelid::regclass||':'||t.tgenabled::text||':'||pg_get_triggerdef(t.oid)||':'||pg_get_functiondef(t.tgfoid)
   FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE NOT t.tgisinternal AND (n.nspname='shots_private' OR n.nspname='account_erasure_private' AND c.relname='requests')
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

-- Add domain completion to every existing final inventory/identity/notice check.
ALTER FUNCTION account_erasure_private.inventory(text) RENAME TO inventory_team_v1;
CREATE FUNCTION account_erasure_private.inventory(account text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result jsonb;request uuid;
BEGIN
 result=account_erasure_private.inventory_team_v1(account);
 SELECT id INTO request FROM account_erasure_private.requests WHERE owner_id=account;
 IF request IS NOT NULL AND account_erasure_private.shot_domain_state(request)<>'done' THEN
  result=result||jsonb_build_array(jsonb_build_object('schema','shots_private','table','account_erasure_pending','matchingRows',1));
 END IF;
 RETURN result;
END $$;

-- The reviewed implementation and all its leases/policies stay authoritative.
ALTER FUNCTION public.account_erasure(text,text,uuid,jsonb) SET SCHEMA account_erasure_private;
ALTER FUNCTION account_erasure_private.account_erasure(text,text,uuid,jsonb) RENAME TO account_erasure_team_v1;
CREATE FUNCTION public.account_erasure(p_actor text,p_action text,p_id uuid DEFAULT NULL,p_payload jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
BEGIN
 IF p_action='shots_status' THEN
  IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{3,128}$' OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'invalid' USING ERRCODE='PT400';END IF;
  PERFORM account_erasure_private.team_assert_lease(p_id,(p_payload->>'token')::uuid);
  RETURN jsonb_build_object('requestId',p_id,'state',account_erasure_private.shot_domain_state(p_id));
 END IF;
 RETURN account_erasure_private.account_erasure_team_v1(p_actor,p_action,p_id,p_payload);
END $$;

-- Retain the already published own-credit deletion, without touching the shared
-- project or another person's credits/private responses. No new retention rule.
INSERT INTO account_erasure_private.delete_rules VALUES
 (21,'public','project_credit_responses','user_id'),(22,'public','project_credits','user_id');
DO $$ DECLARE credit_table text; BEGIN
 FOREACH credit_table IN ARRAY ARRAY['project_credit_responses','project_credits'] LOOP
  IF to_regclass('public.'||credit_table) IS NOT NULL THEN
   INSERT INTO account_erasure_private.guarded_tables VALUES('public',credit_table,ARRAY['user_id'])
    ON CONFLICT(schema_name,table_name) DO NOTHING;
   IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.'||credit_table) AND tgname='account_erasure_activity') THEN
    EXECUTE format('CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard(''user_id'')',credit_table);
   END IF;
  END IF;
 END LOOP;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA account_erasure_private FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION account_erasure_private.account_erasure_team_v1(text,text,uuid,jsonb),
 account_erasure_private.inventory_team_v1(text) FROM service_role;
REVOKE ALL ON FUNCTION public.account_erasure(text,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.account_erasure(text,text,uuid,jsonb) TO service_role;
-- Review rows and operational policies deliberately remain unapproved/disabled.
COMMIT;

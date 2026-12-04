-- Iteration only; no active policy, assumed provider duration or final receipt.
BEGIN;
CREATE TABLE account_erasure_private.active_runtime(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),enabled boolean NOT NULL DEFAULT false,
 evidence text,valid_until timestamptz,
 CHECK(NOT enabled OR length(evidence) BETWEEN 20 AND 1000 AND valid_until IS NOT NULL)
);
INSERT INTO account_erasure_private.active_runtime(singleton) VALUES(true);
ALTER TABLE account_erasure_private.active_runtime ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON account_erasure_private.active_runtime FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION account_erasure_private.active_ready() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM account_erasure_private.active_runtime WHERE singleton AND enabled AND length(evidence) BETWEEN 20 AND 1000 AND valid_until>clock_timestamp())
 AND EXISTS(SELECT 1 FROM account_erasure_private.schema_review WHERE fingerprint=account_erasure_private.fingerprint())
 AND EXISTS(SELECT 1 FROM account_erasure_private.team_review WHERE fingerprint=account_erasure_private.team_fingerprint())
$$;
CREATE FUNCTION account_erasure_private.closure_ready() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 -- greatest(NULL,n) is n in PostgreSQL; require EVERY period explicitly instead.
 SELECT EXISTS(SELECT 1 FROM account_erasure_private.policy WHERE singleton AND enabled AND valid_until>clock_timestamp()
  AND backup_days IS NOT NULL AND provider_days IS NOT NULL AND receipt_days IS NOT NULL AND length(evidence) BETWEEN 20 AND 1000)
$$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('public.account_erasure(text,text,uuid,jsonb)'::regprocedure);
 n:=replace(d,$old$if p_action='policy_read' then return to_jsonb(cfg);end if;$old$,$new$if p_action='policy_read' then return to_jsonb(cfg)||jsonb_build_object('active_cleanup_ready',account_erasure_private.active_ready());end if;$new$);
 IF n=d THEN RAISE EXCEPTION 'active_cleanup_status_dependency';END IF;d:=n;
 n:=replace(d,$old$if cfg.singleton is distinct from true or cfg.enabled is distinct from true or cfg.valid_until is null or cfg.valid_until<=clock_timestamp() then return jsonb_build_object('disabled',true);end if;$old$,$new$if NOT account_erasure_private.closure_ready() AND NOT account_erasure_private.active_ready() then return jsonb_build_object('disabled',true);end if;$new$);
 IF n=d THEN RAISE EXCEPTION 'active_cleanup_claim_dependency';END IF;d:=n;
 n:=replace(d,$old$if cfg.singleton is distinct from true or cfg.enabled is distinct from true or cfg.valid_until is null or cfg.valid_until<=clock_timestamp() then raise exception 'policy_required' using errcode='PT409';end if;$old$,$new$if NOT account_erasure_private.closure_ready() AND NOT account_erasure_private.active_ready() then raise exception 'policy_required' using errcode='PT409';end if;
 -- Unknown closure can never send the old active/complete promises or acknowledge
 -- either notice, including a stale notice claim that predates policy rollback.
 if p_action in('notice','notice_sent') AND NOT account_erasure_private.closure_ready() then
  if p_action='notice' then return jsonb_build_object('review','provider_review');end if;
  raise exception 'closure_required' using errcode='PT409';
 end if;$new$);
 IF n=d THEN RAISE EXCEPTION 'active_cleanup_action_dependency';END IF;EXECUTE n;
 d:=pg_get_functiondef('account_erasure_private.team_assert_lease(uuid,uuid)'::regprocedure);
 n:=replace(d,$old$cfg.singleton IS DISTINCT FROM true OR cfg.enabled IS DISTINCT FROM true OR cfg.valid_until IS NULL OR cfg.valid_until<=clock_timestamp() OR$old$,$new$(NOT account_erasure_private.closure_ready() AND NOT account_erasure_private.active_ready()) OR$new$);
 IF n=d THEN RAISE EXCEPTION 'active_cleanup_team_lease_dependency';END IF;EXECUTE n;
END $$;
-- Source, privileges and private runtime structure are part of the reviewed
-- operating identity. Editing a helper or granting it to a public role cannot
-- silently keep a previously approved worker lease valid.
ALTER FUNCTION account_erasure_private.fingerprint() RENAME TO fingerprint_before_active_cleanup;
CREATE FUNCTION account_erasure_private.fingerprint() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS(
 SELECT 'function:'||p.oid::regprocedure::text||':'||p.proowner||':'||pg_get_functiondef(p.oid)||':'||coalesce(p.proacl::text,'default') value FROM pg_proc p
 WHERE p.pronamespace='account_erasure_private'::regnamespace OR p.pronamespace='public'::regnamespace AND (p.proname IN('account_erasure','account_erasure_service_inventory') OR p.proname LIKE 'service\_%' ESCAPE '\' OR p.proname LIKE 'country\_admin\_%' ESCAPE '\')
 UNION ALL
 SELECT 'column:'||c.relname||':'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||c.relrowsecurity||':'||c.relforcerowsecurity||':'||coalesce(c.relacl::text,'default') FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE c.relnamespace='account_erasure_private'::regnamespace
 UNION ALL
 SELECT 'scope:'||schema_name||':'||table_name||':'||fields::text FROM account_erasure_private.guarded_tables
 UNION ALL
 SELECT 'rule:'||position||':'||schema_name||':'||table_name||':'||field FROM account_erasure_private.delete_rules UNION ALL
 SELECT 'constraint:'||c.relname||':'||pg_get_constraintdef(k.oid) FROM pg_class c JOIN pg_constraint k ON k.conrelid=c.oid WHERE c.relnamespace='account_erasure_private'::regnamespace
 )SELECT md5(account_erasure_private.fingerprint_before_active_cleanup()||coalesce(string_agg(value,',' ORDER BY value),'')) FROM parts
$$;
REVOKE ALL ON FUNCTION account_erasure_private.fingerprint(),account_erasure_private.fingerprint_before_active_cleanup() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION account_erasure_private.active_ready(),account_erasure_private.closure_ready() FROM PUBLIC,anon,authenticated,service_role;

-- Current service/country workspace is part of the account operating inventory.
-- Preserve shared business records; personal requester cases need review rather
-- than a blind cascade of another member's conversation or supplier mandate.
DO $$ DECLARE row record;args text;fields text[];BEGIN
 FOR row IN SELECT c.oid,c.relname FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind='r' AND (c.relname LIKE 'service\_%' ESCAPE '\' OR c.relname LIKE 'country\_admin\_%' ESCAPE '\') LOOP
  SELECT array_agg(a.attname::text ORDER BY a.attname),string_agg(quote_literal(a.attname),',' ORDER BY a.attname) INTO fields,args FROM pg_attribute a WHERE a.attrelid=row.oid AND a.attnum>0 AND NOT a.attisdropped AND a.atttypid IN('text'::regtype,'varchar'::regtype) AND a.attname IN('user_id','created_by','updated_by','requester_id','assigned_to','sender_id','actor');
  IF fields IS NOT NULL THEN
   INSERT INTO account_erasure_private.guarded_tables VALUES('public',row.relname,fields) ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields;
   EXECUTE format('DROP TRIGGER IF EXISTS account_erasure_activity ON public.%I',row.relname);
   EXECUTE format('CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard(%s)',row.relname,args);
  END IF;
 END LOOP;
END $$;
CREATE FUNCTION public.account_erasure_service_inventory(p_id uuid,p_token uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE owner text;present integer;
BEGIN
 PERFORM account_erasure_private.team_assert_lease(p_id,p_token);
 SELECT owner_id INTO STRICT owner FROM account_erasure_private.requests WHERE id=p_id FOR UPDATE;
 SELECT count(*) INTO present FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND relname IN('service_scopes','service_members','service_review_grants','service_profiles','service_vendors','service_listings','service_cases','service_inquiry_sends','service_chat','service_audit');
 IF present<>10 THEN RETURN jsonb_build_object('state','review','reason','schema_changed');END IF;
 DELETE FROM public.service_profiles WHERE user_id=owner;
 DELETE FROM public.service_members WHERE user_id=owner;
 DELETE FROM public.service_review_grants WHERE user_id=owner;
 UPDATE public.service_review_grants SET updated_by='deleted-account' WHERE updated_by=owner;
 UPDATE public.service_scopes SET created_by='deleted-account' WHERE created_by=owner;
 UPDATE public.service_vendors SET updated_by='deleted-account' WHERE updated_by=owner;
 UPDATE public.service_listings SET updated_by='deleted-account' WHERE updated_by=owner;
 UPDATE public.service_cases SET assigned_to=NULL,revision=revision+1,updated_at=clock_timestamp() WHERE assigned_to=owner AND requester_id<>owner;
 DELETE FROM public.service_inquiry_sends WHERE actor=owner;
 DELETE FROM public.service_chat WHERE sender_id=owner;
 UPDATE public.service_audit SET actor='deleted-account' WHERE actor=owner;
 UPDATE public.service_audit SET entity_id='deleted-account' WHERE entity_id=owner OR action='reviewGrant' AND right(entity_id,length(owner)+1)=':'||owner;
 IF EXISTS(SELECT 1 FROM public.service_cases WHERE requester_id=owner) THEN RETURN jsonb_build_object('state','review','reason','account_data_remaining');END IF;
 RETURN jsonb_build_object('state','done');
END $$;
REVOKE ALL ON FUNCTION public.account_erasure_service_inventory(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.account_erasure_service_inventory(uuid,uuid) TO service_role;
COMMIT;

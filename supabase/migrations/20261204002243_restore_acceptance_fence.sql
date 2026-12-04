-- Iteration only. External immutable intent = restore quarantine, NOT current
-- deletion or accepted job. Canonical acceptance still rechecks the full digest.
BEGIN;
CREATE TABLE workspace_team_file_purge_private.restore_acks(
 actor_hash text NOT NULL,request_key text NOT NULL,team_id uuid NOT NULL,session_hash text NOT NULL,
 payload_hash text NOT NULL,scope_digest text NOT NULL,PRIMARY KEY(actor_hash,request_key)
);
ALTER TABLE workspace_team_file_purge_private.restore_acks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON workspace_team_file_purge_private.restore_acks FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.workspace_team_file_restore_scope(p_actor text,p_session_hash text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE preview jsonb;s jsonb;scopes jsonb;kind text;team uuid:=(p->>'teamId')::uuid;proof text;prior jsonb;
BEGIN
 IF p->>'action' NOT IN('purge_file','purge_folder','purge_team') OR p->'confirmed' IS DISTINCT FROM 'true'::jsonb OR p->>'key' IS NULL OR p->>'key'!~'^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='restore_scope_confirmation';END IF;
 BEGIN
  prior:=public.workspace_team_file_purges_v1(p_actor,p_session_hash,'status',jsonb_build_object('teamId',team,'key',p->>'key'));
 EXCEPTION WHEN SQLSTATE 'PT404' THEN prior:=NULL;END;
 IF prior IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.restore_acks WHERE actor_hash=workspace_team_file_purge_private.actor_hash(p_actor) AND request_key=p->>'key' AND team_id=team AND session_hash=p_session_hash AND payload_hash=encode(sha256(convert_to(p::text,'UTF8')),'hex')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_replay_scope';END IF;
  RETURN jsonb_build_object('version',1,'kind','team_restore_scope','replay',true);
 END IF;
 kind:=substring(p->>'action' FROM 7);
 preview:=public.workspace_team_file_purges_v1(p_actor,p_session_hash,'preview',jsonb_build_object('teamId',team,'kind',kind,'id',p->'id'));
 IF p->>'digest' IS DISTINCT FROM preview#>>'{preview,digest}' OR p->>'teamRevision' IS DISTINCT FROM preview#>>'{preview,teamRevision}' OR p->>'filesRevision' IS DISTINCT FROM preview#>>'{preview,filesRevision}' OR p->>'revision' IS DISTINCT FROM preview#>>'{preview,revision}' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_scope_changed';END IF;
 -- The original preview holds the same canonical team lock for this transaction.
 s:=workspace_team_file_purge_private.snapshot(team,kind,(p->>'id')::uuid);
 SELECT coalesce(jsonb_agg(q.value ORDER BY q.value::text),'[]') INTO scopes FROM(
  SELECT jsonb_build_object('kind','file','teamID',team,'id',f.value::uuid) value FROM jsonb_array_elements_text(s->'fileIds') f
  UNION SELECT jsonb_build_object('kind','file','teamID',team,'id',(u->>'file_id')::uuid) FROM jsonb_array_elements(s->'uploads') u
  UNION SELECT jsonb_build_object('kind','folder','teamID',team,'id',f.value::uuid) FROM jsonb_array_elements_text(s->'folderIds') f
  UNION SELECT jsonb_build_object('kind','team','id',team) WHERE kind='team'
 )q;
 IF jsonb_array_length(scopes)<1 OR jsonb_array_length(scopes)>2000 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='restore_scope_limit';END IF;
 proof:=encode(sha256(convert_to(jsonb_build_object('actor',p_actor,'session',p_session_hash,'payload',p,'scopes',scopes)::text,'UTF8')),'hex');
 RETURN jsonb_build_object('version',1,'kind','team_restore_scope','replay',false,'scopeDigest',proof,'scopes',scopes);
END $$;
CREATE FUNCTION public.workspace_team_file_restore_ack(p_actor text,p_session_hash text,p jsonb,p_scope_digest text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE fresh jsonb;row workspace_team_file_purge_private.restore_acks;ph text:=encode(sha256(convert_to(p::text,'UTF8')),'hex');
BEGIN
 fresh:=public.workspace_team_file_restore_scope(p_actor,p_session_hash,p);
 IF fresh->>'replay'='true' THEN RETURN jsonb_build_object('acknowledged',true);END IF;
 IF fresh->>'scopeDigest' IS DISTINCT FROM p_scope_digest THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_scope_changed';END IF;
 INSERT INTO workspace_team_file_purge_private.restore_acks(actor_hash,request_key,team_id,session_hash,payload_hash,scope_digest)
 VALUES(workspace_team_file_purge_private.actor_hash(p_actor),p->>'key',(p->>'teamId')::uuid,p_session_hash,ph,p_scope_digest)
 ON CONFLICT DO NOTHING;
 SELECT * INTO row FROM workspace_team_file_purge_private.restore_acks WHERE actor_hash=workspace_team_file_purge_private.actor_hash(p_actor) AND request_key=p->>'key';
 IF row.team_id IS DISTINCT FROM (p->>'teamId')::uuid OR row.session_hash IS DISTINCT FROM p_session_hash OR row.payload_hash IS DISTINCT FROM ph OR row.scope_digest IS DISTINCT FROM p_scope_digest THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_key_reused';END IF;
 RETURN jsonb_build_object('acknowledged',true);
END $$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_purges_v1(text,text,text,jsonb)'::regprocedure);
 n:=replace(d,' INSERT INTO workspace_team_file_purge_private.requests(team_id,actor_hash,request_key,fingerprint,runtime_fingerprint,kind,object_id)',E' IF NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.restore_acks a WHERE a.actor_hash=ah AND a.request_key=p->>\'key\' AND a.team_id=team AND a.session_hash=p_session_hash AND a.payload_hash=encode(sha256(convert_to(p::text,\'UTF8\')),\'hex\')) THEN RAISE EXCEPTION USING ERRCODE=\'P0001\',MESSAGE=\'restore_ack_required\';END IF;\n INSERT INTO workspace_team_file_purge_private.requests(team_id,actor_hash,request_key,fingerprint,runtime_fingerprint,kind,object_id)');
 IF n=d THEN RAISE EXCEPTION 'restore_acceptance_dependency';END IF;EXECUTE n;
END $$;
CREATE FUNCTION public.workspace_team_file_restore_fingerprint() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT encode(sha256(convert_to((SELECT coalesce(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),',' ORDER BY p.proname),'') FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 'workspace_team_file_restore_%')||(SELECT c.relrowsecurity::text||coalesce(c.relacl::text,'default') FROM pg_class c WHERE c.oid='workspace_team_file_purge_private.restore_acks'::regclass),'UTF8')),'hex')
$$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('workspace_team_file_purge_private.fingerprint()'::regprocedure);
 n:=replace(d,'public.workspace_team_file_working_fingerprint()||','public.workspace_team_file_restore_fingerprint()||public.workspace_team_file_working_fingerprint()||');
 IF n=d THEN RAISE EXCEPTION 'restore_fingerprint_dependency';END IF;EXECUTE n;
END $$;
REVOKE ALL ON FUNCTION public.workspace_team_file_restore_scope(text,text,jsonb),public.workspace_team_file_restore_ack(text,text,jsonb,text),public.workspace_team_file_restore_fingerprint() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_file_restore_scope(text,text,jsonb),public.workspace_team_file_restore_ack(text,text,jsonb,text),public.workspace_team_file_restore_fingerprint() TO service_role;

CREATE TABLE workspace_team_file_purge_private.account_restore_acks(
 actor_hash text PRIMARY KEY,subject_hash text NOT NULL CHECK(subject_hash~'^[a-f0-9]{64}$')
);
ALTER TABLE workspace_team_file_purge_private.account_restore_acks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON workspace_team_file_purge_private.account_restore_acks FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.workspace_team_file_restore_account_ack(p_actor text,p_subject_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE old_hash text;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^[A-Za-z0-9_-]{3,128}$' OR p_subject_hash IS NULL OR p_subject_hash!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='account_restore_ack';END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||p_actor,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='account_restore_busy';END IF;
 INSERT INTO workspace_team_file_purge_private.account_restore_acks(actor_hash,subject_hash) VALUES(account_erasure_private.team_actor_hash(p_actor),p_subject_hash) ON CONFLICT DO NOTHING;
 SELECT subject_hash INTO old_hash FROM workspace_team_file_purge_private.account_restore_acks WHERE actor_hash=account_erasure_private.team_actor_hash(p_actor);
 IF old_hash IS DISTINCT FROM p_subject_hash THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='account_restore_identity_changed';END IF;
 RETURN jsonb_build_object('acknowledged',true);
END $$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('public.account_erasure(text,text,uuid,jsonb)'::regprocedure);
 n:=replace(d,$old$if p_action in('request','external_deleted') then$old$,$new$if p_action in('request','external_deleted') then
  if not exists(select 1 from workspace_team_file_purge_private.account_restore_acks where actor_hash=account_erasure_private.team_actor_hash(p_actor)) then raise exception 'account_restore_ack_required' using errcode='PT409';end if;$new$);
 IF n=d THEN RAISE EXCEPTION 'account_restore_acceptance_dependency';END IF;EXECUTE n;
END $$;
REVOKE ALL ON FUNCTION public.workspace_team_file_restore_account_ack(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_file_restore_account_ack(text,text) TO service_role;
COMMIT;

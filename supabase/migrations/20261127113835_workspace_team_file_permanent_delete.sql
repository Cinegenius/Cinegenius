-- Additive successor. Explicit purge only: legacy Trash/Restore remains rejected.
-- No policy approval, provider evidence or feature activation is installed here.
CREATE SCHEMA workspace_team_file_purge_private;
REVOKE ALL ON SCHEMA workspace_team_file_purge_private FROM PUBLIC,anon,authenticated;
CREATE TABLE workspace_team_file_purge_private.runtime(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),enabled boolean NOT NULL DEFAULT false,
 writer_since timestamptz,finish_grace_seconds integer CHECK(finish_grace_seconds BETWEEN 0 AND 86400),
 evidence text,reviewed_fingerprint text
);
INSERT INTO workspace_team_file_purge_private.runtime(singleton) VALUES(true);
CREATE TABLE workspace_team_file_purge_private.requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL,actor_hash text NOT NULL,
 request_key text NOT NULL,fingerprint text NOT NULL,runtime_fingerprint text NOT NULL,kind text NOT NULL CHECK(kind IN('file','folder')),
 object_id uuid NOT NULL,state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','running','review','completed')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),completed_at timestamptz,
 lease uuid,lease_until timestamptz,retry_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(actor_hash,request_key)
);
-- Minimal durable identities survive completion to prevent old operation replay/resurrection.
CREATE TABLE workspace_team_file_purge_private.scope(
 request_id uuid NOT NULL REFERENCES workspace_team_file_purge_private.requests(id),team_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN('file','folder','upload')),object_id uuid NOT NULL,
 PRIMARY KEY(team_id,kind,object_id)
);
CREATE TABLE workspace_team_file_purge_private.targets(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid NOT NULL REFERENCES workspace_team_file_purge_private.requests(id),
 bucket text NOT NULL CHECK(bucket IN('workspace-team-files','protected-media')),path text,
 path_hash text NOT NULL,charged_bytes bigint NOT NULL CHECK(charged_bytes>=0),ticket_until timestamptz NOT NULL,
 upload_id uuid,version_id uuid,legacy_copy_unknown boolean NOT NULL DEFAULT false,confirmed_at timestamptz,UNIQUE(request_id,bucket,path_hash)
);
CREATE INDEX workspace_team_purge_due ON workspace_team_file_purge_private.requests(retry_at,id) WHERE state<>'completed';
CREATE INDEX workspace_team_purge_targets ON workspace_team_file_purge_private.targets(request_id,id) WHERE confirmed_at IS NULL;
DO $$ DECLARE tab text;BEGIN
 FOREACH tab IN ARRAY ARRAY['runtime','requests','scope','targets'] LOOP
  EXECUTE format('ALTER TABLE workspace_team_file_purge_private.%I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('REVOKE ALL ON workspace_team_file_purge_private.%I FROM PUBLIC,anon,authenticated',tab);
 END LOOP;
END $$;
CREATE FUNCTION workspace_team_file_purge_private.actor_hash(actor text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$ SELECT encode(sha256(convert_to('team-file-purge-v1:'||actor,'UTF8')),'hex') $$;
CREATE FUNCTION workspace_team_file_purge_private.path_hash(path text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$ SELECT encode(sha256(convert_to(path,'UTF8')),'hex') $$;
CREATE FUNCTION workspace_team_file_purge_private.blocked(team uuid,kind text,id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope s WHERE s.team_id=$1 AND s.kind=$2 AND s.object_id=$3) $$;
CREATE FUNCTION workspace_team_file_purge_private.path_blocked(bucket text,path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.bucket=$1 AND t.path_hash=workspace_team_file_purge_private.path_hash($2)) $$;
-- Called after the current Team/member lock and before ANY old operation replay.
CREATE FUNCTION public.workspace_team_file_purge_guard(actor text,team uuid,action text,p jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE payload jsonb:=p;old_result jsonb;u public.workspace_team_file_uploads;k text;v text;
BEGIN
 IF action IN('trash_file','restore_file','trash_folder','restore_folder') OR action='list' AND coalesce((p->>'trash')::boolean,false) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_legacy_trash_rejected';END IF;
 SELECT o.result INTO old_result FROM public.workspace_team_file_operations o WHERE o.actor=$1 AND o.request_key=p->>'key';
 IF old_result IS NOT NULL THEN payload:=payload||jsonb_build_object('replayFileId',coalesce(old_result->>'fileId',old_result#>>'{file,id}'),'replayFolderId',old_result->>'folderId','replayUploadId',old_result->>'uploadId');END IF;
 FOR k,v IN SELECT key,value FROM jsonb_each_text(payload) LOOP
  IF v ~ '^[a-f0-9-]{36}$' AND (
   k IN('fileId','replayFileId') AND workspace_team_file_purge_private.blocked(team,'file',v::uuid)
   OR k IN('folderId','parentId','replayFolderId') AND workspace_team_file_purge_private.blocked(team,'folder',v::uuid)
   OR k IN('uploadId','replayUploadId') AND workspace_team_file_purge_private.blocked(team,'upload',v::uuid)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_purge_pending';END IF;
 END LOOP;
 IF p->>'uploadId' IS NOT NULL THEN
  SELECT * INTO u FROM public.workspace_team_file_uploads WHERE id=(p->>'uploadId')::uuid AND team_id=team;
  IF FOUND AND (workspace_team_file_purge_private.blocked(team,'file',u.file_id) OR workspace_team_file_purge_private.blocked(team,'folder',u.folder_id)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_purge_pending';END IF;
 END IF;
END $$;
-- Freeze only identities/metadata necessary to bind this explicit selection.
CREATE FUNCTION workspace_team_file_purge_private.snapshot(team uuid,kind text,id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fids uuid[];dirs uuid[];uids uuid[];names text;rev integer;result jsonb;
BEGIN
 IF kind='folder' THEN
  SELECT name,revision INTO names,rev FROM public.workspace_team_folders WHERE team_id=team AND workspace_team_folders.id=$3 AND public.workspace_team_folder_live(team,$3);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_folder_missing';END IF;
  WITH RECURSIVE d AS(SELECT $3 id UNION ALL SELECT f.id FROM public.workspace_team_folders f JOIN d ON f.parent_id=d.id WHERE f.team_id=team) SELECT array_agg(d.id ORDER BY d.id) INTO dirs FROM d;
  SELECT coalesce(array_agg(f.id ORDER BY f.id),'{}') INTO fids FROM public.workspace_team_files f WHERE f.team_id=team AND f.folder_id=ANY(dirs);
 ELSE
  SELECT name,revision INTO names,rev FROM public.workspace_team_files f WHERE f.team_id=team AND f.id=$3 AND f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_file_missing';END IF;
  dirs:='{}';fids:=ARRAY[$3];
 END IF;
 SELECT coalesce(array_agg(u.id ORDER BY u.id),'{}') INTO uids FROM public.workspace_team_file_uploads u WHERE u.team_id=team AND (u.file_id=ANY(fids) OR kind='folder' AND u.folder_id=ANY(dirs));
 IF cardinality(dirs)+cardinality(fids)+cardinality(uids)>2000 OR (SELECT count(*) FROM public.workspace_team_file_versions v WHERE v.file_id=ANY(fids) AND v.team_id=team)>2000 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='purge_selection_limit';END IF;
 SELECT jsonb_build_object('kind',kind,'id',$3,'name',names,'revision',rev,'folderIds',to_jsonb(dirs),'fileIds',to_jsonb(fids),'uploadIds',to_jsonb(uids),
 'folders',coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) FROM public.workspace_team_folders f WHERE f.team_id=team AND f.id=ANY(dirs)),'[]'),
 'files',coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) FROM public.workspace_team_files f WHERE f.team_id=team AND f.id=ANY(fids)),'[]'),
 'versions',coalesce((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.id) FROM public.workspace_team_file_versions v WHERE v.team_id=team AND v.file_id=ANY(fids)),'[]'),
 'uploads',coalesce((SELECT jsonb_agg(to_jsonb(u) ORDER BY u.id) FROM public.workspace_team_file_uploads u WHERE u.team_id=team AND u.id=ANY(uids)),'[]')) INTO result;
 RETURN result;
END $$;
CREATE FUNCTION workspace_team_file_purge_private.plan(s jsonb) RETURNS TABLE(bucket text,path text,bytes bigint,ticket_until timestamptz,upload_id uuid,version_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH candidates AS(
  SELECT v->>'storage_bucket' b,v->>'storage_path' p,(v->>'byte_size')::bigint n,'-infinity'::timestamptz until_at,(SELECT (u->>'id')::uuid FROM jsonb_array_elements(s->'uploads') u WHERE u->>'version_id'=v->>'id' LIMIT 1) u,(v->>'id')::uuid v FROM jsonb_array_elements(s->'versions') v
  UNION ALL
  SELECT 'workspace-team-files',u->>'storage_path',CASE WHEN u->>'committed_at' IS NOT NULL AND u->>'mime_type' NOT LIKE 'image/%' THEN (u->>'byte_size')::bigint ELSE 26214400::bigint END,(u->>'storage_until')::timestamptz,(u->>'id')::uuid,(u->>'version_id')::uuid FROM jsonb_array_elements(s->'uploads') u WHERE u->>'storage_cleaned_at' IS NULL
  UNION ALL
  SELECT 'protected-media',(u->>'owner_user_id')||'/'||replace(u->>'version_id','-','')||'.'||CASE WHEN u->>'mime_type'='image/jpeg' THEN 'jpg' ELSE substring(u->>'mime_type' FROM 7) END,CASE WHEN u->>'committed_at' IS NULL THEN 26214400::bigint ELSE (u->>'byte_size')::bigint END,(u->>'storage_until')::timestamptz,(u->>'id')::uuid,(u->>'version_id')::uuid FROM jsonb_array_elements(s->'uploads') u WHERE u->>'mime_type' LIKE 'image/%' AND u->>'storage_cleaned_at' IS NULL
 ) SELECT b,p,max(n),max(until_at),(array_agg(u) FILTER(WHERE u IS NOT NULL))[1],(array_agg(v) FILTER(WHERE v IS NOT NULL))[1] FROM candidates GROUP BY b,p
$$;
CREATE FUNCTION public.workspace_team_file_purges_v1(p_actor text,p_session_hash text,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;t public.workspace_teams;me public.workspace_team_members;space public.workspace_team_file_spaces;s jsonb;preview jsonb;digest text;kind text;selected_id uuid;r workspace_team_file_purge_private.requests;fp text;target record;ah text;
BEGIN
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='purge_account';END IF;
 IF p_action NOT IN('preview','purge_file','purge_folder','status') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_action';END IF;
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_account_blocked';END IF;
 team:=(p->>'teamId')::uuid;ah:=workspace_team_file_purge_private.actor_hash(p_actor);
 SELECT * INTO t FROM public.workspace_teams WHERE workspace_teams.id=team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_team';END IF;
 SELECT * INTO me FROM public.workspace_team_members WHERE team_id=team AND user_id=p_actor AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_team';END IF;
 SELECT * INTO space FROM public.workspace_team_file_spaces WHERE team_id=team FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_space';END IF;
 IF p_action='status' THEN
  IF (p->>'id' IS NULL)=(p->>'key' IS NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_status_id';END IF;
  SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE team_id=team AND (p->>'id' IS NOT NULL AND requests.id=(p->>'id')::uuid OR p->>'key' IS NOT NULL AND actor_hash=ah AND request_key=p->>'key');
  IF NOT FOUND OR r.actor_hash<>ah AND me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_status';END IF;
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'purge',jsonb_build_object('id',r.id,'state',r.state));
 END IF;
 kind:=CASE WHEN p_action='preview' THEN p->>'kind' WHEN p_action='purge_file' THEN 'file' ELSE 'folder' END;selected_id:=(p->>'id')::uuid;
 IF kind NOT IN('file','folder') OR selected_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_scope';END IF;
 IF kind='folder' AND me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='purge_admin';END IF;
 IF p_action<>'preview' THEN
  IF p->'confirmed' IS DISTINCT FROM 'true'::jsonb OR p->>'key' IS NULL OR p->>'key' !~ '^[A-Za-z0-9_-]{8,128}$' OR p->>'digest' IS NULL OR p->>'digest' !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_confirmation';END IF;
  -- A new session must use GET by key; a replay cannot recreate the selection.
  fp:=encode(sha256(convert_to(jsonb_build_object('action',p_action,'payload',p,'session',p_session_hash)::text,'UTF8')),'hex');
  SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE actor_hash=ah AND request_key=p->>'key';
  IF FOUND THEN
   IF r.team_id<>team OR r.fingerprint<>fp OR r.kind<>kind OR r.object_id<>selected_id THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_key_reused';END IF;
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'purge',jsonb_build_object('id',r.id,'state',r.state));
  END IF;
 END IF;
 IF workspace_team_file_purge_private.blocked(team,kind,selected_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_pending';END IF;
 IF kind='file' AND me.role<>'admin' AND NOT EXISTS(SELECT 1 FROM public.workspace_team_files f WHERE f.team_id=team AND f.id=selected_id AND f.uploaded_by=p_actor) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='purge_owner';END IF;
 s:=workspace_team_file_purge_private.snapshot(team,kind,selected_id);
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(s->'versions') v WHERE CASE WHEN v->>'storage_bucket'='workspace-team-files' THEN NOT EXISTS(SELECT 1 FROM public.workspace_team_file_uploads u WHERE u.team_id=team AND u.version_id=(v->>'id')::uuid AND u.storage_path=v->>'storage_path' AND u.storage_path=team::text||'/'||u.id::text||'/original') ELSE v->>'storage_path' IS DISTINCT FROM (v->>'uploaded_by')||'/'||replace(v->>'id','-','')||'.'||CASE WHEN v->>'mime_type'='image/jpeg' THEN 'jpg' ELSE substring(v->>'mime_type' FROM 7) END END) OR EXISTS(SELECT 1 FROM jsonb_array_elements(s->'uploads') u WHERE u->>'storage_path' IS DISTINCT FROM team::text||'/'||(u->>'id')||'/original') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_path_scope';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(s->'folderIds') x WHERE workspace_team_file_purge_private.blocked(team,'folder',x::uuid)) OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(s->'fileIds') x WHERE workspace_team_file_purge_private.blocked(team,'file',x::uuid)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_overlap';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_object('account',p_actor,'session',p_session_hash,'team',team,'teamRevision',t.revision,'filesRevision',space.revision,'snapshot',s)::text,'UTF8')),'hex');
 preview:=jsonb_build_object('kind',kind,'id',selected_id,'name',s->>'name','teamRevision',t.revision,'filesRevision',space.revision,'revision',s->'revision','digest',digest,'files',jsonb_array_length(s->'files'),'folders',jsonb_array_length(s->'folders'),'versions',jsonb_array_length(s->'versions'),'bytes',(SELECT coalesce(sum(bytes),0) FROM workspace_team_file_purge_private.plan(s)));
 IF p_action='preview' THEN RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'preview',preview);END IF;
 IF p->>'digest' IS DISTINCT FROM digest OR (p->>'teamRevision')::integer IS DISTINCT FROM t.revision OR (p->>'filesRevision')::integer IS DISTINCT FROM space.revision OR (p->>'revision')::integer IS DISTINCT FROM (s->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_changed';END IF;
 IF NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.runtime c WHERE c.singleton AND c.enabled AND c.writer_since IS NOT NULL AND c.finish_grace_seconds IS NOT NULL AND length(c.evidence)>=20 AND c.reviewed_fingerprint=workspace_team_file_purge_private.fingerprint()) THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='purge_review_required';END IF;
 INSERT INTO workspace_team_file_purge_private.requests(team_id,actor_hash,request_key,fingerprint,runtime_fingerprint,kind,object_id) VALUES(team,ah,p->>'key',fp,(SELECT md5(jsonb_build_object('writer',c.writer_since,'grace',c.finish_grace_seconds,'evidence',c.evidence)::text) FROM workspace_team_file_purge_private.runtime c WHERE c.singleton),kind,selected_id) RETURNING * INTO r;
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT r.id,team,'folder',x::uuid FROM jsonb_array_elements_text(s->'folderIds') x;
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT r.id,team,'file',x::uuid FROM jsonb_array_elements_text(s->'fileIds') x;
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT r.id,team,'upload',x::uuid FROM jsonb_array_elements_text(s->'uploadIds') x;
 -- Include reserved-but-not-yet-published logical identities in the barrier too.
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT DISTINCT r.id,team,'file',(u->>'file_id')::uuid FROM jsonb_array_elements(s->'uploads') u ON CONFLICT DO NOTHING;
 FOR target IN SELECT * FROM workspace_team_file_purge_private.plan(s) ORDER BY bucket,path LOOP
  IF NOT pg_try_advisory_xact_lock(hashtextextended('team-file-purge-path:'||target.bucket||':'||target.path,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_writer_busy';END IF;
  -- A shared/corrupt path never authorizes deleting an unrelated file/media parent.
  IF EXISTS(SELECT 1 FROM public.workspace_team_file_versions v WHERE v.storage_bucket=target.bucket AND v.storage_path=target.path AND NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id)) OR target.bucket='protected-media' AND EXISTS(SELECT 1 FROM public.media_assets a WHERE a.storage_path=target.path AND a.source_type IS NOT NULL AND (a.source_type<>'workspace_team_file' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s->'versions') v WHERE v->>'id'=a.source_id AND v->>'storage_path'=a.storage_path))) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_parent_changed';END IF;
  INSERT INTO workspace_team_file_purge_private.targets(request_id,bucket,path,path_hash,charged_bytes,ticket_until,upload_id,version_id,legacy_copy_unknown) VALUES(r.id,target.bucket,target.path,workspace_team_file_purge_private.path_hash(target.path),target.bytes,target.ticket_until,target.upload_id,target.version_id,EXISTS(SELECT 1 FROM public.workspace_team_file_uploads u CROSS JOIN workspace_team_file_purge_private.runtime c WHERE c.singleton AND u.id=target.upload_id AND u.mime_type LIKE 'image/%' AND u.created_at<c.writer_since));
 END LOOP;
 UPDATE public.workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;
 RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'purge',jsonb_build_object('id',r.id,'state',r.state));
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_scope_or_key_conflict';
END $$;
-- Database admission is a fence, never evidence that external object bytes vanished.
CREATE FUNCTION workspace_team_file_purge_private.storage_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF workspace_team_file_purge_private.path_blocked(NEW.bucket_id,NEW.name) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_storage_blocked';END IF;RETURN NEW;
END $$;
CREATE TRIGGER workspace_team_file_purge_storage BEFORE INSERT OR UPDATE ON storage.objects FOR EACH ROW EXECUTE FUNCTION workspace_team_file_purge_private.storage_guard();
CREATE FUNCTION workspace_team_file_purge_private.copy_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT pg_try_advisory_xact_lock(hashtextextended('team-file-purge-path:protected-media:'||NEW.path,0)) OR workspace_team_file_purge_private.path_blocked('protected-media',NEW.path) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_copy_blocked';END IF;RETURN NEW;
END $$;
CREATE TRIGGER workspace_team_file_purge_copy BEFORE INSERT ON account_erasure_private.team_copy_attempts FOR EACH ROW EXECUTE FUNCTION workspace_team_file_purge_private.copy_guard();
CREATE FUNCTION workspace_team_file_purge_private.fingerprint() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS(
 SELECT 'function:'||p.oid::regprocedure::text||':'||coalesce(p.proacl::text,'default')||':'||pg_get_functiondef(p.oid) value FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='workspace_team_file_purge_private' OR n.nspname='account_erasure_private' AND p.proname='write_guard' OR n.nspname='public' AND p.proname IN('workspace_team_file_purges_v1','workspace_team_file_purge_worker','workspace_team_file_purge_guard','workspace_team_files_v1','workspace_team_file_media_write_begin','workspace_team_file_media_write_end','workspace_teams_v1')
 UNION ALL SELECT 'column:'||n.nspname||':'||c.relname||':'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||coalesce(a.attacl::text,'default')||':'||c.relrowsecurity||':'||coalesce(c.relacl::text,'default') FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname='workspace_team_file_purge_private'
 UNION ALL SELECT 'constraint:'||c.relname||':'||pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='workspace_team_file_purge_private'
 UNION ALL SELECT 'trigger:'||t.tgname||':'||t.tgenabled::text||':'||pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname IN('workspace_team_file_purge_storage','workspace_team_file_purge_copy')
 UNION ALL SELECT 'schema:'||coalesce(nspacl::text,'default') FROM pg_namespace WHERE nspname='workspace_team_file_purge_private'
 UNION ALL SELECT 'policy:'||pol.polname||':'||pol.polcmd::text||':'||pol.polroles::text||':'||coalesce(pg_get_expr(pol.polqual,pol.polrelid),'')||':'||coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'') FROM pg_policy pol JOIN pg_class c ON c.oid=pol.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='workspace_team_file_purge_private'
 ) SELECT encode(sha256(convert_to(coalesce(string_agg(value,',' ORDER BY value),''),'UTF8')),'hex') FROM parts
$$;

-- Known receipt identities only. An outside file ID wins over a coincident old
-- folder reference, so a moved/sibling file's metadata cannot be scrubbed.
CREATE FUNCTION workspace_team_file_purge_private.receipt_in_scope(request uuid,result jsonb) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE value text;seen boolean:=false;
BEGIN
 IF jsonb_typeof(result) IS DISTINCT FROM 'object' THEN RETURN false;END IF;
 FOR value IN SELECT x FROM unnest(ARRAY[result->>'fileId',result#>>'{file,id}']) x WHERE x IS NOT NULL LOOP
  IF value !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope q WHERE q.request_id=request AND q.kind='file' AND q.object_id=value::uuid) THEN RETURN false;END IF;seen:=true;
 END LOOP;
 IF seen THEN RETURN true;END IF;
 value:=result->>'uploadId';
 IF value IS NOT NULL THEN IF value !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RETURN false;END IF;RETURN EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope q WHERE q.request_id=request AND q.kind='upload' AND q.object_id=value::uuid);END IF;
 value:=coalesce(result->>'committedVersionId',result->>'versionId',result#>>'{file,versionId}');
 IF value IS NOT NULL THEN IF value !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RETURN false;END IF;RETURN EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=request AND t.version_id=value::uuid);END IF;
 value:=result->>'folderId';
 IF value IS NULL OR value !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RETURN false;END IF;RETURN EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope q WHERE q.request_id=request AND q.kind='folder' AND q.object_id=value::uuid);
END $$;
CREATE FUNCTION workspace_team_file_purge_private.receipt_scrub_allowed(old_row jsonb,new_row jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE request_text text;token_text text;r workspace_team_file_purge_private.requests;
BEGIN
 IF new_row-'result' IS DISTINCT FROM old_row-'result' OR new_row->'result' IS DISTINCT FROM '{"invalidated":true}'::jsonb THEN RETURN false;END IF;
 request_text:=current_setting('cg.team_file_purge_id',true);token_text:=current_setting('cg.team_file_purge_token',true);
 IF coalesce(request_text,'') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR coalesce(token_text,'') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RETURN false;END IF;
 SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE id=request_text::uuid;
 IF NOT FOUND OR r.state<>'running' OR r.lease IS NULL OR r.lease<>token_text::uuid OR r.lease_until IS NULL OR r.lease_until<=clock_timestamp() OR old_row->>'team_id' IS DISTINCT FROM r.team_id::text OR NOT workspace_team_file_purge_private.receipt_in_scope(r.id,old_row->'result') THEN RETURN false;END IF;
 IF NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.runtime c WHERE c.singleton AND c.enabled AND c.reviewed_fingerprint=workspace_team_file_purge_private.fingerprint() AND r.runtime_fingerprint=md5(jsonb_build_object('writer',c.writer_since,'grace',c.finish_grace_seconds,'evidence',c.evidence)::text)) OR EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND (t.confirmed_at IS NULL OR EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id=t.bucket AND o.name=t.path))) THEN RETURN false;END IF;
 RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION workspace_team_file_purge_private.receipt_in_scope(uuid,jsonb),workspace_team_file_purge_private.receipt_scrub_allowed(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION workspace_team_file_purge_private.receipt_in_scope(uuid,jsonb),workspace_team_file_purge_private.receipt_scrub_allowed(jsonb,jsonb) TO service_role;

-- Service only; immutable target rows and current lease are authoritative. No member
-- route may forward worker actions. Accepted jobs do not consult the product UI flag.
CREATE FUNCTION public.workspace_team_file_purge_worker(p_action text,p_id uuid DEFAULT NULL,p_token uuid DEFAULT NULL,p jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE r workspace_team_file_purge_private.requests;cfg workspace_team_file_purge_private.runtime;target workspace_team_file_purge_private.targets;team uuid;payload jsonb;removed integer;folder uuid;limit_at integer;
BEGIN
 IF p_action NOT IN('claim','next','confirm','finish','defer') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_worker_action';END IF;
 SELECT * INTO cfg FROM workspace_team_file_purge_private.runtime WHERE singleton;
 IF cfg.enabled IS DISTINCT FROM true OR cfg.writer_since IS NULL OR cfg.finish_grace_seconds IS NULL OR coalesce(length(cfg.evidence),0)<20 OR cfg.reviewed_fingerprint IS DISTINCT FROM workspace_team_file_purge_private.fingerprint() THEN RETURN jsonb_build_object('state','review');END IF;
 IF p_action='claim' THEN
  SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE state<>'completed' AND retry_at<=clock_timestamp() AND (lease IS NULL OR lease_until<clock_timestamp()) AND (p_id IS NULL OR id=p_id) ORDER BY created_at,id LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('state','idle');END IF;
 ELSE SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE id=p_id;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_worker_missing';END IF;END IF;
 team:=r.team_id;
 -- Team then request: same order as membership, file writes and confirmation.
 PERFORM 1 FROM public.workspace_teams WHERE id=team FOR UPDATE NOWAIT;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE id=r.id FOR UPDATE NOWAIT;
 IF p_action='claim' THEN
  IF r.state='completed' OR r.retry_at>clock_timestamp() OR r.lease IS NOT NULL AND r.lease_until>=clock_timestamp() THEN RETURN jsonb_build_object('state','busy','id',r.id,'teamId',r.team_id);END IF;
  UPDATE workspace_team_file_purge_private.requests SET state='running',lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '2 minutes' WHERE id=r.id RETURNING * INTO r;
  RETURN jsonb_build_object('state','claimed','id',r.id,'teamId',r.team_id,'token',r.lease);
 END IF;
 IF p_token IS NULL OR r.lease IS NULL OR r.lease IS DISTINCT FROM p_token OR r.lease_until IS NULL OR r.lease_until<=clock_timestamp() OR r.state<>'running' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_worker_lease';END IF;
 IF p_action='defer' THEN
  UPDATE workspace_team_file_purge_private.requests SET state=CASE WHEN p->>'review'='true' THEN 'review' ELSE 'pending' END,lease=NULL,lease_until=NULL,retry_at=clock_timestamp()+interval '15 minutes' WHERE id=r.id;
  RETURN jsonb_build_object('state','deferred','id',r.id,'teamId',r.team_id);
 END IF;
 IF r.runtime_fingerprint IS DISTINCT FROM md5(jsonb_build_object('writer',cfg.writer_since,'grace',cfg.finish_grace_seconds,'evidence',cfg.evidence)::text) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 IF EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND (t.legacy_copy_unknown OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts a WHERE a.upload_id=t.upload_id AND a.state IN('writing','unknown')))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 IF p_action='next' THEN
  IF EXISTS(SELECT 1 FROM public.media_assets a JOIN workspace_team_file_purge_private.targets t ON t.request_id=r.id AND t.bucket='protected-media' AND t.path=a.storage_path WHERE a.source_type IS NOT NULL AND (a.source_type<>'workspace_team_file' OR NOT EXISTS(SELECT 1 FROM public.workspace_team_file_versions v JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id WHERE v.id::text=a.source_id AND v.storage_path=a.storage_path))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
  -- No finite wait can establish completion for an unknown/legacy image writer.
  IF EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND (t.legacy_copy_unknown OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts a WHERE a.upload_id=t.upload_id AND a.state IN('writing','unknown')))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
  IF EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND t.confirmed_at IS NULL AND t.ticket_until+make_interval(secs=>cfg.finish_grace_seconds)>clock_timestamp()) THEN RETURN jsonb_build_object('state','waiting','id',r.id,'teamId',r.team_id);END IF;
  limit_at:=coalesce((p->>'limit')::integer,10);IF limit_at NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_worker_limit';END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'bucket',a.bucket,'path',a.path) ORDER BY a.id),'[]') INTO payload FROM(SELECT * FROM workspace_team_file_purge_private.targets WHERE request_id=r.id AND confirmed_at IS NULL ORDER BY id LIMIT limit_at)a;
  RETURN jsonb_build_object('state',CASE WHEN jsonb_array_length(payload)=0 THEN 'ready' ELSE 'targets' END,'targets',payload,'id',r.id,'teamId',r.team_id);
 END IF;
 IF p_action='confirm' THEN
  SELECT * INTO target FROM workspace_team_file_purge_private.targets WHERE targets.id=(p->>'targetId')::uuid AND request_id=r.id FOR UPDATE;
  IF NOT FOUND OR target.path IS DISTINCT FROM p->>'path' OR target.bucket IS DISTINCT FROM p->>'bucket' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_target';END IF;
  IF target.ticket_until+make_interval(secs=>cfg.finish_grace_seconds)>clock_timestamp() OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts a WHERE a.upload_id=target.upload_id AND a.state IN('writing','unknown')) OR EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id=target.bucket AND o.name=target.path) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_not_absent';END IF;
  -- The server calls this only after Storage.remove + Storage.exists(false).
  UPDATE workspace_team_file_purge_private.targets SET confirmed_at=coalesce(confirmed_at,clock_timestamp()) WHERE id=target.id;
  RETURN jsonb_build_object('confirmed',true,'id',r.id,'teamId',r.team_id);
 END IF;
 IF EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND (t.confirmed_at IS NULL OR EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id=t.bucket AND o.name=t.path))) THEN RETURN jsonb_build_object('state','waiting','id',r.id,'teamId',r.team_id);END IF;
 IF EXISTS(SELECT 1 FROM public.workspace_team_file_versions v JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id WHERE NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND t.bucket=v.storage_bucket AND t.path=v.storage_path AND t.confirmed_at IS NOT NULL)) OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts a JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='upload' AND q.object_id=a.upload_id WHERE a.state IN('writing','unknown')) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 -- Recheck selected subtree against untracked descendants before metadata removal.
 IF EXISTS(SELECT 1 FROM public.workspace_team_folders f JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='folder' AND q.object_id=f.parent_id WHERE NOT workspace_team_file_purge_private.blocked(team,'folder',f.id)) OR EXISTS(SELECT 1 FROM public.workspace_team_files f JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='folder' AND q.object_id=f.folder_id WHERE NOT workspace_team_file_purge_private.blocked(team,'file',f.id)) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 -- Never detach an image which acquired an unrelated parent.
 IF EXISTS(SELECT 1 FROM public.media_assets a JOIN workspace_team_file_purge_private.targets t ON t.request_id=r.id AND t.bucket='protected-media' AND t.path=a.storage_path WHERE a.source_type IS NOT NULL AND (a.source_type<>'workspace_team_file' OR NOT EXISTS(SELECT 1 FROM public.workspace_team_file_versions v JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id WHERE v.id::text=a.source_id AND v.storage_path=a.storage_path))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 -- Only result metadata of exact selected receipts is scrubbed, under this live
 -- job/lease and only after every provider target was confirmed absent. Keep the
 -- opaque ledger key/fingerprint and permanent scope IDs for deduplication.
 PERFORM set_config('cg.team_file_purge_id',r.id::text,true);PERFORM set_config('cg.team_file_purge_token',p_token::text,true);
 UPDATE public.workspace_team_file_operations o SET result='{"invalidated":true}'::jsonb WHERE (o.actor,o.request_key) IN(
  SELECT x.actor,x.request_key FROM public.workspace_team_file_operations x WHERE x.team_id=team AND x.result IS DISTINCT FROM '{"invalidated":true}'::jsonb AND workspace_team_file_purge_private.receipt_in_scope(r.id,x.result) ORDER BY x.actor,x.request_key LIMIT 100);
 GET DIAGNOSTICS removed=ROW_COUNT;
 IF removed>0 THEN RETURN jsonb_build_object('state','waiting','id',r.id,'teamId',r.team_id);END IF;
 DELETE FROM public.media_assets a USING workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND t.bucket='protected-media' AND t.path=a.storage_path;
 DELETE FROM public.workspace_team_file_versions v USING workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id;
 DELETE FROM account_erasure_private.team_copy_attempts a USING workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='upload' AND q.object_id=a.upload_id;
 DELETE FROM public.workspace_team_file_uploads u USING workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='upload' AND q.object_id=u.id AND q.team_id=u.team_id;
 DELETE FROM public.workspace_team_files f USING workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='file' AND q.object_id=f.id AND q.team_id=f.team_id;
 LOOP
  DELETE FROM public.workspace_team_folders f WHERE f.team_id=team AND EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='folder' AND q.object_id=f.id) AND NOT EXISTS(SELECT 1 FROM public.workspace_team_folders c WHERE c.parent_id=f.id AND c.team_id=team);
  GET DIAGNOSTICS removed=ROW_COUNT;EXIT WHEN removed=0;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.workspace_team_folders f JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='folder' AND q.object_id=f.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_folder_remaining';END IF;
 UPDATE public.workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;
 UPDATE workspace_team_file_purge_private.targets SET path=NULL WHERE request_id=r.id;
 UPDATE workspace_team_file_purge_private.requests SET state='completed',completed_at=clock_timestamp(),lease=NULL,lease_until=NULL WHERE id=r.id;
 RETURN jsonb_build_object('state','completed','id',r.id,'teamId',r.team_id);
EXCEPTION WHEN lock_not_available THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_worker_busy';
END $$;
-- Service-only execution, including helper functions. Never grant anon/authenticated.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA workspace_team_file_purge_private FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.workspace_team_file_purge_guard(text,uuid,text,jsonb),public.workspace_team_file_purges_v1(text,text,text,jsonb),public.workspace_team_file_purge_worker(text,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_file_purge_guard(text,uuid,text,jsonb),public.workspace_team_file_purges_v1(text,text,text,jsonb),public.workspace_team_file_purge_worker(text,uuid,uuid,jsonb) TO service_role;
GRANT USAGE ON SCHEMA workspace_team_file_purge_private TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA workspace_team_file_purge_private TO service_role;

-- Pinned existing Account-aware v1, changed only at guard/list-filter anchors.
CREATE OR REPLACE FUNCTION public.workspace_team_files_v1(p_actor text,p_session_hash text,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;me workspace_team_members;t workspace_teams;space workspace_team_file_spaces;
 folder workspace_team_folders;target workspace_team_folders;item workspace_team_files;upload workspace_team_file_uploads;
 op workspace_team_file_operations;key text;fp bytea;output jsonb;file_id uuid;selected_folder uuid;new_id uuid;cursor_id uuid;parent uuid;
 v_name text;extension text;mime text;expected_mime text;now_at timestamptz:=clock_timestamp();mutating boolean;
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_files_account';END IF;
 IF p_action NOT IN ('list','read_file','create_folder','rename_folder','move_folder','trash_folder','restore_folder','rename_file','move_file','trash_file','restore_file','reserve','inspect_upload','upload_ticket','register_ticket','commit_upload') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
 IF p_action='reserve' AND NOT pg_try_advisory_xact_lock(hashtextextended('workspace-team-file-uploader:'||p_actor,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_busy';END IF;
 team:=(p->>'teamId')::uuid;
 -- Use the same team-row lock as membership removal. No reserve/replay/commit can bypass revocation.
 SELECT * INTO t FROM workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_unavailable';END IF;
 SELECT * INTO me FROM workspace_team_members WHERE team_id=team AND user_id=p_actor AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_unavailable';END IF;
 PERFORM public.workspace_team_file_purge_guard(p_actor,team,p_action,p);
 SELECT * INTO space FROM workspace_team_file_spaces WHERE team_id=team FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='team_files_unavailable';END IF;
 mutating:=p_action NOT IN ('list','read_file','inspect_upload','upload_ticket','register_ticket');
 IF mutating THEN
  key:=p->>'key';IF key IS NULL OR key !~ '^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
  fp:=sha256(convert_to(jsonb_build_object('action',p_action,'payload',p,'session',p_session_hash)::text,'UTF8'));
  SELECT * INTO op FROM workspace_team_file_operations WHERE actor=p_actor AND request_key=key;
  IF FOUND THEN
   IF op.team_id<>team OR op.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_key_reused';END IF;
   IF op.result->>'invalidated'='true' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
   RETURN op.result;
  END IF;
  IF p_action NOT IN ('commit_upload') AND (p->>'teamRevision')::integer IS DISTINCT FROM t.revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
 END IF;
 IF p_action='list' THEN
  selected_folder:=(p->>'folderId')::uuid;cursor_id:=(p->>'cursor')::uuid;
  IF selected_folder IS NOT NULL AND NOT public.workspace_team_folder_live(team,selected_folder) AND NOT (me.role='admin' AND coalesce((p->>'trash')::boolean,false)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
  SELECT jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'teamRevision',t.revision,'filesRevision',space.revision,'role',me.role,
   'folders',coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id,'teamId',f.team_id,'parentId',f.parent_id,'systemKey',f.system_key,'name',f.name,'usesSystemLabel',f.system_key IS NOT NULL AND NOT f.name_overridden,'revision',f.revision,'createdBy',f.created_by,'trashedAt',f.trashed_at,'live',public.workspace_team_folder_live(team,f.id)) ORDER BY f.system_key NULLS LAST,lower(f.name),f.id) FROM workspace_team_folders f WHERE f.team_id=team AND NOT workspace_team_file_purge_private.blocked(team,'folder',f.id)),'[]'::jsonb),
   'files',coalesce((SELECT jsonb_agg(public.workspace_team_file_json(f.id) ORDER BY f.id) FROM (SELECT f.id FROM workspace_team_files f WHERE f.team_id=team AND NOT workspace_team_file_purge_private.blocked(team,'file',f.id) AND f.head_version IS NOT NULL AND (selected_folder IS NULL OR f.folder_id=selected_folder) AND (cursor_id IS NULL OR f.id>cursor_id)
      AND CASE WHEN coalesce((p->>'trash')::boolean,false) THEN (f.trashed_at IS NOT NULL OR NOT public.workspace_team_folder_live(team,f.folder_id)) AND (me.role='admin' OR f.uploaded_by=p_actor)
      ELSE f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id) END ORDER BY f.id LIMIT 101) f),'[]'::jsonb)) INTO output;
  IF jsonb_array_length(output->'files')>100 THEN output:=jsonb_set(output,'{nextCursor}',output->'files'->99->'id');output:=jsonb_set(output,'{files}',(output->'files')-100);ELSE output:=output||jsonb_build_object('nextCursor',NULL);END IF;
  RETURN output;
 END IF;
 IF p_action='read_file' THEN
  SELECT * INTO item FROM workspace_team_files WHERE id=(p->>'fileId')::uuid AND team_id=team AND trashed_at IS NULL AND head_version IS NOT NULL;
  IF NOT FOUND OR NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'file',public.workspace_team_file_json(item.id),'object',(SELECT jsonb_build_object('bucket',storage_bucket,'path',storage_path) FROM workspace_team_file_versions WHERE id=item.head_version));
 END IF;
 IF p_action IN ('inspect_upload','upload_ticket','register_ticket','commit_upload') THEN
  SELECT * INTO upload FROM workspace_team_file_uploads WHERE id=(p->>'uploadId')::uuid AND team_id=team AND owner_user_id=p_actor AND session_hash=p_session_hash FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_upload';END IF;
  IF upload.committed_at IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM workspace_team_files f WHERE f.id=upload.file_id AND f.team_id=team AND f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'state','committed','uploadId',upload.id,'committedVersionId',upload.version_id,'file',public.workspace_team_file_json(upload.file_id));
  END IF;
  IF now_at>upload.commit_until THEN RAISE EXCEPTION USING ERRCODE='PT410',MESSAGE='team_files_expired';END IF;
  SELECT * INTO folder FROM workspace_team_folders WHERE id=upload.folder_id AND team_id=team;
  IF NOT FOUND OR folder.revision<>upload.folder_revision OR NOT public.workspace_team_folder_live(team,folder.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_folder_changed';END IF;
  IF upload.file_revision>0 THEN
   SELECT * INTO item FROM workspace_team_files WHERE id=upload.file_id AND team_id=team FOR UPDATE;
   IF NOT FOUND OR item.revision<>upload.file_revision OR item.trashed_at IS NOT NULL OR item.folder_id<>upload.folder_id OR (me.role<>'admin' AND item.uploaded_by<>p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  END IF;
  IF p_action='register_ticket' THEN
   upload.storage_until:=greatest(upload.storage_until,clock_timestamp()+interval '2 hours 5 minutes');
   UPDATE workspace_team_file_uploads SET storage_until=upload.storage_until WHERE id=upload.id;
  END IF;
  IF p_action<>'commit_upload' THEN RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'state','pending','uploadId',upload.id,'fileId',upload.file_id,'versionId',upload.version_id,'folderId',upload.folder_id,'name',upload.name,'mime',upload.mime_type,'size',upload.byte_size,'sha256',upload.content_sha256,'path',upload.storage_path,'commitUntil',upload.commit_until,'storageUntil',upload.storage_until);END IF;
  IF p->>'verifiedSha256' IS DISTINCT FROM upload.content_sha256 OR (p->>'verifiedSize')::integer IS DISTINCT FROM upload.byte_size OR p->>'verifiedMime' IS DISTINCT FROM upload.mime_type THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_unverified';END IF;
  IF upload.mime_type LIKE 'image/%' AND NOT public.workspace_team_file_copy_confirmed(upload.id,p->>'path',upload.content_sha256) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_unconfirmed';END IF;
  extension:=lower(substring(upload.name from '\.([^.]+)$'));
  IF upload.mime_type LIKE 'image/%' THEN
   IF p->>'bucket'<>'protected-media' OR p->>'path' IS DISTINCT FROM (p_actor||'/'||replace(upload.version_id::text,'-','')||'.'||CASE WHEN extension='jpeg' THEN 'jpg' ELSE extension END) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_path';END IF;
   PERFORM 1 FROM media_assets WHERE storage_path=p->>'path' AND owner_user_id=p_actor AND content_sha256=upload.content_sha256 AND (source_type IS NULL OR source_type='workspace_team_file' AND source_id=upload.version_id::text) FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_media';END IF;
  ELSIF p->>'bucket'<>'workspace-team-files' OR p->>'path' IS DISTINCT FROM upload.storage_path THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_path';END IF;
  IF upload.file_revision=0 THEN
   INSERT INTO workspace_team_files(id,team_id,folder_id,name,uploaded_by) VALUES(upload.file_id,team,upload.folder_id,upload.name,p_actor);
  END IF;
  INSERT INTO workspace_team_file_versions(id,team_id,file_id,uploaded_by,storage_bucket,storage_path,mime_type,byte_size,content_sha256) VALUES(upload.version_id,team,upload.file_id,p_actor,p->>'bucket',p->>'path',upload.mime_type,upload.byte_size,upload.content_sha256);
  UPDATE workspace_team_files SET head_version=upload.version_id,revision=CASE WHEN upload.file_revision=0 THEN 1 ELSE revision+1 END,updated_at=now_at WHERE id=upload.file_id;
  IF upload.mime_type LIKE 'image/%' THEN
   UPDATE media_assets SET source_type='workspace_team_file',source_id=upload.version_id::text WHERE storage_path=p->>'path' AND source_type IS NULL;
   IF NOT EXISTS(SELECT 1 FROM media_assets WHERE storage_path=p->>'path' AND owner_user_id=p_actor AND content_sha256=upload.content_sha256 AND source_type='workspace_team_file' AND source_id=upload.version_id::text) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_media_parent_changed';END IF;
  END IF;
  UPDATE workspace_team_file_uploads SET committed_at=now_at WHERE id=upload.id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;
  output:=jsonb_build_object('state','committed','uploadId',upload.id,'committedVersionId',upload.version_id,'file',public.workspace_team_file_json(upload.file_id));
 ELSIF p_action='reserve' THEN
  v_name:=p->>'name';mime:=p->>'mime';extension:=lower(substring(v_name from '\.([^.]+)$'));
  expected_mime:=CASE extension WHEN 'pdf' THEN 'application/pdf' WHEN 'jpg' THEN 'image/jpeg' WHEN 'jpeg' THEN 'image/jpeg' WHEN 'png' THEN 'image/png' WHEN 'webp' THEN 'image/webp' WHEN 'txt' THEN 'text/plain' WHEN 'csv' THEN 'text/csv' WHEN 'docx' THEN 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' WHEN 'xlsx' THEN 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' END;
  IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR expected_mime IS NULL OR mime IS DISTINCT FROM expected_mime OR p->>'sha256' IS NULL OR p->>'sha256' !~ '^[a-f0-9]{64}$' OR (p->>'size')::bigint NOT BETWEEN 1 AND 26214400 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
  SELECT * INTO folder FROM workspace_team_folders WHERE id=(p->>'folderId')::uuid AND team_id=team;
  IF NOT FOUND OR folder.revision IS DISTINCT FROM (p->>'folderRevision')::integer OR NOT public.workspace_team_folder_live(team,folder.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_folder_changed';END IF;
  file_id:=(p->>'fileId')::uuid;
  IF file_id IS NOT NULL THEN
   SELECT * INTO item FROM workspace_team_files WHERE id=file_id AND team_id=team AND trashed_at IS NULL FOR UPDATE;
   IF NOT FOUND OR (me.role<>'admin' AND item.uploaded_by<>p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
   IF item.revision IS DISTINCT FROM (p->>'fileRevision')::integer OR item.folder_id<>folder.id OR item.name<>v_name THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  ELSE
   IF (p->>'fileRevision')::integer IS DISTINCT FROM 0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
   file_id:=gen_random_uuid();
  END IF;
  IF (SELECT count(*) FROM workspace_team_files WHERE team_id=team)>=5000 OR (SELECT count(*) FROM workspace_team_file_uploads WHERE team_id=team AND storage_cleaned_at IS NULL AND committed_at IS NULL)>=50
   OR (SELECT count(*) FROM workspace_team_file_uploads WHERE owner_user_id=p_actor AND storage_cleaned_at IS NULL AND committed_at IS NULL)>=10
   OR coalesce((SELECT sum(byte_size) FROM workspace_team_file_versions WHERE team_id=team),0)+coalesce((SELECT sum(CASE WHEN mime_type LIKE 'image/%' AND committed_at IS NULL THEN 52428800 ELSE 26214400 END) FROM workspace_team_file_uploads WHERE team_id=team AND storage_cleaned_at IS NULL AND (committed_at IS NULL OR mime_type LIKE 'image/%')),0)+public.workspace_team_file_erasure_charge(team)+(CASE WHEN mime LIKE 'image/%' THEN 52428800 ELSE 26214400 END)>1073741824 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_quota';END IF;
  new_id:=gen_random_uuid();
  INSERT INTO workspace_team_file_uploads(id,team_id,folder_id,file_id,owner_user_id,session_hash,request_key,fingerprint,name,mime_type,byte_size,content_sha256,folder_revision,file_revision,storage_path,commit_until,storage_until)
   VALUES(new_id,team,folder.id,file_id,p_actor,p_session_hash,key,fp,v_name,mime,(p->>'size')::integer,p->>'sha256',folder.revision,(p->>'fileRevision')::integer,team::text||'/'||new_id::text||'/original',now_at+interval '15 minutes',now_at+interval '2 hours 15 minutes');
  output:=jsonb_build_object('state','reserved','uploadId',new_id);
 ELSIF p_action='create_folder' THEN
  parent:=(p->>'parentId')::uuid;v_name:=p->>'name';
  IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR v_name IN ('.','..') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
  IF parent IS NOT NULL AND NOT public.workspace_team_folder_live(team,parent) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
  IF (SELECT count(*) FROM workspace_team_folders WHERE team_id=team)>=200 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_limit';END IF;
  IF parent IS NOT NULL AND (WITH RECURSIVE a AS(SELECT id,parent_id,1 depth FROM workspace_team_folders WHERE id=parent AND team_id=team UNION ALL SELECT f.id,f.parent_id,a.depth+1 FROM workspace_team_folders f JOIN a ON f.id=a.parent_id AND f.team_id=team) SELECT max(depth) FROM a)>=12 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_depth';END IF;
  INSERT INTO workspace_team_folders(team_id,parent_id,name,created_by) VALUES(team,parent,v_name,p_actor) RETURNING id INTO new_id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;output:=jsonb_build_object('folderId',new_id);
 ELSIF p_action IN ('rename_folder','move_folder','trash_folder','restore_folder') THEN
  IF me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_files_admin';END IF;
  SELECT * INTO folder FROM workspace_team_folders WHERE id=(p->>'folderId')::uuid AND team_id=team FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
  IF folder.revision IS DISTINCT FROM (p->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  IF p_action='restore_folder' THEN
   IF folder.parent_id IS NOT NULL AND NOT public.workspace_team_folder_live(team,folder.parent_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_parent_trashed';END IF;
   UPDATE workspace_team_folders SET trashed_at=NULL WHERE id=folder.id;
  ELSE
   IF NOT public.workspace_team_folder_live(team,folder.id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
   IF p_action='rename_folder' THEN
    v_name:=p->>'name';IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR v_name IN ('.','..') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
    UPDATE workspace_team_folders SET name=v_name,name_overridden=true WHERE id=folder.id;
   ELSIF p_action='trash_folder' THEN UPDATE workspace_team_folders SET trashed_at=now_at WHERE id=folder.id;
   ELSE
    parent:=(p->>'parentId')::uuid;
    IF folder.system_key IS NOT NULL OR parent=folder.id OR parent IS NOT NULL AND NOT public.workspace_team_folder_live(team,parent) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_destination';END IF;
    IF parent IS NOT NULL AND (WITH RECURSIVE d AS(SELECT id FROM workspace_team_folders WHERE id=folder.id UNION ALL SELECT f.id FROM workspace_team_folders f JOIN d ON f.parent_id=d.id WHERE f.team_id=team) SELECT EXISTS(SELECT 1 FROM d WHERE id=parent)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_cycle';END IF;
    IF (WITH RECURSIVE a AS(SELECT id,parent_id,1 depth FROM workspace_team_folders WHERE id=parent AND team_id=team UNION ALL SELECT f.id,f.parent_id,a.depth+1 FROM workspace_team_folders f JOIN a ON f.id=a.parent_id AND f.team_id=team),d AS(SELECT id,1 depth FROM workspace_team_folders WHERE id=folder.id UNION ALL SELECT f.id,d.depth+1 FROM workspace_team_folders f JOIN d ON f.parent_id=d.id WHERE f.team_id=team) SELECT coalesce((SELECT max(depth) FROM a),0)+(SELECT max(depth) FROM d))>12 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_depth';END IF;
    UPDATE workspace_team_folders SET parent_id=parent WHERE id=folder.id;
   END IF;
  END IF;
  UPDATE workspace_team_folders SET revision=revision+1,updated_at=now_at WHERE id=folder.id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;output:=jsonb_build_object('folderId',folder.id);
 ELSE
  SELECT * INTO item FROM workspace_team_files WHERE id=(p->>'fileId')::uuid AND team_id=team FOR UPDATE;
  IF NOT FOUND OR (me.role<>'admin' AND item.uploaded_by<>p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
  IF item.revision IS DISTINCT FROM (p->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  IF p_action='restore_file' THEN
   IF NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_folder';END IF;
   UPDATE workspace_team_files SET trashed_at=NULL WHERE id=item.id;
  ELSE
   IF item.trashed_at IS NOT NULL OR NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
   IF p_action='trash_file' THEN UPDATE workspace_team_files SET trashed_at=now_at WHERE id=item.id;
   ELSIF p_action='move_file' THEN
    IF NOT public.workspace_team_folder_live(team,(p->>'folderId')::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
    UPDATE workspace_team_files SET folder_id=(p->>'folderId')::uuid WHERE id=item.id;
   ELSE
    v_name:=p->>'name';IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR v_name IN ('.','..') OR lower(substring(v_name from '\.([^.]+)$')) IS DISTINCT FROM lower(substring(item.name from '\.([^.]+)$')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
    UPDATE workspace_team_files SET name=v_name WHERE id=item.id;
   END IF;
  END IF;
  UPDATE workspace_team_files SET revision=revision+1,updated_at=now_at WHERE id=item.id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;output:=jsonb_build_object('file',public.workspace_team_file_json(item.id));
 END IF;
 output:=output||jsonb_build_object('version',1,'accountId',p_actor,'teamId',team);
 INSERT INTO workspace_team_file_operations(actor,request_key,team_id,fingerprint,result) VALUES(p_actor,key,team,fp,output);
 RETURN output;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_name_or_key_conflict';
END $$;

-- Permanent path admission survives upload-row deletion; preserve existing Account rules.
CREATE OR REPLACE FUNCTION public.workspace_team_file_media_write_begin(p_path text,p_sha256 text,p_mime text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE owner text;u public.workspace_team_file_uploads;attempt uuid;
BEGIN
 IF workspace_team_file_purge_private.path_blocked('protected-media',p_path) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_copy_blocked';END IF;
 owner:=(regexp_match(p_path,'^(?:(?:profile-media/avatars|profile-media|avatars)/)?([A-Za-z0-9_-]{1,128})/[a-f0-9]{32}\.(jpg|png|webp)$'))[1];
 IF owner IS NULL THEN RETURN jsonb_build_object('team',false);END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||owner,0)) OR public.workspace_team_file_actor_blocked(owner) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 SELECT * INTO u FROM public.workspace_team_file_uploads WHERE owner_user_id=owner AND mime_type LIKE 'image/%' AND owner_user_id||'/'||replace(version_id::text,'-','')||'.'||CASE WHEN mime_type='image/jpeg' THEN 'jpg' ELSE substring(mime_type FROM 7) END=p_path FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('team',false);END IF;
 IF p_sha256 IS DISTINCT FROM u.content_sha256 OR p_mime IS DISTINCT FROM u.mime_type THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_content_changed';END IF;
 IF u.committed_at IS NOT NULL OR u.commit_until<clock_timestamp() OR u.storage_cleaned_at IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_closed';END IF;
 IF EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts WHERE upload_id=u.id AND state IN('writing','unknown')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_unknown';END IF;
 INSERT INTO account_erasure_private.team_copy_attempts(upload_id,path,owner_id,content_sha256) VALUES(u.id,p_path,owner,u.content_sha256) RETURNING id INTO attempt;
 RETURN jsonb_build_object('team',true,'attemptId',attempt,'uploadId',u.id,'path',p_path);
END $$;

-- Narrow active-purge receipt-scrub exception; uploader Account policy unchanged.
create or replace function account_erasure_private.write_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare account text; field text;
begin
 if tg_op='UPDATE' and tg_table_schema='public' and tg_table_name='workspace_team_file_operations' and (account_erasure_private.team_receipt_scrub_allowed(to_jsonb(old),to_jsonb(new)) or workspace_team_file_purge_private.receipt_scrub_allowed(to_jsonb(old),to_jsonb(new))) then return new;end if;
 foreach field in array tg_argv loop
  account=to_jsonb(new)->>field;
  if account is null or account='erased-team-actor' then continue; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||account,0)) then raise exception 'busy' using errcode='PT409'; end if;
  if public.workspace_team_file_actor_blocked(account) then
   raise exception 'erasure_pending' using errcode='PT409';
  end if;
 end loop;
 return new;
end $$;


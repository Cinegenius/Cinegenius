-- Explicit whole-team deletion candidate. No activation or provider/retention approval.
BEGIN;
ALTER TABLE workspace_team_file_purge_private.requests DROP CONSTRAINT requests_kind_check;
ALTER TABLE workspace_team_file_purge_private.requests ADD CHECK(kind IN('file','folder','team'));
ALTER TABLE workspace_team_file_purge_private.scope DROP CONSTRAINT scope_kind_check;
ALTER TABLE workspace_team_file_purge_private.scope ADD CHECK(kind IN('file','folder','upload','team','conversation'));
ALTER TABLE workspace_team_file_purge_private.targets DROP CONSTRAINT targets_bucket_check;
ALTER TABLE workspace_team_file_purge_private.targets ADD CHECK(bucket IN('workspace-team-files','protected-media','message-documents'));
ALTER TABLE workspace_team_file_purge_private.runtime ADD COLUMN team_delete_enabled boolean NOT NULL DEFAULT false, ADD COLUMN chat_writer_since timestamptz;
CREATE TABLE workspace_team_file_purge_private.chat_writes(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), team_id uuid NOT NULL, conversation_id uuid NOT NULL,
 attachment_id uuid NOT NULL, owner_id text NOT NULL, bucket text NOT NULL CHECK(bucket IN('protected-media','message-documents')),
 path text NOT NULL, mime text NOT NULL, bytes integer NOT NULL CHECK(bytes BETWEEN 1 AND 4194304), sha text NOT NULL,
 state text NOT NULL DEFAULT 'writing' CHECK(state IN('writing','stored','unknown')),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(bucket,path)
);
CREATE TABLE workspace_team_file_purge_private.upload_dispositions(
 actor_hash text NOT NULL,team_id uuid NOT NULL,key_hash text NOT NULL,upload_id uuid NOT NULL,
 request_id uuid NOT NULL REFERENCES workspace_team_file_purge_private.requests(id),PRIMARY KEY(actor_hash,team_id,key_hash)
);
ALTER TABLE workspace_team_file_purge_private.chat_writes ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_team_file_purge_private.upload_dispositions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON workspace_team_file_purge_private.chat_writes,workspace_team_file_purge_private.upload_dispositions FROM PUBLIC,anon,authenticated;


CREATE OR REPLACE FUNCTION workspace_team_file_purge_private.snapshot(team uuid,kind text,id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE fids uuid[];dirs uuid[];uids uuid[];names text;rev integer;result jsonb;
BEGIN
 IF kind='team' THEN
  SELECT name,revision INTO names,rev FROM public.workspace_teams WHERE workspace_teams.id=team AND archived_at IS NULL;
  IF NOT FOUND OR id<>team THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_team_missing';END IF;
  SELECT coalesce(array_agg(f.id ORDER BY f.id),'{}') INTO dirs FROM public.workspace_team_folders f WHERE f.team_id=team;
  SELECT coalesce(array_agg(f.id ORDER BY f.id),'{}') INTO fids FROM public.workspace_team_files f WHERE f.team_id=team;
 ELSIF kind='folder' THEN
  SELECT name,revision INTO names,rev FROM public.workspace_team_folders WHERE team_id=team AND workspace_team_folders.id=$3 AND public.workspace_team_folder_live(team,$3);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_folder_missing';END IF;
  WITH RECURSIVE d AS(SELECT $3 id UNION ALL SELECT f.id FROM public.workspace_team_folders f JOIN d ON f.parent_id=d.id WHERE f.team_id=team) SELECT array_agg(d.id ORDER BY d.id) INTO dirs FROM d;
  SELECT coalesce(array_agg(f.id ORDER BY f.id),'{}') INTO fids FROM public.workspace_team_files f WHERE f.team_id=team AND f.folder_id=ANY(dirs);
 ELSE
  SELECT name,revision INTO names,rev FROM public.workspace_team_files f WHERE f.team_id=team AND f.id=$3 AND f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_file_missing';END IF;
  dirs:='{}';fids:=ARRAY[$3];
 END IF;
 SELECT coalesce(array_agg(u.id ORDER BY u.id),'{}') INTO uids FROM public.workspace_team_file_uploads u WHERE u.team_id=team AND (kind='team' OR u.file_id=ANY(fids) OR kind='folder' AND u.folder_id=ANY(dirs));
 IF cardinality(dirs)+cardinality(fids)+cardinality(uids)>2000 OR (SELECT count(*) FROM public.workspace_team_file_versions v WHERE v.file_id=ANY(fids) AND v.team_id=team)>2000 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='purge_selection_limit';END IF;
 SELECT jsonb_build_object('kind',kind,'id',$3,'name',names,'revision',rev,'folderIds',to_jsonb(dirs),'fileIds',to_jsonb(fids),'uploadIds',to_jsonb(uids),
 'folders',coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) FROM public.workspace_team_folders f WHERE f.team_id=team AND f.id=ANY(dirs)),'[]'),
 'files',coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.id) FROM public.workspace_team_files f WHERE f.team_id=team AND f.id=ANY(fids)),'[]'),
 'versions',coalesce((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.id) FROM public.workspace_team_file_versions v WHERE v.team_id=team AND v.file_id=ANY(fids)),'[]'),
 'uploads',coalesce((SELECT jsonb_agg(to_jsonb(u) ORDER BY u.id) FROM public.workspace_team_file_uploads u WHERE u.team_id=team AND u.id=ANY(uids)),'[]')) INTO result;
 IF kind='team' THEN
  -- Archived channels and writer receipts grow independently of visible content.
  -- Bound both before any row-lock loop, JSON aggregation or target expansion.
  IF (SELECT count(*) FROM (SELECT 1 FROM public.conversations c WHERE c.workspace_team_id=team LIMIT 2001) bounded)>2000
   OR (SELECT count(*) FROM (SELECT 1 FROM workspace_team_file_purge_private.chat_writes w WHERE w.team_id=team LIMIT 2001) bounded)>2000 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='purge_selection_limit';END IF;
  IF EXISTS(SELECT 1 FROM public.workspace_team_channels ch JOIN public.conversations c ON c.id=ch.conversation_id WHERE (ch.team_id=team OR c.workspace_team_id=team) AND ch.team_id IS DISTINCT FROM c.workspace_team_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_channel_scope';END IF;
  -- Lock every channel before freezing messages/attachments; no silent truncation.
  PERFORM 1 FROM public.conversations c WHERE c.workspace_team_id=team ORDER BY c.id FOR UPDATE;
  IF (SELECT count(*) FROM public.messages m JOIN public.conversations c ON c.id=m.conversation_id WHERE c.workspace_team_id=team)>2000
   OR (SELECT count(*) FROM public.message_attachments a WHERE a.destination_key IN(SELECT 'conversation:'||c.id::text FROM public.conversations c WHERE c.workspace_team_id=team))>2000 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='purge_selection_limit';END IF;
  result:=result||jsonb_build_object(
   'conversations',coalesce((SELECT jsonb_agg(c.id ORDER BY c.id) FROM public.conversations c WHERE c.workspace_team_id=team),'[]'),
   'messages',coalesce((SELECT jsonb_agg(m.id ORDER BY m.id) FROM public.messages m JOIN public.conversations c ON c.id=m.conversation_id WHERE c.workspace_team_id=team),'[]'),
   'attachments',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM public.message_attachments a WHERE a.destination_key IN(SELECT 'conversation:'||c.id::text FROM public.conversations c WHERE c.workspace_team_id=team)),'[]'),
   'chatWrites',coalesce((SELECT jsonb_agg(to_jsonb(w) ORDER BY w.id) FROM workspace_team_file_purge_private.chat_writes w WHERE w.team_id=team),'[]'));
 END IF;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION workspace_team_file_purge_private.plan(s jsonb) RETURNS TABLE(bucket text,path text,bytes bigint,ticket_until timestamptz,upload_id uuid,version_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH candidates AS(
  SELECT v->>'storage_bucket' b,v->>'storage_path' p,(v->>'byte_size')::bigint n,'-infinity'::timestamptz until_at,(SELECT (u->>'id')::uuid FROM jsonb_array_elements(s->'uploads') u WHERE u->>'version_id'=v->>'id' LIMIT 1) u,(v->>'id')::uuid v FROM jsonb_array_elements(s->'versions') v
  UNION ALL
  SELECT 'workspace-team-files',u->>'storage_path',CASE WHEN u->>'committed_at' IS NOT NULL AND u->>'mime_type' NOT LIKE 'image/%' THEN (u->>'byte_size')::bigint ELSE 26214400::bigint END,(u->>'storage_until')::timestamptz,(u->>'id')::uuid,(u->>'version_id')::uuid FROM jsonb_array_elements(s->'uploads') u WHERE u->>'storage_cleaned_at' IS NULL
  UNION ALL
  SELECT 'protected-media',(u->>'owner_user_id')||'/'||replace(u->>'version_id','-','')||'.'||CASE WHEN u->>'mime_type'='image/jpeg' THEN 'jpg' ELSE substring(u->>'mime_type' FROM 7) END,CASE WHEN u->>'committed_at' IS NULL THEN 26214400::bigint ELSE (u->>'byte_size')::bigint END,(u->>'storage_until')::timestamptz,(u->>'id')::uuid,(u->>'version_id')::uuid FROM jsonb_array_elements(s->'uploads') u WHERE u->>'mime_type' LIKE 'image/%' AND u->>'storage_cleaned_at' IS NULL
 UNION ALL
  SELECT CASE WHEN a->>'mime_type' LIKE 'image/%' THEN 'protected-media' ELSE 'message-documents' END,a->>'storage_path',(a->>'byte_size')::bigint,'-infinity'::timestamptz,NULL::uuid,NULL::uuid FROM jsonb_array_elements(coalesce(s->'attachments','[]')) a
  UNION ALL
  SELECT w->>'bucket',w->>'path',(w->>'bytes')::bigint,'-infinity'::timestamptz,NULL::uuid,NULL::uuid FROM jsonb_array_elements(coalesce(s->'chatWrites','[]')) w
 ) SELECT b,p,max(n),max(until_at),(array_agg(u) FILTER(WHERE u IS NOT NULL))[1],(array_agg(v) FILTER(WHERE v IS NOT NULL))[1] FROM candidates GROUP BY b,p
$$;

CREATE OR REPLACE FUNCTION public.workspace_team_file_purges_v1(p_actor text,p_session_hash text,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;t public.workspace_teams;me public.workspace_team_members;space public.workspace_team_file_spaces;s jsonb;preview jsonb;digest text;kind text;selected_id uuid;r workspace_team_file_purge_private.requests;fp text;target record;ah text;
BEGIN
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='purge_account';END IF;
 IF p_action NOT IN('preview','purge_file','purge_folder','purge_team','status') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_action';END IF;
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_account_blocked';END IF;
 team:=(p->>'teamId')::uuid;ah:=workspace_team_file_purge_private.actor_hash(p_actor);
 -- A closed team's initiator may read only their own durable deletion receipt.
 -- No team name, members, paths or file metadata survive this public response.
 IF p_action='status' THEN
  IF (p->>'id' IS NULL)=(p->>'key' IS NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_status_id';END IF;
  SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE team_id=team AND requests.kind='team' AND actor_hash=ah AND
   (p->>'id' IS NOT NULL AND requests.id=(p->>'id')::uuid OR p->>'key' IS NOT NULL AND request_key=p->>'key');
  IF FOUND THEN RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'purge',jsonb_build_object('id',r.id,'state',r.state));END IF;
 END IF;
 SELECT * INTO t FROM public.workspace_teams WHERE workspace_teams.id=team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_team';END IF;
 SELECT * INTO me FROM public.workspace_team_members WHERE team_id=team AND user_id=p_actor AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_team';END IF;
 IF (p_action='purge_team' OR p_action='preview' AND p->>'kind'='team') AND me.role='admin' THEN INSERT INTO public.workspace_team_file_spaces(team_id) VALUES(team) ON CONFLICT DO NOTHING;END IF;
 SELECT * INTO space FROM public.workspace_team_file_spaces WHERE team_id=team FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_space';END IF;
 IF p_action='status' THEN
  IF (p->>'id' IS NULL)=(p->>'key' IS NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_status_id';END IF;
  SELECT * INTO r FROM workspace_team_file_purge_private.requests WHERE team_id=team AND (p->>'id' IS NOT NULL AND requests.id=(p->>'id')::uuid OR p->>'key' IS NOT NULL AND actor_hash=ah AND request_key=p->>'key');
  IF NOT FOUND OR r.actor_hash<>ah AND me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='purge_status';END IF;
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'purge',jsonb_build_object('id',r.id,'state',r.state));
 END IF;
 kind:=CASE WHEN p_action='preview' THEN p->>'kind' WHEN p_action='purge_file' THEN 'file' WHEN p_action='purge_team' THEN 'team' ELSE 'folder' END;selected_id:=(p->>'id')::uuid;
 IF kind NOT IN('file','folder','team') OR selected_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='purge_scope';END IF;
 IF kind IN('folder','team') AND me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='purge_admin';END IF;
 IF kind='team' AND (selected_id<>team OR NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.runtime WHERE singleton AND team_delete_enabled AND chat_writer_since IS NOT NULL)) THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='purge_team_review_required';END IF;
 IF kind='team' AND EXISTS(SELECT 1 FROM workspace_team_file_purge_private.requests WHERE team_id=team AND state<>'completed') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_overlap';END IF;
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
 IF kind='team' AND (EXISTS(SELECT 1 FROM jsonb_array_elements(s->'attachments') a WHERE a->>'storage_path' IS DISTINCT FROM (a->>'owner_user_id')||'/'||replace(a->>'id','-','')||'.'||CASE a->>'mime_type' WHEN 'image/jpeg' THEN 'jpg' WHEN 'image/png' THEN 'png' WHEN 'image/webp' THEN 'webp' WHEN 'application/pdf' THEN 'pdf' WHEN 'text/plain' THEN 'txt' WHEN 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' THEN 'docx' END OR a->>'message_id' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.messages m JOIN public.conversations c ON c.id=m.conversation_id WHERE m.id::text=a->>'message_id' AND c.workspace_team_id=team AND a->>'destination_key'='conversation:'||c.id::text))
  OR EXISTS(SELECT 1 FROM workspace_team_file_purge_private.plan(s) planned JOIN public.message_attachments a ON a.storage_path=planned.path WHERE a.destination_key NOT IN(SELECT 'conversation:'||c.id::text FROM public.conversations c WHERE c.workspace_team_id=team))) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_chat_path_scope';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(s->'folderIds') x WHERE workspace_team_file_purge_private.blocked(team,'folder',x::uuid)) OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(s->'fileIds') x WHERE workspace_team_file_purge_private.blocked(team,'file',x::uuid)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_overlap';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_object('account',p_actor,'session',p_session_hash,'team',team,'teamRevision',t.revision,'filesRevision',space.revision,'snapshot',s)::text,'UTF8')),'hex');
 preview:=jsonb_build_object('kind',kind,'id',selected_id,'name',s->>'name','teamRevision',t.revision,'filesRevision',space.revision,'revision',s->'revision','digest',digest,'files',jsonb_array_length(s->'files'),'folders',jsonb_array_length(s->'folders'),'versions',jsonb_array_length(s->'versions'),'bytes',(SELECT coalesce(sum(bytes),0) FROM workspace_team_file_purge_private.plan(s)));
 IF p_action='preview' THEN RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'preview',preview);END IF;
 IF p->>'digest' IS DISTINCT FROM digest OR (p->>'teamRevision')::integer IS DISTINCT FROM t.revision OR (p->>'filesRevision')::integer IS DISTINCT FROM space.revision OR (p->>'revision')::integer IS DISTINCT FROM (s->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_changed';END IF;
 IF NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.runtime c WHERE c.singleton AND c.enabled AND c.writer_since IS NOT NULL AND c.finish_grace_seconds IS NOT NULL AND length(c.evidence)>=20 AND c.reviewed_fingerprint=workspace_team_file_purge_private.fingerprint()) THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='purge_review_required';END IF;
 INSERT INTO workspace_team_file_purge_private.requests(team_id,actor_hash,request_key,fingerprint,runtime_fingerprint,kind,object_id) VALUES(team,ah,p->>'key',fp,(SELECT md5((jsonb_build_object('writer',c.writer_since,'grace',c.finish_grace_seconds,'evidence',c.evidence)||CASE WHEN kind='team' THEN jsonb_build_object('chatWriter',c.chat_writer_since) ELSE '{}'::jsonb END)::text) FROM workspace_team_file_purge_private.runtime c WHERE c.singleton),kind,selected_id) RETURNING * INTO r;
 IF kind='team' THEN
  INSERT INTO workspace_team_file_purge_private.scope VALUES(r.id,team,'team',team);
  INSERT INTO workspace_team_file_purge_private.scope SELECT r.id,team,'conversation',x::uuid FROM jsonb_array_elements_text(s->'conversations') x;
 END IF;
 INSERT INTO workspace_team_file_purge_private.upload_dispositions(actor_hash,team_id,key_hash,upload_id,request_id)
 SELECT workspace_team_file_purge_private.actor_hash(u->>'owner_user_id'),team,workspace_team_file_purge_private.path_hash(u->>'request_key'),(u->>'id')::uuid,r.id FROM jsonb_array_elements(s->'uploads') u ON CONFLICT DO NOTHING;
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT r.id,team,'folder',x::uuid FROM jsonb_array_elements_text(s->'folderIds') x;
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT r.id,team,'file',x::uuid FROM jsonb_array_elements_text(s->'fileIds') x;
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT r.id,team,'upload',x::uuid FROM jsonb_array_elements_text(s->'uploadIds') x;
 -- Include reserved-but-not-yet-published logical identities in the barrier too.
 INSERT INTO workspace_team_file_purge_private.scope(request_id,team_id,kind,object_id) SELECT DISTINCT r.id,team,'file',(u->>'file_id')::uuid FROM jsonb_array_elements(s->'uploads') u ON CONFLICT DO NOTHING;
 FOR target IN SELECT * FROM workspace_team_file_purge_private.plan(s) ORDER BY bucket,path LOOP
  IF NOT pg_try_advisory_xact_lock(hashtextextended('team-file-purge-path:'||target.bucket||':'||target.path,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_writer_busy';END IF;
  -- A shared/corrupt path never authorizes deleting an unrelated file/media parent.
  IF EXISTS(SELECT 1 FROM public.workspace_team_file_versions v WHERE v.storage_bucket=target.bucket AND v.storage_path=target.path AND NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id)) OR target.bucket='protected-media' AND EXISTS(SELECT 1 FROM public.media_assets a WHERE a.storage_path=target.path AND a.source_type IS NOT NULL AND NOT (a.source_type='workspace_team_file' AND EXISTS(SELECT 1 FROM jsonb_array_elements(s->'versions') v WHERE v->>'id'=a.source_id AND v->>'storage_path'=a.storage_path) OR kind='team' AND a.source_type='message' AND EXISTS(SELECT 1 FROM jsonb_array_elements_text(s->'messages') m WHERE m=a.source_id))) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_parent_changed';END IF;
  INSERT INTO workspace_team_file_purge_private.targets(request_id,bucket,path,path_hash,charged_bytes,ticket_until,upload_id,version_id,legacy_copy_unknown) VALUES(r.id,target.bucket,target.path,workspace_team_file_purge_private.path_hash(target.path),target.bytes,target.ticket_until,target.upload_id,target.version_id,EXISTS(SELECT 1 FROM public.workspace_team_file_uploads u CROSS JOIN workspace_team_file_purge_private.runtime c WHERE c.singleton AND u.id=target.upload_id AND u.mime_type LIKE 'image/%' AND u.created_at<c.writer_since));
 END LOOP;
 IF kind='team' THEN UPDATE public.workspace_teams SET archived_at=clock_timestamp(),revision=revision+1 WHERE id=team;END IF;
 UPDATE public.workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;
 RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'purge',jsonb_build_object('id',r.id,'state',r.state));
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_scope_or_key_conflict';
END $$;

CREATE OR REPLACE FUNCTION public.workspace_team_file_purge_guard(actor text,team uuid,action text,p jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE payload jsonb:=p;old_result jsonb;u public.workspace_team_file_uploads;k text;v text;
BEGIN
 IF workspace_team_file_purge_private.blocked(team,'team',team) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_purge_pending';END IF;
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

CREATE OR REPLACE FUNCTION public.workspace_team_file_purge_worker(p_action text,p_id uuid DEFAULT NULL,p_token uuid DEFAULT NULL,p jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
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
 IF r.runtime_fingerprint IS DISTINCT FROM md5((jsonb_build_object('writer',cfg.writer_since,'grace',cfg.finish_grace_seconds,'evidence',cfg.evidence)||CASE WHEN r.kind='team' THEN jsonb_build_object('chatWriter',cfg.chat_writer_since) ELSE '{}'::jsonb END)::text) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 IF EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND (t.legacy_copy_unknown OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts a WHERE a.upload_id=t.upload_id AND a.state IN('writing','unknown')))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 IF r.kind='team' AND (
  EXISTS(SELECT 1 FROM public.workspace_team_files x WHERE x.team_id=team AND NOT workspace_team_file_purge_private.blocked(team,'file',x.id))
  OR EXISTS(SELECT 1 FROM public.workspace_team_folders x WHERE x.team_id=team AND NOT workspace_team_file_purge_private.blocked(team,'folder',x.id))
  OR EXISTS(SELECT 1 FROM public.workspace_team_file_uploads x WHERE x.team_id=team AND NOT workspace_team_file_purge_private.blocked(team,'upload',x.id))
  OR EXISTS(SELECT 1 FROM public.conversations x WHERE x.workspace_team_id=team AND NOT workspace_team_file_purge_private.blocked(team,'conversation',x.id))
  OR EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope q LEFT JOIN public.conversations c ON c.id=q.object_id WHERE q.request_id=r.id AND q.kind='conversation' AND c.workspace_team_id IS DISTINCT FROM team)
  OR EXISTS(SELECT 1 FROM public.workspace_team_channels ch LEFT JOIN public.conversations c ON c.id=ch.conversation_id WHERE (ch.team_id=team OR workspace_team_file_purge_private.blocked(team,'conversation',ch.conversation_id)) AND (ch.team_id IS DISTINCT FROM team OR c.workspace_team_id IS DISTINCT FROM team OR NOT workspace_team_file_purge_private.blocked(team,'conversation',ch.conversation_id)))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',team);END IF;
 IF r.kind='team' AND (NOT cfg.team_delete_enabled OR cfg.chat_writer_since IS NULL OR EXISTS(SELECT 1 FROM workspace_team_file_purge_private.chat_writes WHERE team_id=team AND state<>'stored')) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',team);END IF;
 IF p_action='next' THEN
  IF EXISTS(SELECT 1 FROM public.media_assets a JOIN workspace_team_file_purge_private.targets t ON t.request_id=r.id AND t.bucket='protected-media' AND t.path=a.storage_path WHERE a.source_type IS NOT NULL AND NOT (a.source_type='workspace_team_file' AND EXISTS(SELECT 1 FROM public.workspace_team_file_versions v JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id WHERE v.id::text=a.source_id AND v.storage_path=a.storage_path) OR r.kind='team' AND a.source_type='message' AND EXISTS(SELECT 1 FROM public.messages m JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='conversation' AND q.object_id=m.conversation_id WHERE m.id::text=a.source_id))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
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
  -- The server calls this only after Storage API deletion + explicit object-not-found metadata proof.
  UPDATE workspace_team_file_purge_private.targets SET confirmed_at=coalesce(confirmed_at,clock_timestamp()) WHERE id=target.id;
  RETURN jsonb_build_object('confirmed',true,'id',r.id,'teamId',r.team_id);
 END IF;
 IF EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND (t.confirmed_at IS NULL OR EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id=t.bucket AND o.name=t.path))) THEN RETURN jsonb_build_object('state','waiting','id',r.id,'teamId',r.team_id);END IF;
 IF EXISTS(SELECT 1 FROM public.workspace_team_file_versions v JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id WHERE NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND t.bucket=v.storage_bucket AND t.path=v.storage_path AND t.confirmed_at IS NOT NULL)) OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts a JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='upload' AND q.object_id=a.upload_id WHERE a.state IN('writing','unknown')) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 -- Recheck selected subtree against untracked descendants before metadata removal.
 IF EXISTS(SELECT 1 FROM public.workspace_team_folders f JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='folder' AND q.object_id=f.parent_id WHERE NOT workspace_team_file_purge_private.blocked(team,'folder',f.id)) OR EXISTS(SELECT 1 FROM public.workspace_team_files f JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='folder' AND q.object_id=f.folder_id WHERE NOT workspace_team_file_purge_private.blocked(team,'file',f.id)) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
 -- Never detach an image which acquired an unrelated parent.
 IF EXISTS(SELECT 1 FROM public.media_assets a JOIN workspace_team_file_purge_private.targets t ON t.request_id=r.id AND t.bucket='protected-media' AND t.path=a.storage_path WHERE a.source_type IS NOT NULL AND NOT (a.source_type='workspace_team_file' AND EXISTS(SELECT 1 FROM public.workspace_team_file_versions v JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='file' AND q.object_id=v.file_id AND q.team_id=v.team_id WHERE v.id::text=a.source_id AND v.storage_path=a.storage_path) OR r.kind='team' AND a.source_type='message' AND EXISTS(SELECT 1 FROM public.messages m JOIN workspace_team_file_purge_private.scope q ON q.request_id=r.id AND q.kind='conversation' AND q.object_id=m.conversation_id WHERE m.id::text=a.source_id))) THEN RETURN jsonb_build_object('state','review','id',r.id,'teamId',r.team_id);END IF;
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
 IF r.kind='team' THEN
  -- Chat attachments (including an accepted upload whose final ACK was lost) have
  -- the same immutable provider-target proof as all selected file versions.
  IF EXISTS(SELECT 1 FROM public.message_attachments a WHERE a.destination_key IN(SELECT 'conversation:'||q.object_id::text FROM workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='conversation') AND NOT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.targets t WHERE t.request_id=r.id AND t.path=a.storage_path AND t.confirmed_at IS NOT NULL)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_chat_remaining';END IF;
  DELETE FROM public.message_attachments a WHERE a.destination_key IN(SELECT 'conversation:'||q.object_id::text FROM workspace_team_file_purge_private.scope q WHERE q.request_id=r.id AND q.kind='conversation');
  DELETE FROM public.messages m WHERE m.conversation_id IN(SELECT object_id FROM workspace_team_file_purge_private.scope WHERE request_id=r.id AND kind='conversation');
  DELETE FROM public.private_form_drafts WHERE form_key IN('workspace-team:'||team::text,'workspace-team-files:'||team::text)
   OR form_key IN(SELECT 'workspace-channel:'||id::text FROM public.workspace_team_channels WHERE team_id=team)
   OR form_key IN(SELECT prefix||object_id::text FROM workspace_team_file_purge_private.scope CROSS JOIN unnest(ARRAY['message:conversation:','message:group:']) prefix WHERE request_id=r.id AND kind='conversation');
  DELETE FROM public.workspace_team_channel_access WHERE channel_id IN(SELECT id FROM public.workspace_team_channels WHERE team_id=team);
  DELETE FROM public.workspace_team_channels WHERE team_id=team;
  DELETE FROM public.conversation_members WHERE conversation_id IN(SELECT object_id FROM workspace_team_file_purge_private.scope WHERE request_id=r.id AND kind='conversation');
  DELETE FROM public.conversations WHERE workspace_team_id=team;
  DELETE FROM public.workspace_team_members WHERE team_id=team;
  DELETE FROM workspace_team_file_purge_private.chat_writes WHERE team_id=team;
  DELETE FROM public.workspace_team_file_spaces WHERE team_id=team;
  -- Keep opaque identity and operation barriers; scrub names and personal results.
  -- Team operation results contain only IDs/revisions; keep their original replay fence.
  DELETE FROM public.workspace_team_file_operations WHERE team_id=team;
  UPDATE public.workspace_teams SET name='Deleted team',created_by='erased-team-actor' WHERE id=team;
 END IF;
 UPDATE public.workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;
 UPDATE workspace_team_file_purge_private.targets SET path=NULL WHERE request_id=r.id;
 UPDATE workspace_team_file_purge_private.requests SET state='completed',completed_at=clock_timestamp(),lease=NULL,lease_until=NULL WHERE id=r.id;
 RETURN jsonb_build_object('state','completed','id',r.id,'teamId',r.team_id);
EXCEPTION WHEN lock_not_available THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='purge_worker_busy';
END $$;

CREATE OR REPLACE FUNCTION public.workspace_teams_v1(p_actor text,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;channel uuid;target text;key text;fp bytea;prior workspace_team_operations;current_team workspace_teams;me workspace_team_members;
 ch workspace_team_channels;peer record;output jsonb;name text;at_time timestamptz:=clock_timestamp();mutating boolean;last_admin boolean;
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) OR (p_action IN('invite','promote','set_access') AND public.workspace_team_file_actor_blocked(p->>'userId')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_unavailable';END IF;
 IF p_action NOT IN ('list','team','create_team','invite','accept','decline','leave_team','remove_member','promote','create_channel','configure_channel','set_access','join','leave','preference') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
 mutating:=p_action NOT IN ('list','team');
 IF mutating THEN
  key:=p->>'key';IF key IS NULL OR key !~ '^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
  IF NOT pg_try_advisory_xact_lock(hashtextextended('workspace-team-op:'||p_actor||':'||key,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_busy';END IF;
  fp:=sha256(convert_to(jsonb_build_object('action',p_action,'payload',p)::text,'UTF8'));
  SELECT * INTO prior FROM workspace_team_operations WHERE user_id=p_actor AND request_key=key;
  IF FOUND THEN
   IF workspace_team_file_purge_private.blocked(prior.team_id,'team',prior.team_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
   IF prior.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_key_reused';END IF;
   IF prior.team_id IS NOT NULL AND p_action NOT IN ('leave_team','decline') AND NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=prior.team_id AND user_id=p_actor AND status IN ('active','invited')) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
   RETURN prior.result;
  END IF;
 END IF;
 IF p_action='list' THEN
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'showInInbox',coalesce((SELECT show_in_inbox FROM workspace_team_preferences WHERE user_id=p_actor),false),'teams',coalesce((SELECT jsonb_agg(jsonb_build_object('id',wt.id,'name',wt.name,'revision',wt.revision,'role',m.role,'status',m.status) ORDER BY wt.created_at DESC,wt.id) FROM workspace_teams wt JOIN workspace_team_members m ON m.team_id=wt.id AND m.user_id=p_actor AND m.status IN ('active','invited') WHERE wt.archived_at IS NULL),'[]'::jsonb));
 ELSIF p_action='preference' THEN
  IF jsonb_typeof(p->'showInInbox') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
  INSERT INTO workspace_team_preferences VALUES(p_actor,(p->>'showInInbox')::boolean) ON CONFLICT(user_id) DO UPDATE SET show_in_inbox=excluded.show_in_inbox;
  output:=jsonb_build_object('showInInbox',(p->>'showInInbox')::boolean);
 ELSIF p_action='create_team' THEN
  name:=btrim(p->>'name');IF name IS NULL OR length(name) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
  -- Serialize the per-account maximum; no silent truncation in lists.
  PERFORM pg_advisory_xact_lock(hashtextextended('workspace-team-account:'||p_actor,0));
  IF (SELECT count(*) FROM workspace_team_members WHERE user_id=p_actor AND status IN ('active','invited'))>=100 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
  INSERT INTO workspace_teams(name,created_by) VALUES(name,p_actor) RETURNING id INTO team;
  INSERT INTO workspace_team_members VALUES(team,p_actor,'admin','active',p_actor,at_time,NULL);
  output:=jsonb_build_object('teamId',team);
 ELSE
  team:=(p->>'teamId')::uuid;
  SELECT * INTO current_team FROM workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
  SELECT * INTO me FROM workspace_team_members WHERE team_id=team AND user_id=p_actor AND status IN ('active','invited');
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
  IF p_action='team' THEN
   IF me.status<>'active' THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'id',team,'name',current_team.name,'revision',current_team.revision,'role',me.role,
    'members',coalesce((SELECT jsonb_agg(jsonb_build_object('userId',m.user_id,'name',coalesce(pr.display_name,m.user_id),'role',m.role,'status',m.status) ORDER BY m.role,m.user_id)
     FROM workspace_team_members m LEFT JOIN profiles pr ON pr.user_id=m.user_id WHERE m.team_id=team AND (m.status='active' OR me.role='admin' AND m.status='invited')),'[]'::jsonb),
    'channels',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'conversationId',c.conversation_id,'name',cv.group_name,'visibility',c.visibility,'defaultJoin',c.default_join,'defaultWrite',c.default_write,
     'joined',cm.user_id IS NOT NULL,'canSee',public.workspace_team_right(c.conversation_id,p_actor,'read'),'canJoin',public.workspace_team_right(c.conversation_id,p_actor,'join'),'canWrite',public.workspace_team_right(c.conversation_id,p_actor,'write'),
     'access',CASE WHEN me.role='admin' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('userId',a.user_id,'canSee',a.can_see,'canJoin',a.can_join,'canWrite',a.can_write,'denied',a.denied)) FROM workspace_team_channel_access a WHERE a.channel_id=c.id),'[]'::jsonb) ELSE '[]'::jsonb END) ORDER BY cv.created_at,c.id)
     FROM workspace_team_channels c JOIN conversations cv ON cv.id=c.conversation_id LEFT JOIN conversation_members cm ON cm.conversation_id=c.conversation_id AND cm.user_id=p_actor AND cm.left_at IS NULL
     WHERE c.team_id=team AND c.archived_at IS NULL AND (me.role='admin' OR public.workspace_team_right(c.conversation_id,p_actor,'read'))),'[]'::jsonb));
  END IF;
  IF me.status<>'active' AND p_action NOT IN ('accept','decline') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
  IF coalesce(p->>'revision','') !~ '^[0-9]{1,9}$' OR (p->>'revision')::integer<>current_team.revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_changed';END IF;
  -- All membership changes serialize with sends using the same conversation rows.
  PERFORM 1 FROM conversations cv JOIN workspace_team_channels c ON c.conversation_id=cv.id WHERE c.team_id=team ORDER BY cv.id FOR UPDATE OF cv;
  at_time:=clock_timestamp();
  IF p_action IN ('accept','decline') THEN
   IF me.status<>'invited' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_changed';END IF;
   IF p_action='accept' THEN
    IF NOT public.messaging_recipient_available(p_actor,me.invited_by) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_contact_unavailable';END IF;
    FOR peer IN SELECT user_id FROM workspace_team_members WHERE team_id=team AND status='active' AND user_id<>p_actor ORDER BY user_id LOOP PERFORM public.messaging_assert_group_pair(p_actor,p_actor,peer.user_id);END LOOP;
    UPDATE workspace_team_members SET status='active',joined_at=at_time,left_at=NULL WHERE team_id=team AND user_id=p_actor;
   ELSE UPDATE workspace_team_members SET status='declined',left_at=at_time WHERE team_id=team AND user_id=p_actor;END IF;
  ELSIF p_action IN ('leave_team','remove_member','promote','invite') THEN
   target:=CASE WHEN p_action='leave_team' THEN p_actor ELSE p->>'userId' END;
   IF target IS NULL OR target !~ '^[A-Za-z0-9_-]{1,128}$' OR target='cinegenius-support' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
   IF p_action<>'leave_team' AND me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_admin_required';END IF;
   IF p_action='invite' THEN
    IF target=p_actor OR EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status IN ('active','invited')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_changed';END IF;
    IF (SELECT count(*) FROM workspace_team_members WHERE team_id=team AND status IN ('active','invited'))>=50 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('workspace-team-account:'||target,0));
    IF (SELECT count(*) FROM workspace_team_members WHERE user_id=target AND status IN ('active','invited'))>=100 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
    IF NOT public.messaging_recipient_available(p_actor,target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_contact_unavailable';END IF;
    PERFORM public.messaging_assert_group_pair(p_actor,p_actor,target);
    INSERT INTO workspace_team_members VALUES(team,target,'member','invited',p_actor,NULL,NULL) ON CONFLICT(team_id,user_id) DO UPDATE SET role='member',status='invited',invited_by=p_actor,joined_at=NULL,left_at=NULL;
   ELSE
    IF NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status IN ('active','invited')) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
    IF p_action='promote' THEN
     UPDATE workspace_team_members SET role='admin' WHERE team_id=team AND user_id=target AND status='active';IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
    ELSE
     IF EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status='active' AND role='admin')
      AND EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id<>target AND status IN ('active','invited'))
      AND NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id<>target AND status='active' AND role='admin') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_last_admin';END IF;
     UPDATE workspace_team_members SET status=CASE WHEN p_action='leave_team' THEN 'left' ELSE 'removed' END,left_at=at_time WHERE team_id=team AND user_id=target;
     UPDATE conversation_members cm SET left_at=at_time FROM workspace_team_channels c WHERE c.team_id=team AND cm.conversation_id=c.conversation_id AND cm.user_id=target AND cm.left_at IS NULL;
     IF NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND status='active') THEN UPDATE workspace_teams SET archived_at=at_time WHERE id=team;END IF;
    END IF;
   END IF;
  ELSE
   IF p_action='create_channel' THEN
    IF me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_admin_required';END IF;
    name:=btrim(p->>'name');IF name IS NULL OR length(name) NOT BETWEEN 1 AND 80 OR coalesce(p->>'visibility','team') NOT IN ('team','selected') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
    IF (SELECT count(*) FROM workspace_team_channels WHERE team_id=team AND archived_at IS NULL)>=100 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
    INSERT INTO conversations(sender_id,receiver_id,kind,group_name,created_by,workspace_team_id) VALUES(p_actor,NULL,'group',name,p_actor,team) RETURNING id INTO channel;
    INSERT INTO workspace_team_channels(team_id,conversation_id,visibility) VALUES(team,channel,coalesce(p->>'visibility','team')) RETURNING * INTO ch;
   ELSE
    channel:=(p->>'channelId')::uuid;SELECT * INTO ch FROM workspace_team_channels WHERE id=channel AND team_id=team AND archived_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
    IF p_action IN ('configure_channel','set_access') THEN
     IF me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_admin_required';END IF;
     IF p_action='configure_channel' THEN
      name:=btrim(p->>'name');IF name IS NULL OR length(name) NOT BETWEEN 1 AND 80 OR p->>'visibility' IS NULL OR p->>'visibility' NOT IN ('team','selected')
       OR jsonb_typeof(p->'defaultJoin') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'defaultWrite') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'archived') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
      UPDATE conversations SET group_name=name WHERE id=ch.conversation_id;
      UPDATE workspace_team_channels SET visibility=p->>'visibility',default_join=(p->>'defaultJoin')::boolean,default_write=(p->>'defaultWrite')::boolean,archived_at=CASE WHEN (p->>'archived')::boolean THEN at_time END WHERE id=ch.id;
     ELSE
      target:=p->>'userId';IF NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status='active') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
      IF EXISTS(SELECT 1 FROM unnest(ARRAY['canSee','canJoin','canWrite']) k WHERE p?k AND jsonb_typeof(p->k) NOT IN ('boolean','null')) OR jsonb_typeof(p->'denied') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
      INSERT INTO workspace_team_channel_access VALUES(ch.id,target,(p->>'canSee')::boolean,(p->>'canJoin')::boolean,(p->>'canWrite')::boolean,(p->>'denied')::boolean)
       ON CONFLICT(channel_id,user_id) DO UPDATE SET can_see=excluded.can_see,can_join=excluded.can_join,can_write=excluded.can_write,denied=excluded.denied;
     END IF;
     UPDATE conversation_members cm SET left_at=at_time WHERE cm.conversation_id=ch.conversation_id AND cm.left_at IS NULL AND NOT public.workspace_team_right(cm.conversation_id,cm.user_id,'read');
    ELSIF p_action='join' THEN
     IF NOT public.workspace_team_right(ch.conversation_id,p_actor,'join') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
     IF NOT EXISTS(SELECT 1 FROM conversation_members WHERE conversation_id=ch.conversation_id AND user_id=p_actor AND left_at IS NULL) THEN
      IF (SELECT count(*) FROM conversation_members WHERE conversation_id=ch.conversation_id AND left_at IS NULL)>=50 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
      FOR peer IN SELECT user_id FROM conversation_members WHERE conversation_id=ch.conversation_id AND left_at IS NULL ORDER BY user_id LOOP PERFORM public.messaging_assert_group_pair(p_actor,p_actor,peer.user_id);END LOOP;
      INSERT INTO conversation_members VALUES(ch.conversation_id,p_actor,'member',clock_timestamp(),NULL) ON CONFLICT(conversation_id,user_id) DO UPDATE SET role='member',joined_at=at_time,left_at=NULL;
     END IF;
    ELSIF p_action='leave' THEN
     IF NOT public.workspace_team_right(ch.conversation_id,p_actor,'read') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
     UPDATE conversation_members SET left_at=at_time WHERE conversation_id=ch.conversation_id AND user_id=p_actor AND left_at IS NULL;
    ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
   END IF;
  END IF;
  UPDATE workspace_teams SET revision=revision+1 WHERE id=team;
  output:=jsonb_build_object('teamId',team,'channelId',ch.id);
 END IF;
 INSERT INTO workspace_team_operations VALUES(p_actor,key,fp,team,output);
 RETURN output;
END $$;

-- Separate, deliberately minimal proof for an uploader's own uncertain request.
-- v2 remains unchanged; deletion is NEVER a notCommitted or reupload instruction.
CREATE FUNCTION public.workspace_team_upload_disposition(p_actor text,p_session_hash text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE outcome text:='unresolved';requested uuid;team uuid;r workspace_team_file_purge_private.requests;
BEGIN
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_files_account';END IF;
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 IF p->>'requestKey' IS NULL OR p->>'requestKey' !~ '^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
 team:=(p->>'teamId')::uuid;requested:=(p->>'uploadId')::uuid;
 IF team IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
 SELECT q.* INTO r FROM workspace_team_file_purge_private.upload_dispositions d JOIN workspace_team_file_purge_private.requests q ON q.id=d.request_id
 WHERE d.actor_hash=workspace_team_file_purge_private.actor_hash(p_actor) AND d.team_id=team AND d.key_hash=workspace_team_file_purge_private.path_hash(p->>'requestKey') AND (requested IS NULL OR d.upload_id=requested);
 IF FOUND THEN outcome:=CASE WHEN r.state='completed' THEN 'deleted' ELSE 'deleting' END;END IF;
 RETURN jsonb_build_object('version',1,'kind','team_upload_disposition','readOnly',true,'accountId',p_actor,'teamId',team,'requestKey',p->>'requestKey','uploadId',requested,'state',outcome);
END $$;

-- Begin BEFORE any team-chat provider write. A missing ACK never permits a
-- second untracked writer. Unknown writes remain reviewable, never time-expire.
CREATE FUNCTION public.workspace_team_chat_write(p_actor text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE conversation uuid;team uuid;entry workspace_team_file_purge_private.chat_writes;path text;bucket text;extension text;
BEGIN
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_chat_account';END IF;
 IF p_action='begin' THEN
  IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
  IF p->>'destination' !~ '^conversation:[a-f0-9-]{36}$' THEN RETURN jsonb_build_object('tracked',false);END IF;
  conversation:=substring(p->>'destination' from 14)::uuid;
  SELECT workspace_team_id INTO team FROM public.conversations WHERE id=conversation;
  IF team IS NULL THEN RETURN jsonb_build_object('tracked',false);END IF;
  PERFORM 1 FROM public.workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT public.message_attachment_target(p_actor,p->>'destination') OR workspace_team_file_purge_private.blocked(team,'team',team) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_chat_unavailable';END IF;
  extension:=CASE p->>'mime' WHEN 'image/jpeg' THEN 'jpg' WHEN 'image/png' THEN 'png' WHEN 'image/webp' THEN 'webp' WHEN 'application/pdf' THEN 'pdf' WHEN 'text/plain' THEN 'txt' WHEN 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' THEN 'docx' END;
  IF extension IS NULL OR p->>'id' IS NULL OR p->>'sha' IS NULL OR p->>'sha' !~ '^[a-f0-9]{64}$' OR (p->>'bytes')::integer NOT BETWEEN 1 AND 4194304 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_chat_invalid';END IF;
  path:=p_actor||'/'||replace(((p->>'id')::uuid)::text,'-','')||'.'||extension;
  bucket:=CASE WHEN p->>'mime' LIKE 'image/%' THEN 'protected-media' ELSE 'message-documents' END;
  IF workspace_team_file_purge_private.path_blocked(bucket,path) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_chat_closed';END IF;
  INSERT INTO workspace_team_file_purge_private.chat_writes(team_id,conversation_id,attachment_id,owner_id,bucket,path,mime,bytes,sha) VALUES(team,conversation,(p->>'id')::uuid,p_actor,bucket,path,p->>'mime',(p->>'bytes')::integer,p->>'sha') RETURNING * INTO entry;
  RETURN jsonb_build_object('tracked',true,'id',entry.id);
 ELSIF p_action IN('stored','unknown') THEN
  SELECT * INTO entry FROM workspace_team_file_purge_private.chat_writes WHERE id=(p->>'id')::uuid AND owner_id=p_actor FOR UPDATE;
  IF NOT FOUND OR entry.state NOT IN('writing',p_action) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_chat_receipt';END IF;
  IF p_action='stored' AND NOT EXISTS(SELECT 1 FROM public.message_attachments a WHERE a.id=entry.attachment_id AND a.owner_user_id=p_actor AND a.storage_path=entry.path AND a.destination_key='conversation:'||entry.conversation_id::text AND a.content_sha256=entry.sha AND a.byte_size=entry.bytes) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_chat_receipt';END IF;
  UPDATE workspace_team_file_purge_private.chat_writes SET state=p_action WHERE id=entry.id;
  RETURN jsonb_build_object('tracked',true,'id',entry.id);
 END IF;
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_chat_action';
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_chat_write_uncertain';
END $$;

CREATE FUNCTION workspace_team_file_purge_private.team_write_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE team uuid;conversation uuid;
BEGIN
 IF TG_TABLE_NAME='workspace_teams' THEN
  IF NEW.archived_at IS NULL AND workspace_team_file_purge_private.blocked(NEW.id,'team',NEW.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_purge_closed';END IF;
  RETURN NEW;
 ELSIF TG_TABLE_NAME='messages' THEN conversation:=NEW.conversation_id;
 ELSE
  IF NEW.destination_key !~ '^conversation:[a-f0-9-]{36}$' THEN RETURN NEW;END IF;
  conversation:=substring(NEW.destination_key from 14)::uuid;
 END IF;
 SELECT workspace_team_id INTO team FROM public.conversations WHERE id=conversation;
 IF team IS NULL AND EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope WHERE kind='conversation' AND object_id=conversation) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_purge_closed';END IF;
 IF team IS NULL THEN RETURN NEW;END IF;
 PERFORM 1 FROM public.workspace_teams WHERE id=team FOR UPDATE;
 IF workspace_team_file_purge_private.blocked(team,'team',team) THEN
  -- A writer accepted before closure may finish its exact private association;
  -- it remains unreadable and its preselected bytes must still be deleted.
  IF TG_TABLE_NAME='message_attachments' AND TG_OP='INSERT' THEN
   IF EXISTS(SELECT 1 FROM workspace_team_file_purge_private.chat_writes w WHERE w.team_id=team AND w.state='writing' AND w.attachment_id=NEW.id AND w.owner_id=NEW.owner_user_id AND w.path=NEW.storage_path AND w.sha=NEW.content_sha256 AND w.bytes=NEW.byte_size AND w.conversation_id=conversation) THEN RETURN NEW;END IF;
  END IF;
  RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_purge_closed';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_team_purge_messages BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION workspace_team_file_purge_private.team_write_guard();
CREATE TRIGGER workspace_team_purge_attachments BEFORE INSERT OR UPDATE ON public.message_attachments FOR EACH ROW EXECUTE FUNCTION workspace_team_file_purge_private.team_write_guard();
CREATE TRIGGER workspace_team_purge_identity BEFORE UPDATE ON public.workspace_teams FOR EACH ROW EXECUTE FUNCTION workspace_team_file_purge_private.team_write_guard();

-- Keep accepted parent identities immutable also between a worker target read
-- and its external Storage request. Current-row checks alone leave that gap.
CREATE FUNCTION workspace_team_file_purge_private.chat_parent_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE previous_team uuid;next_team uuid;previous_conversation uuid;next_conversation uuid;
BEGIN
 IF TG_TABLE_NAME='conversations' THEN
  next_team:=NEW.workspace_team_id;next_conversation:=NEW.id;
  IF TG_OP='UPDATE' THEN
   IF (OLD.id,OLD.workspace_team_id) IS NOT DISTINCT FROM (NEW.id,NEW.workspace_team_id) THEN RETURN NEW;END IF;
   previous_team:=OLD.workspace_team_id;previous_conversation:=OLD.id;
  END IF;
 ELSE
  next_team:=NEW.team_id;next_conversation:=NEW.conversation_id;
  IF TG_OP='UPDATE' THEN
   IF (OLD.id,OLD.team_id,OLD.conversation_id) IS NOT DISTINCT FROM (NEW.id,NEW.team_id,NEW.conversation_id) THEN RETURN NEW;END IF;
   previous_team:=OLD.team_id;previous_conversation:=OLD.conversation_id;
  END IF;
 END IF;
 PERFORM 1 FROM public.workspace_teams WHERE id IN(previous_team,next_team) ORDER BY id FOR UPDATE;
 IF workspace_team_file_purge_private.blocked(previous_team,'team',previous_team)
  OR workspace_team_file_purge_private.blocked(next_team,'team',next_team)
  OR EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope WHERE kind='conversation' AND object_id IN(previous_conversation,next_conversation)) THEN
  RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_purge_parent_closed';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_team_purge_conversation_parent BEFORE INSERT OR UPDATE OF id,workspace_team_id ON public.conversations FOR EACH ROW EXECUTE FUNCTION workspace_team_file_purge_private.chat_parent_guard();
CREATE TRIGGER workspace_team_purge_channel_parent BEFORE INSERT OR UPDATE OF id,team_id,conversation_id ON public.workspace_team_channels FOR EACH ROW EXECUTE FUNCTION workspace_team_file_purge_private.chat_parent_guard();

REVOKE ALL ON FUNCTION public.workspace_team_upload_disposition(text,text,jsonb),public.workspace_team_chat_write(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_upload_disposition(text,text,jsonb),public.workspace_team_chat_write(text,text,jsonb) TO service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA workspace_team_file_purge_private FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA workspace_team_file_purge_private TO service_role;
CREATE OR REPLACE FUNCTION workspace_team_file_purge_private.fingerprint() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS(
 SELECT 'function:'||p.oid::regprocedure::text||':'||coalesce(p.proacl::text,'default')||':'||pg_get_functiondef(p.oid) value FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='workspace_team_file_purge_private' OR n.nspname='account_erasure_private' AND p.proname='write_guard' OR n.nspname='public' AND p.proname IN('workspace_team_file_purges_v1','workspace_team_file_purge_worker','workspace_team_file_purge_guard','workspace_team_files_v1','workspace_team_file_media_write_begin','workspace_team_file_media_write_end','workspace_teams_v1','workspace_team_chat_write','workspace_team_upload_disposition','readable_message_attachment')
 UNION ALL SELECT 'column:'||n.nspname||':'||c.relname||':'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||coalesce(a.attacl::text,'default')||':'||c.relrowsecurity||':'||coalesce(c.relacl::text,'default') FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname='workspace_team_file_purge_private'
 UNION ALL SELECT 'constraint:'||c.relname||':'||pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='workspace_team_file_purge_private'
 UNION ALL SELECT 'trigger:'||t.tgname||':'||t.tgenabled::text||':'||pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname IN('workspace_team_file_purge_storage','workspace_team_file_purge_copy','workspace_team_purge_messages','workspace_team_purge_attachments','workspace_team_purge_identity','workspace_team_purge_conversation_parent','workspace_team_purge_channel_parent')
 UNION ALL SELECT 'public-column:'||c.relname||':'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||coalesce(a.attacl::text,'default')||':'||c.relrowsecurity||':'||coalesce(c.relacl::text,'default') FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname='public' AND (c.relname LIKE 'workspace_team%' OR c.relname IN('conversations','messages','message_attachments','conversation_members','message_reads','messaging_operations','media_assets','private_form_drafts'))
 UNION ALL SELECT 'foreign-key:'||k.oid::text||':'||pg_get_constraintdef(k.oid) FROM pg_constraint k WHERE k.contype='f'
 UNION ALL SELECT 'schema:'||coalesce(nspacl::text,'default') FROM pg_namespace WHERE nspname='workspace_team_file_purge_private'
 UNION ALL SELECT 'policy:'||pol.polname||':'||pol.polcmd::text||':'||pol.polroles::text||':'||coalesce(pg_get_expr(pol.polqual,pol.polrelid),'')||':'||coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'') FROM pg_policy pol JOIN pg_class c ON c.oid=pol.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='workspace_team_file_purge_private'
 ) SELECT encode(sha256(convert_to(coalesce(string_agg(value,',' ORDER BY value),''),'UTF8')),'hex') FROM parts
$$;
create or replace function public.readable_message_attachment(p_id uuid,p_viewer text)
returns setof public.message_attachments language sql stable security definer set search_path=public,pg_temp as $$
 select a.* from message_attachments a where a.id=p_id and p_viewer is not null and (a.destination_key !~ '^conversation:' or public.workspace_team_right(substring(a.destination_key from 14)::uuid,p_viewer,'read')) and (
  (a.message_id is null and a.owner_user_id=p_viewer) or exists(
   select 1 from messages m join conversations c on c.id=m.conversation_id
   join conversation_members cm on cm.conversation_id=c.id and cm.user_id=p_viewer and cm.left_at is null
   where m.id=a.message_id and m.created_at>=cm.joined_at
    and (m.sender_id<>p_viewer or m.hidden_for_sender_at is null)
    and (c.kind<>'support' or c.receiver_id=p_viewer)
    and not exists(select 1 from blocks b where (b.blocker_id=m.sender_id and b.blocked_id=p_viewer) or (b.blocked_id=m.sender_id and b.blocker_id=p_viewer))
  ));
$$;
COMMIT;

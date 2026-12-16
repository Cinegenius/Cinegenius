-- Local implementation only. No runtime/pilot/approval flags are changed.
BEGIN;
CREATE TABLE public.workspace_team_browser_tool_documents(
 id uuid PRIMARY KEY,project_id uuid NOT NULL UNIQUE REFERENCES public.workspace_team_browser_collaboration_projects(project_id) ON DELETE CASCADE,
 team_id uuid NOT NULL UNIQUE REFERENCES public.workspace_teams(id),owner_id text NOT NULL,
 tool text NOT NULL CHECK(tool IN('moodboard','plans','shotmaker','continuity')),
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 200 AND title=btrim(title) AND title!~'[[:cntrl:]]'),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),folder_id uuid REFERENCES public.workspace_team_folders(id) ON DELETE SET NULL,
 reserved_file_id uuid,root_file_id uuid REFERENCES public.workspace_team_files(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
 last_version_id uuid REFERENCES public.workspace_team_file_versions(id) ON DELETE SET NULL,
 CHECK(root_file_id IS NULL OR root_file_id=reserved_file_id),created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE public.workspace_team_browser_tool_operations(
 actor text NOT NULL,request_key text NOT NULL,fingerprint bytea NOT NULL,
 document_id uuid NOT NULL REFERENCES public.workspace_team_browser_tool_documents(id) ON DELETE CASCADE,
 PRIMARY KEY(actor,request_key)
);
ALTER TABLE public.workspace_team_browser_tool_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_team_browser_tool_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_team_browser_tool_documents,public.workspace_team_browser_tool_operations FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.workspace_team_browser_tool_documents,public.workspace_team_browser_tool_operations TO service_role;
CREATE INDEX workspace_tool_document_account ON public.workspace_team_browser_tool_documents(owner_id,id);

CREATE FUNCTION public.workspace_team_file_browser_tool_boundary(p_actor text,p_session text,p_team uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE d workspace_team_browser_tool_documents;c jsonb;
BEGIN
 SELECT * INTO d FROM workspace_team_browser_tool_documents WHERE team_id=p_team;
 IF NOT FOUND THEN RETURN;END IF;
 BEGIN c:=nullif(current_setting('cg.tool_document',true),'')::jsonb;EXCEPTION WHEN OTHERS THEN c:=NULL;END;
 IF c->>'document' IS DISTINCT FROM d.id::text OR c->>'actor' IS DISTINCT FROM p_actor OR c->>'session' IS DISTINCT FROM p_session
 THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_document_unavailable';END IF;
END $$;
-- The legacy project gateway and every existing file/recovery gateway retain the
-- same central guard, now additionally requiring this document-specific entry.
DO $$ DECLARE d text;n text;o text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_browser_collaboration_guard(text,text,uuid,boolean)'::regprocedure);
 o:=E'BEGIN\n';n:=o||E' PERFORM public.workspace_team_file_browser_tool_boundary(p_actor,p_session,p_team);\n';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'tool_guard_dependency_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_team_file_browser_collaboration_v1(text,text,text,jsonb)'::regprocedure);
 o:=' IF p_action IN(''create_project'',''rename_project'',''invite'',''accept'',''decline'',''leave'',''remove'',''set_role'') THEN';
 n:=E' IF pid IS NOT NULL THEN PERFORM public.workspace_team_file_browser_tool_boundary(p_actor,p_session_hash,(SELECT team_id FROM workspace_team_browser_collaboration_projects WHERE project_id=pid));END IF;\n'||o;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'tool_project_dependency_changed';END IF;d:=replace(d,o,n);
 o:='  AND NOT workspace_team_file_purge_private.blocked(t.id,''team'',t.id);';
 n:='  AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_tool_documents td WHERE td.project_id=b.id)'||E'\n'||o;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'tool_list_dependency_changed';END IF;EXECUTE replace(d,o,n);
END $$;

CREATE FUNCTION public.workspace_team_file_browser_tool_json(p_document uuid,p_actor text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('id',d.id,'tool',d.tool,'title',d.title,'revision',d.revision,
 'role',CASE WHEN d.owner_id=p_actor THEN 'owner' ELSE r.role END,'state',CASE WHEN f.head_version IS NULL THEN 'draft' ELSE 'ready' END,
 'canEdit',r.role IN('manager','editor') AND NOT workspace_team_file_actor_blocked(d.owner_id),'canInvite',d.owner_id=p_actor AND NOT workspace_team_file_actor_blocked(d.owner_id),
 'file',CASE WHEN f.head_version IS NOT NULL THEN jsonb_build_object('id',f.id,'versionId',f.head_version,'revision',f.revision,'modifiedAt',v.created_at) END)
 FROM workspace_team_browser_tool_documents d JOIN workspace_team_browser_collaboration_members r ON r.project_id=d.project_id AND r.user_id=p_actor
 JOIN workspace_team_members m ON m.team_id=d.team_id AND m.user_id=p_actor AND m.status='active'
 LEFT JOIN workspace_team_files f ON f.id=d.root_file_id AND f.trashed_at IS NULL
 LEFT JOIN workspace_team_file_versions v ON v.id=f.head_version WHERE d.id=p_document
$$;
CREATE FUNCTION public.workspace_team_file_browser_tool_enter(p_actor text,p_session text,p_document uuid,p_write boolean DEFAULT false) RETURNS public.workspace_team_browser_tool_documents
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE d workspace_team_browser_tool_documents;
BEGIN
 SELECT * INTO d FROM workspace_team_browser_tool_documents WHERE id=p_document;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_document_unavailable';END IF;
 IF p_write AND workspace_team_file_actor_blocked(d.owner_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_owner_review_readonly';END IF;
 PERFORM set_config('cg.tool_document',jsonb_build_object('document',d.id,'actor',p_actor,'session',p_session)::text,true);
 PERFORM workspace_team_file_browser_collaboration_enter(p_actor,p_session,d.project_id,p_write);
 SELECT * INTO d FROM workspace_team_browser_tool_documents WHERE id=p_document FOR UPDATE;
 RETURN d;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_tool_identity() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF (NEW.id,NEW.project_id,NEW.team_id,NEW.owner_id,NEW.tool,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.project_id,OLD.team_id,OLD.owner_id,OLD.tool,OLD.created_at)
 OR OLD.reserved_file_id IS NOT NULL AND NEW.reserved_file_id IS DISTINCT FROM OLD.reserved_file_id
 OR OLD.root_file_id IS NOT NULL AND NEW.root_file_id IS DISTINCT FROM OLD.root_file_id AND NOT(NEW.root_file_id IS NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_files WHERE id=OLD.root_file_id))
 OR OLD.root_file_id IS NULL AND NEW.root_file_id IS NOT NULL AND NOT(pg_trigger_depth()>1 AND NEW.root_file_id=NEW.reserved_file_id)
 OR NEW.last_version_id IS DISTINCT FROM OLD.last_version_id AND NOT(NEW.last_version_id IS NOT NULL AND EXISTS(SELECT 1 FROM workspace_team_files WHERE id=NEW.root_file_id AND head_version=NEW.last_version_id) OR NEW.last_version_id IS NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_file_versions WHERE id=OLD.last_version_id))
 OR OLD.folder_id IS NOT NULL AND NEW.folder_id IS DISTINCT FROM OLD.folder_id AND NOT(NEW.folder_id IS NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_folders WHERE id=OLD.folder_id))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_document_identity_immutable';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_tool_document_identity BEFORE UPDATE ON public.workspace_team_browser_tool_documents FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_tool_identity();

-- Only the existing leased Account-erasure worker may perform its exact
-- monotone canonical head/survivor rewrite without a UI document context.
CREATE FUNCTION public.workspace_team_file_browser_tool_erasure_file(previous jsonb,next_row jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE rq text:=current_setting('cg.team_erasure_request',true);tk text:=current_setting('cg.team_erasure_token',true);r record;v workspace_team_file_versions;
BEGIN
 IF coalesce(rq,'')!~'^[a-f0-9-]{36}$' OR coalesce(tk,'')!~'^[a-f0-9-]{36}$' THEN RETURN false;END IF;
 SELECT * INTO r FROM account_erasure_private.team_assert_lease(rq::uuid,tk::uuid);
 IF next_row-ARRAY['head_version','uploaded_by','revision','updated_at'] IS DISTINCT FROM previous-ARRAY['head_version','uploaded_by','revision','updated_at']
 OR (next_row->>'revision')::integer IS DISTINCT FROM (previous->>'revision')::integer+1
 OR (next_row->>'updated_at')::timestamptz<(previous->>'updated_at')::timestamptz
 OR NOT(previous->>'uploaded_by'=r.owner_id OR EXISTS(SELECT 1 FROM workspace_team_file_versions WHERE file_id=(previous->>'id')::uuid AND uploaded_by=r.owner_id))
 OR NOT EXISTS(SELECT 1 FROM account_erasure_private.team_affected_files WHERE request_id=r.id AND file_id=(previous->>'id')::uuid AND NOT done) THEN RETURN false;END IF;
 SELECT * INTO v FROM workspace_team_file_versions WHERE file_id=(previous->>'id')::uuid AND uploaded_by<>r.owner_id AND NOT workspace_team_file_actor_blocked(uploaded_by)
 ORDER BY (id=(previous->>'head_version')::uuid) DESC,created_at DESC,id DESC LIMIT 1;
 RETURN next_row->>'head_version' IS NOT DISTINCT FROM v.id::text AND next_row->>'uploaded_by'=coalesce(v.uploaded_by,'erased-team-actor');
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;

-- One root, plus only private Moodboard image/audio/video dependencies. Existing
-- project/native originals are not moved, reparented, converted or reidentified.
CREATE FUNCTION public.workspace_team_file_browser_tool_file_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE d workspace_team_browser_tool_documents;c jsonb;
BEGIN
 SELECT * INTO d FROM workspace_team_browser_tool_documents WHERE team_id=NEW.team_id FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW;END IF;
 IF TG_OP='UPDATE' AND workspace_team_file_browser_tool_erasure_file(to_jsonb(OLD),to_jsonb(NEW)) THEN RETURN NEW;END IF;
 IF workspace_team_file_actor_blocked(d.owner_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_owner_review_readonly';END IF;
 BEGIN c:=nullif(current_setting('cg.tool_document',true),'')::jsonb;EXCEPTION WHEN OTHERS THEN c:=NULL;END;
 PERFORM workspace_team_file_browser_tool_boundary(c->>'actor',c->>'session',NEW.team_id);
 PERFORM workspace_team_file_browser_collaboration_guard(c->>'actor',c->>'session',NEW.team_id,true);
 IF NEW.folder_id IS DISTINCT FROM d.folder_id THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_document_folder';END IF;
 IF d.tool<>'moodboard' THEN
  IF NEW.working_tool IS DISTINCT FROM d.tool OR d.reserved_file_id IS NOT NULL AND d.reserved_file_id<>NEW.id
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_document_root';END IF;
  UPDATE workspace_team_browser_tool_documents SET reserved_file_id=NEW.id,root_file_id=NEW.id WHERE id=d.id;
 ELSIF NEW.id=d.reserved_file_id THEN
  IF NEW.working_tool IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_document_root';END IF;
  UPDATE workspace_team_browser_tool_documents SET root_file_id=NEW.id WHERE id=d.id;
 ELSIF NEW.working_tool IS NOT NULL OR NOT EXISTS(
  SELECT 1 FROM workspace_team_file_uploads u JOIN workspace_team_browser_uploads b ON b.upload_id=u.id
  WHERE u.file_id=NEW.id AND u.team_id=d.team_id AND u.folder_id=d.folder_id AND b.project_id=d.project_id
  AND b.kind IN('image','file') AND u.mime_type IN('image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/wav'))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_document_dependency';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_tool_document_root BEFORE INSERT OR UPDATE OF folder_id,working_tool,head_version ON public.workspace_team_files FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_tool_file_guard();

CREATE FUNCTION public.workspace_team_file_browser_tools_v1(p_actor text,p_session_hash text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE oldtool text:=current_setting('cg.tool_document',true);oldproject text:=current_setting('cg.workspace_project',true);
 result jsonb;d workspace_team_browser_tool_documents;pid uuid;team uuid;folder uuid;v jsonb;rows jsonb;invitations jsonb;mem jsonb;role text;status text;key text;fp bytea;prior workspace_team_browser_tool_operations;n integer;next_cursor text;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^user_[A-Za-z0-9]{1,128}$' OR p_session_hash IS NULL OR p_session_hash!~'^[a-f0-9]{64}$'
 OR workspace_team_file_actor_blocked(p_actor) OR NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0))
 THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_account_unavailable';END IF;
 IF p_action='account_candidates' THEN
  IF p->>'search' IS NULL OR length(p->>'search') NOT BETWEEN 2 AND 80 OR p->>'search'~'[[:cntrl:]]' OR p->>'cursor' IS NOT NULL AND p->>'cursor'!~'^user_[A-Za-z0-9]{1,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_search';END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('userId',x.user_id) ORDER BY x.user_id),'[]') INTO rows FROM(
   SELECT pr.user_id FROM profiles pr WHERE pr.user_id~'^user_[A-Za-z0-9]{1,128}$' AND pr.user_id<>p_actor AND (p->>'cursor' IS NULL OR pr.user_id>p->>'cursor')
   AND position(lower(p->>'search') in lower(pr.display_name))>0 AND NOT workspace_team_file_actor_blocked(pr.user_id) AND messaging_recipient_available(p_actor,pr.user_id) ORDER BY pr.user_id LIMIT 100)x;
  result:=jsonb_build_object('candidates',rows);
 ELSIF p_action='recipient' THEN
  result:=jsonb_build_object('allowed',EXISTS(SELECT 1 FROM profiles WHERE user_id=p->>'userId') AND NOT workspace_team_file_actor_blocked(p->>'userId') AND messaging_recipient_available(p_actor,p->>'userId'));
 ELSIF p_action='list' THEN
  IF p->>'tool' IS NULL OR p->>'tool' NOT IN('moodboard','plans','shotmaker','continuity') OR coalesce((p->>'limit')::integer,50) NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_list';END IF;n:=coalesce((p->>'limit')::integer,50);
  -- One cursor window for accepted and pending documents, never duplicate
  -- every invitation on each accepted-document page.
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'status',x.status,'document',CASE WHEN x.status='active' THEN workspace_team_file_browser_tool_json(x.id,p_actor) ELSE jsonb_build_object('documentId',x.id,'tool',x.tool,'title',x.title,'revision',x.revision,'role',x.role) END) ORDER BY x.id),'[]') INTO rows FROM(
   SELECT td.*,m.status,r.role FROM workspace_team_browser_tool_documents td JOIN workspace_teams t ON t.id=td.team_id AND t.archived_at IS NULL
   JOIN workspace_team_browser_collaboration_members r ON r.project_id=td.project_id AND r.user_id=p_actor
   JOIN workspace_team_members m ON m.team_id=td.team_id AND m.user_id=p_actor AND m.status IN('active','invited') AND m.role=CASE WHEN r.role='viewer' THEN 'member' ELSE 'admin' END
   WHERE td.tool=p->>'tool' AND (p->>'cursor' IS NULL OR td.id>(p->>'cursor')::uuid)
   AND NOT workspace_team_file_purge_private.blocked(td.team_id,'team',td.team_id) ORDER BY td.id LIMIT n+1)x;
  next_cursor:=CASE WHEN jsonb_array_length(rows)>n THEN rows->(n-1)->>'id' END;
  IF jsonb_array_length(rows)>n THEN rows:=rows-n;END IF;
  SELECT coalesce(jsonb_agg(x->'document' ORDER BY x->>'id'),'[]') INTO invitations FROM jsonb_array_elements(rows)x WHERE x->>'status'='invited';
  SELECT coalesce(jsonb_agg(x->'document' ORDER BY x->>'id'),'[]') INTO rows FROM jsonb_array_elements(rows)x WHERE x->>'status'='active';
  result:=jsonb_build_object('documents',rows,'nextCursor',next_cursor,'invitations',invitations);
 ELSIF p_action='create' THEN
  key:=p->>'key';fp:=sha256(convert_to(jsonb_build_object('action',p_action,'p',p)::text,'UTF8'));
  IF key IS NULL OR key!~'^[A-Za-z0-9_-]{8,128}$' OR p->>'documentId' IS NULL OR p->>'tool' IS NULL OR p->>'tool' NOT IN('moodboard','plans','shotmaker','continuity') OR p->>'title' IS NULL OR length(p->>'title') NOT BETWEEN 1 AND 80 OR p->>'title'<>btrim(p->>'title') OR p->>'title'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_create';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('tool-operation:'||p_actor||':'||key,0));
  SELECT * INTO prior FROM workspace_team_browser_tool_operations WHERE actor=p_actor AND request_key=key;
  IF FOUND THEN
   IF prior.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='tool_key_reused';END IF;
   d:=workspace_team_file_browser_tool_enter(p_actor,p_session_hash,prior.document_id);
  ELSE
   IF EXISTS(SELECT 1 FROM workspace_team_browser_tool_documents WHERE id=(p->>'documentId')::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='tool_identity_used';END IF;
   v:=workspace_team_file_browser_collaboration_v1(p_actor,p_session_hash,'create_project',jsonb_build_object('scope','project','title',p->>'title','key','tool-'||key));pid:=(v->'project'->>'id')::uuid;
   SELECT team_id INTO team FROM workspace_team_browser_collaboration_projects WHERE project_id=pid;
   INSERT INTO workspace_team_browser_tool_documents(id,project_id,team_id,owner_id,tool,title) VALUES((p->>'documentId')::uuid,pid,team,p_actor,p->>'tool',p->>'title') RETURNING * INTO d;
   PERFORM set_config('cg.tool_document',jsonb_build_object('document',d.id,'actor',p_actor,'session',p_session_hash)::text,true);
   PERFORM workspace_team_file_browser_collaboration_enter(p_actor,p_session_hash,pid,true);
   IF d.tool='moodboard' THEN
    v:=workspace_team_file_browser_collaboration_library(p_actor,p_session_hash,pid,'create_folder',jsonb_build_object('parentId',NULL,'name','Media','key','tool-folder-'||d.id));folder:=(v->>'createdFolderId')::uuid;
   ELSE
    PERFORM workspace_team_files_v1(p_actor,p_session_hash,'list',jsonb_build_object('teamId',team));
    SELECT id INTO folder FROM workspace_team_folders WHERE team_id=team AND tool_key=d.tool AND parent_id IS NULL AND trashed_at IS NULL;
   END IF;
   IF folder IS NULL THEN RAISE EXCEPTION 'tool_folder_unavailable';END IF;
   UPDATE workspace_team_browser_tool_documents SET folder_id=folder WHERE id=d.id;
   INSERT INTO workspace_team_browser_tool_operations VALUES(p_actor,key,fp,d.id);
  END IF;
  result:=jsonb_build_object('document',workspace_team_file_browser_tool_json(d.id,p_actor));
 ELSE
  SELECT * INTO d FROM workspace_team_browser_tool_documents WHERE id=(p->>'documentId')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_document_unavailable';END IF;
  PERFORM set_config('cg.tool_document',jsonb_build_object('document',d.id,'actor',p_actor,'session',p_session_hash)::text,true);
  IF p_action='accept' AND workspace_team_file_actor_blocked(d.owner_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_owner_review_readonly';END IF;
  IF p_action IN('accept','decline') THEN
   PERFORM 1 FROM workspace_teams WHERE id=d.team_id AND archived_at IS NULL FOR UPDATE;
   IF NOT FOUND OR workspace_team_file_purge_private.blocked(d.team_id,'team',d.team_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_document_unavailable';END IF;
   SELECT * INTO d FROM workspace_team_browser_tool_documents WHERE id=(p->>'documentId')::uuid FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_document_unavailable';END IF;
   SELECT m.status INTO status FROM workspace_team_members m WHERE m.team_id=d.team_id AND m.user_id=p_actor;
   IF status='active' AND p_action='accept' AND EXISTS(SELECT 1 FROM workspace_team_browser_tool_operations WHERE actor=p_actor AND request_key=p->>'key' AND document_id=d.id AND fingerprint=sha256(convert_to(jsonb_build_object('action',p_action,'p',p)::text,'UTF8'))) THEN d:=workspace_team_file_browser_tool_enter(p_actor,p_session_hash,d.id);
   ELSIF status='declined' AND p_action='decline' AND EXISTS(SELECT 1 FROM workspace_team_browser_tool_operations WHERE actor=p_actor AND request_key=p->>'key' AND document_id=d.id AND fingerprint=sha256(convert_to(jsonb_build_object('action',p_action,'p',p)::text,'UTF8'))) THEN NULL;
   ELSIF status IS DISTINCT FROM 'invited' THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_invitation_unavailable';END IF;
  ELSE d:=workspace_team_file_browser_tool_enter(p_actor,p_session_hash,d.id,p_action IN('rename','invite','set_role','remove'));END IF;
  IF p_action='open' THEN
   v:=workspace_team_files_v1(p_actor,p_session_hash,'list',jsonb_build_object('teamId',d.team_id));
   result:=jsonb_build_object('document',workspace_team_file_browser_tool_json(d.id,p_actor),'transferContext',jsonb_build_object('teamId',d.team_id,'teamRevision',v->'teamRevision','folderId',d.folder_id,'folderRevision',(SELECT revision FROM workspace_team_folders WHERE id=d.folder_id),'fileId',(SELECT id FROM workspace_team_files WHERE id=d.root_file_id AND head_version IS NOT NULL),'versionId',(SELECT head_version FROM workspace_team_files WHERE id=d.root_file_id),'revision',(SELECT revision FROM workspace_team_files WHERE id=d.root_file_id AND head_version IS NOT NULL)));
  ELSIF p_action='members' THEN
   v:=workspace_team_file_browser_collaboration_v1(p_actor,p_session_hash,'members',jsonb_build_object('projectId',d.project_id));
   SELECT coalesce(jsonb_agg(x||jsonb_build_object('role',CASE WHEN x->>'userId'=d.owner_id THEN 'owner' ELSE x->>'role' END)),'[]') INTO mem FROM jsonb_array_elements(v->'members')x;
   result:=jsonb_build_object('document',workspace_team_file_browser_tool_json(d.id,p_actor),'members',mem);
  ELSIF p_action IN('invite','accept','decline','leave','set_role','remove','rename') THEN
   key:=p->>'key';fp:=sha256(convert_to(jsonb_build_object('action',p_action,'p',p)::text,'UTF8'));
   IF key IS NULL OR key!~'^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_key';END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended('tool-operation:'||p_actor||':'||key,0));SELECT * INTO prior FROM workspace_team_browser_tool_operations WHERE actor=p_actor AND request_key=key;
   IF FOUND AND (prior.fingerprint<>fp OR prior.document_id<>d.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='tool_key_reused';END IF;
   IF NOT FOUND THEN
    IF (p->>'revision')::integer IS DISTINCT FROM d.revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='tool_changed';END IF;
    IF p_action IN('invite','set_role','remove','rename') AND d.owner_id<>p_actor OR p_action='leave' AND d.owner_id=p_actor OR p_action IN('set_role','remove') AND p->>'userId'=d.owner_id THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_owner';END IF;
    IF p_action IN('invite','set_role') AND (p->>'role' IS NULL OR p->>'role' NOT IN('editor','viewer')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_role';END IF;
    IF p_action='invite' AND (p->'targetRegistered' IS DISTINCT FROM 'true'::jsonb OR p->'targetAllowed' IS DISTINCT FROM 'true'::jsonb OR NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=p->>'userId')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_recipient_unavailable';END IF;
    IF p_action='rename' THEN
     IF d.last_version_id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='tool_rename_in_content';END IF;
     IF p->>'title' IS NULL OR length(p->>'title') NOT BETWEEN 1 AND 80 OR p->>'title'<>btrim(p->>'title') OR p->>'title'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_title';END IF;
     UPDATE workspace_team_browser_tool_documents SET title=p->>'title' WHERE id=d.id;
    ELSE
     v:=workspace_team_file_browser_collaboration_v1(p_actor,p_session_hash,p_action,(p-ARRAY['documentId','revision','targetRegistered'])||jsonb_build_object('projectId',d.project_id,'revision',(SELECT revision FROM workspace_team_browser_projects WHERE id=d.project_id)));
    END IF;
    UPDATE workspace_team_browser_tool_documents SET revision=revision+1 WHERE id=d.id;
    INSERT INTO workspace_team_browser_tool_operations VALUES(p_actor,key,fp,d.id);
   END IF;
   result:=jsonb_build_object('document',CASE WHEN p_action IN('decline','leave') THEN NULL ELSE workspace_team_file_browser_tool_json(d.id,p_actor) END);
  ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_action';END IF;
 END IF;
 PERFORM set_config('cg.tool_document',coalesce(oldtool,''),true);PERFORM set_config('cg.workspace_project',coalesce(oldproject,''),true);
 RETURN jsonb_build_object('version',1,'accountId',p_actor)||result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('cg.tool_document',coalesce(oldtool,''),true);PERFORM set_config('cg.workspace_project',coalesce(oldproject,''),true);RAISE;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_tool_transfer(p_actor text,p_session_hash text,p_document uuid,p_kind text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE oldtool text:=current_setting('cg.tool_document',true);oldproject text:=current_setting('cg.workspace_project',true);d workspace_team_browser_tool_documents;v jsonb;f uuid;t text;verified_title text;ver uuid;folders jsonb;
BEGIN
 d:=workspace_team_file_browser_tool_enter(p_actor,p_session_hash,p_document,p_action NOT IN('list','read','select','read_file','status','resolve','inspect_upload'));
 IF p_kind='working' THEN
  IF d.tool='moodboard' OR p->>'teamId' IS NOT NULL AND p->>'teamId'<>d.team_id::text THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_transfer';END IF;
  IF p_action='begin' THEN
   IF p->>'tool' IS DISTINCT FROM d.tool OR p->>'folderId' IS DISTINCT FROM d.folder_id::text OR p->>'fileId' IS NOT NULL AND p->>'fileId' IS DISTINCT FROM d.root_file_id::text
    OR p->>'fileId' IS NULL AND d.reserved_file_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_file_working_uploads WHERE team_id=d.team_id AND file_id=d.reserved_file_id AND actor=p_actor AND request_key=p->>'key')
   THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='tool_root_changed';END IF;
  ELSIF p_action IN('read','select') THEN
   IF p->>'fileId' IS DISTINCT FROM d.root_file_id::text THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_root';END IF;
  ELSIF p_action NOT IN('list','disposition') THEN
   IF NOT EXISTS(SELECT 1 FROM workspace_team_file_working_uploads WHERE team_id=d.team_id AND file_id=d.root_file_id AND actor=p_actor AND
    (p_action='resolve' AND request_key=p->>'requestKey' OR p_action<>'resolve' AND id=(p->>'bundleId')::uuid)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_upload';END IF;
  END IF;
  IF p_action='disposition' THEN
   IF p->>'bundleId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_file_working_uploads WHERE id=(p->>'bundleId')::uuid AND team_id=d.team_id AND file_id=d.root_file_id AND actor=p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_upload';END IF;
   v:=workspace_team_file_working_disposition(p_actor,p_session_hash,p||jsonb_build_object('teamId',d.team_id));
  ELSIF p_action='source_read' THEN
   SELECT jsonb_build_object('versionId',av.id,'bucket',av.storage_bucket,'path',av.storage_path,'mime',av.mime_type,'size',av.byte_size,'sha256',av.content_sha256) INTO v
   FROM workspace_team_file_versions av JOIN workspace_team_file_working_uploads bu ON bu.file_id=av.file_id
   WHERE bu.id=(p->>'bundleId')::uuid AND bu.team_id=d.team_id AND bu.actor=p_actor AND av.file_id=d.root_file_id AND av.working_asset_id=(p->>'assetId')::uuid
   AND EXISTS(SELECT 1 FROM jsonb_array_elements(bu.assets)a WHERE a->>'id'=p->>'assetId' AND a->>'sha256'=av.content_sha256 AND (a->>'size')::integer=av.byte_size);
   IF v IS NULL THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='tool_source';END IF;
   v:=jsonb_build_object('version',1,'accountId',p_actor,'teamId',d.team_id,'object',v);
  ELSE v:=workspace_team_file_working_v1(p_actor,p_session_hash,p_action,p||jsonb_build_object('teamId',d.team_id));END IF;
  IF p_action='list' THEN
   SELECT coalesce(jsonb_agg(x),'[]') INTO folders FROM jsonb_array_elements(v->'folders')x WHERE x->>'id'=d.folder_id::text;
   v:=jsonb_set(v,'{folders}',folders);
   SELECT coalesce(jsonb_agg(x),'[]') INTO folders FROM jsonb_array_elements(v->'files')x WHERE x->>'id'=d.root_file_id::text;
   v:=jsonb_set(v,'{files}',folders);
  END IF;
 ELSIF p_kind='library' THEN
  IF d.tool<>'moodboard' OR p_action IN('create_folder','template') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_library';END IF;
  IF p_action='reserve' THEN
   IF p->>'folderId' IS DISTINCT FROM d.folder_id::text OR
    p->>'kind'='moodboard' AND (p->>'documentId' IS DISTINCT FROM d.id::text OR p->>'fileId' IS NOT NULL AND p->>'fileId' IS DISTINCT FROM d.root_file_id::text OR p->>'fileId' IS NULL AND d.reserved_file_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_file_uploads u JOIN workspace_team_browser_uploads b ON b.upload_id=u.id WHERE u.file_id=d.reserved_file_id AND u.owner_user_id=p_actor AND b.intent_key=p->>'key')) OR
    p->>'kind'<>'moodboard' AND (p->>'fileId' IS NOT NULL OR p->>'mime' NOT IN('image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/wav'))
   THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='tool_root_or_dependency';END IF;
  END IF;
  v:=workspace_team_file_browser_collaboration_library(p_actor,p_session_hash,d.project_id,p_action,p);
  IF p_action='reserve' AND p->>'kind'='moodboard' THEN UPDATE workspace_team_browser_tool_documents SET reserved_file_id=(v->>'fileId')::uuid WHERE id=d.id AND reserved_file_id IS NULL;END IF;
  IF p_action='list' THEN
   SELECT coalesce(jsonb_agg(x),'[]') INTO folders FROM jsonb_array_elements(v->'folders')x WHERE x->>'id'=d.folder_id::text;v:=jsonb_set(v,'{folders}',folders);
  END IF;
 ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_transfer_kind';END IF;
 SELECT * INTO d FROM workspace_team_browser_tool_documents WHERE id=p_document;
 SELECT head_version INTO ver FROM workspace_team_files WHERE id=d.root_file_id;
 IF ver IS NOT NULL AND ver IS DISTINCT FROM d.last_version_id THEN
  SELECT CASE WHEN d.tool='moodboard' THEN b.title ELSE w.working_title END INTO verified_title FROM workspace_team_files w LEFT JOIN workspace_team_browser_documents b ON b.file_id=w.id WHERE w.id=d.root_file_id;
  IF verified_title IS NULL OR length(verified_title) NOT BETWEEN 1 AND 200 OR verified_title<>btrim(verified_title) OR verified_title~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='tool_verified_title';END IF;
  UPDATE workspace_team_browser_tool_documents SET last_version_id=ver,title=verified_title,revision=revision+1 WHERE id=d.id RETURNING * INTO d;
 END IF;
 IF v ? 'project' OR p_action='list' THEN
  v:=v||jsonb_build_object('project',jsonb_build_object('id',d.id,'scope','mine','title',d.title,'revision',d.revision,'teamId',NULL,'canEdit',(workspace_team_file_browser_tool_json(d.id,p_actor)->'canEdit')));
 END IF;
 IF p_kind='working' AND p_action='list' THEN v:=jsonb_build_object('version',1,'accountId',p_actor,'project',v->'project','listing',v-'project');END IF;
 PERFORM set_config('cg.tool_document',coalesce(oldtool,''),true);PERFORM set_config('cg.workspace_project',coalesce(oldproject,''),true);RETURN v;
EXCEPTION WHEN OTHERS THEN PERFORM set_config('cg.tool_document',coalesce(oldtool,''),true);PERFORM set_config('cg.workspace_project',coalesce(oldproject,''),true);RAISE;
END $$;
-- Entries inherit the existing profile/account cleanup and full canonical byte
-- purge via their project/team; shared-account review is deliberately unchanged.
INSERT INTO account_erasure_private.guarded_tables VALUES('public','workspace_team_browser_tool_documents',ARRAY['owner_id']),('public','workspace_team_browser_tool_operations',ARRAY['actor']);
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE OF owner_id ON public.workspace_team_browser_tool_documents FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('owner_id');
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.workspace_team_browser_tool_operations FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('actor');
DO $$ DECLARE f record;d text;o text;n text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_browser_account_cleanup(text)'::regprocedure);o:=' DELETE FROM workspace_team_browser_operations WHERE actor=p_actor;';n:=o||E'\n DELETE FROM workspace_team_browser_tool_operations WHERE actor=p_actor;';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'tool_account_cleanup_dependency_changed';END IF;EXECUTE replace(d,o,n);
 FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 'workspace_team_file_browser_tool%' LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);
 END LOOP;
END $$;
COMMIT;

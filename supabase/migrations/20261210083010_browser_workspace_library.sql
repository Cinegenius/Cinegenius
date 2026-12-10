-- Browser-only moodboards and project structure. Canonical files, immutable
-- uploads, first-parent media, quotas, CAS and permanent purge remain unchanged.
BEGIN;
CREATE TABLE public.workspace_team_browser_folders (
 folder_id uuid PRIMARY KEY REFERENCES public.workspace_team_folders(id) ON DELETE CASCADE,
 project_id uuid NOT NULL,
 template_key text CHECK(template_key IN('root','brief','moodboards','references','storyboards','production','delivery','research','assignments')),
 UNIQUE(project_id,template_key)
);
CREATE TABLE public.workspace_team_browser_uploads (
 upload_id uuid PRIMARY KEY REFERENCES public.workspace_team_file_uploads(id) ON DELETE CASCADE,
 project_id uuid NOT NULL,
 intent_key text NOT NULL, generation integer NOT NULL DEFAULT 0 CHECK(generation>=0),
 kind text NOT NULL CHECK(kind IN('moodboard','image','file')),
 document_id uuid,
 CHECK((kind='moodboard')=(document_id IS NOT NULL))
);
CREATE INDEX workspace_team_browser_upload_project ON public.workspace_team_browser_uploads(project_id,upload_id);
CREATE TABLE public.workspace_team_browser_documents (
 file_id uuid PRIMARY KEY REFERENCES public.workspace_team_files(id) ON DELETE CASCADE,
 version_id uuid NOT NULL REFERENCES public.workspace_team_file_versions(id) ON DELETE CASCADE,
 document_id uuid NOT NULL,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 4000)
);
DO $$ DECLARE n text;BEGIN
 FOREACH n IN ARRAY ARRAY['workspace_team_browser_folders','workspace_team_browser_uploads','workspace_team_browser_documents'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',n);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',n);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',n);
 END LOOP;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_library_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE project workspace_team_browser_projects;
BEGIN
 IF TG_TABLE_NAME='workspace_team_folders' THEN
  IF NEW.parent_id IS DISTINCT FROM OLD.parent_id THEN
   SELECT b.* INTO project FROM workspace_team_browser_projects b JOIN workspace_team_browser_folders f ON f.project_id=b.id WHERE f.folder_id=OLD.id;
   IF FOUND AND ((NEW.parent_id IS NULL AND project.scope='team') OR (NEW.parent_id IS NOT NULL AND NOT workspace_team_file_browser_library_folder(project,NEW.parent_id))) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_project_folder_changed';END IF;
  END IF;
  RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND NEW.working_tool IS NULL AND NEW.folder_id IS DISTINCT FROM OLD.folder_id THEN
  SELECT b.* INTO project FROM workspace_team_browser_projects b JOIN workspace_team_browser_links l ON l.project_id=b.id WHERE l.file_id=OLD.id;
  IF FOUND AND NOT workspace_team_file_browser_library_folder(project,NEW.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_project_folder_changed';END IF;
 END IF;
 -- Generic native/text uploads cannot silently corrupt a browser document.
 -- Only the version whose bytes were validated by the browser commit may advance.
 IF TG_OP='INSERT' AND EXISTS(SELECT 1 FROM workspace_team_file_uploads u JOIN workspace_team_browser_uploads b ON b.upload_id=u.id WHERE u.file_id=NEW.id AND u.version_id::text IS DISTINCT FROM current_setting('cinegenius.browser_library_commit',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_library_writer_required';END IF;
 IF TG_OP='UPDATE' AND NEW.head_version IS NOT NULL AND NEW.head_version IS DISTINCT FROM OLD.head_version AND EXISTS(SELECT 1 FROM workspace_team_browser_documents WHERE file_id=NEW.id)
  AND current_setting('cinegenius.browser_library_commit',true) IS DISTINCT FROM NEW.head_version::text
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_document_writer_required';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_browser_project_folder_move BEFORE UPDATE OF parent_id ON public.workspace_team_folders FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_library_guard();
CREATE TRIGGER workspace_browser_document_writer BEFORE INSERT OR UPDATE OF head_version,folder_id ON public.workspace_team_files FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_library_guard();

CREATE FUNCTION public.workspace_team_file_browser_library_file(project public.workspace_team_browser_projects,p_file uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM workspace_team_files f WHERE f.id=p_file AND f.team_id=project.team_id
  AND (project.id=project.team_id OR EXISTS(SELECT 1 FROM workspace_team_browser_links l WHERE l.file_id=f.id AND l.project_id=project.id)))
$$;
CREATE FUNCTION public.workspace_team_file_browser_library_folder(project public.workspace_team_browser_projects,p_folder uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM workspace_team_folders f WHERE f.id=p_folder AND f.team_id=project.team_id
  AND workspace_team_folder_live(project.team_id,f.id) AND NOT workspace_team_file_purge_private.blocked(project.team_id,'folder',f.id)
  AND (project.scope='mine' OR project.id=project.team_id OR f.system_key IS NOT NULL OR f.tool_key IS NOT NULL
   OR EXISTS(SELECT 1 FROM workspace_team_browser_folders b WHERE b.folder_id=f.id AND b.project_id=project.id)))
$$;
CREATE FUNCTION public.workspace_team_file_browser_library_json(p_file uuid,p_actor text,p_role text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('id',f.id,'title',coalesce(b.title,f.name),'kind',CASE WHEN b.file_id IS NOT NULL THEN 'moodboard' WHEN v.mime_type LIKE 'image/%' THEN 'image' ELSE 'file' END,
  'folderId',f.folder_id,'revision',f.revision,'versionId',v.id,'mime',v.mime_type,'size',v.byte_size,'modifiedAt',f.updated_at,
  'canEdit',p_role='admin' OR f.uploaded_by=p_actor,'canDelete',p_role='admin' OR f.uploaded_by=p_actor)
 FROM workspace_team_files f JOIN workspace_team_file_versions v ON v.id=f.head_version AND v.file_id=f.id
 LEFT JOIN workspace_team_browser_documents b ON b.file_id=f.id AND b.version_id=v.id WHERE f.id=p_file
$$;

CREATE FUNCTION public.workspace_team_file_browser_library(p_actor text,p_session_hash text,p_project uuid,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE project workspace_team_browser_projects;team uuid;ctx jsonb;result jsonb;items jsonb;folders jsonb;counts jsonb;role text;
 fid uuid;folder uuid;parent uuid;u workspace_team_file_uploads;claim workspace_team_browser_uploads;doc workspace_team_browser_documents;
 entry text;keys text[];title text;base text;suffix integer;key text;op jsonb;old_setting text;asset text;read_result jsonb;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^user_[A-Za-z0-9]{1,128}$' OR p_session_hash IS NULL OR p_session_hash!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_account';END IF;
 IF p_action NOT IN('list','create_folder','template','reserve','resolve','resume','inspect_upload','upload_ticket','register_ticket','commit_upload','read_file','select') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_library_action';END IF;
 project:=workspace_team_file_browser_project(p_actor,p_project);team:=project.team_id;
 -- This is also the canonical team/membership/space/restore-quarantine lock.
 ctx:=workspace_team_files_v1(p_actor,p_session_hash,'list',jsonb_build_object('teamId',team));role:=ctx->>'role';
 IF p_action='list' THEN
  IF p->>'folderId' IS NOT NULL AND NOT workspace_team_file_browser_library_folder(project,(p->>'folderId')::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_folder';END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'parentId',f.parent_id,'revision',f.revision,'systemKey',f.system_key,'tool',f.tool_key,'templateKey',b.template_key,
   'usesSystemLabel',f.system_key IS NOT NULL AND NOT f.name_overridden,'usesToolLabel',f.tool_key IS NOT NULL AND NOT f.name_overridden) ORDER BY f.created_at,f.id),'[]'::jsonb) INTO folders
   FROM workspace_team_folders f LEFT JOIN workspace_team_browser_folders b ON b.folder_id=f.id AND b.project_id=project.id WHERE workspace_team_file_browser_library_folder(project,f.id);
  -- All predicates precede paging and counts; native Working manifests stay on
  -- the original Working API and never masquerade as browser documents.
  WITH eligible AS(SELECT f.id FROM workspace_team_files f LEFT JOIN workspace_team_browser_documents b ON b.file_id=f.id
   WHERE workspace_team_file_browser_library_file(project,f.id) AND f.head_version IS NOT NULL AND f.working_tool IS NULL AND f.trashed_at IS NULL
    AND workspace_team_folder_live(team,f.folder_id) AND NOT workspace_team_file_purge_private.blocked(team,'file',f.id)
    AND (b.file_id IS NULL OR b.version_id=f.head_version)
    AND (p->>'folderId' IS NULL OR f.folder_id=(p->>'folderId')::uuid)
    AND (coalesce(p->>'search','')='' OR position(lower(p->>'search') in lower(coalesce(b.title,'')||' '||f.name))>0)),
   page AS(SELECT id FROM eligible WHERE p->>'cursor' IS NULL OR id>(p->>'cursor')::uuid ORDER BY id LIMIT 51)
  SELECT coalesce(jsonb_agg(workspace_team_file_browser_library_json(id,p_actor,role) ORDER BY id),'[]'::jsonb) INTO items FROM page;
  SELECT jsonb_build_object('files',count(*),'moodboards',count(*) FILTER(WHERE b.file_id IS NOT NULL),'images',count(*) FILTER(WHERE v.mime_type LIKE 'image/%')) INTO counts
   FROM workspace_team_files f JOIN workspace_team_file_versions v ON v.id=f.head_version LEFT JOIN workspace_team_browser_documents b ON b.file_id=f.id
   WHERE workspace_team_file_browser_library_file(project,f.id) AND f.working_tool IS NULL AND f.trashed_at IS NULL AND workspace_team_folder_live(team,f.folder_id)
    AND NOT workspace_team_file_purge_private.blocked(team,'file',f.id) AND (b.file_id IS NULL OR b.version_id=f.head_version)
    AND (p->>'folderId' IS NULL OR f.folder_id=(p->>'folderId')::uuid)
    AND (coalesce(p->>'search','')='' OR position(lower(p->>'search') in lower(coalesce(b.title,'')||' '||f.name))>0);
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_json(project),'teamId',team,'teamRevision',ctx->'teamRevision','filesRevision',ctx->'filesRevision','role',role,
   'folders',folders,'files',CASE WHEN jsonb_array_length(items)>50 THEN items-50 ELSE items END,'nextCursor',CASE WHEN jsonb_array_length(items)>50 THEN items->49->>'id' END,'counts',counts);
 END IF;
 IF p_action IN('create_folder','template') THEN
  IF p_action='create_folder' THEN
   parent:=(p->>'parentId')::uuid;
   IF parent IS NOT NULL AND NOT workspace_team_file_browser_library_folder(project,parent) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_folder';END IF;
   IF parent IS NULL AND project.scope='team' AND project.id<>team THEN
    SELECT folder_id INTO parent FROM workspace_team_browser_folders WHERE project_id=project.id AND template_key='root';
    IF parent IS NOT NULL AND NOT workspace_team_file_browser_library_folder(project,parent) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_template_folder_deleted';END IF;
    IF parent IS NULL THEN
     base:=left(project.title,100);title:=base;suffix:=1;
     WHILE EXISTS(SELECT 1 FROM workspace_team_folders WHERE team_id=team AND parent_id IS NULL AND lower(normalize(name,NFC))=lower(normalize(title,NFC)) AND trashed_at IS NULL) LOOP suffix:=suffix+1;title:=base||' ('||suffix||')';END LOOP;
     result:=workspace_team_files_v1(p_actor,p_session_hash,'create_folder',jsonb_build_object('teamId',team,'teamRevision',ctx->'teamRevision','key','browser-template-'||project.id||'-root','parentId',NULL,'name',title));parent:=(result->>'folderId')::uuid;
     INSERT INTO workspace_team_browser_folders VALUES(parent,project.id,'root');
    END IF;
   END IF;
   result:=workspace_team_files_v1(p_actor,p_session_hash,'create_folder',jsonb_build_object('teamId',team,'teamRevision',ctx->'teamRevision','key',p->>'key','parentId',parent,'name',p->>'name'));
   INSERT INTO workspace_team_browser_folders VALUES((result->>'folderId')::uuid,project.id,NULL) ON CONFLICT(folder_id) DO NOTHING;
  ELSE
   keys:=CASE p->>'template' WHEN 'film' THEN ARRAY['brief','moodboards','references','storyboards','production','delivery'] WHEN 'commercial' THEN ARRAY['brief','moodboards','references','production','delivery'] WHEN 'education' THEN ARRAY['brief','moodboards','research','assignments','delivery'] END;
   IF keys IS NULL OR jsonb_typeof(p->'labels') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_template';END IF;
   parent:=NULL;
   IF project.scope='team' AND project.id<>team THEN
    SELECT folder_id INTO parent FROM workspace_team_browser_folders WHERE project_id=project.id AND template_key='root';
    IF parent IS NOT NULL AND NOT workspace_team_file_browser_library_folder(project,parent) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_template_folder_deleted';END IF;
    IF parent IS NULL THEN
     base:=left(project.title,100);title:=base;suffix:=1;
     WHILE EXISTS(SELECT 1 FROM workspace_team_folders WHERE team_id=team AND parent_id IS NULL AND lower(normalize(name,NFC))=lower(normalize(title,NFC)) AND trashed_at IS NULL) LOOP suffix:=suffix+1;title:=base||' ('||suffix||')';END LOOP;
     result:=workspace_team_files_v1(p_actor,p_session_hash,'create_folder',jsonb_build_object('teamId',team,'teamRevision',ctx->'teamRevision','key','browser-template-'||project.id||'-root','parentId',NULL,'name',title));parent:=(result->>'folderId')::uuid;
     INSERT INTO workspace_team_browser_folders VALUES(parent,project.id,'root');
    END IF;
   END IF;
   FOREACH entry IN ARRAY keys LOOP
    SELECT folder_id INTO folder FROM workspace_team_browser_folders WHERE project_id=project.id AND template_key=entry;
    IF folder IS NOT NULL THEN
     IF NOT workspace_team_file_browser_library_folder(project,folder) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_template_folder_deleted';END IF;
     CONTINUE;
    END IF;
    title:=p->'labels'->>entry;IF title IS NULL OR length(title) NOT BETWEEN 1 AND 120 OR title<>btrim(title) OR title~'[[:cntrl:]/\\]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_template_label';END IF;
    -- A matching user folder stays untouched and can be used, never overwritten.
    SELECT f.id INTO folder FROM workspace_team_folders f WHERE f.team_id=team AND f.parent_id IS NOT DISTINCT FROM parent AND lower(normalize(f.name,NFC))=lower(normalize(title,NFC)) AND f.trashed_at IS NULL AND f.system_key IS NULL AND f.tool_key IS NULL
     AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_folders b WHERE b.folder_id=f.id AND (b.project_id<>project.id OR b.template_key IS NOT NULL));
    IF folder IS NULL THEN
     result:=workspace_team_files_v1(p_actor,p_session_hash,'create_folder',jsonb_build_object('teamId',team,'teamRevision',ctx->'teamRevision','key','browser-template-'||project.id||'-'||entry,'parentId',parent,'name',title));folder:=(result->>'folderId')::uuid;
    END IF;
    INSERT INTO workspace_team_browser_folders VALUES(folder,project.id,entry) ON CONFLICT(folder_id) DO UPDATE SET template_key=excluded.template_key;
   END LOOP;
  END IF;
  RETURN workspace_team_file_browser_library(p_actor,p_session_hash,p_project,'list','{}'::jsonb)||CASE WHEN p_action='create_folder' THEN jsonb_build_object('createdFolderId',result->>'folderId') ELSE '{}'::jsonb END;
 END IF;
 IF p_action IN('read_file','select') THEN
  fid:=(p->>'fileId')::uuid;
  IF NOT workspace_team_file_browser_library_file(project,fid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_file';END IF;
  result:=workspace_team_files_v1(p_actor,p_session_hash,'read_file',jsonb_build_object('teamId',team,'fileId',fid));
  IF EXISTS(SELECT 1 FROM workspace_team_files WHERE id=fid AND working_tool IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_file';END IF;
  SELECT * INTO doc FROM workspace_team_browser_documents WHERE file_id=fid;
  IF FOUND AND doc.version_id::text IS DISTINCT FROM result->'file'->>'versionId' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_document_changed';END IF;
  RETURN result||jsonb_build_object('libraryFile',workspace_team_file_browser_library_json(fid,p_actor,role),'documentId',doc.document_id);
 END IF;
 IF p_action='reserve' THEN
  IF p->>'kind' IS NULL OR p->>'kind' NOT IN('moodboard','image','file') OR NOT workspace_team_file_browser_library_folder(project,(p->>'folderId')::uuid) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_library_type';END IF;
  IF (p->>'kind'='moodboard' AND ((p->>'documentId')::uuid IS NULL OR p->>'mime'<>'text/plain' OR p->>'name' IS DISTINCT FROM (p->>'documentId'||'.cgmood.txt') OR (p->>'size')::integer>1048576))
   OR (p->>'kind'<>'moodboard' AND p->>'documentId' IS NOT NULL) OR (p->>'kind'='image' AND p->>'mime' NOT IN('image/jpeg','image/png','image/webp')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_library_type';END IF;
  fid:=(p->>'fileId')::uuid;
  IF fid IS NOT NULL THEN
   IF NOT workspace_team_file_browser_library_file(project,fid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_file';END IF;
   SELECT * INTO doc FROM workspace_team_browser_documents WHERE file_id=fid;
   IF p->>'kind'<>'moodboard' OR NOT FOUND OR doc.document_id::text IS DISTINCT FROM p->>'documentId' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_document_changed';END IF;
  END IF;
  result:=workspace_team_files_v1(p_actor,p_session_hash,'reserve',(p-ARRAY['kind','documentId'])||jsonb_build_object('teamId',team));
  INSERT INTO workspace_team_browser_uploads(upload_id,project_id,intent_key,kind,document_id) VALUES((result->>'uploadId')::uuid,project.id,p->>'key',p->>'kind',(p->>'documentId')::uuid) ON CONFLICT(upload_id) DO NOTHING;
  IF NOT EXISTS(SELECT 1 FROM workspace_team_browser_uploads WHERE upload_id=(result->>'uploadId')::uuid AND project_id=project.id AND kind=p->>'kind' AND document_id IS NOT DISTINCT FROM (p->>'documentId')::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_upload_project';END IF;
  RETURN workspace_team_file_browser_library(p_actor,p_session_hash,p_project,'inspect_upload',jsonb_build_object('uploadId',result->>'uploadId'));
 END IF;
 IF p_action='resolve' THEN
  SELECT a.* INTO u FROM workspace_team_file_uploads a JOIN workspace_team_browser_uploads b ON b.upload_id=a.id AND b.project_id=project.id WHERE a.team_id=team AND a.owner_user_id=p_actor AND b.intent_key=p->>'requestKey' ORDER BY b.generation DESC LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'state','missing');END IF;
  IF u.content_sha256 IS DISTINCT FROM p->>'sha256' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_upload_changed';END IF;
 ELSE
  SELECT a.* INTO u FROM workspace_team_file_uploads a JOIN workspace_team_browser_uploads b ON b.upload_id=a.id AND b.project_id=project.id WHERE a.id=(p->>'uploadId')::uuid AND a.team_id=team AND a.owner_user_id=p_actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_upload';END IF;
 END IF;
 SELECT * INTO claim FROM workspace_team_browser_uploads WHERE upload_id=u.id;
 IF EXISTS(SELECT 1 FROM workspace_team_browser_uploads b JOIN workspace_team_file_uploads a ON a.id=b.upload_id WHERE b.project_id=project.id AND b.intent_key=claim.intent_key AND a.owner_user_id=p_actor AND b.generation>claim.generation) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_upload_superseded';END IF;
 IF u.committed_at IS NOT NULL THEN
  IF NOT workspace_team_file_browser_library_file(project,u.file_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_file';END IF;
  result:=workspace_team_files_v1(p_actor,p_session_hash,'read_file',jsonb_build_object('teamId',team,'fileId',u.file_id));
  RETURN result||jsonb_build_object('state','committed','uploadId',u.id,'committedVersionId',u.version_id,'libraryFile',workspace_team_file_browser_library_json(u.file_id,p_actor,role));
 END IF;
 IF p_action='resolve' THEN
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'state','pending','uploadId',u.id,'sameSession',u.session_hash=p_session_hash,'expired',clock_timestamp()>u.commit_until,
   'fileId',u.file_id,'folderId',u.folder_id,'sha256',u.content_sha256,'size',u.byte_size,'mime',u.mime_type,'name',u.name);
 END IF;
 IF p_action='resume' THEN
  -- Only an explicit resume can rebind a pending immutable reservation. Cleanup
  -- already started, changed CAS, removed membership and purge all reject it.
  IF workspace_team_file_has_open_copy(u.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_upload_copy_pending';END IF;
  IF NOT workspace_team_file_browser_library_folder(project,u.folder_id) OR NOT EXISTS(SELECT 1 FROM workspace_team_folders WHERE id=u.folder_id AND revision=u.folder_revision)
   OR u.file_revision>0 AND NOT EXISTS(SELECT 1 FROM workspace_team_files WHERE id=u.file_id AND revision=u.file_revision AND trashed_at IS NULL AND (role='admin' OR uploaded_by=p_actor)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_upload_changed';END IF;
  PERFORM workspace_team_file_purge_guard(p_actor,team,'reserve',jsonb_build_object('folderId',u.folder_id,'fileId',CASE WHEN u.file_revision>0 THEN u.file_id END));
  -- Reservations are immutable, including session and commit deadline.
  -- Every explicit resume gets a fresh provider identity and leaves the old
  -- receipt/journal intact for cleanup and read-only reconciliation.
   -- The old path may already be claimed by cleanup. Retain its journal and use
   -- a fresh immutable provider identity; never resurrect/extend that old path.
   IF EXISTS(SELECT 1 FROM workspace_team_browser_uploads b JOIN workspace_team_file_uploads a ON a.id=b.upload_id WHERE b.project_id=project.id AND b.intent_key=claim.intent_key AND a.owner_user_id=p_actor AND b.generation>claim.generation) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_resume_resolve_again';END IF;
   result:=workspace_team_files_v1(p_actor,p_session_hash,'reserve',jsonb_build_object('teamId',team,'teamRevision',ctx->'teamRevision','key',gen_random_uuid()::text,'folderId',u.folder_id,'folderRevision',u.folder_revision,'fileId',CASE WHEN u.file_revision>0 THEN u.file_id END,'fileRevision',u.file_revision,'name',u.name,'mime',u.mime_type,'size',u.byte_size,'sha256',u.content_sha256));
   INSERT INTO workspace_team_browser_uploads(upload_id,project_id,intent_key,generation,kind,document_id) VALUES((result->>'uploadId')::uuid,project.id,claim.intent_key,claim.generation+1,claim.kind,claim.document_id);
   RETURN workspace_team_file_browser_library(p_actor,p_session_hash,p_project,'inspect_upload',jsonb_build_object('uploadId',result->>'uploadId'));
 END IF;
 IF p_action='commit_upload' AND claim.kind='moodboard' THEN
  IF p->>'verifiedDocumentId' IS DISTINCT FROM claim.document_id::text OR length(p->>'verifiedTitle') NOT BETWEEN 1 AND 4000 OR jsonb_typeof(p->'verifiedAssets') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'verifiedAssets')>200 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_document_unverified';END IF;
  FOR asset IN SELECT jsonb_array_elements_text(p->'verifiedAssets') LOOP
   IF NOT workspace_team_file_browser_library_file(project,asset::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_image';END IF;
   read_result:=workspace_team_files_v1(p_actor,p_session_hash,'read_file',jsonb_build_object('teamId',team,'fileId',asset));
   IF read_result->'file'->>'mime' NOT IN('image/jpeg','image/png','image/webp') OR read_result->'object'->>'bucket'<>'protected-media' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_image';END IF;
  END LOOP;
 END IF;
 old_setting:=current_setting('cinegenius.browser_library_commit',true);
 IF p_action='commit_upload' THEN PERFORM set_config('cinegenius.browser_library_commit',u.version_id::text,true);END IF;
 result:=workspace_team_files_v1(p_actor,p_session_hash,p_action,(p-ARRAY['verifiedDocumentId','verifiedTitle','verifiedAssets'])||jsonb_build_object('teamId',team,'uploadId',u.id));
 IF p_action='commit_upload' THEN
  PERFORM set_config('cinegenius.browser_library_commit',coalesce(old_setting,''),true);
  IF project.id<>team THEN INSERT INTO workspace_team_browser_links VALUES(u.file_id,project.id) ON CONFLICT(file_id) DO NOTHING;END IF;
  IF NOT workspace_team_file_browser_library_file(project,u.file_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_file_project';END IF;
  IF claim.kind='moodboard' THEN INSERT INTO workspace_team_browser_documents VALUES(u.file_id,u.version_id,claim.document_id,p->>'verifiedTitle') ON CONFLICT(file_id) DO UPDATE SET version_id=excluded.version_id,title=excluded.title;END IF;
  result:=result||jsonb_build_object('libraryFile',workspace_team_file_browser_library_json(u.file_id,p_actor,role));
 END IF;
 RETURN result||jsonb_build_object('libraryKind',claim.kind,'documentId',claim.document_id);
END $$;
DO $$ DECLARE r record;BEGIN
 FOR r IN SELECT p.oid::regprocedure f FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 'workspace_team_file_browser_library%' LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',r.f);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',r.f);
 END LOOP;
END $$;
COMMIT;

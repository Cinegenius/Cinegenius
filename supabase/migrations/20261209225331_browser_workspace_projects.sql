-- Browser Workspace pilot. No runtime flags, approval hashes, provider policies,
-- existing teams or customer documents are changed by this migration.
BEGIN;
CREATE TABLE public.workspace_team_browser_projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 scope text NOT NULL CHECK(scope IN('mine','team')),
 team_id uuid NOT NULL REFERENCES public.workspace_teams(id),
 owner_id text,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 80 AND title=btrim(title) AND title!~'[[:cntrl:]]'),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((scope='mine' AND owner_id IS NOT NULL AND owner_id ~ '^user_[A-Za-z0-9]{1,128}$') OR (scope='team' AND owner_id IS NULL))
);
CREATE UNIQUE INDEX workspace_team_browser_private_container ON public.workspace_team_browser_projects(team_id) WHERE scope='mine';
CREATE INDEX workspace_team_browser_owner ON public.workspace_team_browser_projects(owner_id,id) WHERE scope='mine';
CREATE INDEX workspace_team_browser_shared ON public.workspace_team_browser_projects(team_id,id) WHERE scope='team';
CREATE TABLE public.workspace_team_browser_links (
 file_id uuid PRIMARY KEY REFERENCES public.workspace_team_files(id) ON DELETE CASCADE,
 project_id uuid NOT NULL REFERENCES public.workspace_team_browser_projects(id) ON DELETE CASCADE
);
CREATE INDEX workspace_team_browser_project_files ON public.workspace_team_browser_links(project_id,file_id);
CREATE TABLE public.workspace_team_browser_operations (
 actor text NOT NULL, request_key text NOT NULL,
 fingerprint bytea NOT NULL, project_id uuid NOT NULL REFERENCES public.workspace_team_browser_projects(id) ON DELETE CASCADE,
 PRIMARY KEY(actor,request_key)
);
DO $$ DECLARE n text;BEGIN
 FOREACH n IN ARRAY ARRAY['workspace_team_browser_projects','workspace_team_browser_links','workspace_team_browser_operations'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',n);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',n);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',n);
 END LOOP;
END $$;

-- Project identity never changes containers or ownership; the only membership of
-- a private container is its existing owner. Old Team RPCs cannot turn it public.
CREATE FUNCTION public.workspace_team_file_browser_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE project workspace_team_browser_projects;container uuid;
BEGIN
 IF TG_TABLE_NAME='workspace_team_browser_projects' THEN
  IF TG_OP='UPDATE' AND (NEW.scope,NEW.team_id,NEW.owner_id) IS DISTINCT FROM (OLD.scope,OLD.team_id,OLD.owner_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_project_identity';END IF;
  IF NEW.scope='mine' THEN
   IF EXISTS(SELECT 1 FROM workspace_team_browser_projects WHERE team_id=NEW.team_id AND id<>NEW.id)
    OR NOT EXISTS(SELECT 1 FROM workspace_teams WHERE id=NEW.team_id AND created_by=NEW.owner_id AND archived_at IS NULL)
    OR NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=NEW.team_id AND user_id=NEW.owner_id AND role='admin' AND status='active')
    OR EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=NEW.team_id AND user_id<>NEW.owner_id)
    OR EXISTS(SELECT 1 FROM workspace_team_channels WHERE team_id=NEW.team_id)
    OR EXISTS(SELECT 1 FROM conversations WHERE workspace_team_id=NEW.team_id)
   THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_private_container';END IF;
  ELSIF EXISTS(SELECT 1 FROM workspace_team_browser_projects WHERE team_id=NEW.team_id AND scope='mine') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_private_container';END IF;
 ELSIF TG_TABLE_NAME='workspace_team_browser_links' THEN
  IF NOT EXISTS(SELECT 1 FROM workspace_team_browser_projects p JOIN workspace_team_files f ON f.team_id=p.team_id WHERE p.id=NEW.project_id AND f.id=NEW.file_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_project_file';END IF;
 ELSE
  container:=CASE WHEN TG_TABLE_NAME='conversations' THEN (to_jsonb(NEW)->>'workspace_team_id')::uuid ELSE (to_jsonb(NEW)->>'team_id')::uuid END;
  SELECT * INTO project FROM workspace_team_browser_projects WHERE team_id=container AND scope='mine';
  IF FOUND AND (TG_TABLE_NAME<>'workspace_team_members' OR to_jsonb(NEW)->>'user_id' IS DISTINCT FROM project.owner_id OR to_jsonb(NEW)->>'role' IS DISTINCT FROM 'admin' OR to_jsonb(NEW)->>'status' IS DISTINCT FROM 'active' OR to_jsonb(NEW)->>'invited_by' IS DISTINCT FROM project.owner_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_private_container';END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_browser_project_guard BEFORE INSERT OR UPDATE ON public.workspace_team_browser_projects FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_guard();
CREATE TRIGGER workspace_browser_link_guard BEFORE INSERT OR UPDATE ON public.workspace_team_browser_links FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_guard();
CREATE TRIGGER workspace_browser_member_guard BEFORE INSERT OR UPDATE ON public.workspace_team_members FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_guard();
CREATE TRIGGER workspace_browser_channel_guard BEFORE INSERT OR UPDATE ON public.workspace_team_channels FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_guard();
CREATE TRIGGER workspace_browser_conversation_guard BEFORE INSERT OR UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_guard();

CREATE FUNCTION public.workspace_team_file_browser_project(p_actor text,p_id uuid) RETURNS public.workspace_team_browser_projects
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE project workspace_team_browser_projects;
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_account_blocked';END IF;
 SELECT * INTO project FROM workspace_team_browser_projects WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN
  -- Existing native Team files remain accessible without creating/moving records.
  SELECT t.id,'team',t.id,NULL,t.name,t.revision,t.created_at INTO project FROM workspace_teams t
  WHERE t.id=p_id AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_projects b WHERE b.team_id=t.id AND b.scope='mine');
 END IF;
 IF project.id IS NULL OR (project.scope='mine' AND project.owner_id<>p_actor)
  OR NOT EXISTS(SELECT 1 FROM workspace_teams t JOIN workspace_team_members m ON m.team_id=t.id WHERE t.id=project.team_id AND t.archived_at IS NULL AND m.user_id=p_actor AND m.status='active')
  OR workspace_team_file_purge_private.blocked(project.team_id,'team',project.team_id)
 THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_project_unavailable';END IF;
 RETURN project;
END $$;
CREATE FUNCTION public.workspace_team_file_browser_json(project public.workspace_team_browser_projects) RETURNS jsonb
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('id',project.id,'scope',project.scope,'title',project.title,'revision',project.revision,'teamId',CASE WHEN project.scope='team' THEN project.team_id ELSE NULL END,'canEdit',true)
$$;
CREATE FUNCTION public.workspace_team_file_browser_v1(p_actor text,p_session_hash text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE project workspace_team_browser_projects;prior workspace_team_browser_operations;team uuid;key text;fp bytea;title text;result jsonb;ctx jsonb;listed jsonb;fid uuid;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^user_[A-Za-z0-9]{1,128}$' OR p_session_hash IS NULL OR p_session_hash!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_account';END IF;
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_account_blocked';END IF;
 IF p_action NOT IN('list_projects','create_project','rename_project','project','list','create_folder','attach_file') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_action';END IF;
 IF p_action IN('list_projects','create_project') THEN
  IF p->>'scope' IS NULL OR p->>'scope' NOT IN('mine','team') OR (p->>'scope'='mine' AND p->>'teamId' IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_scope';END IF;
  team:=(p->>'teamId')::uuid;
  IF p->>'scope'='team' AND (team IS NULL AND p_action='create_project' OR team IS NOT NULL AND ( EXISTS(SELECT 1 FROM workspace_team_browser_projects WHERE team_id=team AND scope='mine') OR NOT EXISTS(SELECT 1 FROM workspace_teams t JOIN workspace_team_members m ON m.team_id=t.id WHERE t.id=team AND t.archived_at IS NULL AND m.user_id=p_actor AND m.status='active') OR workspace_team_file_purge_private.blocked(team,'team',team))) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_team';END IF;
 END IF;
 IF p_action='list_projects' THEN
  SELECT coalesce(jsonb_agg(workspace_team_file_browser_json(b::workspace_team_browser_projects) ORDER BY b.created_at,b.id),'[]'::jsonb) INTO listed FROM (
   SELECT b.* FROM workspace_team_browser_projects b JOIN workspace_teams t ON t.id=b.team_id AND t.archived_at IS NULL JOIN workspace_team_members m ON m.team_id=b.team_id AND m.user_id=p_actor AND m.status='active'
   WHERE b.scope=p->>'scope' AND ((b.scope='mine' AND b.owner_id=p_actor) OR (b.scope='team' AND (team IS NULL OR b.team_id=team))) AND NOT workspace_team_file_purge_private.blocked(b.team_id,'team',b.team_id)
   UNION ALL
   SELECT t.id,'team',t.id,NULL,t.name,t.revision,t.created_at FROM workspace_teams t JOIN workspace_team_members m ON m.team_id=t.id AND m.user_id=p_actor AND m.status='active'
   WHERE p->>'scope'='team' AND (team IS NULL OR t.id=team) AND t.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_projects b WHERE b.team_id=t.id AND b.scope='mine') AND NOT workspace_team_file_purge_private.blocked(t.id,'team',t.id)
  ) b;
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'projects',listed);
 END IF;
 IF p_action IN('create_project','rename_project','attach_file') THEN
  key:=p->>'key';IF key IS NULL OR key!~'^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_key';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('browser-project-operation:'||p_actor||':'||key,0));
  fp:=sha256(convert_to(jsonb_build_object('action',p_action,'p',p)::text,'UTF8'));
  SELECT * INTO prior FROM workspace_team_browser_operations WHERE actor=p_actor AND request_key=key;
  IF FOUND THEN
   IF prior.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_key_reused';END IF;
   project:=workspace_team_file_browser_project(p_actor,prior.project_id);
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_json(project));
  END IF;
 END IF;
 IF p_action='create_project' THEN
  title:=p->>'title';IF title IS NULL OR title<>btrim(title) OR length(title) NOT BETWEEN 1 AND 80 OR title~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_title';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('browser-project-quota:'||coalesce(team::text,p_actor),0));
  IF (SELECT count(*) FROM workspace_team_browser_projects b WHERE (p->>'scope'='mine' AND b.owner_id=p_actor) OR (p->>'scope'='team' AND b.team_id=team))>=100 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='browser_projects_full';END IF;
  IF p->>'scope'='mine' THEN
   -- New exclusive storage container; no preexisting team or private data moved.
   INSERT INTO workspace_teams(name,created_by) VALUES('Private workspace',p_actor) RETURNING id INTO team;
   INSERT INTO workspace_team_members VALUES(team,p_actor,'admin','active',p_actor,clock_timestamp(),NULL);
  END IF;
  INSERT INTO workspace_team_browser_projects(scope,team_id,owner_id,title) VALUES(p->>'scope',team,CASE WHEN p->>'scope'='mine' THEN p_actor END,title) RETURNING * INTO project;
 ELSE
  project:=workspace_team_file_browser_project(p_actor,(p->>'projectId')::uuid);team:=project.team_id;
  IF p_action='rename_project' THEN
   IF project.id=team THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_team_settings_required';END IF;
   IF project.revision IS DISTINCT FROM (p->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_project_changed';END IF;
   title:=p->>'title';IF title IS NULL OR title<>btrim(title) OR length(title) NOT BETWEEN 1 AND 80 OR title~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_title';END IF;
   UPDATE workspace_team_browser_projects SET title=p->>'title',revision=revision+1 WHERE id=project.id RETURNING * INTO project;
  ELSIF p_action='attach_file' THEN
   -- Explicit association of an existing file inside this same shared Team only.
   IF project.scope<>'team' OR project.id=team THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='browser_private_import';END IF;
   ctx:=workspace_team_file_working_v1(p_actor,p_session_hash,'select',jsonb_build_object('teamId',team,'fileId',p->>'fileId'));
   IF ctx->'file'->>'revision' IS DISTINCT FROM p->>'revision' OR ctx->'file'->>'versionId' IS DISTINCT FROM p->>'versionId' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_file_changed';END IF;
   INSERT INTO workspace_team_browser_links VALUES((p->>'fileId')::uuid,project.id);
  ELSIF p_action='create_folder' THEN
   ctx:=workspace_team_files_v1(p_actor,p_session_hash,'create_folder',(p-'projectId')||jsonb_build_object('teamId',team));
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_json(project),'result',ctx);
  ELSIF p_action='list' THEN
   ctx:=workspace_team_file_working_v1(p_actor,p_session_hash,'list',(p-'projectId')||jsonb_build_object('teamId',team));
   -- Project predicate precedes LIMIT; never filter a truncated Team page.
   SELECT coalesce(jsonb_agg(workspace_team_file_working_json(f.id) ORDER BY f.id),'[]'::jsonb) INTO listed FROM
    (SELECT f.id FROM workspace_team_files f WHERE (project.id=team OR EXISTS(SELECT 1 FROM workspace_team_browser_links l WHERE l.file_id=f.id AND l.project_id=project.id)) AND f.team_id=team AND f.working_tool IS NOT NULL AND f.trashed_at IS NULL AND f.head_version IS NOT NULL AND NOT workspace_team_file_purge_private.blocked(team,'file',f.id) AND workspace_team_folder_live(team,f.folder_id)
     AND (p->>'folderId' IS NULL OR f.folder_id=(p->>'folderId')::uuid) AND (p->>'cursor' IS NULL OR f.id>(p->>'cursor')::uuid)
     AND (coalesce(p->>'search','')='' OR position(lower(p->>'search') in lower(coalesce(f.working_title,'')||' '||f.name||' '||coalesce(f.working_creator_label,'')))>0) ORDER BY f.id LIMIT 51) f;
   ctx:=ctx||jsonb_build_object('files',CASE WHEN jsonb_array_length(listed)>50 THEN listed-50 ELSE listed END,'nextCursor',CASE WHEN jsonb_array_length(listed)>50 THEN listed->49->>'id' END);
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_json(project),'listing',ctx);
  END IF;
 END IF;
 IF key IS NOT NULL THEN INSERT INTO workspace_team_browser_operations VALUES(p_actor,key,fp,project.id);END IF;
 RETURN jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_json(project),'storageTeamId',team);
END $$;

CREATE FUNCTION public.workspace_team_file_browser_working(p_actor text,p_session_hash text,p_project uuid,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE project workspace_team_browser_projects;fid uuid;result jsonb;v workspace_team_file_versions;
BEGIN
 project:=workspace_team_file_browser_project(p_actor,p_project);
 IF p->>'teamId' IS DISTINCT FROM project.team_id::text THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_container';END IF;
 IF p_action NOT IN('begin','status','part','ticket','asset_commit','commit','read','select','resume','resolve','source_read') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_transfer_action';END IF;
 IF p_action IN('begin','read','select') THEN fid:=(p->>'fileId')::uuid;
 ELSIF p_action='resolve' THEN SELECT file_id INTO fid FROM workspace_team_file_working_uploads WHERE actor=p_actor AND team_id=project.team_id AND request_key=p->>'requestKey' AND manifest_sha256=p->>'sha256';
 ELSE SELECT file_id INTO fid FROM workspace_team_file_working_uploads WHERE id=(p->>'bundleId')::uuid AND actor=p_actor AND team_id=project.team_id;END IF;
 IF NOT(p_action='begin' AND fid IS NULL) AND (fid IS NULL OR (project.id<>project.team_id AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_links WHERE file_id=fid AND project_id=p_project))) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_project_file';END IF;
 IF p_action='source_read' THEN
  result:=workspace_team_file_working_v1(p_actor,p_session_hash,'part',p);
  IF result->>'state' IS DISTINCT FROM 'assetReady' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_source_not_ready';END IF;
  SELECT * INTO v FROM workspace_team_file_versions WHERE file_id=fid AND working_asset_id=(p->>'assetId')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_source';END IF;
  RETURN result||jsonb_build_object('object',jsonb_build_object('versionId',v.id,'bucket',v.storage_bucket,'path',v.storage_path,'mime',v.mime_type,'size',v.byte_size,'sha256',v.content_sha256));
 END IF;
 result:=workspace_team_file_working_v1(p_actor,p_session_hash,p_action,p);
 IF p_action='resolve' THEN
  result:=result||jsonb_build_object('sameSession',EXISTS(SELECT 1 FROM workspace_team_file_working_uploads WHERE id=(result->>'bundleId')::uuid AND actor=p_actor AND session_hash=p_session_hash));
 END IF;
 IF p_action='begin' AND project.id<>project.team_id THEN
  fid:=(result->>'fileId')::uuid;
  IF EXISTS(SELECT 1 FROM workspace_team_browser_links WHERE file_id=fid AND project_id<>p_project) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_project_changed';END IF;
  INSERT INTO workspace_team_browser_links VALUES(fid,p_project) ON CONFLICT(file_id) DO NOTHING;
 END IF;
 RETURN result;
END $$;

-- Metadata cleanup runs under the existing account lease AFTER canonical Team
-- file cleanup. No byte deletion, peer membership or retention is invented here.
CREATE FUNCTION public.workspace_team_file_browser_account_cleanup(p_actor text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE project workspace_team_browser_projects;n integer;
BEGIN
 FOR project IN SELECT * FROM workspace_team_browser_projects WHERE scope='mine' AND owner_id=p_actor FOR UPDATE LOOP
  IF EXISTS(SELECT 1 FROM workspace_team_files WHERE team_id=project.team_id)
   OR EXISTS(SELECT 1 FROM workspace_team_file_uploads WHERE team_id=project.team_id)
   OR EXISTS(SELECT 1 FROM workspace_team_file_working_uploads WHERE team_id=project.team_id)
   OR EXISTS(SELECT 1 FROM workspace_team_channels WHERE team_id=project.team_id)
   OR EXISTS(SELECT 1 FROM conversations WHERE workspace_team_id=project.team_id)
   OR EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=project.team_id AND user_id<>p_actor)
  THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_private_cleanup_pending';END IF;
  LOOP
   DELETE FROM workspace_team_folders f WHERE team_id=project.team_id AND NOT EXISTS(SELECT 1 FROM workspace_team_folders c WHERE c.parent_id=f.id);
   GET DIAGNOSTICS n=ROW_COUNT;EXIT WHEN n=0;
  END LOOP;
  IF EXISTS(SELECT 1 FROM workspace_team_folders WHERE team_id=project.team_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='browser_private_folders_pending';END IF;
  DELETE FROM workspace_team_file_operations WHERE team_id=project.team_id;
  DELETE FROM workspace_team_file_spaces WHERE team_id=project.team_id;
  DELETE FROM workspace_team_members WHERE team_id=project.team_id;
  DELETE FROM workspace_team_browser_projects WHERE id=project.id;
  UPDATE workspace_teams SET name='Deleted team',created_by='erased-team-actor',archived_at=coalesce(archived_at,clock_timestamp()) WHERE id=project.team_id;
 END LOOP;
 DELETE FROM workspace_team_browser_operations WHERE actor=p_actor;
END $$;

-- New personal writes join the already established deletion gate. Shared project
-- metadata has no author/owner assertion; deleting one member leaves it intact.
INSERT INTO account_erasure_private.guarded_tables VALUES('public','workspace_team_browser_projects',ARRAY['owner_id']),('public','workspace_team_browser_operations',ARRAY['actor']);
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.workspace_team_browser_projects FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('owner_id');
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.workspace_team_browser_operations FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('actor');

CREATE FUNCTION public.workspace_team_file_browser_fingerprint() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS(
 SELECT 'function:'||p.oid::regprocedure::text||':'||p.proowner||':'||coalesce(p.proacl::text,'default')||':'||pg_get_functiondef(p.oid) v FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 'workspace_team_file_browser_%'
 UNION ALL SELECT 'table:'||c.relname||':'||c.relrowsecurity||':'||c.relforcerowsecurity||':'||coalesce(c.relacl::text,'default') FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'workspace_team_browser_%'
 UNION ALL SELECT 'column:'||c.relname||':'||a.attnum||':'||a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),'') FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'workspace_team_browser_%' AND a.attnum>0 AND NOT a.attisdropped
 UNION ALL SELECT 'policy:'||c.relname||':'||p.polname||':'||p.polcmd::text||':'||p.polpermissive||':'||p.polroles::text||':'||coalesce(pg_get_expr(p.polqual,p.polrelid),'')||':'||coalesce(pg_get_expr(p.polwithcheck,p.polrelid),'') FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'workspace_team_browser_%'
 UNION ALL SELECT 'constraint:'||pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'workspace_team_browser_%'
 UNION ALL SELECT 'trigger:'||t.tgenabled::text||':'||pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname LIKE 'workspace_browser_%'
 UNION ALL SELECT 'index:'||pg_get_indexdef(i.indexrelid) FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'workspace_team_browser_%'
 ) SELECT encode(sha256(convert_to(coalesce(string_agg(v,',' ORDER BY v),''),'UTF8')),'hex') FROM parts
$$;

-- Additive body edits preserve original OIDs, owners, ACLs and all existing gates.
DO $$ DECLARE d text;o text;n text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_working_v1(text,text,text,jsonb)'::regprocedure);
 o:=$old$AND f.head_version IS NOT NULL AND public.workspace_team_folder_live(team,f.folder_id)$old$;
 n:=$new$AND f.head_version IS NOT NULL AND NOT workspace_team_file_purge_private.blocked(team,'file',f.id) AND public.workspace_team_folder_live(team,f.folder_id)$new$;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_working_purge_list_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_teams_v1(text,text,jsonb)'::regprocedure);
 o:=$old$ IF p_action NOT IN ('list','team','create_team'$old$;
 n:=$new$ IF EXISTS(SELECT 1 FROM public.workspace_team_browser_projects WHERE scope='mine' AND team_id=(p->>'teamId')::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
 IF p_action NOT IN ('list','team','create_team'$new$;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_team_dispatch_changed';END IF;d:=replace(d,o,n);
 o:=$old$WHERE wt.archived_at IS NULL AND NOT workspace_team_file_purge_private.blocked$old$;
 n:=$new$WHERE wt.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_projects b WHERE b.team_id=wt.id AND b.scope='mine') AND NOT workspace_team_file_purge_private.blocked$new$;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_team_list_changed';END IF;d:=replace(d,o,n);
 -- Hidden private containers have their own project quota; preserve the existing
 -- 100 real Team memberships and 50 members per Team without counting Meins.
 o:=$old$FROM workspace_team_members WHERE user_id=p_actor AND status IN ('active','invited'))>=100$old$;
 n:=$new$FROM workspace_team_members m WHERE user_id=p_actor AND status IN ('active','invited') AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_projects b WHERE b.team_id=m.team_id AND b.scope='mine'))>=100$new$;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_team_create_quota_changed';END IF;d:=replace(d,o,n);
 o:=$old$FROM workspace_team_members WHERE user_id=target AND status IN ('active','invited'))>=100$old$;
 n:=$new$FROM workspace_team_members m WHERE user_id=target AND status IN ('active','invited') AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_projects b WHERE b.team_id=m.team_id AND b.scope='mine'))>=100$new$;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_team_invite_quota_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('account_erasure_private.personal_cleanup(uuid,uuid)'::regprocedure);
 o:=$old$ DELETE FROM public.conversation_members WHERE user_id=owner;$old$;
 n:=o||E'\n PERFORM public.workspace_team_file_browser_account_cleanup(owner);';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_account_cleanup_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_team_file_purge_worker(text,uuid,uuid,jsonb)'::regprocedure);
 o:=$old$  UPDATE public.workspace_teams SET name='Deleted team',created_by='erased-team-actor' WHERE id=team;$old$;
 n:=E'  DELETE FROM public.workspace_team_browser_projects WHERE team_id=team;\n'||o;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_team_cleanup_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('account_erasure_private.fingerprint()'::regprocedure);
 o:='account_erasure_private.fingerprint_before_active_cleanup()||';
 n:=o||'public.workspace_team_file_browser_fingerprint()||';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_account_fingerprint_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('workspace_team_file_purge_private.fingerprint()'::regprocedure);
 o:='public.workspace_team_file_restore_fingerprint()||public.workspace_team_file_working_fingerprint()||';
 n:=o||'public.workspace_team_file_browser_fingerprint()||';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'browser_purge_fingerprint_changed';END IF;EXECUTE replace(d,o,n);
END $$;
DO $$ DECLARE f record;BEGIN
 FOR f IN SELECT oid::regprocedure p FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE 'workspace_team_file_browser_%' LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.p);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.p);
 END LOOP;
 -- Only the established leased cleanup function may invoke this internal helper.
 REVOKE ALL ON FUNCTION public.workspace_team_file_browser_account_cleanup(text) FROM service_role;
END $$;
COMMIT;

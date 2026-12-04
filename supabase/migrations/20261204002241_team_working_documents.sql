-- Iteration source, not a migration or activation. Uses the existing immutable
-- file/version/upload identities so every original is in the existing purge plan.
BEGIN;
ALTER TABLE public.workspace_team_file_uploads ADD COLUMN working_direct boolean NOT NULL DEFAULT false;
ALTER TABLE public.workspace_team_files ADD COLUMN working_tool text
 CHECK(working_tool IN('plans','shotmaker','continuity','dispos','screenplays','schedules','productionTemplates','analysis'));
ALTER TABLE public.workspace_team_files ADD COLUMN working_creator_label text CHECK(length(working_creator_label)<=160), ADD COLUMN working_title text CHECK(length(working_title)<=200);
ALTER TABLE public.workspace_team_file_versions ADD COLUMN working_asset_id uuid,
 ADD COLUMN working_editor_id text,ADD COLUMN working_editor_label text CHECK(length(working_editor_label)<=160);
CREATE UNIQUE INDEX workspace_team_working_asset ON public.workspace_team_file_versions(file_id,working_asset_id) WHERE working_asset_id IS NOT NULL;
ALTER TABLE public.workspace_team_folders ADD COLUMN working_tool_key text CHECK(working_tool_key IN('productionTemplates','analysis'));
ALTER TABLE public.workspace_team_folders ADD CONSTRAINT workspace_team_working_tool_root CHECK(working_tool_key IS NULL OR parent_id IS NULL AND system_key IS NULL AND tool_key IS NULL);
CREATE UNIQUE INDEX workspace_team_working_folder ON public.workspace_team_folders(team_id,working_tool_key) WHERE working_tool_key IS NOT NULL;
ALTER TABLE public.workspace_team_file_spaces ADD COLUMN working_folders_seeded boolean NOT NULL DEFAULT false;

-- Keep HEIC restricted to canonical Team originals; generic media uploads keep
-- their existing three-MIME API validation and no unbound HEIC ledger record.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.media_assets'::regclass AND conname='media_assets_mime_type_check') THEN
  ALTER TABLE public.media_assets DROP CONSTRAINT media_assets_mime_type_check;
  ALTER TABLE public.media_assets ADD CONSTRAINT media_assets_mime_type_check CHECK(mime_type IN('image/jpeg','image/png','image/webp') OR mime_type='image/heic' AND source_type='workspace_team_file');
 END IF;
 UPDATE storage.buckets SET allowed_mime_types=allowed_mime_types||ARRAY['image/heic'] WHERE id='protected-media' AND NOT allowed_mime_types@>ARRAY['image/heic'];
 UPDATE storage.buckets SET allowed_mime_types=allowed_mime_types||ARRAY['application/vnd.cinegenius.team-working+json'] WHERE id='workspace-team-files' AND NOT allowed_mime_types@>ARRAY['application/vnd.cinegenius.team-working+json'];
END $$;

CREATE TABLE public.workspace_team_file_working_uploads(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL,file_id uuid NOT NULL,folder_id uuid NOT NULL,
 actor text NOT NULL,session_hash text NOT NULL CHECK(session_hash~'^[a-f0-9]{64}$'),request_key text NOT NULL,fingerprint bytea NOT NULL,
 expected_revision integer NOT NULL CHECK(expected_revision>=0),folder_revision integer NOT NULL,
 manifest_sha256 text NOT NULL CHECK(manifest_sha256~'^[a-f0-9]{64}$'),manifest_size integer NOT NULL CHECK(manifest_size BETWEEN 1 AND 16777216),
 assets jsonb NOT NULL CHECK(jsonb_typeof(assets)='array' AND jsonb_array_length(assets)<=1000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),commit_until timestamptz NOT NULL DEFAULT clock_timestamp()+interval '30 minutes',
 committed_version uuid REFERENCES public.workspace_team_file_versions(id) ON DELETE CASCADE,
 FOREIGN KEY(team_id,file_id) REFERENCES public.workspace_team_files(team_id,id) ON DELETE CASCADE,
 FOREIGN KEY(team_id,folder_id) REFERENCES public.workspace_team_folders(team_id,id),UNIQUE(actor,request_key)
);
CREATE TABLE public.workspace_team_file_working_parts(
 bundle_id uuid NOT NULL REFERENCES public.workspace_team_file_working_uploads(id) ON DELETE CASCADE,
 asset_id uuid NOT NULL,upload_id uuid NOT NULL UNIQUE REFERENCES public.workspace_team_file_uploads(id) ON DELETE CASCADE,
 PRIMARY KEY(bundle_id,asset_id)
);
-- Manifest links name only immutable originals from the same canonical file.
CREATE TABLE public.workspace_team_file_working_links(
 manifest_id uuid NOT NULL REFERENCES public.workspace_team_file_versions(id) ON DELETE CASCADE,
 asset_id uuid NOT NULL,version_id uuid NOT NULL REFERENCES public.workspace_team_file_versions(id) ON DELETE CASCADE,
 PRIMARY KEY(manifest_id,asset_id)
);
CREATE TABLE public.workspace_team_file_working_runtime(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),enabled boolean NOT NULL DEFAULT false);
INSERT INTO public.workspace_team_file_working_runtime(singleton) VALUES(true);
DO $$ DECLARE n text;BEGIN
 FOREACH n IN ARRAY ARRAY['workspace_team_file_working_uploads','workspace_team_file_working_parts','workspace_team_file_working_links','workspace_team_file_working_runtime'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',n);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',n);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',n);
 END LOOP;
END $$;

CREATE FUNCTION public.workspace_team_working_folders_seed(p_team uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE t workspace_teams;s workspace_team_file_spaces;k text;label text;suffix integer;
BEGIN
 SELECT * INTO t FROM workspace_teams WHERE id=p_team AND archived_at IS NULL FOR UPDATE;IF NOT FOUND THEN RETURN;END IF;
 SELECT * INTO s FROM workspace_team_file_spaces WHERE team_id=p_team FOR UPDATE;IF NOT FOUND OR s.working_folders_seeded THEN RETURN;END IF;
 IF (SELECT count(*) FROM workspace_team_folders WHERE team_id=p_team)>198 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='working_folder_limit';END IF;
 FOREACH k IN ARRAY ARRAY['productionTemplates','analysis'] LOOP
  label:=CASE k WHEN 'productionTemplates' THEN 'Production templates' ELSE 'Analysis' END;suffix:=0;
  WHILE EXISTS(SELECT 1 FROM workspace_team_folders WHERE team_id=p_team AND parent_id IS NULL AND trashed_at IS NULL AND lower(normalize(name,NFC))=lower(label)) LOOP
   suffix:=suffix+1;IF suffix>200 THEN RAISE EXCEPTION 'working_folder_name_limit';END IF;
   label:=CASE k WHEN 'productionTemplates' THEN 'Production templates' ELSE 'Analysis' END||' (CineGenius '||suffix||')';
  END LOOP;
  INSERT INTO workspace_team_folders(id,team_id,working_tool_key,name,name_overridden,created_by)
  VALUES(md5(p_team::text||':workspace-team-working-folder-v1:'||k)::uuid,p_team,k,label,suffix>0,t.created_by);
 END LOOP;
 UPDATE workspace_team_file_spaces SET working_folders_seeded=true,revision=revision+1 WHERE team_id=p_team;
END $$;
DO $$ DECLARE d text;n text;t uuid;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_seed(uuid)'::regprocedure);
 n:=replace(d,'PERFORM public.workspace_team_tool_folders_seed(p_team);','PERFORM public.workspace_team_tool_folders_seed(p_team); PERFORM public.workspace_team_working_folders_seed(p_team);');
 IF n=d THEN RAISE EXCEPTION 'working_seed_dependency_changed';END IF;EXECUTE n;
 FOR t IN SELECT id FROM public.workspace_teams WHERE archived_at IS NULL LOOP PERFORM public.workspace_team_working_folders_seed(t);END LOOP;
END $$;

-- Same canonical profile display name already shared with active Team members.
-- Snapshot the label at authorship; client-provided names never enter this path.
CREATE FUNCTION public.workspace_team_file_working_label(p_actor text) RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT nullif(left(btrim(translate(regexp_replace(coalesce(display_name,''),'[[:cntrl:]]','','g'),U&'\202A\202B\202C\202D\202E\2066\2067\2068\2069','')),160),'') FROM profiles WHERE user_id=p_actor
$$;

CREATE FUNCTION public.workspace_team_file_working_json(p_file uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT public.workspace_team_file_json(f.id)||jsonb_build_object('tool',f.working_tool,'createdBy',f.uploaded_by,'lastEditedBy',v.working_editor_id,'createdByName',f.working_creator_label,'lastEditedByName',v.working_editor_label,'title',f.working_title)
 FROM workspace_team_files f JOIN workspace_team_file_versions v ON v.id=f.head_version AND v.file_id=f.id
 WHERE f.id=p_file AND f.working_tool IS NOT NULL AND v.mime_type='application/vnd.cinegenius.team-working+json'
$$;

-- Current parent/erasure checks precede every replay. A working part cannot be
-- committed via the old single-file API, even by its canonical owner.
CREATE FUNCTION public.workspace_team_file_working_legacy_guard(action text,p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF action IN('reserve','read_file','move_file') AND EXISTS(SELECT 1 FROM workspace_team_files WHERE id=(p->>'fileId')::uuid AND working_tool IS NOT NULL)
 OR p->>'uploadId' IS NOT NULL AND EXISTS(SELECT 1 FROM workspace_team_file_working_parts WHERE upload_id=(p->>'uploadId')::uuid)
 THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='working_separate_contract';END IF;
END $$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_files_v1(text,text,text,jsonb)'::regprocedure);
 n:=replace(d,'PERFORM public.workspace_team_file_purge_guard(p_actor,team,p_action,p);','PERFORM public.workspace_team_file_purge_guard(p_actor,team,p_action,p); PERFORM public.workspace_team_file_working_legacy_guard(p_action,p);');
 IF n=d THEN RAISE EXCEPTION 'working_dispatcher_guard_changed';END IF;
 d:=n;n:=replace(d,'AND f.head_version IS NOT NULL AND','AND f.working_tool IS NULL AND f.head_version IS NOT NULL AND');
 IF n=d THEN RAISE EXCEPTION 'working_legacy_list_changed';END IF;
 n:=replace(n,'folder.tool_key IS NOT NULL OR parent=folder.id','folder.tool_key IS NOT NULL OR folder.working_tool_key IS NOT NULL OR parent=folder.id');
 n:=replace(n,$old$WHEN mime_type LIKE 'image/%' AND committed_at IS NULL THEN 52428800$old$,$new$WHEN mime_type LIKE 'image/%' AND NOT working_direct AND committed_at IS NULL THEN 52428800$new$);
 n:=replace(n,$old$(committed_at IS NULL OR mime_type LIKE 'image/%')$old$,$new$(committed_at IS NULL OR mime_type LIKE 'image/%' AND NOT working_direct)$new$);EXECUTE n;
END $$;

CREATE FUNCTION public.workspace_team_file_working_v1(p_actor text,p_session_hash text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid:=(p->>'teamId')::uuid;ctx jsonb;bundle workspace_team_file_working_uploads;
 item workspace_team_files;folder workspace_team_folders;part workspace_team_file_uploads;v workspace_team_file_versions;
 aid uuid;uid uuid;vid uuid;fid uuid;owner_id text;fp bytea;descriptor jsonb;a jsonb;output jsonb;head uuid;
 k text;mime text;name text;tool text;charge bigint;expected integer;is_manifest boolean;
BEGIN
 IF p_action NOT IN('status','resolve') AND NOT EXISTS(SELECT 1 FROM workspace_team_file_working_runtime WHERE singleton AND enabled) THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='working_unavailable';END IF;
 IF p_action NOT IN('list','begin','status','part','ticket','asset_commit','commit','read','select','resume','resolve') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_action';END IF;
 -- Reuses the actual locked current membership, account and team-purge gates.
 ctx:=public.workspace_team_files_v1(p_actor,p_session_hash,'list',jsonb_build_object('teamId',team));
 IF p_action='list' THEN
  IF p->>'folderId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM workspace_team_folders WHERE id=(p->>'folderId')::uuid AND team_id=team AND public.workspace_team_folder_live(team,id)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='working_folder';END IF;
  IF length(p->>'search')>160 OR p->>'search'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_search';END IF;
  SELECT jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'teamRevision',ctx->'teamRevision','filesRevision',ctx->'filesRevision','role',ctx->'role',
   'folders',coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id,'revision',f.revision,'name',f.name,'parentId',f.parent_id,'tool',coalesce(f.tool_key,f.working_tool_key,CASE WHEN f.system_key IN('screenplays','schedules') THEN f.system_key END),'usesToolLabel',coalesce(f.tool_key,f.working_tool_key,CASE WHEN f.system_key IN('screenplays','schedules') THEN f.system_key END) IS NOT NULL AND NOT f.name_overridden,'live',public.workspace_team_folder_live(team,f.id)) ORDER BY f.id) FROM workspace_team_folders f WHERE f.team_id=team),'[]'::jsonb),
   'files',coalesce((SELECT jsonb_agg(public.workspace_team_file_working_json(f.id) ORDER BY f.id) FROM (SELECT f.id FROM workspace_team_files f WHERE f.team_id=team AND f.working_tool IS NOT NULL AND f.trashed_at IS NULL AND f.head_version IS NOT NULL AND public.workspace_team_folder_live(team,f.folder_id) AND (p->>'folderId' IS NULL OR f.folder_id=(p->>'folderId')::uuid) AND (p->>'cursor' IS NULL OR f.id>(p->>'cursor')::uuid) AND (coalesce(p->>'search','')='' OR position(lower(p->>'search') in lower(coalesce(f.working_title,'')||' '||f.name||' '||coalesce(f.working_creator_label,'')))>0) ORDER BY f.id LIMIT 51) f),'[]'::jsonb)) INTO output;
  IF jsonb_array_length(output->'files')>50 THEN output:=output||jsonb_build_object('nextCursor',output->'files'->49->'id');output:=jsonb_set(output,'{files}',(output->'files')-50);ELSE output:=output||jsonb_build_object('nextCursor',NULL);END IF;RETURN output;
 END IF;
 IF p_action IN('read','select') THEN
  SELECT * INTO item FROM workspace_team_files WHERE team_id=team AND id=(p->>'fileId')::uuid AND working_tool IS NOT NULL AND trashed_at IS NULL;
  IF NOT FOUND OR NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='working_file';END IF;
  PERFORM public.workspace_team_file_purge_guard(p_actor,team,'working_read',jsonb_build_object('fileId',item.id,'folderId',item.folder_id));
  IF p_action='select' THEN RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'file',public.workspace_team_file_working_json(item.id));END IF;
  IF item.head_version IS DISTINCT FROM (p->>'versionId')::uuid OR item.revision IS DISTINCT FROM (p->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_changed';END IF;
  aid:=(p->>'assetId')::uuid;
  IF aid IS NULL THEN SELECT * INTO v FROM workspace_team_file_versions WHERE id=item.head_version AND file_id=item.id AND mime_type='application/vnd.cinegenius.team-working+json';
  ELSE SELECT av.* INTO v FROM workspace_team_file_working_links l JOIN workspace_team_file_versions av ON av.id=l.version_id AND av.file_id=item.id WHERE l.manifest_id=item.head_version AND l.asset_id=aid;END IF;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='working_asset';END IF;
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'file',public.workspace_team_file_working_json(item.id),'object',jsonb_build_object('versionId',v.id,'bucket',v.storage_bucket,'path',v.storage_path,'mime',v.mime_type,'size',v.byte_size,'sha256',v.content_sha256));
 END IF;
 IF p_action='begin' THEN
  k:=p->>'key';IF k IS NULL OR k!~'^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_key';END IF;
  fp:=sha256(convert_to(p::text,'UTF8'));
  IF NOT pg_try_advisory_xact_lock(hashtextextended('team-working-request:'||p_actor||':'||k,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_busy';END IF;
  SELECT * INTO bundle FROM workspace_team_file_working_uploads WHERE actor=p_actor AND request_key=k;
  IF FOUND THEN
   IF bundle.fingerprint<>fp OR bundle.team_id<>team THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_key_reused';END IF;
  ELSE
   IF (p->>'teamRevision')::integer IS DISTINCT FROM (ctx->>'teamRevision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_changed';END IF;
   SELECT * INTO folder FROM workspace_team_folders WHERE team_id=team AND id=(p->>'folderId')::uuid;
   tool:=p->>'tool';
   IF NOT FOUND OR NOT public.workspace_team_folder_live(team,folder.id) OR folder.revision IS DISTINCT FROM (p->>'folderRevision')::integer
    OR tool IS NULL OR tool NOT IN('plans','shotmaker','continuity','dispos','screenplays','schedules','productionTemplates','analysis')
    OR coalesce(folder.tool_key,folder.working_tool_key,CASE WHEN folder.system_key IN('screenplays','schedules') THEN folder.system_key END) IS DISTINCT FROM tool
   THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_folder';END IF;
   PERFORM public.workspace_team_file_purge_guard(p_actor,team,'working_begin',p);
   IF p->>'sha256' IS NULL OR p->>'sha256'!~'^[a-f0-9]{64}$' OR (p->>'size') IS NULL OR (p->>'size')::integer NOT BETWEEN 1 AND 16777216 OR jsonb_typeof(p->'assets') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'assets')>1000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_manifest';END IF;
   charge:=(p->>'size')::integer;
   FOR a IN SELECT value FROM jsonb_array_elements(p->'assets') LOOP
    IF (a->>'id')::uuid IS NULL OR a->>'sha256' IS NULL OR a->>'sha256'!~'^[a-f0-9]{64}$' OR a->>'size' IS NULL OR (a->>'size')::integer NOT BETWEEN 1 AND 26214400 OR a->>'role' IS NULL OR a->>'mime' IS NULL OR a->>'role' NOT IN('source','original','thumbnail') OR a->>'mime' NOT IN('image/jpeg','image/png','image/heic','application/pdf','text/plain','text/csv','application/vnd.cinegenius.floorplan+json','application/vnd.cinegenius.shotmaker+json') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_asset';END IF;
    charge:=charge+(a->>'size')::integer;
   END LOOP;
   IF charge>1073741824 OR (SELECT count(DISTINCT (x->>'id')::uuid) FROM jsonb_array_elements(p->'assets') x)<>jsonb_array_length(p->'assets') THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='working_limit';END IF;
   expected:=(p->>'fileRevision')::integer;fid:=(p->>'fileId')::uuid;
   IF expected IS NULL OR expected<0 OR (fid IS NULL)<>(expected=0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_revision';END IF;
   IF fid IS NULL THEN
    IF (SELECT count(*) FROM workspace_team_files WHERE team_id=team)>=5000 OR (SELECT count(*) FROM workspace_team_file_working_uploads WHERE actor=p_actor AND committed_version IS NULL AND commit_until>clock_timestamp())>=5 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='working_limit';END IF;
    fid:=gen_random_uuid();name:=p->>'name';
    IF name IS NULL OR length(name) NOT BETWEEN 1 AND 160 OR name<>btrim(name) OR name~'[[:cntrl:]/\\]' OR name!~'\.cgwork$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_name';END IF;
    INSERT INTO workspace_team_files(id,team_id,folder_id,name,uploaded_by,working_tool,working_creator_label) VALUES(fid,team,folder.id,name,p_actor,tool,public.workspace_team_file_working_label(p_actor));
   ELSE
    SELECT * INTO item FROM workspace_team_files WHERE id=fid AND team_id=team AND trashed_at IS NULL FOR UPDATE;
    IF NOT FOUND OR item.working_tool IS DISTINCT FROM tool OR item.folder_id<>folder.id OR item.revision<>expected OR item.head_version IS DISTINCT FROM (p->>'versionId')::uuid THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_changed';END IF;
   END IF;
   IF EXISTS(SELECT 1 FROM workspace_team_file_working_gc g JOIN workspace_team_file_uploads u ON u.id=g.upload_id JOIN workspace_team_file_versions gc_version ON gc_version.id=u.version_id WHERE u.file_id=fid AND g.confirmed_at IS NULL AND EXISTS(SELECT 1 FROM jsonb_array_elements(p->'assets') gc_asset WHERE (gc_asset->>'id')::uuid=gc_version.working_asset_id)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_asset_retiring';END IF;
   INSERT INTO workspace_team_file_working_uploads(team_id,file_id,folder_id,actor,session_hash,request_key,fingerprint,expected_revision,folder_revision,manifest_sha256,manifest_size,assets)
   VALUES(team,fid,folder.id,p_actor,p_session_hash,k,fp,expected,folder.revision,p->>'sha256',(p->>'size')::integer,p->'assets') RETURNING * INTO bundle;
  END IF;
 ELSE
  IF p_action='resolve' THEN
   SELECT * INTO bundle FROM workspace_team_file_working_uploads WHERE team_id=team AND actor=p_actor AND request_key=p->>'requestKey' AND manifest_sha256=p->>'sha256' FOR UPDATE;
  ELSE
   SELECT * INTO bundle FROM workspace_team_file_working_uploads WHERE id=(p->>'bundleId')::uuid AND team_id=team AND actor=p_actor AND (session_hash=p_session_hash OR p_action IN('status','resume')) FOR UPDATE;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='working_upload';END IF;
 END IF;
 SELECT * INTO item FROM workspace_team_files WHERE id=bundle.file_id AND team_id=team AND trashed_at IS NULL FOR UPDATE;
 IF NOT FOUND OR NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='working_file';END IF;
 PERFORM public.workspace_team_file_purge_guard(p_actor,team,'working_upload',jsonb_build_object('fileId',item.id,'folderId',item.folder_id));
 owner_id:=item.uploaded_by;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||owner_id,0)) OR public.workspace_team_file_actor_blocked(owner_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_owner_unavailable';END IF;
 output:=jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'bundleId',bundle.id,'fileId',item.id,'folderId',bundle.folder_id,'createdBy',owner_id,'tool',item.working_tool,'requestKey',bundle.request_key,'commitUntil',bundle.commit_until);
 IF bundle.committed_version IS NOT NULL THEN RETURN output||jsonb_build_object('state','committed','committedVersionId',bundle.committed_version,'proof',jsonb_build_object('versionId',bundle.committed_version,'revision',bundle.expected_revision+1,'sha256',bundle.manifest_sha256,'size',bundle.manifest_size,'committedAt',(SELECT created_at FROM workspace_team_file_versions WHERE id=bundle.committed_version)),'file',public.workspace_team_file_working_json(item.id));END IF;
 IF bundle.commit_until<clock_timestamp() AND p_action NOT IN('resume','status','resolve') THEN RAISE EXCEPTION USING ERRCODE='PT410',MESSAGE='working_expired';END IF;
 IF item.revision<>greatest(1,bundle.expected_revision) OR (bundle.expected_revision=0 AND item.head_version IS NOT NULL) OR item.folder_id<>bundle.folder_id OR NOT EXISTS(SELECT 1 FROM workspace_team_folders WHERE id=bundle.folder_id AND revision=bundle.folder_revision) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_changed';END IF;
 IF p_action='resume' THEN
  IF p->>'requestKey' IS DISTINCT FROM bundle.request_key OR p->>'sha256' IS DISTINCT FROM bundle.manifest_sha256 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_resume_scope';END IF;
  -- Old provider paths stay registered but lose the live bundle association.
  -- Their tombstone/expiry cleanup can never remove a newly issued identity.
  DELETE FROM workspace_team_file_working_parts w USING workspace_team_file_uploads u WHERE w.bundle_id=bundle.id AND w.upload_id=u.id AND u.committed_at IS NULL AND (bundle.session_hash IS DISTINCT FROM p_session_hash OR u.commit_until<clock_timestamp() OR u.storage_cleaned_at IS NOT NULL);
  UPDATE workspace_team_file_working_uploads SET session_hash=p_session_hash,commit_until=clock_timestamp()+interval '30 minutes' WHERE id=bundle.id RETURNING * INTO bundle;
  output:=jsonb_set(output,'{commitUntil}',to_jsonb(bundle.commit_until));
 END IF;
 IF p_action IN('part','ticket') THEN
  UPDATE workspace_team_file_working_uploads SET commit_until=greatest(commit_until,clock_timestamp()+interval '30 minutes') WHERE id=bundle.id RETURNING * INTO bundle;
  output:=jsonb_set(output,'{commitUntil}',to_jsonb(bundle.commit_until));
 END IF;
 IF p_action IN('begin','status','resolve','resume') THEN RETURN output||jsonb_build_object('state','pending','sha256',bundle.manifest_sha256,'size',bundle.manifest_size,'assets',bundle.assets);END IF;
 aid:=coalesce((p->>'assetId')::uuid,bundle.id);is_manifest:=p->>'assetId' IS NULL;
 IF is_manifest THEN descriptor:=jsonb_build_object('id',aid,'role','manifest','mime','application/vnd.cinegenius.team-working+json','size',bundle.manifest_size,'sha256',bundle.manifest_sha256);
 ELSE SELECT value INTO descriptor FROM jsonb_array_elements(bundle.assets) WHERE (value->>'id')::uuid=aid;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='working_asset';END IF;END IF;
 SELECT * INTO v FROM workspace_team_file_versions WHERE file_id=item.id AND working_asset_id=aid;
 IF FOUND THEN
  IF EXISTS(SELECT 1 FROM workspace_team_file_working_gc g JOIN workspace_team_file_uploads u ON u.id=g.upload_id WHERE u.version_id=v.id AND g.confirmed_at IS NULL) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_asset_retiring';END IF;
  IF v.content_sha256 IS DISTINCT FROM descriptor->>'sha256' OR v.byte_size IS DISTINCT FROM (descriptor->>'size')::integer OR v.mime_type IS DISTINCT FROM descriptor->>'mime' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_asset_changed';END IF;
  IF NOT is_manifest THEN RETURN output||jsonb_build_object('state','assetReady','assetId',aid);END IF;
 END IF;
 SELECT u.* INTO part FROM workspace_team_file_working_parts w JOIN workspace_team_file_uploads u ON u.id=w.upload_id WHERE w.bundle_id=bundle.id AND w.asset_id=aid FOR UPDATE OF u;
 IF NOT FOUND THEN
  IF p_action NOT IN('part','ticket') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_not_uploaded';END IF;
  -- Reserve the provider's actual maximum while a token may still write. Images
  -- include staging + protected copy; after verified staging cleanup only the
  -- immutable actual version size is charged, permitting complete larger series.
  charge:=coalesce((SELECT sum(byte_size) FROM workspace_team_file_versions WHERE team_id=team),0)+coalesce((SELECT sum(CASE WHEN mime_type LIKE 'image/%' AND NOT working_direct AND committed_at IS NULL THEN 52428800 ELSE 26214400 END) FROM workspace_team_file_uploads WHERE team_id=team AND storage_cleaned_at IS NULL AND (committed_at IS NULL OR mime_type LIKE 'image/%' AND NOT working_direct)),0)+public.workspace_team_file_erasure_charge(team);
  IF charge+26214400>1073741824
   OR (SELECT count(*) FROM workspace_team_file_uploads WHERE owner_user_id=owner_id AND committed_at IS NULL AND storage_cleaned_at IS NULL)>=10
   OR (SELECT count(*) FROM workspace_team_file_versions WHERE file_id=item.id)+(SELECT count(*) FROM workspace_team_file_uploads WHERE file_id=item.id AND committed_at IS NULL)>=1800
  THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='working_quota';END IF;
  uid:=gen_random_uuid();vid:=gen_random_uuid();mime:=descriptor->>'mime';
  INSERT INTO workspace_team_file_uploads(id,team_id,folder_id,file_id,version_id,owner_user_id,session_hash,request_key,fingerprint,name,mime_type,byte_size,content_sha256,folder_revision,file_revision,storage_path,commit_until,storage_until,working_direct)
  VALUES(uid,team,item.folder_id,item.id,vid,owner_id,p_session_hash,'working-'||uid::text,bundle.fingerprint,aid::text,mime,(descriptor->>'size')::integer,descriptor->>'sha256',bundle.folder_revision,bundle.expected_revision,team::text||'/'||uid::text||'/original',bundle.commit_until,clock_timestamp()+interval '2 hours 5 minutes',true) RETURNING * INTO part;
  INSERT INTO workspace_team_file_working_parts(bundle_id,asset_id,upload_id) VALUES(bundle.id,aid,uid);
 END IF;
 IF part.committed_at IS NULL AND (part.commit_until<clock_timestamp() OR part.storage_cleaned_at IS NOT NULL) THEN
  DELETE FROM workspace_team_file_working_parts WHERE bundle_id=bundle.id AND asset_id=aid;
  RETURN public.workspace_team_file_working_v1(p_actor,p_session_hash,p_action,p);
 END IF;
 IF p_action='ticket' THEN UPDATE workspace_team_file_uploads SET storage_until=greatest(storage_until,clock_timestamp()+interval '2 hours 5 minutes') WHERE id=part.id;END IF;
 IF p_action IN('part','ticket') THEN RETURN output||jsonb_build_object('state','uploadRequired','assetId',CASE WHEN is_manifest THEN NULL ELSE aid END,'uploadId',part.id,'versionId',part.version_id,'ownerId',owner_id,'mime',part.mime_type,'size',part.byte_size,'sha256',part.content_sha256,'path',CASE WHEN part.mime_type LIKE 'image/%' THEN owner_id||'/'||replace(part.version_id::text,'-','')||'.'||CASE WHEN part.mime_type='image/jpeg' THEN 'jpg' ELSE substring(part.mime_type FROM 7) END ELSE part.storage_path END,'bucket',CASE WHEN part.mime_type LIKE 'image/%' THEN 'protected-media' ELSE 'workspace-team-files' END);END IF;
 IF p_action NOT IN('asset_commit','commit') OR (p_action='commit')<>is_manifest THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_commit_kind';END IF;
 IF p->>'verifiedSha256' IS DISTINCT FROM part.content_sha256 OR (p->>'verifiedSize')::integer IS DISTINCT FROM part.byte_size OR p->>'verifiedMime' IS DISTINCT FROM part.mime_type THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_unverified';END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id=p->>'bucket' AND o.name=p->>'path' AND (o.metadata->>'size')::bigint=part.byte_size AND o.metadata->>'mimetype'=part.mime_type) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_storage_unconfirmed';END IF;
 mime:=part.mime_type;
 IF mime LIKE 'image/%' THEN
  IF p->>'bucket'<>'protected-media' OR p->>'path' IS DISTINCT FROM (owner_id||'/'||replace(part.version_id::text,'-','')||'.'||CASE WHEN mime='image/jpeg' THEN 'jpg' ELSE substring(mime FROM 7) END)
   THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_media_unconfirmed';END IF;
  IF EXISTS(SELECT 1 FROM media_assets WHERE storage_path=p->>'path') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_media_parent';END IF;
 ELSE
  IF p->>'bucket' IS DISTINCT FROM 'workspace-team-files' OR p->>'path' IS DISTINCT FROM part.storage_path THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_path';END IF;
 END IF;
 IF is_manifest AND (p->>'verifiedTitle' IS NULL OR length(p->>'verifiedTitle') NOT BETWEEN 1 AND 200 OR btrim(p->>'verifiedTitle')='' OR p->>'verifiedTitle'~'[[:cntrl:]]') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_title_unverified';END IF;
 IF is_manifest AND EXISTS(SELECT 1 FROM jsonb_array_elements(bundle.assets) d WHERE NOT EXISTS(SELECT 1 FROM workspace_team_file_versions av WHERE av.file_id=item.id AND av.working_asset_id=(d->>'id')::uuid AND av.content_sha256=d->>'sha256' AND av.byte_size=(d->>'size')::integer AND av.mime_type=d->>'mime' AND NOT EXISTS(SELECT 1 FROM workspace_team_file_working_gc g JOIN workspace_team_file_uploads u ON u.id=g.upload_id WHERE u.version_id=av.id AND g.confirmed_at IS NULL))) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_assets_incomplete';END IF;
 INSERT INTO workspace_team_file_versions(id,team_id,file_id,uploaded_by,storage_bucket,storage_path,mime_type,byte_size,content_sha256,working_asset_id,working_editor_id,working_editor_label)
 VALUES(part.version_id,team,item.id,owner_id,p->>'bucket',p->>'path',mime,part.byte_size,part.content_sha256,aid,p_actor,public.workspace_team_file_working_label(p_actor));
 IF mime LIKE 'image/%' THEN
  INSERT INTO media_assets(storage_path,owner_user_id,reference_url,mime_type,content_sha256,source_type,source_id) VALUES(p->>'path',owner_id,'/api/media/'||(p->>'path'),mime,part.content_sha256,'workspace_team_file',part.version_id::text);
 END IF;
 UPDATE workspace_team_file_uploads SET committed_at=clock_timestamp() WHERE id=part.id;
 IF NOT is_manifest THEN RETURN output||jsonb_build_object('state','assetReady','assetId',aid);END IF;
 INSERT INTO workspace_team_file_working_links(manifest_id,asset_id,version_id) SELECT part.version_id,(d->>'id')::uuid,av.id FROM jsonb_array_elements(bundle.assets) d JOIN workspace_team_file_versions av ON av.file_id=item.id AND av.working_asset_id=(d->>'id')::uuid;
 UPDATE workspace_team_files SET head_version=part.version_id,working_title=p->>'verifiedTitle',revision=CASE WHEN bundle.expected_revision=0 THEN 1 ELSE revision+1 END,updated_at=clock_timestamp() WHERE id=item.id;
 UPDATE workspace_team_file_working_uploads SET committed_version=part.version_id WHERE id=bundle.id;
 UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;
 RETURN output||jsonb_build_object('state','committed','committedVersionId',part.version_id,'proof',jsonb_build_object('versionId',part.version_id,'revision',bundle.expected_revision+1,'sha256',bundle.manifest_sha256,'size',bundle.manifest_size,'committedAt',(SELECT created_at FROM workspace_team_file_versions WHERE id=part.version_id)),'file',public.workspace_team_file_working_json(item.id));
END $$;

-- Upload directly to the one final immutable object. There is no second image
-- staging ticket that could fill another 25 MiB after a small photo was checked.
-- The existing path tombstones and provider-token wait still govern deletion.
CREATE FUNCTION public.workspace_team_file_working_storage_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE u public.workspace_team_file_uploads;b public.workspace_team_file_working_uploads;f public.workspace_team_files;t public.workspace_teams;
BEGIN
 SELECT a.* INTO u FROM public.workspace_team_file_uploads a
 WHERE a.working_direct AND ((a.mime_type NOT LIKE 'image/%' AND NEW.bucket_id='workspace-team-files' AND NEW.name=a.storage_path)
 OR (a.mime_type LIKE 'image/%' AND NEW.bucket_id='protected-media' AND NEW.name=a.owner_user_id||'/'||replace(a.version_id::text,'-','')||'.'||CASE WHEN a.mime_type='image/jpeg' THEN 'jpg' ELSE substring(a.mime_type FROM 7) END));
 IF NOT FOUND THEN RETURN NEW;END IF;
 IF NOT EXISTS(SELECT 1 FROM public.workspace_team_file_working_runtime WHERE singleton AND enabled) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_storage_disabled';END IF;
 SELECT x.* INTO b FROM public.workspace_team_file_working_uploads x JOIN public.workspace_team_file_working_parts p ON p.bundle_id=x.id WHERE p.upload_id=u.id;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='working_storage_scope';END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||b.actor,0)) OR NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||u.owner_user_id,0))
 OR public.workspace_team_file_actor_blocked(b.actor) OR public.workspace_team_file_actor_blocked(u.owner_user_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_storage_account';END IF;
 SELECT * INTO t FROM public.workspace_teams WHERE id=b.team_id AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.workspace_team_members WHERE team_id=b.team_id AND user_id=b.actor AND status='active') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='working_storage_membership';END IF;
 SELECT * INTO f FROM public.workspace_team_files WHERE id=b.file_id AND team_id=b.team_id AND uploaded_by=u.owner_user_id AND trashed_at IS NULL;
 IF NOT FOUND OR f.folder_id<>b.folder_id OR f.revision<>greatest(1,b.expected_revision) OR (b.expected_revision=0 AND f.head_version IS NOT NULL)
 OR NOT public.workspace_team_folder_live(b.team_id,b.folder_id) OR NOT EXISTS(SELECT 1 FROM public.workspace_team_folders WHERE id=b.folder_id AND revision=b.folder_revision)
 OR b.commit_until<clock_timestamp() OR u.commit_until<clock_timestamp() OR u.session_hash IS DISTINCT FROM b.session_hash OR b.committed_version IS NOT NULL OR u.committed_at IS NOT NULL OR u.storage_cleaned_at IS NOT NULL
 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_storage_closed';END IF;
 PERFORM public.workspace_team_file_purge_guard(b.actor,b.team_id,'working_storage',jsonb_build_object('fileId',b.file_id,'folderId',b.folder_id,'uploadId',u.id));
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_team_working_storage BEFORE INSERT OR UPDATE ON storage.objects FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_working_storage_guard();

CREATE FUNCTION public.workspace_team_file_working_owner_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF OLD.working_tool IS NOT NULL AND (NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by OR NEW.working_tool IS DISTINCT FROM OLD.working_tool) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_creator_immutable';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_team_working_owner BEFORE UPDATE ON public.workspace_team_files FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_working_owner_guard();

-- Existing purge plans already include the canonical version and upload rows.
-- Suppress only the never-issued second image-staging path in this new protocol.
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('workspace_team_file_purge_private.plan(jsonb)'::regprocedure);
 n:=replace(d,$old$FROM jsonb_array_elements(s->'uploads') u WHERE u->>'storage_cleaned_at' IS NULL$old$,$new$FROM jsonb_array_elements(s->'uploads') u WHERE u->>'storage_cleaned_at' IS NULL AND NOT(coalesce((u->>'working_direct')::boolean,false) AND u->>'mime_type' LIKE 'image/%')$new$);
 IF n=d THEN RAISE EXCEPTION 'working_purge_plan_changed';END IF;EXECUTE n;
END $$;

-- Retain only an owner's minimal operation receipt when canonical content is
-- purged. A reservation ACK may have been lost, so a known bundle is optional
-- in the question and never revealed by this response. Completion is solely
-- the existing purge worker's completed state, never a missing root or 202.
CREATE TABLE workspace_team_file_purge_private.working_dispositions(
 actor_hash text NOT NULL,team_id uuid NOT NULL,key_hash text NOT NULL,
 manifest_hash text NOT NULL CHECK(manifest_hash~'^[a-f0-9]{64}$'),bundle_id uuid NOT NULL,
 request_id uuid NOT NULL REFERENCES workspace_team_file_purge_private.requests(id),
 PRIMARY KEY(actor_hash,team_id,key_hash,manifest_hash)
);
ALTER TABLE workspace_team_file_purge_private.working_dispositions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON workspace_team_file_purge_private.working_dispositions FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.workspace_team_file_working_purge_snapshot(p_team uuid,p_files uuid[]) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF (SELECT count(*) FROM(SELECT 1 FROM public.workspace_team_file_working_uploads WHERE team_id=p_team AND file_id=ANY(p_files) LIMIT 2001) bounded)>2000 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='working_purge_receipt_limit';END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('actorHash',workspace_team_file_purge_private.actor_hash(actor),'keyHash',workspace_team_file_purge_private.path_hash(request_key),'manifestHash',manifest_sha256,'bundleId',id) ORDER BY id) FROM public.workspace_team_file_working_uploads WHERE team_id=p_team AND file_id=ANY(p_files)),'[]');
END $$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('workspace_team_file_purge_private.snapshot(uuid,text,uuid)'::regprocedure);
 n:=replace(d,' RETURN result;',E' result:=result||jsonb_build_object(\'workingReceipts\',public.workspace_team_file_working_purge_snapshot(team,fids));\n RETURN result;');
 IF n=d THEN RAISE EXCEPTION 'working_purge_snapshot_dependency_changed';END IF;EXECUTE n;
 d:=pg_get_functiondef('public.workspace_team_file_purges_v1(text,text,text,jsonb)'::regprocedure);
 n:=replace(d,' INSERT INTO workspace_team_file_purge_private.upload_dispositions(actor_hash,team_id,key_hash,upload_id,request_id)',E' INSERT INTO workspace_team_file_purge_private.working_dispositions(actor_hash,team_id,key_hash,manifest_hash,bundle_id,request_id) SELECT x->>\'actorHash\',team,x->>\'keyHash\',x->>\'manifestHash\',(x->>\'bundleId\')::uuid,r.id FROM jsonb_array_elements(s->\'workingReceipts\') x ON CONFLICT DO NOTHING;\n INSERT INTO workspace_team_file_purge_private.upload_dispositions(actor_hash,team_id,key_hash,upload_id,request_id)');
 IF n=d THEN RAISE EXCEPTION 'working_purge_acceptance_dependency_changed';END IF;EXECUTE n;
END $$;

CREATE FUNCTION public.workspace_team_file_working_disposition(p_actor text,p_session_hash text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE outcome text:='unresolved';team uuid:=(p->>'teamId')::uuid;requested uuid:=(p->>'bundleId')::uuid;
BEGIN
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='working_account';END IF;
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_account_blocked';END IF;
 IF team IS NULL OR p->>'requestKey' IS NULL OR p->>'requestKey'!~'^[A-Za-z0-9_-]{8,128}$' OR p->>'sha256' IS NULL OR p->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_disposition_scope';END IF;
 SELECT CASE WHEN q.state='completed' THEN 'deleted' ELSE 'deleting' END INTO outcome
 FROM workspace_team_file_purge_private.working_dispositions d JOIN workspace_team_file_purge_private.requests q ON q.id=d.request_id
 WHERE d.actor_hash=workspace_team_file_purge_private.actor_hash(p_actor) AND d.team_id=team AND d.key_hash=workspace_team_file_purge_private.path_hash(p->>'requestKey') AND d.manifest_hash=p->>'sha256' AND (requested IS NULL OR d.bundle_id=requested);
 RETURN jsonb_build_object('version',1,'kind','team_working_disposition','readOnly',true,'accountId',p_actor,'teamId',team,'requestKey',p->>'requestKey','sha256',p->>'sha256','bundleId',requested,'state',coalesce(outcome,'unresolved'));
END $$;


-- Expired unfinished provider objects are reclaimable at the existing upload
-- deadline + reviewed writer grace. This never removes a published version,
-- manifest, private native original, bundle receipt or resumable file identity.
CREATE TABLE public.workspace_team_file_working_gc(
 upload_id uuid PRIMARY KEY REFERENCES public.workspace_team_file_uploads(id) ON DELETE CASCADE,
 team_id uuid NOT NULL,file_id uuid NOT NULL,bucket text NOT NULL CHECK(bucket IN('workspace-team-files','protected-media')),
 path text NOT NULL,not_before timestamptz NOT NULL,runtime_fingerprint text NOT NULL,
 lease uuid,lease_until timestamptz,confirmed_at timestamptz,
 UNIQUE(bucket,path)
);
ALTER TABLE public.workspace_team_file_working_gc ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_team_file_working_gc FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.workspace_team_file_working_gc TO service_role;
-- A verified media part is still unpublished until some immutable manifest
-- actually links it. Existing published history pins its originals indefinitely;
-- no retention period is fabricated here. Active editors pin their declared IDs.
CREATE FUNCTION public.workspace_team_file_working_gc_eligible(p_upload uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT u.working_direct AND u.storage_cleaned_at IS NULL AND (
  u.committed_at IS NULL OR EXISTS(
   SELECT 1 FROM public.workspace_team_file_versions v WHERE v.id=u.version_id AND v.file_id=u.file_id AND v.working_asset_id IS NOT NULL
    AND v.mime_type<>'application/vnd.cinegenius.team-working+json'
    AND NOT EXISTS(SELECT 1 FROM public.workspace_team_file_working_links WHERE version_id=v.id OR manifest_id=v.id)
    AND NOT EXISTS(SELECT 1 FROM public.workspace_team_files WHERE head_version=v.id)
    AND NOT EXISTS(SELECT 1 FROM public.workspace_team_file_working_uploads b WHERE b.file_id=u.file_id AND b.committed_version IS NULL AND b.commit_until>=clock_timestamp()
      AND EXISTS(SELECT 1 FROM jsonb_array_elements(b.assets) a WHERE (a->>'id')::uuid=v.working_asset_id))
  )) FROM public.workspace_team_file_uploads u WHERE u.id=p_upload
$$;
CREATE FUNCTION public.workspace_team_file_working_gc_worker(p_action text,p_upload uuid DEFAULT NULL,p_token uuid DEFAULT NULL,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE cfg workspace_team_file_purge_private.runtime;u public.workspace_team_file_uploads;
 g public.workspace_team_file_working_gc;runtime_hash text;team uuid;image boolean;object_path text;object_bucket text;
BEGIN
 IF p_action NOT IN('claim','next','confirm') OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_gc_action';END IF;
 SELECT * INTO cfg FROM workspace_team_file_purge_private.runtime WHERE singleton;
 IF cfg.enabled IS DISTINCT FROM true OR cfg.writer_since IS NULL OR cfg.finish_grace_seconds IS NULL OR coalesce(length(cfg.evidence),0)<20 OR cfg.reviewed_fingerprint IS DISTINCT FROM workspace_team_file_purge_private.fingerprint() THEN RETURN jsonb_build_object('state','review');END IF;
 runtime_hash:=md5(jsonb_build_object('writer',cfg.writer_since,'grace',cfg.finish_grace_seconds,'evidence',cfg.evidence)::text);
 IF p_action='claim' THEN
  SELECT * INTO u FROM public.workspace_team_file_uploads x WHERE public.workspace_team_file_working_gc_eligible(x.id)
   AND x.created_at>=cfg.writer_since AND x.commit_until<clock_timestamp() AND x.storage_until+make_interval(secs=>cfg.finish_grace_seconds)<=clock_timestamp()
   AND NOT EXISTS(SELECT 1 FROM public.workspace_team_file_working_gc z WHERE z.upload_id=x.id AND (z.confirmed_at IS NOT NULL OR z.lease_until>=clock_timestamp()))
   ORDER BY x.storage_until,x.id LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('state','idle');END IF;
 ELSE
  SELECT x.* INTO u FROM public.workspace_team_file_uploads x JOIN public.workspace_team_file_working_gc z ON z.upload_id=x.id WHERE z.upload_id=p_upload;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_gc_missing';END IF;
 END IF;
 team:=u.team_id;
 -- Identical team-first lock order to upload, resume and permanent purge.
 PERFORM 1 FROM public.workspace_teams WHERE id=team FOR UPDATE NOWAIT;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','review');END IF;
 SELECT * INTO u FROM public.workspace_team_file_uploads WHERE id=u.id FOR UPDATE;
 SELECT * INTO g FROM public.workspace_team_file_working_gc WHERE upload_id=u.id FOR UPDATE;
 IF p_action='claim' THEN
  IF g.upload_id IS NOT NULL AND (g.confirmed_at IS NOT NULL OR g.lease_until>=clock_timestamp()) THEN RETURN jsonb_build_object('state','busy');END IF;
 ELSE
  IF p_token IS NULL OR g.lease IS DISTINCT FROM p_token OR g.lease_until IS NULL OR g.lease_until<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_gc_lease';END IF;
  IF g.confirmed_at IS NOT NULL THEN RETURN jsonb_build_object('state','cleaned','uploadId',u.id,'teamId',team);END IF;
 END IF;
 IF public.workspace_team_file_working_gc_eligible(u.id) IS DISTINCT FROM true OR u.created_at<cfg.writer_since OR u.commit_until>=clock_timestamp()
 OR u.storage_until+make_interval(secs=>cfg.finish_grace_seconds)>clock_timestamp()
 
 OR public.workspace_team_file_has_open_copy(u.id)
 OR workspace_team_file_purge_private.blocked(team,'file',u.file_id)
 THEN RETURN jsonb_build_object('state','review','uploadId',u.id,'teamId',team);END IF;
 image:=u.mime_type LIKE 'image/%';object_bucket:=CASE WHEN image THEN 'protected-media' ELSE 'workspace-team-files' END;
 object_path:=CASE WHEN image THEN u.owner_user_id||'/'||replace(u.version_id::text,'-','')||'.'||CASE WHEN u.mime_type='image/jpeg' THEN 'jpg' ELSE substring(u.mime_type FROM 7) END ELSE u.storage_path END;
 IF EXISTS(SELECT 1 FROM public.media_assets a WHERE a.storage_path=object_path AND (u.committed_at IS NULL OR a.owner_user_id IS DISTINCT FROM u.owner_user_id OR a.source_type IS DISTINCT FROM 'workspace_team_file' OR a.source_id IS DISTINCT FROM u.version_id::text)) THEN RETURN jsonb_build_object('state','review','uploadId',u.id,'teamId',team);END IF;
 IF p_action='claim' THEN
  -- Retire the exact old association before yielding any provider target. Resume
  -- allocates a fresh upload/version/path; old signed tickets cannot revive this.
  DELETE FROM public.workspace_team_file_working_parts WHERE upload_id=u.id;
  INSERT INTO public.workspace_team_file_working_gc(upload_id,team_id,file_id,bucket,path,not_before,runtime_fingerprint,lease,lease_until)
  VALUES(u.id,team,u.file_id,object_bucket,object_path,u.storage_until+make_interval(secs=>cfg.finish_grace_seconds),runtime_hash,gen_random_uuid(),clock_timestamp()+interval '2 minutes')
  ON CONFLICT(upload_id) DO UPDATE SET lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '2 minutes' RETURNING * INTO g;
  IF g.runtime_fingerprint IS DISTINCT FROM runtime_hash THEN RETURN jsonb_build_object('state','review','uploadId',u.id,'teamId',team);END IF;
  RETURN jsonb_build_object('state','claimed','uploadId',u.id,'teamId',team,'token',g.lease);
 END IF;
 IF g.runtime_fingerprint IS DISTINCT FROM runtime_hash OR g.team_id<>team OR g.file_id<>u.file_id OR g.bucket<>object_bucket OR g.path<>object_path OR g.not_before>clock_timestamp()
 OR EXISTS(SELECT 1 FROM public.workspace_team_file_working_parts WHERE upload_id=u.id) THEN RETURN jsonb_build_object('state','review','uploadId',u.id,'teamId',team);END IF;
 IF p_action='next' THEN RETURN jsonb_build_object('state','target','uploadId',u.id,'teamId',team,'bucket',g.bucket,'path',g.path);END IF;
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id=g.bucket AND name=g.path) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_gc_not_absent';END IF;
 -- Only the server worker reaches confirm, after SDK remove + exact GET info404.
 DELETE FROM public.media_assets WHERE storage_path=g.path AND owner_user_id=u.owner_user_id AND source_type='workspace_team_file' AND source_id=u.version_id::text;
 DELETE FROM public.workspace_team_file_versions WHERE id=u.version_id AND file_id=u.file_id;
 UPDATE public.workspace_team_file_uploads SET storage_cleaned_at=clock_timestamp() WHERE id=u.id;
 UPDATE public.workspace_team_file_working_gc SET confirmed_at=clock_timestamp() WHERE upload_id=u.id;
 RETURN jsonb_build_object('state','cleaned','uploadId',u.id,'teamId',team);
END $$;
-- The old image staging endpoint must not confirm cleanup of the never-issued
-- extra staging path while a direct working original still occupies storage.
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_stage_cleanup(uuid,boolean)'::regprocedure);
 n:=replace(d,'IF NOT FOUND THEN RETURN NULL;END IF;', 'IF NOT FOUND OR upload.working_direct THEN RETURN NULL;END IF;');
 IF n=d THEN RAISE EXCEPTION 'working_gc_legacy_stage_dependency';END IF;EXECUTE n;
END $$;


-- Two exact data minimization transitions under the current leased account
-- job. No generic version editing, creator reassignment or disabled guard.
CREATE FUNCTION public.workspace_team_file_working_scrub_allowed(p_table text,p_old jsonb,p_new jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE req text:=current_setting('cg.team_erasure_request',true);token text:=current_setting('cg.team_erasure_token',true);r account_erasure_private.requests;
BEGIN
 IF coalesce(req,'')!~'^[a-f0-9-]{36}$' OR coalesce(token,'')!~'^[a-f0-9-]{36}$' THEN RETURN false;END IF;
 r:=account_erasure_private.team_assert_lease(req::uuid,token::uuid);
 IF p_table='workspace_team_file_versions' THEN
  RETURN p_old->>'working_editor_id'=r.owner_id AND p_new->>'working_editor_id' IS NULL AND p_new->>'working_editor_label' IS NULL
   AND p_old-ARRAY['working_editor_id','working_editor_label']=p_new-ARRAY['working_editor_id','working_editor_label'];
 END IF;
 IF p_table='workspace_team_files' THEN
  RETURN p_old->>'working_tool' IS NOT NULL AND p_old->>'uploaded_by'=r.owner_id AND p_new->>'head_version' IS NULL
   AND (p_new->>'revision')::integer=(p_old->>'revision')::integer+1
   AND p_old-ARRAY['head_version','revision','updated_at']=p_new-ARRAY['head_version','revision','updated_at'];
 END IF;RETURN false;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
DO $$ DECLARE d text;n text;i integer;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_reconcile_guard()'::regprocedure);
 n:=replace(d,$old$IF to_jsonb(NEW) IS DISTINCT FROM to_jsonb(OLD) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_version_immutable';END IF;$old$,$new$IF to_jsonb(NEW) IS DISTINCT FROM to_jsonb(OLD) AND NOT public.workspace_team_file_working_scrub_allowed(TG_TABLE_NAME,to_jsonb(OLD),to_jsonb(NEW)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_version_immutable';END IF;$new$);
 IF n=d THEN RAISE EXCEPTION 'working_version_scrub_dependency';END IF;EXECUTE n;
 d:=pg_get_functiondef('account_erasure_private.write_guard()'::regprocedure);i:=position(E'\nbegin\n' in lower(d));
 IF i=0 THEN RAISE EXCEPTION 'working_account_scrub_dependency';END IF;
 n:=substr(d,1,i+6)||E' IF TG_OP=\'UPDATE\' AND TG_TABLE_SCHEMA=\'public\' AND TG_TABLE_NAME IN(\'workspace_team_files\',\'workspace_team_file_versions\') AND public.workspace_team_file_working_scrub_allowed(TG_TABLE_NAME,to_jsonb(OLD),to_jsonb(NEW)) THEN RETURN NEW;END IF;\n'||substr(d,i+7);EXECUTE n;
END $$;

-- Working content belongs to its immutable original creator. Erasing a later
-- contributor removes their account attribution/unfinished write associations,
-- not another member's shared document. No personal label is kept as fallback.
CREATE FUNCTION public.workspace_team_file_working_erase_contributor(p_request uuid,p_token uuid,p_limit integer DEFAULT 20) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE r account_erasure_private.requests;b record;v record;changed integer:=0;
BEGIN
 r:=account_erasure_private.team_assert_lease(p_request,p_token);
 PERFORM set_config('cg.team_erasure_request',r.id::text,true);PERFORM set_config('cg.team_erasure_token',p_token::text,true);
 IF p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='working_erasure_limit';END IF;
 FOR b IN SELECT id,team_id FROM public.workspace_team_file_working_uploads WHERE actor=r.owner_id ORDER BY team_id,id LIMIT p_limit LOOP
  PERFORM 1 FROM public.workspace_teams WHERE id=b.team_id FOR UPDATE;
  -- Canonical upload rows/paths remain for expiry/purge. Removing the bundle
  -- association immediately closes any outstanding signed direct upload.
  DELETE FROM public.workspace_team_file_working_uploads WHERE id=b.id AND actor=r.owner_id;
  changed:=changed+1;
 END LOOP;
 FOR v IN SELECT id,team_id FROM public.workspace_team_file_versions WHERE working_editor_id=r.owner_id ORDER BY team_id,id LIMIT p_limit LOOP
  PERFORM 1 FROM public.workspace_teams WHERE id=v.team_id FOR UPDATE;
  UPDATE public.workspace_team_file_versions SET working_editor_id=NULL,working_editor_label=NULL WHERE id=v.id AND working_editor_id=r.owner_id;
  UPDATE public.workspace_team_file_spaces SET revision=revision+1 WHERE team_id=v.team_id;
  changed:=changed+1;
 END LOOP;
 RETURN changed>0;
END $$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_file_erasure(uuid,uuid,text,jsonb)'::regprocedure);
 n:=replace(d,$old$ IF p_action='prepare' THEN$old$,$new$ IF p_action='prepare' THEN
  IF public.workspace_team_file_working_erase_contributor(p_request,p_token,lim) THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;$new$);
 IF n=d THEN RAISE EXCEPTION 'working_contributor_prepare_dependency';END IF;d:=n;
 -- The old mixed-upload model could reassign a legacy file to its survivor.
 -- New working roots are creator-owned throughout; all their versions have that
 -- same owner. Clear their head and remove their actual versions, never rewrite
 -- creator identity to satisfy the old survivor branch.
 n:=replace(d,$old$UPDATE public.workspace_team_files SET head_version=survivor.id,uploaded_by=coalesce(survivor.uploaded_by,'erased-team-actor'),revision=revision+1,updated_at=clock_timestamp() WHERE id=f.id;$old$,$new$IF f.working_tool IS NULL THEN
   UPDATE public.workspace_team_files SET head_version=survivor.id,uploaded_by=coalesce(survivor.uploaded_by,'erased-team-actor'),revision=revision+1,updated_at=clock_timestamp() WHERE id=f.id;
   ELSE
    IF survivor.id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='working_creator_scope';END IF;
    UPDATE public.workspace_team_files SET head_version=NULL,revision=revision+1,updated_at=clock_timestamp() WHERE id=f.id;
   END IF;$new$);
 IF n=d THEN RAISE EXCEPTION 'working_owner_erasure_dependency';END IF;EXECUTE n;
 d:=pg_get_functiondef('account_erasure_private.team_own_rows(text)'::regprocedure);
 n:=replace(d,'SELECT EXISTS(',E'SELECT EXISTS(SELECT 1 FROM public.workspace_team_file_working_uploads WHERE actor=owner) OR EXISTS(SELECT 1 FROM public.workspace_team_file_versions WHERE working_editor_id=owner) OR EXISTS(');
 IF n=d THEN RAISE EXCEPTION 'working_erasure_remaining_dependency';END IF;EXECUTE n;
END $$;

-- Bind the new schema/guards into the existing reviewed purge fingerprint.
CREATE FUNCTION public.workspace_team_file_working_fingerprint() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS(
 SELECT 'private-column:'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||coalesce(c.relacl::text,'default')||':'||c.relrowsecurity v FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE c.oid='workspace_team_file_purge_private.working_dispositions'::regclass
 UNION ALL SELECT 'function:'||p.oid::regprocedure::text||coalesce(p.proacl::text,'default')||pg_get_functiondef(p.oid) v FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND (p.proname LIKE 'workspace_team_file_working_%' OR p.proname='workspace_team_working_folders_seed')
 UNION ALL SELECT 'column:'||c.relname||':'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||coalesce(c.relacl::text,'default')||':'||c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname='public' AND c.relname IN('workspace_team_files','workspace_team_file_versions','workspace_team_file_uploads','workspace_team_folders','workspace_team_file_spaces','workspace_team_file_working_uploads','workspace_team_file_working_parts','workspace_team_file_working_links','workspace_team_file_working_runtime','workspace_team_file_working_gc')
 UNION ALL SELECT 'constraint:'||c.relname||':'||pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'workspace_team_file%'
 UNION ALL SELECT 'trigger:'||t.tgname||':'||t.tgenabled::text||':'||pg_get_triggerdef(t.oid) FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgname IN('workspace_team_working_storage','workspace_team_working_owner')
 UNION ALL SELECT 'policy:'||p.polname||':'||p.polcmd::text||':'||p.polroles::text||':'||coalesce(pg_get_expr(p.polqual,p.polrelid),'')||':'||coalesce(pg_get_expr(p.polwithcheck,p.polrelid),'') FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'workspace_team_file_working_%'
 ) SELECT encode(sha256(convert_to(coalesce(string_agg(v,',' ORDER BY v),''),'UTF8')),'hex') FROM parts
$$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('workspace_team_file_purge_private.fingerprint()'::regprocedure);
 n:=replace(d,$old$convert_to(coalesce(string_agg(value,$old$,$new$convert_to(public.workspace_team_file_working_fingerprint()||coalesce(string_agg(value,$new$);
 IF n=d THEN RAISE EXCEPTION 'working_fingerprint_dependency_changed';END IF;EXECUTE n;
END $$;

DO $$ DECLARE f regprocedure;BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND (p.proname LIKE 'workspace_team_file_working_%' OR p.proname='workspace_team_working_folders_seed') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f);
 END LOOP;
END $$;
COMMIT;

-- Shared Team files. Separate from local Meins and from chat-attachment identity.
-- Candidate only: apply through the reviewed migration/activation procedure.
-- Existing image APIs keep their own4MiB checks. Team image originals need the
-- same private writer to accept25MiB; retain MIME/RLS settings and any higher cap.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='protected-media' AND public=false) THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='team_files_private_media_bucket_required';END IF;
 UPDATE storage.buckets SET file_size_limit=26214400 WHERE id='protected-media' AND file_size_limit IS NOT NULL AND file_size_limit<26214400;
END $$;
CREATE TABLE public.workspace_team_file_spaces(
 team_id uuid PRIMARY KEY REFERENCES public.workspace_teams(id),revision integer NOT NULL DEFAULT 1 CHECK(revision>0)
);
CREATE TABLE public.workspace_team_folders(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL REFERENCES public.workspace_teams(id),
 parent_id uuid,system_key text CHECK(system_key IN ('dispos','schedules','screenplays','locations','plans','crew','cast','appointments','safety')),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 160 AND name=btrim(name) AND name !~ '[[:cntrl:]/\\]'),
 name_overridden boolean NOT NULL DEFAULT false,created_by text NOT NULL,revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),trashed_at timestamptz,
 UNIQUE(team_id,id),FOREIGN KEY(team_id,parent_id) REFERENCES public.workspace_team_folders(team_id,id),
 CHECK(system_key IS NULL OR parent_id IS NULL)
);
CREATE UNIQUE INDEX workspace_team_folder_system ON public.workspace_team_folders(team_id,system_key) WHERE system_key IS NOT NULL;
CREATE UNIQUE INDEX workspace_team_folder_name ON public.workspace_team_folders(team_id,coalesce(parent_id::text,''),lower(normalize(name,NFC))) WHERE trashed_at IS NULL;
CREATE TABLE public.workspace_team_files(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL REFERENCES public.workspace_teams(id),folder_id uuid NOT NULL,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 160 AND name=btrim(name) AND name !~ '[[:cntrl:]/\\]'),
 uploaded_by text NOT NULL,head_version uuid,revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),trashed_at timestamptz,
 UNIQUE(team_id,id),FOREIGN KEY(team_id,folder_id) REFERENCES public.workspace_team_folders(team_id,id)
);
CREATE UNIQUE INDEX workspace_team_file_name ON public.workspace_team_files(team_id,folder_id,lower(normalize(name,NFC))) WHERE trashed_at IS NULL;
CREATE TABLE public.workspace_team_file_versions(
 id uuid PRIMARY KEY,team_id uuid NOT NULL,file_id uuid NOT NULL,uploaded_by text NOT NULL,
 storage_bucket text NOT NULL CHECK(storage_bucket IN ('workspace-team-files','protected-media')),storage_path text NOT NULL UNIQUE,
 mime_type text NOT NULL,byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 26214400),
 content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[a-f0-9]{64}$'),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(file_id,id),FOREIGN KEY(team_id,file_id) REFERENCES public.workspace_team_files(team_id,id)
);
ALTER TABLE public.workspace_team_files ADD FOREIGN KEY(id,head_version) REFERENCES public.workspace_team_file_versions(file_id,id) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE public.workspace_team_file_uploads(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL REFERENCES public.workspace_teams(id),folder_id uuid NOT NULL,
 file_id uuid NOT NULL,version_id uuid NOT NULL DEFAULT gen_random_uuid(),owner_user_id text NOT NULL,session_hash text NOT NULL CHECK(session_hash ~ '^[a-f0-9]{64}$'),
 request_key text NOT NULL,fingerprint bytea NOT NULL,name text NOT NULL,mime_type text NOT NULL,
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 26214400),content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[a-f0-9]{64}$'),
 folder_revision integer NOT NULL,file_revision integer NOT NULL,storage_path text NOT NULL UNIQUE,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),commit_until timestamptz NOT NULL,storage_until timestamptz NOT NULL,
 committed_at timestamptz,storage_cleaned_at timestamptz,UNIQUE(owner_user_id,request_key),FOREIGN KEY(team_id,folder_id) REFERENCES public.workspace_team_folders(team_id,id)
);
CREATE TABLE public.workspace_team_file_operations(
 actor text NOT NULL,request_key text NOT NULL,team_id uuid NOT NULL REFERENCES public.workspace_teams(id),fingerprint bytea NOT NULL,result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(actor,request_key)
);
CREATE INDEX workspace_team_file_list ON public.workspace_team_files(team_id,folder_id,id);
CREATE INDEX workspace_team_upload_expiry ON public.workspace_team_file_uploads(storage_until) WHERE committed_at IS NULL;
DO $$ DECLARE tab text;BEGIN
 FOREACH tab IN ARRAY ARRAY['workspace_team_file_spaces','workspace_team_folders','workspace_team_files','workspace_team_file_versions','workspace_team_file_uploads','workspace_team_file_operations'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',tab);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',tab);
 END LOOP;
END $$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('workspace-team-files','workspace-team-files',false,26214400,ARRAY['application/pdf','image/jpeg','image/png','image/webp','text/plain','text/csv','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
 ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Images keep the required protected-media writer and immutable first-parent ledger.
ALTER TABLE public.media_assets DROP CONSTRAINT IF EXISTS media_assets_source_type_check;
ALTER TABLE public.media_assets ADD CONSTRAINT media_assets_source_type_check CHECK(source_type IN ('profile','company','listing','project','project_draft','community_post','company_equipment','organization','organization_entry','message','workspace_team_file'));

CREATE FUNCTION public.workspace_team_file_seed(p_team uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 INSERT INTO workspace_team_file_spaces(team_id) VALUES(p_team) ON CONFLICT DO NOTHING;
 INSERT INTO workspace_team_folders(id,team_id,system_key,name,created_by)
 SELECT md5(p_team::text||':workspace-team-folder-v1:'||s)::uuid,p_team,s,s,t.created_by
 FROM workspace_teams t CROSS JOIN unnest(ARRAY['dispos','schedules','screenplays','locations','plans','crew','cast','appointments','safety']) s WHERE t.id=p_team
 ON CONFLICT DO NOTHING;
END $$;
CREATE FUNCTION public.workspace_team_file_seed_trigger() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN PERFORM public.workspace_team_file_seed(NEW.id);RETURN NEW;END $$;
CREATE TRIGGER workspace_team_file_seed AFTER INSERT ON public.workspace_teams FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_seed_trigger();
DO $$ DECLARE team uuid;BEGIN FOR team IN SELECT id FROM public.workspace_teams LOOP PERFORM public.workspace_team_file_seed(team);END LOOP;END $$;

CREATE FUNCTION public.workspace_team_folder_live(p_team uuid,p_folder uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 WITH RECURSIVE ancestors AS (
 SELECT f.*,ARRAY[f.id] path FROM workspace_team_folders f WHERE f.team_id=p_team AND f.id=p_folder
 UNION ALL SELECT f.*,a.path||f.id FROM workspace_team_folders f JOIN ancestors a ON f.id=a.parent_id AND f.team_id=a.team_id WHERE NOT f.id=ANY(a.path) AND cardinality(a.path)<13
 ) SELECT EXISTS(SELECT 1 FROM ancestors) AND NOT EXISTS(SELECT 1 FROM ancestors WHERE trashed_at IS NOT NULL OR cardinality(path)>12 OR parent_id=ANY(path));
$$;
CREATE FUNCTION public.workspace_team_file_json(p_file uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('id',f.id,'teamId',f.team_id,'folderId',f.folder_id,'name',f.name,'revision',f.revision,'versionId',v.id,'mime',v.mime_type,'size',v.byte_size,'sha256',v.content_sha256,'uploadedBy',f.uploaded_by,'updatedAt',f.updated_at,'trashedAt',f.trashed_at)
 FROM workspace_team_files f JOIN workspace_team_file_versions v ON v.id=f.head_version AND v.file_id=f.id WHERE f.id=p_file;
$$;

CREATE FUNCTION public.workspace_team_files_v1(p_actor text,p_session_hash text,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;me workspace_team_members;t workspace_teams;space workspace_team_file_spaces;
 folder workspace_team_folders;target workspace_team_folders;item workspace_team_files;upload workspace_team_file_uploads;
 op workspace_team_file_operations;key text;fp bytea;output jsonb;file_id uuid;selected_folder uuid;new_id uuid;cursor_id uuid;parent uuid;
 v_name text;extension text;mime text;expected_mime text;now_at timestamptz:=clock_timestamp();mutating boolean;
BEGIN
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_files_account';END IF;
 IF p_action NOT IN ('list','read_file','create_folder','rename_folder','move_folder','trash_folder','restore_folder','rename_file','move_file','trash_file','restore_file','reserve','inspect_upload','upload_ticket','register_ticket','commit_upload') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
 IF p_action='reserve' AND NOT pg_try_advisory_xact_lock(hashtextextended('workspace-team-file-uploader:'||p_actor,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_busy';END IF;
 team:=(p->>'teamId')::uuid;
 -- Use the same team-row lock as membership removal. No reserve/replay/commit can bypass revocation.
 SELECT * INTO t FROM workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_unavailable';END IF;
 SELECT * INTO me FROM workspace_team_members WHERE team_id=team AND user_id=p_actor AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_unavailable';END IF;
 SELECT * INTO space FROM workspace_team_file_spaces WHERE team_id=team FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='team_files_unavailable';END IF;
 mutating:=p_action NOT IN ('list','read_file','inspect_upload','upload_ticket','register_ticket');
 IF mutating THEN
  key:=p->>'key';IF key IS NULL OR key !~ '^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
  fp:=sha256(convert_to(jsonb_build_object('action',p_action,'payload',p,'session',p_session_hash)::text,'UTF8'));
  SELECT * INTO op FROM workspace_team_file_operations WHERE actor=p_actor AND request_key=key;
  IF FOUND THEN
   IF op.team_id<>team OR op.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_key_reused';END IF;
   RETURN op.result;
  END IF;
  IF p_action NOT IN ('commit_upload') AND (p->>'teamRevision')::integer IS DISTINCT FROM t.revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
 END IF;
 IF p_action='list' THEN
  selected_folder:=(p->>'folderId')::uuid;cursor_id:=(p->>'cursor')::uuid;
  IF selected_folder IS NOT NULL AND NOT public.workspace_team_folder_live(team,selected_folder) AND NOT (me.role='admin' AND coalesce((p->>'trash')::boolean,false)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
  SELECT jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'teamRevision',t.revision,'filesRevision',space.revision,'role',me.role,
   'folders',coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id,'teamId',f.team_id,'parentId',f.parent_id,'systemKey',f.system_key,'name',f.name,'usesSystemLabel',f.system_key IS NOT NULL AND NOT f.name_overridden,'revision',f.revision,'createdBy',f.created_by,'trashedAt',f.trashed_at,'live',public.workspace_team_folder_live(team,f.id)) ORDER BY f.system_key NULLS LAST,lower(f.name),f.id) FROM workspace_team_folders f WHERE f.team_id=team),'[]'::jsonb),
   'files',coalesce((SELECT jsonb_agg(public.workspace_team_file_json(f.id) ORDER BY f.id) FROM (SELECT f.id FROM workspace_team_files f WHERE f.team_id=team AND (selected_folder IS NULL OR f.folder_id=selected_folder) AND (cursor_id IS NULL OR f.id>cursor_id)
      AND CASE WHEN coalesce((p->>'trash')::boolean,false) THEN (f.trashed_at IS NOT NULL OR NOT public.workspace_team_folder_live(team,f.folder_id)) AND (me.role='admin' OR f.uploaded_by=p_actor)
      ELSE f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id) END ORDER BY f.id LIMIT 101) f),'[]'::jsonb)) INTO output;
  IF jsonb_array_length(output->'files')>100 THEN output:=jsonb_set(output,'{nextCursor}',output->'files'->99->'id');output:=jsonb_set(output,'{files}',(output->'files')-100);ELSE output:=output||jsonb_build_object('nextCursor',NULL);END IF;
  RETURN output;
 END IF;
 IF p_action='read_file' THEN
  SELECT * INTO item FROM workspace_team_files WHERE id=(p->>'fileId')::uuid AND team_id=team AND trashed_at IS NULL;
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
   OR coalesce((SELECT sum(byte_size) FROM workspace_team_file_versions WHERE team_id=team),0)+coalesce((SELECT sum(CASE WHEN mime_type LIKE 'image/%' AND committed_at IS NULL THEN 52428800 ELSE 26214400 END) FROM workspace_team_file_uploads WHERE team_id=team AND storage_cleaned_at IS NULL AND (committed_at IS NULL OR mime_type LIKE 'image/%')),0)+(CASE WHEN mime LIKE 'image/%' THEN 52428800 ELSE 26214400 END)>1073741824 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_quota';END IF;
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
-- Expiry alone NEVER releases storage quota. A service-only janitor confirms
-- deletion after every possible two-hour token has expired. Committed document
-- objects are canonical versions and must never be removed as staging.
CREATE FUNCTION public.workspace_team_file_stage_cleanup(p_upload uuid,p_confirm boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE upload workspace_team_file_uploads;extension text;protected_path text;
BEGIN
 SELECT * INTO upload FROM workspace_team_file_uploads WHERE id=p_upload;
 IF NOT FOUND THEN RETURN NULL;END IF;
 PERFORM 1 FROM workspace_teams WHERE id=upload.team_id FOR UPDATE;
 SELECT * INTO upload FROM workspace_team_file_uploads WHERE id=p_upload FOR UPDATE;
 IF upload.storage_cleaned_at IS NOT NULL OR upload.storage_until>=clock_timestamp() OR upload.committed_at IS NOT NULL AND upload.mime_type NOT LIKE 'image/%' THEN RETURN NULL;END IF;
 IF upload.committed_at IS NULL AND upload.mime_type LIKE 'image/%' THEN
  extension:=CASE WHEN upload.mime_type='image/jpeg' THEN 'jpg' ELSE substring(upload.mime_type from 7) END;
  protected_path:=upload.owner_user_id||'/'||replace(upload.version_id::text,'-','')||'.'||extension;
  IF EXISTS(SELECT 1 FROM media_assets WHERE storage_path=protected_path AND source_type IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_bound_media';END IF;
 END IF;
 IF p_confirm THEN UPDATE workspace_team_file_uploads SET storage_cleaned_at=clock_timestamp() WHERE id=upload.id;END IF;
 RETURN jsonb_build_object('uploadId',upload.id,'teamId',upload.team_id,'path',upload.storage_path,'protectedPath',protected_path,'ownerUserId',upload.owner_user_id,'confirmed',p_confirm);
END $$;
-- No URL signer, upload mutator or reader is callable from a public Data API role.
DO $$ DECLARE f record;BEGIN
 FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND (p.proname LIKE 'workspace_team_file%' OR p.proname='workspace_team_folder_live') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);
 END LOOP;
END $$;

-- Additive, read-only reconciliation. No activation, retention change or v1 rewrite.
-- Existing account/purge deletion still removes these original rows and receipts.
CREATE FUNCTION public.workspace_team_file_reconcile_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE u public.workspace_team_file_uploads;
BEGIN
 IF TG_TABLE_NAME='workspace_team_file_versions' THEN
  IF TG_OP='UPDATE' THEN
   IF to_jsonb(NEW) IS DISTINCT FROM to_jsonb(OLD) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_version_immutable';END IF;
   RETURN NEW;
  END IF;
  SELECT * INTO u FROM public.workspace_team_file_uploads WHERE version_id=NEW.id AND team_id=NEW.team_id AND file_id=NEW.file_id AND owner_user_id=NEW.uploaded_by FOR UPDATE;
  IF NOT FOUND OR u.committed_at IS NOT NULL OR u.storage_cleaned_at IS NOT NULL OR clock_timestamp()>u.commit_until
   OR u.content_sha256<>NEW.content_sha256 OR u.byte_size<>NEW.byte_size OR u.mime_type<>NEW.mime_type THEN
   RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_commit_closed';
  END IF;
  RETURN NEW;
 END IF;
 IF (to_jsonb(NEW)-ARRAY['storage_until','storage_cleaned_at','committed_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['storage_until','storage_cleaned_at','committed_at'])
  OR NEW.storage_until<OLD.storage_until
  OR OLD.storage_cleaned_at IS NOT NULL AND (NEW.storage_cleaned_at IS DISTINCT FROM OLD.storage_cleaned_at OR NEW.storage_until IS DISTINCT FROM OLD.storage_until OR NEW.committed_at IS DISTINCT FROM OLD.committed_at)
  OR OLD.committed_at IS NOT NULL AND NEW.committed_at IS DISTINCT FROM OLD.committed_at THEN
  RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_receipt_immutable';
 END IF;
 IF OLD.committed_at IS NULL AND NEW.committed_at IS NOT NULL AND (OLD.storage_cleaned_at IS NOT NULL OR clock_timestamp()>OLD.commit_until) THEN
  RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_commit_closed';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.workspace_team_file_reconcile_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER workspace_team_file_reconcile_upload BEFORE UPDATE ON public.workspace_team_file_uploads FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_reconcile_guard();
CREATE TRIGGER workspace_team_file_reconcile_version BEFORE INSERT OR UPDATE ON public.workspace_team_file_versions FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_reconcile_guard();

CREATE FUNCTION public.workspace_team_file_reconcile_v2(p_actor text,p_session_hash text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;requested uuid;u public.workspace_team_file_uploads;v public.workspace_team_file_versions;outcome jsonb;original jsonb;protected_path text;
BEGIN
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_files_account';END IF;
 IF p IS NULL OR jsonb_typeof(p)<>'object' OR p->>'requestKey' IS NULL OR p->>'requestKey' !~ '^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
 team:=(p->>'teamId')::uuid;requested:=(p->>'uploadId')::uuid;
 IF team IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 PERFORM 1 FROM public.workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.workspace_team_members WHERE team_id=team AND user_id=p_actor AND status='active') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_unavailable';END IF;
 -- Do not make a terminal assertion if either monotone receipt/commit fence is disabled.
 IF (SELECT count(*) FROM pg_trigger WHERE (tgrelid='public.workspace_team_file_uploads'::regclass AND tgname='workspace_team_file_reconcile_upload' OR tgrelid='public.workspace_team_file_versions'::regclass AND tgname='workspace_team_file_reconcile_version') AND tgenabled='O' AND tgfoid='public.workspace_team_file_reconcile_guard()'::regprocedure)<>2 THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='team_reconcile_guard_required';
 END IF;
 outcome:=jsonb_build_object('version',2,'kind','team_file_reconcile','readOnly',true,'accountId',p_actor,'teamId',team,'requestKey',p->>'requestKey','uploadId',requested,'state','unresolved','intent',NULL,'proof',NULL);
 SELECT * INTO u FROM public.workspace_team_file_uploads WHERE team_id=team AND owner_user_id=p_actor AND request_key=p->>'requestKey' AND (requested IS NULL OR id=requested) FOR UPDATE;
 IF NOT FOUND THEN RETURN outcome;END IF;
 PERFORM public.workspace_team_file_purge_guard(p_actor,team,'inspect_upload',jsonb_build_object('uploadId',u.id,'fileId',u.file_id,'folderId',u.folder_id));
 original:=jsonb_build_object('folderId',u.folder_id,'fileId',u.file_id,'versionId',u.version_id,'name',u.name,'mime',u.mime_type,'size',u.byte_size,'sha256',u.content_sha256,'folderRevision',u.folder_revision,'fileRevision',u.file_revision);
 outcome:=outcome||jsonb_build_object('uploadId',u.id,'intent',original,'state','pending');
 IF u.committed_at IS NOT NULL THEN
  SELECT * INTO v FROM public.workspace_team_file_versions WHERE id=u.version_id AND file_id=u.file_id AND team_id=team AND uploaded_by=p_actor;
  IF NOT FOUND OR v.mime_type<>u.mime_type OR v.byte_size<>u.byte_size OR v.content_sha256<>u.content_sha256
   OR NOT EXISTS(SELECT 1 FROM public.workspace_team_files f WHERE f.id=u.file_id AND f.team_id=team AND f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id)) THEN
   RETURN outcome||jsonb_build_object('state','unresolved','uploadId',requested,'intent',NULL);
  END IF;
  RETURN outcome||jsonb_build_object('state','committed','proof',jsonb_build_object('versionId',v.id,'committedAt',u.committed_at));
 END IF;
 protected_path:=u.owner_user_id||'/'||replace(u.version_id::text,'-','')||'.'||CASE WHEN u.mime_type='image/jpeg' THEN 'jpg' ELSE substring(u.mime_type FROM 7) END;
 IF u.storage_cleaned_at IS NOT NULL AND u.storage_cleaned_at>u.commit_until AND u.storage_cleaned_at>u.storage_until AND clock_timestamp()>u.storage_cleaned_at
  AND NOT EXISTS(SELECT 1 FROM public.workspace_team_file_versions WHERE id=u.version_id)
  AND NOT public.workspace_team_file_has_open_copy(u.id)
  AND NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='workspace-team-files' AND name=u.storage_path OR u.mime_type LIKE 'image/%' AND bucket_id='protected-media' AND name=protected_path)
  AND NOT EXISTS(SELECT 1 FROM public.media_assets WHERE u.mime_type LIKE 'image/%' AND storage_path=protected_path) THEN
  RETURN outcome||jsonb_build_object('state','notCommitted','proof',jsonb_build_object('closedAt',u.storage_cleaned_at,'commitUntil',u.commit_until,'storageUntil',u.storage_until));
 END IF;
 RETURN outcome;
END $$;
REVOKE ALL ON FUNCTION public.workspace_team_file_reconcile_v2(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_file_reconcile_v2(text,text,jsonb) TO service_role;

-- Additive typed originals. No new tables, roles, retention policy or activation.
-- Apply only after the complete account/team-files/purge/reconcile candidate.
BEGIN;
DO $migration$
DECLARE definition text; old_fragment text; new_fragment text; legacy_mimes text[] := ARRAY['application/pdf','image/jpeg','image/png','image/webp','text/plain','text/csv','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
BEGIN
 IF to_regprocedure('public.workspace_team_file_reconcile_v2(text,text,jsonb)') IS NULL THEN
  RAISE EXCEPTION 'team_document_reconcile_dependency_missing';
 END IF;
 definition := pg_get_functiondef('public.workspace_team_files_v1(text,text,text,jsonb)'::regprocedure);
 old_fragment := $old$WHEN 'xlsx' THEN 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' END;$old$;
 new_fragment := $new$WHEN 'xlsx' THEN 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' WHEN 'cgplan' THEN 'application/vnd.cinegenius.floorplan+json' WHEN 'cgshot' THEN 'application/vnd.cinegenius.shotmaker+json' END;$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment) <> 1 THEN
  RAISE EXCEPTION 'team_document_mime_contract_changed';
 END IF;
 definition := replace(definition,old_fragment,new_fragment);
 old_fragment := $old$AND f.head_version IS NOT NULL AND (selected_folder IS NULL OR f.folder_id=selected_folder)$old$;
 new_fragment := $new$AND f.head_version IS NOT NULL AND (coalesce((p->>'includeDocuments')::boolean,false) OR NOT EXISTS (SELECT 1 FROM public.workspace_team_file_versions document_version WHERE document_version.id=f.head_version AND document_version.mime_type IN ('application/vnd.cinegenius.floorplan+json','application/vnd.cinegenius.shotmaker+json'))) AND (p->>'documentFileId' IS NULL OR f.id=(p->>'documentFileId')::uuid) AND (coalesce(p->>'documentSearch','')='' OR position(lower(p->>'documentSearch') in lower(f.name))>0) AND (selected_folder IS NULL OR f.folder_id=selected_folder)$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment) <> 1 THEN
  RAISE EXCEPTION 'team_document_list_contract_changed';
 END IF;
 definition := replace(definition,old_fragment,new_fragment);
 -- Preserve every current account/member/session/revision/purge check in the
 -- dispatcher, including service-only privileges and the fixed search_path.
 EXECUTE definition;
 UPDATE storage.buckets SET allowed_mime_types=allowed_mime_types||ARRAY['application/vnd.cinegenius.floorplan+json','application/vnd.cinegenius.shotmaker+json']
 WHERE id='workspace-team-files' AND public=false AND file_size_limit=26214400
 AND allowed_mime_types @> legacy_mimes AND legacy_mimes @> allowed_mime_types;
 IF NOT FOUND THEN RAISE EXCEPTION 'team_document_private_bucket_contract_changed'; END IF;
END $migration$;
COMMIT;

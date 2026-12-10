-- Add bounded private audio/video to the existing original-file pipeline.
-- Preserve the currently installed account/purge/restore/document guards and ACLs.
-- No new tables, identities, public URLs, roles or pilot accounts.
BEGIN;
UPDATE storage.buckets SET allowed_mime_types=ARRAY(SELECT DISTINCT unnest(coalesce(allowed_mime_types,ARRAY[]::text[])||ARRAY['video/mp4','video/webm','audio/mpeg','audio/wav'])) WHERE id='workspace-team-files';
DO $migration$ DECLARE body text;old_body text;anchor text;replacement text;BEGIN
 body:=pg_get_functiondef('public.workspace_team_files_v1(text,text,text,jsonb)'::regprocedure);
 anchor:=$anchor$WHEN 'pdf' THEN 'application/pdf'$anchor$;replacement:=$replacement$WHEN 'mp4' THEN 'video/mp4' WHEN 'webm' THEN 'video/webm' WHEN 'mp3' THEN 'audio/mpeg' WHEN 'wav' THEN 'audio/wav' WHEN 'pdf' THEN 'application/pdf'$replacement$;
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor)<>1 THEN RAISE EXCEPTION 'moodboard_media_unexpected_function_anchor';END IF;
 old_body:=body;body:=replace(body,anchor,replacement);IF body=old_body THEN RAISE EXCEPTION 'moodboard_media_patch_missing';END IF;
 EXECUTE body;
END $migration$;
DO $migration$ DECLARE body text;old_body text;anchor text;replacement text;BEGIN
 body:=pg_get_functiondef('public.workspace_team_file_browser_library(text,text,uuid,text,jsonb)'::regprocedure);
 anchor:=$anchor$ END IF;
 old_setting:=current_setting('cinegenius.browser_library_commit',true);$anchor$;replacement:=$replacement$  IF jsonb_typeof(coalesce(p->'verifiedVideoAssets','[]'::jsonb)) IS DISTINCT FROM 'array' OR jsonb_array_length(coalesce(p->'verifiedVideoAssets','[]'::jsonb))>200 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_media_unverified';END IF;
  FOR asset IN SELECT jsonb_array_elements_text(coalesce(p->'verifiedVideoAssets','[]'::jsonb)) LOOP
   IF NOT workspace_team_file_browser_library_file(project,asset::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_media';END IF;
   read_result:=workspace_team_files_v1(p_actor,p_session_hash,'read_file',jsonb_build_object('teamId',team,'fileId',asset));
   IF read_result->'file'->>'mime' NOT IN('video/mp4','video/webm') OR read_result->'object'->>'bucket'<>'workspace-team-files' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_media';END IF;
  END LOOP;
  IF jsonb_typeof(coalesce(p->'verifiedAudioAssets','[]'::jsonb)) IS DISTINCT FROM 'array' OR jsonb_array_length(coalesce(p->'verifiedAudioAssets','[]'::jsonb))>200 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_media_unverified';END IF;
  FOR asset IN SELECT jsonb_array_elements_text(coalesce(p->'verifiedAudioAssets','[]'::jsonb)) LOOP
   IF NOT workspace_team_file_browser_library_file(project,asset::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_media';END IF;
   read_result:=workspace_team_files_v1(p_actor,p_session_hash,'read_file',jsonb_build_object('teamId',team,'fileId',asset));
   IF read_result->'file'->>'mime' NOT IN('audio/mpeg','audio/wav') OR read_result->'object'->>'bucket'<>'workspace-team-files' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='browser_media';END IF;
  END LOOP;
 END IF;
 old_setting:=current_setting('cinegenius.browser_library_commit',true);$replacement$;
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor)<>1 THEN RAISE EXCEPTION 'moodboard_media_unexpected_function_anchor';END IF;
 old_body:=body;body:=replace(body,anchor,replacement);IF body=old_body THEN RAISE EXCEPTION 'moodboard_media_patch_missing';END IF;
 anchor:=$anchor$p-ARRAY['verifiedDocumentId','verifiedTitle','verifiedAssets']$anchor$;replacement:=$replacement$p-ARRAY['verifiedDocumentId','verifiedTitle','verifiedAssets','verifiedVideoAssets','verifiedAudioAssets']$replacement$;
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor)<>1 THEN RAISE EXCEPTION 'moodboard_media_unexpected_function_anchor';END IF;
 old_body:=body;body:=replace(body,anchor,replacement);IF body=old_body THEN RAISE EXCEPTION 'moodboard_media_patch_missing';END IF;
 EXECUTE body;
END $migration$;
COMMIT;

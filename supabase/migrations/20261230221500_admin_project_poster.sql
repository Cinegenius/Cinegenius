-- Preserve the deployed publication flow and its ACLs. An admin revision belongs
-- to the editor, whereas the published project keeps its original creator.
DO $migration$
DECLARE
  target constant regprocedure := 'public.publish_project_draft(text,uuid,timestamptz,jsonb,jsonb,uuid)'::regprocedure;
  previous text := pg_catalog.pg_get_functiondef(target);
  signature jsonb;
  patched text;
  before_update constant text := $before$    UPDATE public.projects SET title = fields.title, year = fields.year,$before$;
  after_update constant text := $after$    WHERE id = v_project_id;
  ELSE
    -- A normal new-project publication cannot manufacture administrative approval.$after$;
  lock_poster constant text := $lock$
    -- Check provenance BEFORE bind_private_media can change the source, even
    -- when the editing admin also happens to be the creator of the project.
    IF fields.poster_url IS DISTINCT FROM current_project.poster_url
       AND fields.poster_url LIKE '/api/media/%' THEN
      PERFORM 1 FROM public.media_assets AS asset
        WHERE asset.reference_url = fields.poster_url
          AND asset.reference_url = d.draft_data->>'poster_url'
          AND asset.owner_user_id = p_actor AND d.user_id = p_actor
          AND asset.source_type = 'project_draft' AND asset.source_id = d.id::text
          AND asset.legacy_reference IS NULL
          AND split_part(asset.storage_path, '/', 1) = p_actor
          AND asset.storage_path ~ '^[A-Za-z0-9_-]{1,128}/[a-fA-F0-9]{32}\.(jpg|png|webp)$'
        FOR UPDATE NOWAIT;
      IF NOT FOUND THEN RAISE SQLSTATE 'PT409' USING MESSAGE = 'poster_draft_mismatch'; END IF;
    END IF;
$lock$;
  bind_poster constant text := $bind$
    IF fields.poster_url IS DISTINCT FROM current_project.poster_url
       AND fields.poster_url LIKE '/api/media/%' THEN
      -- The regular trigger may already have promoted this exact locked file.
      UPDATE public.media_assets AS asset SET source_type = 'project', source_id = v_project_id::text
        WHERE asset.reference_url = fields.poster_url AND asset.owner_user_id = p_actor
          AND asset.source_type = 'project_draft' AND asset.source_id = d.id::text;

      -- Require the actual published row, its fresh administrative grant and
      -- the precise binding. Any failure rolls back the entire publication.
      IF NOT EXISTS (
        SELECT 1 FROM public.projects AS project
        JOIN public.media_assets AS asset ON asset.reference_url = project.poster_url
        WHERE project.id = d.source_project_id AND project.poster_url = fields.poster_url
          AND asset.owner_user_id = p_actor
          AND asset.source_type = 'project' AND asset.source_id = project.id::text
          AND project.metadata #>> '{media_rights,version}' = '2'
          AND project.metadata #>> '{media_rights,confirmed_by}' = p_actor
          AND project.metadata #>> '{media_rights,admin_audit_id}' = p_admin_audit::text
          AND public.project_media_has_rights(to_jsonb(project), asset.reference_url)
      ) THEN RAISE SQLSTATE 'PT400' USING MESSAGE = 'media_rights_required'; END IF;
    END IF;$bind$;
BEGIN
  PERFORM pg_catalog.set_config('lock_timeout', '5s', true);
  SELECT to_jsonb(p) - 'prosrc' INTO STRICT signature FROM pg_catalog.pg_proc AS p WHERE p.oid = target;
  IF cardinality(string_to_array(previous, before_update)) <> 2
     OR cardinality(string_to_array(previous, after_update)) <> 2
     OR position('poster_draft_mismatch' in previous) <> 0
     OR position('action = ''projects.update''' in previous) = 0
     OR position('''admin_audit_id'',p_admin_audit' in previous) = 0
     OR signature->>'prosecdef' <> 'false'
     OR has_function_privilege('anon', target, 'EXECUTE')
     OR has_function_privilege('authenticated', target, 'EXECUTE')
     OR NOT has_function_privilege('service_role', target, 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected project publication function or permissions';
  END IF;
  patched := replace(previous, before_update, lock_poster || before_update);
  patched := replace(patched, after_update, replace(after_update, E'\n  ELSE', bind_poster || E'\n  ELSE'));
  EXECUTE patched;
  IF pg_catalog.pg_get_functiondef(target) IS DISTINCT FROM patched
     OR (SELECT to_jsonb(p) - 'prosrc' FROM pg_catalog.pg_proc AS p WHERE p.oid = target) IS DISTINCT FROM signature THEN
    RAISE EXCEPTION 'Unexpected project publication definition or permission change';
  END IF;
END;
$migration$;

-- Approved app Team layout. Candidate only; no activation or provider policy.
-- Keep the legacy nine-value systemKey contract. Tool hints are opt-in metadata.
BEGIN;
ALTER TABLE public.workspace_team_folders ADD COLUMN tool_key text CHECK(tool_key IN ('plans','shotmaker','continuity','dispos'));
ALTER TABLE public.workspace_team_folders ADD CONSTRAINT workspace_team_tool_root CHECK(tool_key IS NULL OR parent_id IS NULL);
ALTER TABLE public.workspace_team_folders ADD CONSTRAINT workspace_team_tool_system CHECK(tool_key IS NULL OR (tool_key IN ('plans','dispos') AND system_key IS NOT DISTINCT FROM tool_key) OR (tool_key IN ('shotmaker','continuity') AND system_key IS NULL));
CREATE UNIQUE INDEX workspace_team_folder_tool ON public.workspace_team_folders(team_id,tool_key) WHERE tool_key IS NOT NULL;
ALTER TABLE public.workspace_team_file_spaces ADD COLUMN tool_folders_seeded boolean NOT NULL DEFAULT false;
CREATE FUNCTION public.workspace_team_tool_folders_seed(p_team uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $seed$
DECLARE owner_id text; key text; label text; suffix integer; seeded boolean;
BEGIN
 SELECT created_by INTO owner_id FROM workspace_teams WHERE id=p_team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN;END IF;
 SELECT tool_folders_seeded INTO seeded FROM workspace_team_file_spaces WHERE team_id=p_team FOR UPDATE;
 IF NOT FOUND OR seeded THEN RETURN;END IF;
 -- Do not turn a missing system folder into a new original, and never seed on reads.
 IF (SELECT count(*) FROM workspace_team_folders WHERE team_id=p_team)>198 THEN RAISE EXCEPTION 'team_tool_folder_limit';END IF;
 UPDATE workspace_team_folders SET tool_key=system_key WHERE team_id=p_team AND system_key IN ('plans','dispos');
 FOREACH key IN ARRAY ARRAY['shotmaker','continuity'] LOOP
  label:=CASE key WHEN 'shotmaker' THEN 'Shotmaker' ELSE 'Continuity' END;suffix:=0;
  WHILE EXISTS(SELECT 1 FROM workspace_team_folders WHERE team_id=p_team AND parent_id IS NULL AND trashed_at IS NULL AND lower(normalize(name,NFC))=lower(label)) LOOP
   suffix:=suffix+1;IF suffix>200 THEN RAISE EXCEPTION 'team_tool_folder_name_limit';END IF;
   label:=CASE key WHEN 'shotmaker' THEN 'Shotmaker' ELSE 'Continuity' END||' (CineGenius '||suffix||')';
  END LOOP;
  INSERT INTO workspace_team_folders(id,team_id,system_key,tool_key,name,name_overridden,created_by)
   VALUES(md5(p_team::text||':workspace-team-tool-folder-v1:'||key)::uuid,p_team,NULL,key,label,suffix>0,owner_id);
 END LOOP;
 UPDATE workspace_team_file_spaces SET tool_folders_seeded=true,revision=revision+1 WHERE team_id=p_team;
END $seed$;
REVOKE ALL ON FUNCTION public.workspace_team_tool_folders_seed(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_tool_folders_seed(uuid) TO service_role;
DO $migration$
DECLARE definition text; old_fragment text; new_fragment text; team uuid;
BEGIN
 IF to_regprocedure('public.workspace_team_upload_disposition(text,text,jsonb)') IS NULL THEN RAISE EXCEPTION 'team_layout_delete_dependency_missing';END IF;
 definition:=pg_get_functiondef('public.workspace_team_file_seed(uuid)'::regprocedure);
 old_fragment:=$old$ ON CONFLICT DO NOTHING;
END $old$;
 new_fragment:=$new$ ON CONFLICT DO NOTHING;
 PERFORM public.workspace_team_tool_folders_seed(p_team);
END $new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1 THEN RAISE EXCEPTION 'team_layout_seed_contract_changed';END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
 FOR team IN SELECT id FROM public.workspace_teams WHERE archived_at IS NULL LOOP PERFORM public.workspace_team_tool_folders_seed(team);END LOOP;
 definition:=pg_get_functiondef('public.workspace_team_files_v1(text,text,text,jsonb)'::regprocedure);
 old_fragment:=$old$'live',public.workspace_team_folder_live(team,f.id)) ORDER BY$old$;
 new_fragment:=$new$'live',public.workspace_team_folder_live(team,f.id)) || CASE WHEN coalesce((p->>'includeDocuments')::boolean,false) THEN jsonb_build_object('toolKey',f.tool_key,'usesToolLabel',f.tool_key IS NOT NULL AND NOT f.name_overridden) ELSE '{}'::jsonb END ORDER BY$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1 THEN RAISE EXCEPTION 'team_layout_list_contract_changed';END IF;
 definition:=replace(definition,old_fragment,new_fragment);
 old_fragment:=$old$IF folder.system_key IS NOT NULL OR parent=folder.id$old$;
 new_fragment:=$new$IF folder.system_key IS NOT NULL OR folder.tool_key IS NOT NULL OR parent=folder.id$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1 THEN RAISE EXCEPTION 'team_layout_move_contract_changed';END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
 -- Rename uses the existing current membership, row lock, revision, receipt,
 -- account-erasure and pending team-deletion guards. No separate weak writer.
 definition:=pg_get_functiondef('public.workspace_teams_v1(text,text,jsonb)'::regprocedure);
 old_fragment:=$old$'list','team','create_team','invite'$old$;
 new_fragment:=$new$'list','team','create_team','rename_team','invite'$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1 THEN RAISE EXCEPTION 'team_layout_action_contract_changed';END IF;
 definition:=replace(definition,old_fragment,new_fragment);
 old_fragment:=$old$  ELSIF p_action IN ('leave_team','remove_member','promote','invite') THEN$old$;
 new_fragment:=$new$  ELSIF p_action='rename_team' THEN
   IF me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_admin_required';END IF;
   name:=btrim(p->>'name');IF name IS NULL OR length(name) NOT BETWEEN 1 AND 80 OR name ~ '[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
   UPDATE workspace_teams SET name=btrim(p->>'name') WHERE id=team;
  ELSIF p_action IN ('leave_team','remove_member','promote','invite') THEN$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1 THEN RAISE EXCEPTION 'team_layout_rename_contract_changed';END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
 definition:=pg_get_functiondef('public.workspace_team_draft_access(text,text,uuid)'::regprocedure);
 old_fragment:=$old$(p_kind='workspace-team' AND t.id=p_id)$old$;
 new_fragment:=$new$(p_kind='workspace-team' AND t.id=p_id) OR (p_kind='workspace-team-settings' AND t.id=p_id AND m.role='admin')$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1 THEN RAISE EXCEPTION 'team_layout_draft_access_contract_changed';END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
 -- Team settings recovery contains the team name and must share full-team cleanup.
 definition:=pg_get_functiondef('public.workspace_team_file_purge_worker(text,uuid,uuid,jsonb)'::regprocedure);
 old_fragment:=$old$form_key IN('workspace-team:'||team::text,'workspace-team-files:'||team::text)$old$;
 new_fragment:=$new$form_key IN('workspace-team:'||team::text,'workspace-team-files:'||team::text,'workspace-team-settings:'||team::text)$new$;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1 THEN RAISE EXCEPTION 'team_layout_draft_cleanup_contract_changed';END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
END $migration$;
COMMIT;

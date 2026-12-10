-- Existing private projects and native team collections must follow the same
-- team -> project lock order as planning, membership and file writers.
-- Keep every access check, identity, function owner and ACL unchanged.
BEGIN;
DO $migration$
DECLARE definition text; old_fragment text; new_fragment text;
BEGIN
 definition:=pg_get_functiondef('public.workspace_team_file_browser_project(text,uuid)'::regprocedure);
 old_fragment:=' SELECT * INTO project FROM workspace_team_browser_projects WHERE id=p_id FOR UPDATE;';
 new_fragment:=$body$ -- Resolve the immutable container without taking the project row lock.
 -- Re-read the project under its lock after the canonical team lock is held.
 PERFORM 1 FROM workspace_teams t
 WHERE t.id=coalesce((SELECT b.team_id FROM workspace_team_browser_projects b WHERE b.id=p_id),p_id)
 AND t.archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='browser_project_unavailable';END IF;
$body$||old_fragment;
 IF (length(definition)-length(replace(definition,old_fragment,'')))/length(old_fragment)<>1
 OR strpos(definition,'Resolve the immutable container')>0
 THEN RAISE EXCEPTION 'browser_project_lock_order_source_changed';END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
END $migration$;
COMMIT;

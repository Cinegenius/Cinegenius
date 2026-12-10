-- Explicit project collaboration. Existing private containers are never converted.
-- This migration changes no runtime/approval flags and sends no invitations.
BEGIN;
CREATE TABLE public.workspace_team_browser_collaboration_projects (
 project_id uuid PRIMARY KEY REFERENCES public.workspace_team_browser_projects(id) ON DELETE CASCADE,
 team_id uuid NOT NULL UNIQUE REFERENCES public.workspace_teams(id),
 UNIQUE(project_id,team_id)
);
CREATE TABLE public.workspace_team_browser_collaboration_members (
 project_id uuid NOT NULL, team_id uuid NOT NULL, user_id text NOT NULL,
 role text NOT NULL CHECK(role IN('manager','editor','viewer')),
 PRIMARY KEY(project_id,user_id),
 FOREIGN KEY(project_id,team_id) REFERENCES public.workspace_team_browser_collaboration_projects(project_id,team_id) ON DELETE CASCADE,
 FOREIGN KEY(team_id,user_id) REFERENCES public.workspace_team_members(team_id,user_id) ON DELETE CASCADE
);
CREATE INDEX workspace_browser_collaboration_member_account ON public.workspace_team_browser_collaboration_members(user_id,project_id);
CREATE TABLE public.workspace_team_browser_collaboration_operations (
 actor text NOT NULL, request_key text NOT NULL, fingerprint bytea NOT NULL,
 project_id uuid NOT NULL REFERENCES public.workspace_team_browser_projects(id) ON DELETE CASCADE,
 PRIMARY KEY(actor,request_key)
);
CREATE TABLE public.workspace_team_browser_collaboration_references (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES public.workspace_team_browser_projects(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN('crew','location','marketplace')),
 profile_user_id text REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 listing_id uuid REFERENCES public.listings(id) ON DELETE CASCADE,
 role text NOT NULL DEFAULT '' CHECK(length(role)<=120 AND role!~'[[:cntrl:]]'),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=4000),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 CHECK((kind='crew' AND profile_user_id IS NOT NULL AND listing_id IS NULL) OR
       (kind IN('location','marketplace') AND listing_id IS NOT NULL AND profile_user_id IS NULL))
);
CREATE UNIQUE INDEX workspace_browser_collaboration_profile_ref ON public.workspace_team_browser_collaboration_references(project_id,profile_user_id) WHERE profile_user_id IS NOT NULL;
CREATE UNIQUE INDEX workspace_browser_collaboration_listing_ref ON public.workspace_team_browser_collaboration_references(project_id,listing_id) WHERE listing_id IS NOT NULL;
CREATE INDEX workspace_browser_collaboration_reference_page ON public.workspace_team_browser_collaboration_references(project_id,kind,id);
DO $$ DECLARE n text;BEGIN
 FOREACH n IN ARRAY ARRAY['workspace_team_browser_collaboration_projects','workspace_team_browser_collaboration_members','workspace_team_browser_collaboration_operations','workspace_team_browser_collaboration_references'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',n);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',n);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',n);
 END LOOP;
END $$;

-- Lock the exact storage container before evaluating current membership. Context
-- is an additional call-boundary check, never a substitute for live authority.
CREATE FUNCTION public.workspace_team_file_browser_collaboration_guard(p_actor text,p_session text,p_team uuid,p_write boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE pid uuid;ctx jsonb;member_role text;
BEGIN
 SELECT project_id INTO pid FROM workspace_team_browser_collaboration_projects WHERE team_id=p_team;
 IF NOT FOUND THEN RETURN;END IF;
 IF p_actor IS NULL OR p_session IS NULL OR p_session!~'^[a-f0-9]{64}$'
  OR NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0))
  OR workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 PERFORM 1 FROM workspace_teams WHERE id=p_team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 BEGIN ctx:=nullif(current_setting('cg.workspace_project',true),'')::jsonb;EXCEPTION WHEN OTHERS THEN ctx:=NULL;END;
 SELECT r.role INTO member_role FROM workspace_team_browser_collaboration_members r JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id
 WHERE r.project_id=pid AND r.user_id=p_actor AND m.status='active'
 AND m.role=CASE WHEN r.role='viewer' THEN 'member' ELSE 'admin' END;
 IF member_role IS NULL OR ctx->>'actor' IS DISTINCT FROM p_actor OR ctx->>'session' IS DISTINCT FROM p_session
 OR ctx->>'project' IS DISTINCT FROM pid::text OR ctx->>'team' IS DISTINCT FROM p_team::text
 OR workspace_team_file_purge_private.blocked(p_team,'team',p_team)
 THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 IF p_write AND member_role='viewer' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_readonly';END IF;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_collaboration_enter(p_actor text,p_session text,p_project uuid,p_write boolean DEFAULT false) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;r text;
BEGIN
 SELECT team_id INTO team FROM workspace_team_browser_collaboration_projects WHERE project_id=p_project;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 PERFORM set_config('cg.workspace_project',jsonb_build_object('actor',p_actor,'session',p_session,'project',p_project,'team',team)::text,true);
 PERFORM workspace_team_file_browser_collaboration_guard(p_actor,p_session,team,p_write);
 SELECT role INTO r FROM workspace_team_browser_collaboration_members WHERE project_id=p_project AND user_id=p_actor;
 RETURN r;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_collaboration_json(p_project uuid,p_actor text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('id',b.id,'scope','project','title',b.title,'revision',b.revision,'teamId',NULL,
 'role',m.role,'isShared',(SELECT count(*)>1 FROM workspace_team_browser_collaboration_members cm JOIN workspace_team_members am ON am.team_id=cm.team_id AND am.user_id=cm.user_id WHERE cm.project_id=b.id AND am.status='active' AND NOT workspace_team_file_actor_blocked(am.user_id)),'canEdit',m.role IN('manager','editor'),'capabilities',jsonb_build_object(
 'canManage',m.role='manager','canInvite',m.role='manager','canLinkSources',m.role IN('manager','editor'),'canDeleteProject',m.role='manager'))
 FROM workspace_team_browser_projects b JOIN workspace_team_browser_collaboration_members m ON m.project_id=b.id
 JOIN workspace_team_members actual ON actual.team_id=m.team_id AND actual.user_id=m.user_id AND actual.status='active'
 WHERE b.id=p_project AND m.user_id=p_actor
$$;

-- No legacy Team/channel endpoint can add people or conversations to a project.
CREATE FUNCTION public.workspace_team_file_browser_collaboration_trigger() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE team uuid;ctx jsonb;pid uuid;
BEGIN
 team:=CASE WHEN TG_TABLE_NAME='conversations' THEN (to_jsonb(NEW)->>'workspace_team_id')::uuid ELSE (to_jsonb(NEW)->>'team_id')::uuid END;
 SELECT project_id INTO pid FROM workspace_team_browser_collaboration_projects WHERE team_id=team;
 IF NOT FOUND THEN RETURN NEW;END IF;
 IF TG_TABLE_NAME IN('workspace_team_channels','conversations') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_channels_forbidden';END IF;
 BEGIN ctx:=nullif(current_setting('cg.workspace_project',true),'')::jsonb;EXCEPTION WHEN OTHERS THEN ctx:=NULL;END;
 IF ctx->>'project' IS DISTINCT FROM pid::text OR ctx->>'team' IS DISTINCT FROM team::text
 OR ctx->>'purpose' IS DISTINCT FROM 'membership' OR ctx->>'actor' IS NULL
 OR workspace_team_file_actor_blocked(ctx->>'actor')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_membership_boundary';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER workspace_browser_collaboration_members BEFORE INSERT OR UPDATE ON public.workspace_team_members FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_collaboration_trigger();
CREATE TRIGGER workspace_browser_collaboration_channels BEFORE INSERT OR UPDATE ON public.workspace_team_channels FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_collaboration_trigger();
CREATE TRIGGER workspace_browser_collaboration_conversations BEFORE INSERT OR UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_collaboration_trigger();

CREATE FUNCTION public.workspace_team_file_browser_collaboration_v1(p_actor text,p_session_hash text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE cg_prior_context text := current_setting('cg.workspace_project',true);cg_result jsonb;
BEGIN
 PERFORM set_config('cg.workspace_project','',true);
 <<cg_call>>
DECLARE pid uuid;team uuid;project workspace_team_browser_projects;myrole text;target text;newrole text;oldstatus text;
 prior workspace_team_browser_collaboration_operations;key text;fp bytea;output jsonb;allrows jsonb;ctx text;isnew boolean;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^user_[A-Za-z0-9]{1,128}$' OR p_session_hash IS NULL OR p_session_hash!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_account';END IF;
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR workspace_team_file_actor_blocked(p_actor)
 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_account_blocked';END IF;
 IF p_action NOT IN('list_projects','create_project','rename_project','project','members','invitations','invite','accept','decline','leave','remove','set_role','attach_file','list','create_folder')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_action';END IF;
 pid:=(p->>'projectId')::uuid;
 -- Existing identities and operations retain the exact original implementation.
 IF p_action IN('list_projects','create_project') AND p->>'scope' IS DISTINCT FROM 'project'
 OR p_action IN('rename_project','project','attach_file','list','create_folder') AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects WHERE project_id=pid)
 THEN cg_result := workspace_team_file_browser_v1(p_actor,p_session_hash,p_action,p);EXIT cg_call;END IF;
 IF p_action='list_projects' OR p_action='invitations' THEN
  SELECT coalesce(jsonb_agg(CASE WHEN p_action='invitations' THEN
   jsonb_build_object('projectId',b.id,'title',b.title,'revision',b.revision,'role',r.role)
   ELSE workspace_team_file_browser_collaboration_json(b.id,p_actor) END ORDER BY b.created_at,b.id),'[]'::jsonb)
  INTO allrows FROM workspace_team_browser_collaboration_projects cp JOIN workspace_team_browser_projects b ON b.id=cp.project_id
  JOIN workspace_teams t ON t.id=cp.team_id AND t.archived_at IS NULL
  JOIN workspace_team_browser_collaboration_members r ON r.project_id=b.id AND r.user_id=p_actor
  JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id
  WHERE m.status=CASE WHEN p_action='invitations' THEN 'invited' ELSE 'active' END
  AND m.role=CASE WHEN r.role='viewer' THEN 'member' ELSE 'admin' END
  AND NOT workspace_team_file_purge_private.blocked(t.id,'team',t.id);
  cg_result := jsonb_build_object('version',1,'accountId',p_actor,CASE WHEN p_action='invitations' THEN 'invitations' ELSE 'projects' END,allrows);EXIT cg_call;
 END IF;
 IF p_action IN('create_project','rename_project','invite','accept','decline','leave','remove','set_role') THEN
  key:=p->>'key';IF key IS NULL OR key!~'^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_key';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('project-operation:'||p_actor||':'||key,0));
  fp:=sha256(convert_to(jsonb_build_object('action',p_action,'p',p)::text,'UTF8'));
  SELECT * INTO prior FROM workspace_team_browser_collaboration_operations WHERE actor=p_actor AND request_key=key;
  IF FOUND AND prior.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_key_reused';END IF;
 END IF;
 IF p_action='create_project' THEN
  IF prior.actor IS NOT NULL THEN
   PERFORM workspace_team_file_browser_collaboration_enter(p_actor,p_session_hash,prior.project_id);
   cg_result := jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_collaboration_json(prior.project_id,p_actor));EXIT cg_call;
  END IF;
  IF p->>'teamId' IS NOT NULL OR p->>'title' IS NULL OR p->>'title'<>btrim(p->>'title') OR length(p->>'title') NOT BETWEEN 1 AND 80 OR p->>'title'~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_title';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('project-quota:'||p_actor,0));
  IF (SELECT count(*) FROM workspace_team_browser_collaboration_members r JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id WHERE r.user_id=p_actor AND m.status IN('active','invited'))>=100
  THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='project_quota';END IF;
  INSERT INTO workspace_teams(name,created_by) VALUES(p->>'title',p_actor) RETURNING id INTO team;
  INSERT INTO workspace_team_members VALUES(team,p_actor,'admin','active',p_actor,clock_timestamp(),NULL);
  INSERT INTO workspace_team_browser_projects(scope,team_id,title) VALUES('team',team,p->>'title') RETURNING * INTO project;
  pid:=project.id;
  INSERT INTO workspace_team_browser_collaboration_projects VALUES(pid,team);
  INSERT INTO workspace_team_browser_collaboration_members VALUES(pid,team,p_actor,'manager');
  INSERT INTO workspace_team_browser_collaboration_operations VALUES(p_actor,key,fp,pid);
  cg_result := jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_collaboration_json(pid,p_actor));EXIT cg_call;
 END IF;
 SELECT team_id INTO team FROM workspace_team_browser_collaboration_projects WHERE project_id=pid;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 -- Same canonical lock as all file commits and membership changes.
 PERFORM 1 FROM workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND OR workspace_team_file_purge_private.blocked(team,'team',team) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 SELECT * INTO project FROM workspace_team_browser_projects WHERE id=pid FOR UPDATE;
 SELECT r.role,m.status INTO myrole,oldstatus FROM workspace_team_browser_collaboration_members r
 JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id WHERE r.project_id=pid AND r.user_id=p_actor;
 IF prior.actor IS NOT NULL AND prior.project_id=pid AND p_action IN('decline','leave') AND oldstatus IN('declined','left')
 THEN cg_result := jsonb_build_object('version',1,'accountId',p_actor,'project',NULL);EXIT cg_call;END IF;
 IF oldstatus IS NULL OR oldstatus<>'active' AND NOT(p_action IN('accept','decline') AND oldstatus='invited')
 THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 ctx:=jsonb_build_object('actor',p_actor,'session',p_session_hash,'project',pid,'team',team,'purpose','membership')::text;
 PERFORM set_config('cg.workspace_project',ctx,true);
 IF prior.actor IS NOT NULL THEN
  IF oldstatus<>'active' THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
  cg_result := jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_collaboration_json(pid,p_actor));EXIT cg_call;
 END IF;
 IF p_action IN('project','members') THEN
  PERFORM workspace_team_file_browser_collaboration_guard(p_actor,p_session_hash,team);
  output:=jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_collaboration_json(pid,p_actor),'storageTeamId',team);
  IF p_action='members' THEN
   SELECT coalesce(jsonb_agg(jsonb_build_object('userId',r.user_id,'role',r.role,'status',m.status) ORDER BY r.user_id),'[]'::jsonb) INTO allrows
   FROM workspace_team_browser_collaboration_members r JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id
   WHERE r.project_id=pid AND (m.status='active' OR myrole='manager' AND m.status='invited');
   output:=output||jsonb_build_object('members',allrows);
  END IF;
  cg_result := output;EXIT cg_call;
 END IF;
 IF p_action IN('list','create_folder','attach_file') THEN
  PERFORM workspace_team_file_browser_collaboration_guard(p_actor,p_session_hash,team,p_action<>'list');
  output:=workspace_team_file_browser_v1(p_actor,p_session_hash,p_action,p);
  cg_result := output||jsonb_build_object('project',workspace_team_file_browser_collaboration_json(pid,p_actor));EXIT cg_call;
 END IF;
 IF (p->>'revision')::integer IS DISTINCT FROM project.revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_changed';END IF;
 IF p_action IN('rename_project','invite','remove','set_role') AND myrole<>'manager' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_manager';END IF;
 IF p_action='rename_project' THEN
  IF p->>'title' IS NULL OR p->>'title'<>btrim(p->>'title') OR length(p->>'title') NOT BETWEEN 1 AND 80 OR p->>'title'~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_title';END IF;
  UPDATE workspace_team_browser_projects SET title=p->>'title' WHERE id=pid;
  UPDATE workspace_teams SET name=p->>'title' WHERE id=team;
 ELSIF p_action='invite' THEN
  target:=p->>'userId';newrole:=p->>'role';
  IF target IS NULL OR target!~'^user_[A-Za-z0-9]{1,128}$' OR target=p_actor OR newrole IS NULL OR newrole NOT IN('manager','editor','viewer') OR p->'targetAllowed' IS DISTINCT FROM 'true'::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_invitation_unavailable';END IF;
  IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||target,0)) OR workspace_team_file_actor_blocked(target)
  OR NOT messaging_recipient_available(p_actor,target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_invitation_unavailable';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('project-quota:'||target,0));
  IF EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status IN('active','invited'))
  THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_already_invited';END IF;
  IF (SELECT count(*) FROM workspace_team_members WHERE team_id=team AND status IN('active','invited'))>=50 OR
   (SELECT count(*) FROM workspace_team_browser_collaboration_members r JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id WHERE r.user_id=target AND m.status IN('active','invited'))>=100
  THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='project_quota';END IF;
  INSERT INTO workspace_team_members(team_id,user_id,role,status,invited_by,joined_at,left_at) VALUES(team,target,CASE WHEN newrole='viewer' THEN 'member' ELSE 'admin' END,'invited',p_actor,NULL,NULL)
  ON CONFLICT(team_id,user_id) DO UPDATE SET role=excluded.role,status='invited',invited_by=p_actor,joined_at=NULL,left_at=NULL;
  INSERT INTO workspace_team_browser_collaboration_members VALUES(pid,team,target,newrole)
  ON CONFLICT(project_id,user_id) DO UPDATE SET role=excluded.role;
 ELSIF p_action IN('accept','decline') THEN
  IF oldstatus<>'invited' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_invitation_changed';END IF;
  IF p_action='accept' AND NOT messaging_recipient_available(p_actor,(SELECT invited_by FROM workspace_team_members WHERE team_id=team AND user_id=p_actor))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_invitation_unavailable';END IF;
  UPDATE workspace_team_members SET status=CASE WHEN p_action='accept' THEN 'active' ELSE 'declined' END,
   joined_at=CASE WHEN p_action='accept' THEN clock_timestamp() ELSE NULL END,
   left_at=CASE WHEN p_action='decline' THEN clock_timestamp() ELSE NULL END WHERE team_id=team AND user_id=p_actor;
 ELSIF p_action IN('leave','remove','set_role') THEN
  target:=CASE WHEN p_action='leave' THEN p_actor ELSE p->>'userId' END;newrole:=p->>'role';
  IF target IS NULL OR NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status IN('active','invited'))
  THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_member';END IF;
  IF p_action='set_role' AND (newrole IS NULL OR newrole NOT IN('manager','editor','viewer')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_role';END IF;
  IF (p_action<>'set_role' OR newrole<>'manager') AND EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_members r JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id WHERE r.project_id=pid AND r.user_id=target AND r.role='manager' AND m.status='active')
   AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_members r JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id WHERE r.project_id=pid AND r.user_id<>target AND r.role='manager' AND m.status='active')
  THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_last_manager';END IF;
  IF p_action='set_role' THEN
   UPDATE workspace_team_browser_collaboration_members SET role=newrole WHERE project_id=pid AND user_id=target;
   UPDATE workspace_team_members SET role=CASE WHEN newrole='viewer' THEN 'member' ELSE 'admin' END WHERE team_id=team AND user_id=target;
  ELSE UPDATE workspace_team_members SET status='left',left_at=clock_timestamp() WHERE team_id=team AND user_id=target;END IF;
 END IF;
 UPDATE workspace_team_browser_projects SET revision=revision+1 WHERE id=pid;
 UPDATE workspace_teams SET revision=revision+1 WHERE id=team;
 INSERT INTO workspace_team_browser_collaboration_operations VALUES(p_actor,key,fp,pid);
 cg_result := jsonb_build_object('version',1,'accountId',p_actor,'project',workspace_team_file_browser_collaboration_json(pid,p_actor));EXIT cg_call;
END cg_call;
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RETURN cg_result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RAISE;
END $$;

-- Gate existing native-original and library implementations without converting bytes.
CREATE FUNCTION public.workspace_team_file_browser_collaboration_library(p_actor text,p_session_hash text,p_project uuid,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE cg_prior_context text := current_setting('cg.workspace_project',true);cg_result jsonb;
BEGIN
 PERFORM set_config('cg.workspace_project','',true);
 <<cg_call>>
DECLARE result jsonb;r text;
BEGIN
 IF EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects WHERE project_id=p_project) THEN
  r:=workspace_team_file_browser_collaboration_enter(p_actor,p_session_hash,p_project,p_action NOT IN('list','select','read_file','resolve','inspect_upload'));
 END IF;
 result:=workspace_team_file_browser_library(p_actor,p_session_hash,p_project,p_action,p);
 IF r IS NOT NULL THEN
  IF result?'project' THEN result:=jsonb_set(result,'{project}',workspace_team_file_browser_collaboration_json(p_project,p_actor));END IF;
  IF r='viewer' AND result?'files' THEN
   result:=jsonb_set(result,'{files}',coalesce((SELECT jsonb_agg(x||jsonb_build_object('canEdit',false,'canDelete',false)) FROM jsonb_array_elements(result->'files') x),'[]'));
  END IF;
  IF r='viewer' AND result?'libraryFile' THEN result:=jsonb_set(result,'{libraryFile}',result->'libraryFile'||jsonb_build_object('canEdit',false,'canDelete',false));END IF;
 END IF;
 cg_result := result;EXIT cg_call;
END cg_call;
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RETURN cg_result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RAISE;
END $$;
CREATE FUNCTION public.workspace_team_file_browser_collaboration_working(p_actor text,p_session_hash text,p_project uuid,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE cg_prior_context text := current_setting('cg.workspace_project',true);cg_result jsonb;
BEGIN
 PERFORM set_config('cg.workspace_project','',true);
 <<cg_call>>
DECLARE result jsonb;r text;
BEGIN
 IF EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects WHERE project_id=p_project) THEN
  r:=workspace_team_file_browser_collaboration_enter(p_actor,p_session_hash,p_project,p_action NOT IN('list','select','read','source_read','status','resolve'));
 END IF;
 result:=workspace_team_file_browser_working(p_actor,p_session_hash,p_project,p_action,p);
 IF r IS NOT NULL AND result?'project' THEN result:=jsonb_set(result,'{project}',workspace_team_file_browser_collaboration_json(p_project,p_actor));END IF;
 cg_result := result;EXIT cg_call;
END cg_call;
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RETURN cg_result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RAISE;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_collaboration_purges(p_actor text,p_session_hash text,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE cg_prior_context text := current_setting('cg.workspace_project',true);cg_result jsonb;
BEGIN
 PERFORM set_config('cg.workspace_project','',true);
 <<cg_call>>
DECLARE pid uuid;r text;
BEGIN
 SELECT project_id INTO pid FROM workspace_team_browser_collaboration_projects WHERE team_id=(p->>'teamId')::uuid;
 IF FOUND THEN
  r:=workspace_team_file_browser_collaboration_enter(p_actor,p_session_hash,pid,p_action<>'status');
  IF (p_action='purge_team' OR p_action='preview' AND p->>'kind'='team') AND r<>'manager' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_manager';END IF;
 END IF;
 cg_result := workspace_team_file_purges_v1(p_actor,p_session_hash,p_action,p);EXIT cg_call;
END cg_call;
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RETURN cg_result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RAISE;
END $$;
CREATE FUNCTION public.workspace_team_file_browser_collaboration_restore(p_actor text,p_session_hash text,p jsonb,p_scope_digest text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE cg_prior_context text := current_setting('cg.workspace_project',true);cg_result jsonb;
BEGIN
 PERFORM set_config('cg.workspace_project','',true);
 <<cg_call>>
DECLARE pid uuid;r text;
BEGIN
 SELECT project_id INTO pid FROM workspace_team_browser_collaboration_projects WHERE team_id=(p->>'teamId')::uuid;
 IF FOUND THEN
  r:=workspace_team_file_browser_collaboration_enter(p_actor,p_session_hash,pid,true);
  IF p->>'action'='purge_team' AND r<>'manager' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_manager';END IF;
 END IF;
 IF p_scope_digest IS NULL THEN cg_result := workspace_team_file_restore_scope(p_actor,p_session_hash,p);EXIT cg_call;END IF;
 cg_result := workspace_team_file_restore_ack(p_actor,p_session_hash,p,p_scope_digest);EXIT cg_call;
END cg_call;
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RETURN cg_result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RAISE;
END $$;

-- References also support existing REAL private/team browser projects. Virtual
-- Team roots are collections, not silently minted collaboration projects.
CREATE FUNCTION public.workspace_team_file_browser_collaboration_references(p_actor text,p_session_hash text,p_project uuid,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE cg_prior_context text := current_setting('cg.workspace_project',true);cg_result jsonb;
BEGIN
 PERFORM set_config('cg.workspace_project','',true);
 <<cg_call>>
DECLARE project workspace_team_browser_projects;r text;can_edit boolean;ref workspace_team_browser_collaboration_references;
 prior workspace_team_browser_collaboration_operations;key text;fp bytea;rows jsonb;refkind text;source text;output jsonb;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^user_[A-Za-z0-9]{1,128}$' OR p_session_hash IS NULL OR p_session_hash!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_account';END IF;
 IF EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects WHERE project_id=p_project) THEN
  r:=workspace_team_file_browser_collaboration_enter(p_actor,p_session_hash,p_project,p_action NOT IN('list','project'));
  can_edit:=r IN('manager','editor');
 END IF;
 SELECT * INTO project FROM workspace_team_browser_projects WHERE id=p_project;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_unavailable';END IF;
 project:=workspace_team_file_browser_project(p_actor,p_project);
 IF r IS NULL THEN
  SELECT role='admin' INTO can_edit FROM workspace_team_members WHERE team_id=project.team_id AND user_id=p_actor AND status='active';
 END IF;
 output:=jsonb_build_object('version',1,'accountId',p_actor,'project',CASE WHEN r IS NULL THEN workspace_team_file_browser_json(project) ELSE workspace_team_file_browser_collaboration_json(p_project,p_actor) END,'canEdit',can_edit);
 IF p_action='project' THEN cg_result := output;EXIT cg_call;END IF;
 IF p_action NOT IN('list','add','update','remove') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_reference_action';END IF;
 IF p_action='list' THEN
  IF p->>'kind' IS NOT NULL AND p->>'kind' NOT IN('crew','location','marketplace') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_reference_kind';END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO rows FROM (
   SELECT id,kind,coalesce(profile_user_id,listing_id::text) AS "sourceId",role,note,revision FROM workspace_team_browser_collaboration_references
   WHERE project_id=p_project AND (p->>'kind' IS NULL OR kind=p->>'kind') AND (p->>'cursor' IS NULL OR id>(p->>'cursor')::uuid) ORDER BY id LIMIT 51
  ) q;
  cg_result := output||jsonb_build_object('references',CASE WHEN jsonb_array_length(rows)>50 THEN rows-50 ELSE rows END,'nextCursor',CASE WHEN jsonb_array_length(rows)>50 THEN rows->49->>'id' END);EXIT cg_call;
 END IF;
 IF NOT can_edit THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_readonly';END IF;
 key:=p->>'key';IF key IS NULL OR key!~'^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_key';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('project-operation:'||p_actor||':'||key,0));
 fp:=sha256(convert_to(jsonb_build_object('action','reference_'||p_action,'project',p_project,'p',p)::text,'UTF8'));
 SELECT * INTO prior FROM workspace_team_browser_collaboration_operations WHERE actor=p_actor AND request_key=key;
 IF FOUND AND (prior.fingerprint<>fp OR prior.project_id<>p_project) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_key_reused';END IF;
 IF p_action IN('add','update') AND (p->>'role' IS NULL OR length(p->>'role')>120 OR p->>'role'~'[[:cntrl:]]' OR p->>'note' IS NULL OR length(p->>'note')>4000)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='project_reference_text';END IF;
 IF p_action='add' THEN
  refkind:=p->>'kind';source:=p->>'sourceId';
  IF refkind IS NULL OR refkind NOT IN('crew','location','marketplace') OR source IS NULL OR p->'sourceAllowed' IS DISTINCT FROM 'true'::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='project_reference_source';END IF;
  IF refkind='crew' THEN
   IF NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=source) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_reference_source';END IF;
  ELSIF NOT EXISTS(SELECT 1 FROM listings WHERE id=source::uuid AND CASE WHEN refkind='location' THEN type='location' ELSE type IN('prop','vehicle') END)
  THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_reference_source';END IF;
  SELECT * INTO ref FROM workspace_team_browser_collaboration_references WHERE project_id=p_project AND
   (refkind='crew' AND profile_user_id=source OR listing_id=CASE WHEN refkind<>'crew' THEN source::uuid END);
  IF FOUND THEN
   IF ref.role IS DISTINCT FROM p->>'role' OR ref.note IS DISTINCT FROM p->>'note' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_reference_exists';END IF;
  ELSE
   IF prior.actor IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_reference_removed';END IF;
   IF (SELECT count(*) FROM workspace_team_browser_collaboration_references WHERE project_id=p_project)>=500 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='project_reference_quota';END IF;
   INSERT INTO workspace_team_browser_collaboration_references(project_id,kind,profile_user_id,listing_id,role,note)
   VALUES(p_project,refkind,CASE WHEN refkind='crew' THEN source END,CASE WHEN refkind<>'crew' THEN source::uuid END,p->>'role',p->>'note') RETURNING * INTO ref;
  END IF;
 ELSE
  SELECT * INTO ref FROM workspace_team_browser_collaboration_references WHERE id=(p->>'id')::uuid AND project_id=p_project FOR UPDATE;
  IF NOT FOUND AND NOT(p_action='remove' AND prior.actor IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='project_reference_unavailable';END IF;
  IF FOUND AND prior.actor IS NULL THEN
   IF ref.revision IS DISTINCT FROM (p->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_reference_changed';END IF;
   IF p_action='remove' THEN DELETE FROM workspace_team_browser_collaboration_references WHERE id=ref.id;
   ELSE UPDATE workspace_team_browser_collaboration_references SET role=p->>'role',note=p->>'note',revision=revision+1 WHERE id=ref.id RETURNING * INTO ref;END IF;
  ELSIF FOUND AND p_action='update' AND (ref.revision<>(p->>'revision')::integer+1 OR ref.role IS DISTINCT FROM p->>'role' OR ref.note IS DISTINCT FROM p->>'note') THEN
   RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='project_reference_changed';
  END IF;
 END IF;
 IF prior.actor IS NULL THEN UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=project.team_id;END IF;
 INSERT INTO workspace_team_browser_collaboration_operations VALUES(p_actor,key,fp,p_project) ON CONFLICT DO NOTHING;
 IF p_action='remove' THEN cg_result := output||jsonb_build_object('removed',true);EXIT cg_call;END IF;
 cg_result := output||jsonb_build_object('reference',jsonb_build_object('id',ref.id,'kind',ref.kind,'sourceId',coalesce(ref.profile_user_id,ref.listing_id::text),'role',ref.role,'note',ref.note,'revision',ref.revision));EXIT cg_call;
END cg_call;
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RETURN cg_result;
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('cg.workspace_project',coalesce(cg_prior_context,''),true);
 RAISE;
END $$;

-- Private form recovery has no session-hash argument. It reads only fresh
-- authority for the authenticated draft owner; it never creates file context.
CREATE FUNCTION public.workspace_team_file_browser_collaboration_draft(p_actor text,p_project uuid,p_folder uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE project workspace_team_browser_projects;member_role text;is_project boolean;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^user_[A-Za-z0-9]{1,128}$' OR workspace_team_file_actor_blocked(p_actor)
 OR NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) THEN RETURN false;END IF;
 SELECT * INTO project FROM workspace_team_browser_projects WHERE id=p_project;
 IF NOT FOUND OR project.scope='mine' AND project.owner_id IS DISTINCT FROM p_actor THEN RETURN false;END IF;
 PERFORM 1 FROM workspace_teams WHERE id=project.team_id AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND OR workspace_team_file_purge_private.blocked(project.team_id,'team',project.team_id) THEN RETURN false;END IF;
 SELECT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects WHERE project_id=p_project) INTO is_project;
 IF is_project THEN
  SELECT r.role INTO member_role FROM workspace_team_browser_collaboration_members r JOIN workspace_team_members m ON m.team_id=r.team_id AND m.user_id=r.user_id
  WHERE r.project_id=p_project AND r.user_id=p_actor AND r.role IN('manager','editor') AND m.status='active' AND m.role='admin';
 ELSE SELECT role INTO member_role FROM workspace_team_members WHERE team_id=project.team_id AND user_id=p_actor AND status='active' AND role='admin';END IF;
 RETURN member_role IS NOT NULL AND (p_folder IS NULL OR workspace_team_file_browser_library_folder(project,p_folder));
END $$;

-- Retain old OIDs/owners/ACLs: narrow, exact-match body additions only.
DO $$ DECLARE d text;o text;n text;signature text;BEGIN
 d:=pg_get_functiondef('public.workspace_team_files_v1(text,text,text,jsonb)'::regprocedure);
 o:=' team:=(p->>''teamId'')::uuid;';
 n:=o||E'\n PERFORM public.workspace_team_file_browser_collaboration_guard(p_actor,p_session_hash,team,p_action NOT IN(''list'',''read_file'',''inspect_upload''));';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_file_gate_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_team_file_working_v1(text,text,text,jsonb)'::regprocedure);
 o:='BEGIN';n:=o||E'\n PERFORM public.workspace_team_file_browser_collaboration_guard(p_actor,p_session_hash,team,p_action NOT IN(''list'',''read'',''select'',''status'',''resolve''));';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_working_gate_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_team_file_purges_v1(text,text,text,jsonb)'::regprocedure);
 o:=' team:=(p->>''teamId'')::uuid;';n:=o||E'\n PERFORM public.workspace_team_file_browser_collaboration_guard(p_actor,p_session_hash,team,p_action<>''status'');';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_purge_gate_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_team_file_browser_project(text,uuid)'::regprocedure);
 o:=' SELECT * INTO project FROM workspace_team_browser_projects WHERE id=p_id FOR UPDATE;';
 n:=E' IF EXISTS(SELECT 1 FROM public.workspace_team_browser_collaboration_projects WHERE team_id=p_id) THEN RAISE EXCEPTION USING ERRCODE=''PT404'',MESSAGE=''project_identity_required'';END IF;\n IF EXISTS(SELECT 1 FROM public.workspace_team_browser_collaboration_projects WHERE project_id=p_id) THEN\n  PERFORM public.workspace_team_file_browser_collaboration_guard(p_actor,(nullif(current_setting(''cg.workspace_project'',true),'''')::jsonb)->>''session'',(SELECT team_id FROM public.workspace_team_browser_collaboration_projects WHERE project_id=p_id));\n END IF;\n'||o;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_browser_gate_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_team_file_browser_v1(text,text,text,jsonb)'::regprocedure);
 o:=' team:=(p->>''teamId'')::uuid;';
 n:=o||E'\n  IF EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects WHERE team_id=team) THEN RAISE EXCEPTION USING ERRCODE=''PT404'',MESSAGE=''browser_team'';END IF;';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_browser_team_changed';END IF;d:=replace(d,o,n);
 o:='WHERE b.scope=p->>''scope''';
 n:=o||' AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects cp WHERE cp.project_id=b.id)';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_browser_list_changed';END IF;d:=replace(d,o,n);
 o:='WHERE p->>''scope''=''team'' AND (team IS NULL OR t.id=team)';
 n:=o||' AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects cp WHERE cp.team_id=t.id)';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_browser_virtual_changed';END IF;EXECUTE replace(d,o,n);
 d:=pg_get_functiondef('public.workspace_teams_v1(text,text,jsonb)'::regprocedure);
 o:=' IF p_action NOT IN (''list'',''team'',''create_team''';
 n:=E' IF EXISTS(SELECT 1 FROM public.workspace_team_browser_collaboration_projects WHERE team_id=(p->>''teamId'')::uuid) THEN RAISE EXCEPTION USING ERRCODE=''PT404'',MESSAGE=''teams_unavailable'';END IF;\n'||o;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_team_dispatch_changed';END IF;d:=replace(d,o,n);
 o:='WHERE wt.archived_at IS NULL';
 n:=o||' AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_collaboration_projects cp WHERE cp.team_id=wt.id)';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_team_list_changed';END IF;d:=replace(d,o,n);
 o:='AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_projects b WHERE b.team_id=m.team_id AND b.scope=''mine'')';
 n:=o||' AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_collaboration_projects cp WHERE cp.team_id=m.team_id)';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>2 THEN RAISE EXCEPTION 'project_team_quota_changed';END IF;EXECUTE replace(d,o,n);
 -- Secondary end-user recovery/legacy-draft entrances must not admit a hidden
 -- project by old Team membership alone. Background cleanup functions are untouched.
 FOREACH signature IN ARRAY ARRAY[
  'public.workspace_team_file_reconcile_v2(text,text,jsonb)',
  'public.workspace_team_upload_disposition(text,text,jsonb)',
  'public.workspace_team_file_working_disposition(text,text,jsonb)',
  'public.workspace_team_file_restore_scope(text,text,jsonb)',
  'public.workspace_team_file_restore_ack(text,text,jsonb,text)'
 ] LOOP
  d:=pg_get_functiondef(signature::regprocedure);o:=E'\nBEGIN\n';
  n:=o||E' PERFORM public.workspace_team_file_browser_collaboration_guard(p_actor,p_session_hash,(p->>''teamId'')::uuid,true);\n';
  IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_recovery_gate_changed: %',signature;END IF;EXECUTE replace(d,o,n);
 END LOOP;
 d:=pg_get_functiondef('public.workspace_team_draft_access(text,text,uuid)'::regprocedure);
 o:='WHERE m.user_id=p_actor';n:=o||' AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_collaboration_projects cp WHERE cp.team_id=t.id)';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_legacy_draft_changed';END IF;EXECUTE replace(d,o,n);
 -- Existing personal cleanup already runs under a proven worker lease and after
 -- byte removal. FK cascades remove role rows; no source/profile is removed here.
 d:=pg_get_functiondef('public.workspace_team_file_browser_account_cleanup(text)'::regprocedure);
 o:=' DELETE FROM workspace_team_browser_operations WHERE actor=p_actor;';
 n:=o||E'\n DELETE FROM workspace_team_browser_collaboration_operations WHERE actor=p_actor;';
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_account_cleanup_changed';END IF;d:=replace(d,o,n);
 o:=' FOR project IN SELECT * FROM workspace_team_browser_projects WHERE scope=''mine'' AND owner_id=p_actor FOR UPDATE LOOP';
 n:=$replacement$ FOR project IN SELECT b.* FROM workspace_team_browser_projects b WHERE
 (b.scope='mine' AND b.owner_id=p_actor) OR
 (EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects cp JOIN workspace_teams t ON t.id=cp.team_id WHERE cp.project_id=b.id AND t.created_by=p_actor)
 AND NOT EXISTS(SELECT 1 FROM workspace_team_members m WHERE m.team_id=b.team_id AND m.user_id<>p_actor)) FOR UPDATE LOOP$replacement$;
 IF (length(d)-length(replace(d,o,'')))/length(o)<>1 THEN RAISE EXCEPTION 'project_empty_account_cleanup_changed';END IF;EXECUTE replace(d,o,n);
END $$;
INSERT INTO account_erasure_private.guarded_tables VALUES
 ('public','workspace_team_browser_collaboration_members',ARRAY['user_id']),
 ('public','workspace_team_browser_collaboration_operations',ARRAY['actor']);
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.workspace_team_browser_collaboration_members FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('user_id');
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.workspace_team_browser_collaboration_operations FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('actor');
-- Existing browser fingerprint includes every new table/index/constraint and all
-- helpers by prefix; neither account nor purge approval pin is changed here.
DO $$ DECLARE f record;BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 'workspace_team_file_browser_collaboration_%' LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);
 END LOOP;
END $$;
COMMIT;

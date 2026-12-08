-- Shared staff worklist and existing-history reader. No publications or role changes.
BEGIN;
ALTER TABLE public.country_admin_work ADD COLUMN follow_up_at timestamptz, ADD COLUMN waiting boolean NOT NULL DEFAULT false;
ALTER TABLE public.service_cases ADD COLUMN follow_up_at timestamptz;

CREATE FUNCTION public.admin_work_catalog(p_actor text,p_admin boolean)
RETURNS TABLE(kind text,id text,area text,country text,title text,source_status text,revision text,work_revision integer,assigned_to text,state text,follow_up_at timestamptz,created_at timestamptz,scope_id uuid,can_edit boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 WITH sources AS (
  SELECT c.* FROM country_admin_catalog() c
  UNION ALL SELECT 'app',a.id::text,'apps',a.content->>'publisherCountry',coalesce(a.content->>'name',''),a.status,a.status='pending',a.revision::text,a.created_at
   FROM app_catalog_entries a WHERE a.status<>'draft' AND NOT workspace_team_file_actor_blocked(a.owner_user_id)
 ), allowed AS (
  SELECT c.*,w.revision work_revision,w.assigned_to,w.follow_up_at,w.waiting,w.state work_state,w.source_revision
  FROM sources c LEFT JOIN country_admin_work w ON w.kind=c.kind AND w.source_id=c.id AND w.country=coalesce(c.country,'')
  WHERE nullif(trim(p_actor),'') IS NOT NULL AND (p_admin IS TRUE OR EXISTS(SELECT 1 FROM service_review_grants g WHERE g.user_id=p_actor AND g.active AND g.country=c.country AND g.kind=c.area))
 )
 SELECT c.kind,c.id,c.area,c.country,c.title,c.status,c.revision,coalesce(c.work_revision,0),c.assigned_to,
  CASE WHEN NOT c.pending AND c.status<>'changes_requested' THEN 'done'
   WHEN c.status='changes_requested' OR c.waiting AND c.source_revision=c.revision THEN 'waiting'
   WHEN c.assigned_to IS NOT NULL THEN 'in_progress' ELSE 'open' END,
  CASE WHEN c.source_revision=c.revision THEN c.follow_up_at END,c.created_at,NULL::uuid,
  p_admin IS TRUE OR EXISTS(SELECT 1 FROM service_review_grants g WHERE g.user_id=p_actor AND g.active AND g.can_decide AND g.country=c.country AND g.kind=c.area)
 FROM allowed c WHERE c.pending OR c.status='changes_requested' OR c.work_revision IS NOT NULL
 UNION ALL
 SELECT 'case',c.id::text,s.service,s.country,c.listing_title,c.status,c.revision::text,c.revision,c.assigned_to,
  CASE WHEN c.status IN('completed','cancelled') THEN 'done' WHEN c.status='provider' THEN 'waiting' WHEN c.assigned_to IS NOT NULL THEN 'in_progress' ELSE 'open' END,
  c.follow_up_at,c.updated_at,c.scope_id,true
 FROM service_cases c JOIN service_scopes s ON s.id=c.scope_id
 WHERE nullif(trim(p_actor),'') IS NOT NULL AND (p_admin IS TRUE OR EXISTS(SELECT 1 FROM service_members m WHERE m.scope_id=c.scope_id AND m.user_id=p_actor AND m.active));
$$;

CREATE FUNCTION public.admin_work_list(p_actor text,p_admin boolean,p_country text DEFAULT NULL,p_area text DEFAULT NULL,p_filter text DEFAULT 'open',p_search text DEFAULT '',p_page integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF NOT service_access(p_actor,p_admin,NULL) THEN RAISE SQLSTATE '42501'; END IF;
 IF p_filter IS NULL OR p_filter NOT IN('open','mine','unassigned','waiting','due','done') OR p_page IS NULL OR p_page NOT BETWEEN 0 AND 1000 OR p_search IS NULL OR length(p_search)>100 THEN RAISE SQLSTATE '22023'; END IF;
 WITH base AS MATERIALIZED (
  SELECT * FROM admin_work_catalog(p_actor,p_admin) WHERE (p_country IS NULL OR country=p_country OR p_country='unassigned' AND country IS NULL)
   AND (p_area IS NULL OR area=p_area) AND strpos(lower(title),lower(p_search))>0
 ), matching AS (
  SELECT * FROM base WHERE CASE p_filter WHEN 'done' THEN state='done' WHEN 'mine' THEN state<>'done' AND assigned_to=p_actor
   WHEN 'unassigned' THEN state<>'done' AND assigned_to IS NULL WHEN 'waiting' THEN state='waiting'
   WHEN 'due' THEN state<>'done' AND follow_up_at<=now() ELSE state<>'done' END
 ), page AS (
  SELECT * FROM matching ORDER BY (follow_up_at<=now()) DESC NULLS LAST,follow_up_at ASC NULLS LAST,created_at ASC NULLS LAST,kind,id LIMIT 30 OFFSET p_page*30
 ) SELECT jsonb_build_object('admin',p_admin,'total',(SELECT count(*) FROM matching),'page',p_page,'pageSize',30,
  'counts',(SELECT jsonb_build_object('open',count(*) FILTER(WHERE state<>'done'),'mine',count(*) FILTER(WHERE state<>'done' AND assigned_to=p_actor),
   'unassigned',count(*) FILTER(WHERE state<>'done' AND assigned_to IS NULL),'waiting',count(*) FILTER(WHERE state='waiting'),
   'due',count(*) FILTER(WHERE state<>'done' AND follow_up_at<=now()),'done',count(*) FILTER(WHERE state='done')) FROM base),
  'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]')) INTO result;
 RETURN result;
END $$;

-- Existing source/grant locks and optimistic revisions remain authoritative.
CREATE FUNCTION public.admin_work_update(p_actor text,p_admin boolean,p_kind text,p_id text,p_revision text,p_work_revision integer,p_action text,p_target text,p_target_admin boolean,p_follow_up timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE src jsonb; item jsonb; current_work country_admin_work; current_case service_cases; app app_catalog_entries; current_scope uuid; current_country text; current_area text; chosen text;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR p_action IS NULL OR p_action NOT IN('take','handoff','schedule','waiting','resume') OR p_work_revision IS NULL OR p_revision IS NULL OR p_follow_up>now()+interval '2 years' THEN RAISE SQLSTATE '22023'; END IF;
 IF p_admin IS NULL OR NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR workspace_team_file_actor_blocked(p_actor) THEN RAISE SQLSTATE '42501'; END IF;
 IF p_action='handoff' AND p_target IS NOT NULL AND (NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_target,0)) OR workspace_team_file_actor_blocked(p_target)) THEN RAISE SQLSTATE 'PT409'; END IF;
 IF p_kind='case' THEN
  SELECT scope_id INTO current_scope FROM service_cases WHERE id::text=p_id;
  IF current_scope IS NULL OR NOT service_access(p_actor,p_admin,current_scope) THEN RAISE SQLSTATE '42501'; END IF;
  PERFORM 1 FROM conversations WHERE id::text=p_id FOR UPDATE;
  SELECT * INTO current_case FROM service_cases WHERE id::text=p_id FOR UPDATE;
  IF current_case.scope_id IS DISTINCT FROM current_scope OR current_case.revision<>p_work_revision OR current_case.revision::text<>p_revision OR current_case.status IN('completed','cancelled') THEN RAISE SQLSTATE 'PT409'; END IF;
  chosen:=CASE p_action WHEN 'take' THEN p_actor WHEN 'handoff' THEN p_target ELSE current_case.assigned_to END;
  IF p_admin IS NOT TRUE AND current_case.assigned_to IS NOT NULL AND current_case.assigned_to<>p_actor THEN RAISE SQLSTATE 'PT409'; END IF;
  IF p_action='handoff' AND chosen IS NOT NULL AND NOT service_access(chosen,p_target_admin,current_scope) THEN RAISE SQLSTATE 'PT409'; END IF;
  UPDATE service_cases SET assigned_to=chosen,follow_up_at=CASE WHEN p_action='schedule' THEN p_follow_up ELSE follow_up_at END,
   status=CASE WHEN p_action='waiting' THEN 'provider' WHEN p_action='resume' AND status='provider' THEN 'new' ELSE status END,revision=revision+1,updated_at=clock_timestamp() WHERE id=current_case.id;
  INSERT INTO service_audit(scope_id,actor,action,entity_id) VALUES(current_scope,p_actor,'task.'||p_action,p_id);
 ELSE
  IF p_kind='app' THEN
   SELECT * INTO app FROM app_catalog_entries WHERE id::text=p_id FOR UPDATE;
   IF NOT FOUND OR app.status='draft' OR workspace_team_file_actor_blocked(app.owner_user_id) OR NOT service_review_access(p_actor,p_admin,app.content->>'publisherCountry','apps',true) THEN RAISE SQLSTATE '42501'; END IF;
   item:=jsonb_build_object('country',app.content->>'publisherCountry','area','apps','revision',app.revision::text);
  ELSE src:=country_admin_source(p_actor,p_admin,p_kind,p_id,true);item:=src->'item'; END IF;
  current_country:=coalesce(item->>'country','');current_area:=item->>'area';
  IF item->>'revision' IS DISTINCT FROM p_revision THEN RAISE SQLSTATE 'PT409'; END IF;
  IF NOT EXISTS(SELECT 1 FROM admin_work_catalog(p_actor,p_admin) WHERE kind=p_kind AND id=p_id AND state<>'done') THEN RAISE SQLSTATE 'PT409'; END IF;
  SELECT * INTO current_work FROM country_admin_work WHERE kind=p_kind AND source_id=p_id AND country=current_country FOR UPDATE;
  IF coalesce(current_work.revision,0)<>p_work_revision THEN RAISE SQLSTATE 'PT409'; END IF;
  IF p_admin IS NOT TRUE AND current_work.assigned_to IS NOT NULL AND current_work.assigned_to<>p_actor THEN RAISE SQLSTATE 'PT409'; END IF;
  chosen:=CASE p_action WHEN 'take' THEN p_actor WHEN 'handoff' THEN p_target ELSE current_work.assigned_to END;
  IF p_action='handoff' AND chosen IS NOT NULL AND NOT service_review_access(chosen,p_target_admin,nullif(current_country,''),current_area,true) THEN RAISE SQLSTATE 'PT409'; END IF;
  INSERT INTO country_admin_work(kind,source_id,country,source_revision,state,assigned_to,note,updated_by,follow_up_at,waiting)
  VALUES(p_kind,p_id,current_country,p_revision,'in_progress',chosen,coalesce(current_work.note,''),p_actor,
   CASE WHEN p_action='schedule' THEN p_follow_up WHEN current_work.source_revision=p_revision THEN current_work.follow_up_at END,
   CASE WHEN p_action='waiting' THEN true WHEN p_action='resume' THEN false ELSE coalesce(current_work.waiting AND current_work.source_revision=p_revision,false) END)
  ON CONFLICT(kind,source_id,country) DO UPDATE SET source_revision=excluded.source_revision,state=excluded.state,assigned_to=excluded.assigned_to,
   follow_up_at=excluded.follow_up_at,waiting=excluded.waiting,updated_by=p_actor,revision=country_admin_work.revision+1,updated_at=clock_timestamp();
  INSERT INTO country_admin_events(country,area,kind,source_id,actor,action,reason) VALUES(nullif(current_country,''),current_area,p_kind,p_id,p_actor,'task.'||p_action,'');
 END IF;
 RETURN jsonb_build_object('saved',true);
END $$;

CREATE FUNCTION public.admin_work_candidates(p_actor text,p_admin boolean,p_kind text,p_id text,p_main_admins text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE target record; result jsonb;
BEGIN
 SELECT * INTO target FROM admin_work_catalog(p_actor,p_admin) WHERE kind=p_kind AND id=p_id;
 IF NOT FOUND OR NOT target.can_edit THEN RAISE SQLSTATE '42501'; END IF;
 SELECT coalesce(jsonb_agg(user_id ORDER BY user_id),'[]') INTO result FROM (
  SELECT unnest(p_main_admins) user_id UNION SELECT p_actor
  UNION SELECT g.user_id FROM service_review_grants g WHERE p_kind<>'case' AND g.country=target.country AND g.kind=target.area AND g.active AND g.can_decide
  UNION SELECT m.user_id FROM service_members m WHERE p_kind='case' AND m.scope_id=target.scope_id AND m.active
 ) q;
 RETURN result;
END $$;

-- A unified projection, not a new copy of private notes or message contents.
CREATE FUNCTION public.admin_work_case_detail(p_actor text,p_admin boolean,p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE scope uuid; result jsonb;
BEGIN
 SELECT scope_id INTO scope FROM service_cases WHERE id::text=p_id;
 IF scope IS NULL OR NOT service_access(p_actor,p_admin,scope) THEN RAISE SQLSTATE '42501'; END IF;
 SELECT jsonb_build_object('scope',c.scope_id,'row',jsonb_build_object('id',c.id,'listing_id',c.listing_id,'title',c.listing_title,'status',c.status,'assigned_to',c.assigned_to,'notes',c.notes,'revision',c.revision,'updated_at',c.updated_at)) INTO result
  FROM service_cases c WHERE c.id::text=p_id AND c.scope_id=scope FOR SHARE;
 IF result IS NULL THEN RAISE SQLSTATE '42501'; END IF;
 RETURN result;
END $$;

CREATE FUNCTION public.admin_history_list(p_actor text,p_admin boolean,p_country text DEFAULT NULL,p_area text DEFAULT NULL,p_actor_filter text DEFAULT NULL,p_search text DEFAULT '',p_page integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF NOT service_access(p_actor,p_admin,NULL) THEN RAISE SQLSTATE '42501'; END IF;
 IF p_page IS NULL OR p_page NOT BETWEEN 0 AND 1000 OR p_search IS NULL OR length(p_search)>100 THEN RAISE SQLSTATE '22023'; END IF;
 WITH catalog AS MATERIALIZED (SELECT * FROM country_admin_catalog() UNION ALL SELECT 'app',a.id::text,'apps',a.content->>'publisherCountry',coalesce(a.content->>'name',''),a.status,a.status='pending',a.revision::text,a.created_at FROM app_catalog_entries a WHERE a.status<>'draft' AND NOT workspace_team_file_actor_blocked(a.owner_user_id)), events AS (
  SELECT 'admin:'||a.id id,a.actor_user_id actor,a.action,CASE a.entity_type WHEN 'profile' THEN 'person' WHEN 'verification_request' THEN 'verification' WHEN 'organization_entry' THEN 'entry' ELSE a.entity_type END kind,a.entity_id source_id,a.created_at,a.reason,a.outcome,
   c.country,c.area,coalesce(c.title,'') title,NULL::uuid scope_id
  FROM admin_audit_log a LEFT JOIN catalog c ON c.id=a.entity_id AND c.kind=CASE a.entity_type WHEN 'profile' THEN 'person' WHEN 'verification_request' THEN 'verification' WHEN 'organization_entry' THEN 'entry' ELSE a.entity_type END WHERE p_admin IS TRUE
  UNION ALL
  SELECT 'country:'||e.id,e.actor,e.action,e.kind,e.source_id,e.created_at,e.reason,'succeeded',e.country,e.area,coalesce(c.title,''),NULL::uuid
  FROM country_admin_events e LEFT JOIN catalog c ON c.kind=e.kind AND c.id=e.source_id AND (p_admin IS TRUE OR c.country=e.country)
  WHERE p_admin IS TRUE OR EXISTS(SELECT 1 FROM service_review_grants g WHERE g.user_id=p_actor AND g.active AND g.country=e.country AND g.kind=e.area)
  UNION ALL
  SELECT 'service:'||e.id,e.actor,e.action,
   CASE WHEN e.action LIKE 'appReview:%' OR e.action='appDelete' THEN 'app' WHEN e.action LIKE 'task.%' OR e.action IN('case','reply') THEN 'case' WHEN e.action IN('assign','unassign','editListing','offerCreate','offerSave','offerSubmit','offerTransfer') THEN 'listing' ELSE 'service' END,
   e.entity_id,e.created_at,'','succeeded',s.country,s.service,
   coalesce(sc.listing_title,l.title,''),e.scope_id
  FROM service_audit e LEFT JOIN service_scopes s ON s.id=e.scope_id
   LEFT JOIN service_cases sc ON sc.id::text=e.entity_id AND sc.scope_id=e.scope_id AND (e.action LIKE 'task.%' OR e.action IN('case','reply'))
   LEFT JOIN service_listings sl ON sl.listing_id::text=e.entity_id AND sl.scope_id=e.scope_id
   LEFT JOIN listings l ON l.id=sl.listing_id
  WHERE p_admin IS TRUE OR EXISTS(SELECT 1 FROM service_members m WHERE m.scope_id=e.scope_id AND m.user_id=p_actor AND m.active)
 ), matching AS MATERIALIZED (
  SELECT * FROM events WHERE (p_country IS NULL OR country=p_country OR p_country='unassigned' AND country IS NULL)
   AND (p_area IS NULL OR area=p_area) AND (p_actor_filter IS NULL OR actor=p_actor_filter)
   AND strpos(lower(coalesce(title,'')||' '||action||' '||coalesce(source_id,'')),lower(p_search))>0
 ), page AS (SELECT * FROM matching ORDER BY created_at DESC,id DESC LIMIT 30 OFFSET p_page*30)
 SELECT jsonb_build_object('admin',p_admin,'total',(SELECT count(*) FROM matching),'page',p_page,'pageSize',30,'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]')) INTO result;
 RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.admin_work_catalog(text,boolean),public.admin_work_list(text,boolean,text,text,text,text,integer),public.admin_work_update(text,boolean,text,text,text,integer,text,text,boolean,timestamptz),public.admin_work_candidates(text,boolean,text,text,text[]),public.admin_history_list(text,boolean,text,text,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_work_catalog(text,boolean),public.admin_work_list(text,boolean,text,text,text,text,integer),public.admin_work_update(text,boolean,text,text,text,integer,text,text,boolean,timestamptz),public.admin_work_candidates(text,boolean,text,text,text[]),public.admin_history_list(text,boolean,text,text,text,text,integer) TO service_role;
REVOKE ALL ON FUNCTION public.admin_work_case_detail(text,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_work_case_detail(text,boolean,text) TO service_role;
COMMIT;

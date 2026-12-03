-- Additional country roles are opt-in. Existing grants keep their original meaning.
BEGIN;
ALTER TABLE public.service_review_grants DROP CONSTRAINT service_review_grants_kind_check;
ALTER TABLE public.service_review_grants ADD CONSTRAINT service_review_grants_kind_check
 CHECK(kind IN ('people','profile','company','location','market','job','project','news','community','report','support'));

CREATE OR REPLACE FUNCTION public.service_review_access(p_actor text,p_admin boolean,p_country text,p_kind text,p_decide boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR p_kind IS NULL OR p_decide IS NULL OR p_kind NOT IN ('people','profile','company','location','market','job','project','news','community','report','support') THEN RETURN false; END IF;
 IF p_admin IS TRUE THEN RETURN true; END IF;
 IF p_country IS NULL THEN RETURN false; END IF;
 PERFORM 1 FROM service_review_grants WHERE user_id=p_actor AND country=p_country AND kind=p_kind AND active AND (NOT p_decide OR can_decide) FOR SHARE;
 RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.service_review_source(p_actor text,p_admin boolean,p_kind text,p_id text,p_decide boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE row_json jsonb; request_json jsonb; country_code text; permission_kind text; request_user text;
BEGIN
 IF p_kind='company' THEN
  SELECT to_jsonb(c) INTO row_json FROM companies c WHERE id=p_id::uuid FOR UPDATE;
  permission_kind:='company';
 ELSIF p_kind='listing' THEN
  SELECT to_jsonb(l) INTO row_json FROM listings l WHERE id=p_id::uuid FOR UPDATE;
  permission_kind:=CASE WHEN row_json->>'type'='location' THEN 'location' WHEN row_json->>'type'='job' THEN 'job' WHEN row_json->>'type'='creator' THEN 'people' WHEN row_json->>'type' IN ('prop','vehicle','service','animal') THEN 'market' END;
 ELSIF p_kind='profile' THEN
  SELECT user_id INTO request_user FROM verification_requests WHERE id=p_id::uuid;
  -- Match verification_submit/review/set_profile: advisory, profile, request.
  PERFORM pg_advisory_xact_lock(hashtextextended('verification:'||request_user,0));
  SELECT to_jsonb(pr) INTO row_json FROM profiles pr WHERE user_id=request_user FOR UPDATE;
  SELECT to_jsonb(vr) INTO request_json FROM verification_requests vr WHERE id=p_id::uuid AND user_id=request_user FOR UPDATE;
  IF request_json IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  permission_kind:='profile';
 ELSE RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 country_code:=nullif(row_json->>'place_country_code','');
 IF row_json IS NULL OR permission_kind IS NULL OR NOT service_review_access(p_actor,p_admin,country_code,permission_kind,p_decide) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 RETURN jsonb_build_object('record',row_json,'request',request_json,'canDecide',service_review_access(p_actor,p_admin,country_code,permission_kind,true));
END $$;

CREATE OR REPLACE FUNCTION public.service_review_grant(p_actor text,p_admin boolean,p_user text,p_country text,p_kind text,p_active boolean,p_decide boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_admin IS NOT TRUE OR nullif(trim(p_actor),'') IS NULL OR nullif(trim(p_user),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 INSERT INTO service_review_grants(user_id,country,kind,active,can_decide,updated_by) VALUES(p_user,p_country,p_kind,p_active,p_decide,p_actor)
 ON CONFLICT(user_id,country,kind) DO UPDATE SET active=excluded.active,can_decide=excluded.can_decide,updated_by=p_actor,updated_at=now();
 INSERT INTO service_audit(actor,action,entity_id) VALUES(p_actor,'reviewGrant',p_country||':'||p_kind||':'||p_user);
 RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.service_review_members(p_actor text,p_admin boolean,p_country text,p_page int DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_admin IS NOT TRUE OR nullif(trim(p_actor),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT g.user_id,g.country,g.kind,g.active,g.can_decide,pr.display_name FROM service_review_grants g LEFT JOIN service_profiles pr ON pr.user_id=g.user_id
 WHERE g.country=p_country ORDER BY g.user_id,g.kind LIMIT 50 OFFSET least(1000,greatest(p_page,0))*50) r),'[]');
END $$;

-- Assignment never changes a public place or transfers old service conversations.
CREATE TABLE public.country_admin_routing (
 kind text NOT NULL, source_id text NOT NULL, country text NOT NULL CHECK(country ~ '^[A-Z]{2}$'),
 source_binding text NOT NULL, revision integer NOT NULL DEFAULT 1,
 updated_by text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(kind,source_id)
);
CREATE TABLE public.country_admin_work (
 kind text NOT NULL, source_id text NOT NULL, country text NOT NULL,
 source_revision text NOT NULL, state text NOT NULL CHECK(state IN ('open','in_progress','reviewed')),
 assigned_to text, note text NOT NULL DEFAULT '' CHECK(length(note)<=2000),
 revision integer NOT NULL DEFAULT 1, updated_by text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(kind,source_id,country)
);
CREATE TABLE public.country_admin_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), country text, area text NOT NULL,
 kind text NOT NULL, source_id text NOT NULL, actor text NOT NULL,
 action text NOT NULL, reason text NOT NULL CHECK(length(reason)<=2000), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX country_admin_events_country ON public.country_admin_events(country,created_at DESC,id);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['country_admin_routing','country_admin_work','country_admin_events'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',t);
 END LOOP;
END $$;

-- A manual country assignment binds to the subject and location, not changing message timestamps.
CREATE FUNCTION public.country_admin_route_binding(p_kind text,p_body jsonb)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT md5(CASE p_kind
 WHEN 'support' THEN jsonb_build_array(p_body->'support_user_id',p_body->'support_target_type',p_body->'support_target_id')
 WHEN 'community' THEN jsonb_build_array(p_body->'author_id',p_body->'city')
 WHEN 'project_draft' THEN jsonb_build_array(p_body->'user_id',p_body#>'{draft_data,location}',p_body#>'{draft_data,country}',p_body#>'{draft_data,selected_place_city_id}')
 WHEN 'report' THEN jsonb_build_array(p_body->'target_type',p_body->'target_id') ELSE p_body END::text);
$$;
ALTER TABLE public.project_drafts ADD COLUMN review_country_code text;
-- Only the trusted submission route fills this; historical drafts are not inferred.

-- Authoritative source summaries only. Private form contents are not a queue item.
-- The reported subject determines jurisdiction, never the reporter's nationality/location.
CREATE FUNCTION public.country_admin_report_country(p_type text,p_id text)
RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT nullif(country,'') FROM (
  SELECT place_country_code country FROM profiles WHERE p_type IN ('user','profile') AND user_id=p_id
  UNION ALL SELECT place_country_code FROM listings WHERE p_type='listing' AND id::text=p_id
  UNION ALL SELECT place_country_code FROM companies WHERE p_type='company' AND id::text=p_id
  UNION ALL SELECT place_country_code FROM projects WHERE p_type='project' AND id::text=p_id
  UNION ALL SELECT CASE WHEN r.target_type='user' THEN p.place_country_code WHEN r.target_type='listing' THEN l.place_country_code END
   FROM reviews r LEFT JOIN profiles p ON r.target_type='user' AND p.user_id=r.target_id
   LEFT JOIN listings l ON r.target_type='listing' AND l.id::text=r.target_id WHERE p_type='review' AND r.id::text=p_id
 ) q LIMIT 1;
$$;

CREATE FUNCTION public.country_admin_catalog()
RETURNS TABLE(kind text,id text,area text,country text,title text,status text,pending boolean,revision text,created_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 WITH source AS (
  SELECT 'person' kind,p.user_id id,'people' area,nullif(p.place_country_code,'') country,coalesce(p.display_name,'') title,
   CASE WHEN coalesce(p.verified,false) THEN 'verified' ELSE 'unreviewed' END status,NOT coalesce(p.verified,false) pending,
   md5(to_jsonb(p)::text) revision,(to_jsonb(p)->>'created_at')::timestamptz created_at FROM profiles p
  UNION ALL
  SELECT 'verification',v.id::text,'profile',nullif(p.place_country_code,''),coalesce(p.display_name,''),v.status,v.status='pending',
   md5(jsonb_build_object('request',to_jsonb(v),'profile',to_jsonb(p))::text),v.submitted_at FROM verification_requests v JOIN profiles p ON p.user_id=v.user_id
  UNION ALL
  SELECT 'company',c.id::text,'company',nullif(c.place_country_code,''),c.name,CASE WHEN c.published THEN 'published' ELSE 'draft' END,NOT c.published,md5(to_jsonb(c)::text),c.created_at FROM companies c
  UNION ALL
  SELECT 'listing',l.id::text,CASE l.type WHEN 'location' THEN 'location' WHEN 'job' THEN 'job' WHEN 'creator' THEN 'people' ELSE 'market' END,nullif(l.place_country_code,''),l.title,
   l.moderation_status,l.moderation_status IN ('pending','legacy_review_required'),md5(to_jsonb(l)::text),l.created_at FROM listings l
   WHERE l.type IN ('location','prop','vehicle','service','animal','job','creator')
  UNION ALL
  SELECT 'project',p.id::text,'project',nullif(p.place_country_code,''),p.title,'published',false,md5(to_jsonb(p)::text),p.created_at FROM projects p
  UNION ALL
  SELECT 'project_draft',d.id::text,'project',d.review_country_code,coalesce(d.draft_data->>'title',''),d.review_status,d.review_status='pending',md5(to_jsonb(d)::text),d.created_at FROM project_drafts d
   WHERE d.source_project_id IS NULL AND d.published_project_id IS NULL AND d.review_status IN ('pending','changes_requested')
  UNION ALL
  SELECT 'organization',o.id::text,'news',nullif(o.place_country_code,''),o.name,o.moderation_status,o.moderation_status='submitted',md5(to_jsonb(o)::text),o.created_at FROM organizations o
  UNION ALL
  SELECT 'entry',e.id::text,'news',nullif(e.place_country_code,''),e.title,e.moderation_status,e.moderation_status='submitted',md5(to_jsonb(e)::text),e.created_at FROM organization_entries e
  UNION ALL
  SELECT 'community',c.id::text,'community',nullif(c.place_country_code,''),coalesce(to_jsonb(c)->>'title',left(to_jsonb(c)->>'content',100),''),
   CASE WHEN c.expires_at>now() THEN 'published' ELSE 'ended' END,false,md5(to_jsonb(c)::text),c.created_at FROM community_posts c
  UNION ALL
  SELECT 'report',r.id::text,'report',country_admin_report_country(r.target_type,r.target_id),r.reason,r.status,r.status='pending',md5(to_jsonb(r)::text),r.created_at FROM reports r
  UNION ALL
  SELECT 'support',c.id::text,'support',NULL,coalesce(c.support_target_label,''),'open',true,md5(to_jsonb(c)::text),c.created_at FROM conversations c
   WHERE c.kind='support' AND NOT EXISTS(SELECT 1 FROM service_cases sc WHERE sc.id=c.id)
 ), bindings AS (
 SELECT 'support' kind,c.id::text id,country_admin_route_binding('support',to_jsonb(c)) binding FROM conversations c WHERE c.kind='support'
 UNION ALL SELECT 'community',c.id::text,country_admin_route_binding('community',to_jsonb(c)) FROM community_posts c
 UNION ALL SELECT 'project_draft',d.id::text,country_admin_route_binding('project_draft',to_jsonb(d)) FROM project_drafts d
 UNION ALL SELECT 'report',r.id::text,country_admin_route_binding('report',to_jsonb(r)) FROM reports r
 ) SELECT s.kind,s.id,s.area,coalesce(s.country,r.country),s.title,s.status,
   s.pending AND NOT coalesce(w.state='reviewed' AND w.source_revision=md5(s.revision||coalesce(r.revision::text,'')),false),md5(s.revision||coalesce(r.revision::text,'')),s.created_at
 FROM source s LEFT JOIN bindings b ON b.kind=s.kind AND b.id=s.id LEFT JOIN country_admin_routing r ON r.kind=s.kind AND r.source_id=s.id AND r.source_binding=b.binding AND s.country IS NULL
 LEFT JOIN country_admin_work w ON w.kind=s.kind AND w.source_id=s.id AND w.country=coalesce(s.country,r.country,'');
$$;

CREATE FUNCTION public.country_admin_overview(p_actor text,p_admin boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE rights jsonb; counts jsonb;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 PERFORM 1 FROM service_review_grants WHERE user_id=p_actor AND active FOR SHARE;
 IF p_admin IS NOT TRUE AND NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO rights FROM (
  SELECT country,jsonb_agg(jsonb_build_object('kind',kind,'canDecide',can_decide) ORDER BY kind) rights
  FROM service_review_grants WHERE user_id=p_actor AND active GROUP BY country ORDER BY country
 ) q;
 SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO counts FROM (
  SELECT c.country,c.area,count(*) total,count(*) FILTER(WHERE c.pending) pending FROM country_admin_catalog() c
   WHERE p_admin OR EXISTS(SELECT 1 FROM service_review_grants g WHERE g.user_id=p_actor AND g.country=c.country AND g.kind=c.area AND g.active)
   GROUP BY c.country,c.area ORDER BY c.country,c.area
 ) q;
 RETURN jsonb_build_object('admin',p_admin,'rights',rights,'counts',counts);
END $$;

CREATE FUNCTION public.country_admin_list(p_actor text,p_admin boolean,p_country text,p_area text,p_page int DEFAULT 0,p_search text DEFAULT '',p_filter text DEFAULT 'all')
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb; total_count bigint;
BEGIN
 IF NOT service_review_access(p_actor,p_admin,p_country,p_area,false) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 IF p_page IS NULL OR p_search IS NULL OR p_filter IS NULL OR p_page NOT BETWEEN 0 AND 1000 OR length(p_search)>100 OR p_filter NOT IN ('all','pending','reviewed','unassigned') OR (p_filter='unassigned' AND p_admin IS NOT TRUE) THEN RAISE SQLSTATE '22023'; END IF;
 SELECT count(*) INTO total_count FROM country_admin_catalog() c WHERE c.area=p_area AND (p_country IS NULL OR c.country=p_country)
  AND strpos(lower(c.title),lower(p_search))>0 AND (p_filter='all' OR p_filter='pending' AND c.pending OR p_filter='reviewed' AND NOT c.pending OR p_filter='unassigned' AND c.country IS NULL AND c.pending);
 SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO result FROM (
  SELECT c.kind,c.id,c.area,c.country,c.title,c.status,c.pending,c.revision,c.created_at "createdAt",service_review_access(p_actor,p_admin,c.country,c.area,true) "canDecide",
   CASE WHEN w.source_id IS NOT NULL THEN jsonb_build_object('assignedTo',w.assigned_to,'assignedName',sp.display_name,'state',CASE WHEN w.source_revision=c.revision THEN w.state ELSE 'open' END,'revision',w.revision) END assignment
  FROM country_admin_catalog() c LEFT JOIN country_admin_work w ON w.kind=c.kind AND w.source_id=c.id AND w.country=coalesce(c.country,'')
   LEFT JOIN service_profiles sp ON sp.user_id=w.assigned_to
  WHERE c.area=p_area AND (p_country IS NULL OR c.country=p_country) AND strpos(lower(c.title),lower(p_search))>0
   AND (p_filter='all' OR p_filter='pending' AND c.pending OR p_filter='reviewed' AND NOT c.pending OR p_filter='unassigned' AND c.country IS NULL AND c.pending)
  ORDER BY c.pending DESC,c.created_at DESC NULLS LAST,c.kind,c.id LIMIT 30 OFFSET p_page*30
 ) q;
 RETURN jsonb_build_object('rows',result,'total',total_count,'page',p_page,'pageSize',30);
END $$;

-- Locked source + current grant; only fixed table/key mappings can enter dynamic SQL.
CREATE FUNCTION public.country_admin_source(p_actor text,p_admin boolean,p_kind text,p_id text,p_decide boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE source_table text; source_key text:='id'; body jsonb; item record; work jsonb;
BEGIN
 source_table:=CASE p_kind WHEN 'person' THEN 'profiles' WHEN 'verification' THEN 'verification_requests' WHEN 'company' THEN 'companies'
  WHEN 'listing' THEN 'listings' WHEN 'project' THEN 'projects' WHEN 'project_draft' THEN 'project_drafts' WHEN 'organization' THEN 'organizations'
  WHEN 'entry' THEN 'organization_entries' WHEN 'community' THEN 'community_posts' WHEN 'report' THEN 'reports' WHEN 'support' THEN 'conversations' END;
 IF source_table IS NULL OR nullif(trim(p_actor),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 IF p_kind='person' THEN source_key:='user_id'; END IF;
 -- Verification's own advisory/profile/request lock order remains authoritative.
 IF p_kind='verification' THEN
  body:=service_review_source(p_actor,p_admin,'profile',p_id,p_decide);
 ELSE
  EXECUTE format('SELECT to_jsonb(r) FROM public.%I r WHERE %I::text=$1 FOR UPDATE',source_table,source_key) INTO body USING p_id;
 END IF;
 IF body IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 IF p_kind='report' THEN
  IF body->>'target_type' IN ('user','profile') THEN PERFORM 1 FROM profiles WHERE user_id=body->>'target_id' FOR SHARE;
  ELSIF body->>'target_type'='listing' THEN PERFORM 1 FROM listings WHERE id::text=body->>'target_id' FOR SHARE;
  ELSIF body->>'target_type'='company' THEN PERFORM 1 FROM companies WHERE id::text=body->>'target_id' FOR SHARE;
  ELSIF body->>'target_type'='project' THEN PERFORM 1 FROM projects WHERE id::text=body->>'target_id' FOR SHARE;
  ELSIF body->>'target_type'='review' THEN
   PERFORM 1 FROM reviews WHERE id::text=body->>'target_id' FOR SHARE;
   PERFORM 1 FROM profiles WHERE user_id IN (SELECT target_id FROM reviews WHERE id::text=body->>'target_id' AND target_type='user') FOR SHARE;
   PERFORM 1 FROM listings WHERE id::text IN (SELECT target_id FROM reviews WHERE id::text=body->>'target_id' AND target_type='listing') FOR SHARE;
  END IF;
 END IF;
 PERFORM 1 FROM country_admin_routing WHERE kind=p_kind AND source_id=p_id FOR SHARE;
 SELECT * INTO item FROM country_admin_catalog() WHERE kind=p_kind AND id=p_id;
 IF NOT FOUND OR NOT service_review_access(p_actor,p_admin,item.country,item.area,p_decide) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 SELECT to_jsonb(w) INTO work FROM country_admin_work w WHERE kind=p_kind AND source_id=p_id AND country=coalesce(item.country,'');
 RETURN jsonb_build_object('record',body,'item',to_jsonb(item),'work',work,'canDecide',service_review_access(p_actor,p_admin,item.country,item.area,true));
END $$;

CREATE FUNCTION public.country_admin_save_work(p_actor text,p_admin boolean,p_kind text,p_id text,p_source_revision text,p_work_revision int,p_state text,p_take boolean,p_note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE src jsonb; item jsonb; existing country_admin_work; next_work country_admin_work; source_country text;
BEGIN
 IF p_state IS NULL OR p_note IS NULL OR p_work_revision IS NULL OR p_take IS NULL OR p_state NOT IN ('open','in_progress','reviewed') OR length(p_note)>2000 OR p_work_revision<0 THEN RAISE SQLSTATE '22023'; END IF;
 src:=country_admin_source(p_actor,p_admin,p_kind,p_id,true); item:=src->'item';source_country:=coalesce(item->>'country','');
 IF item->>'revision' IS DISTINCT FROM p_source_revision THEN RAISE SQLSTATE 'PT409'; END IF;
 -- A review task cannot bypass an actual publication/verification decision.
 IF p_state='reviewed' AND p_kind NOT IN ('person','community','support') THEN RAISE SQLSTATE '22023'; END IF;
 SELECT * INTO existing FROM country_admin_work WHERE kind=p_kind AND source_id=p_id AND country=source_country FOR UPDATE;
 IF coalesce(existing.revision,0)<>p_work_revision THEN RAISE SQLSTATE 'PT409'; END IF;
 IF existing.assigned_to IS NOT NULL AND existing.assigned_to<>p_actor AND p_admin IS NOT TRUE AND p_take THEN RAISE SQLSTATE 'PT409'; END IF;
 INSERT INTO country_admin_work(kind,source_id,country,source_revision,state,assigned_to,note,updated_by)
 VALUES(p_kind,p_id,source_country,p_source_revision,p_state,CASE WHEN p_take THEN p_actor ELSE existing.assigned_to END,p_note,p_actor)
 ON CONFLICT(kind,source_id,country) DO UPDATE SET source_revision=excluded.source_revision,state=excluded.state,assigned_to=excluded.assigned_to,note=excluded.note,updated_by=p_actor,revision=country_admin_work.revision+1,updated_at=clock_timestamp()
 RETURNING * INTO next_work;
 INSERT INTO country_admin_events(country,area,kind,source_id,actor,action,reason) VALUES(item->>'country',item->>'area',p_kind,p_id,p_actor,'work.'||p_state,'');
 RETURN to_jsonb(next_work);
END $$;

CREATE FUNCTION public.country_admin_assign(p_actor text,p_admin boolean,p_kind text,p_id text,p_source_revision text,p_country text,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE src jsonb; item jsonb; result jsonb;
BEGIN
 IF p_admin IS NOT TRUE OR nullif(trim(p_actor),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 IF p_country IS NULL OR p_reason IS NULL OR p_country !~ '^[A-Z]{2}$' OR length(trim(p_reason)) NOT BETWEEN 5 AND 500 THEN RAISE SQLSTATE '22023'; END IF;
 src:=country_admin_source(p_actor,true,p_kind,p_id,false);item:=src->'item';
 IF item->>'revision' IS DISTINCT FROM p_source_revision THEN RAISE SQLSTATE 'PT409'; END IF;
 IF p_kind NOT IN ('project_draft','community','support','report') OR (p_kind='project_draft' AND src#>>'{record,review_country_code}' IS NOT NULL) OR (p_kind='community' AND nullif(src#>>'{record,place_country_code}','') IS NOT NULL) OR (p_kind='report' AND country_admin_report_country(src#>>'{record,target_type}',src#>>'{record,target_id}') IS NOT NULL) THEN RAISE SQLSTATE '22023'; END IF;
 INSERT INTO country_admin_routing(kind,source_id,country,source_binding,updated_by) VALUES(p_kind,p_id,p_country,country_admin_route_binding(p_kind,src->'record'),p_actor)
 ON CONFLICT(kind,source_id) DO UPDATE SET country=excluded.country,source_binding=excluded.source_binding,updated_by=p_actor,revision=country_admin_routing.revision+1,updated_at=clock_timestamp()
 RETURNING to_jsonb(country_admin_routing) INTO result;
 INSERT INTO country_admin_events(country,area,kind,source_id,actor,action,reason) VALUES(p_country,item->>'area',p_kind,p_id,p_actor,'assignCountry',p_reason);
 RETURN result;
END $$;

-- The submission route supplies a country resolved from the existing place catalogue.
CREATE FUNCTION public.country_admin_submit_project(p_actor text,p_draft uuid,p_revision timestamptz,p_rights jsonb,p_country text)
RETURNS public.project_drafts LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE d project_drafts;
BEGIN
 IF p_country IS NOT NULL AND p_country !~ '^[A-Z]{2}$' THEN RAISE SQLSTATE '22023'; END IF;
 d:=submit_project_draft(p_actor,p_draft,p_revision,p_rights);
 UPDATE project_drafts SET review_country_code=p_country WHERE id=d.id RETURNING * INTO d;
 RETURN d;
END $$;

CREATE FUNCTION public.country_admin_decide(p_actor text,p_admin boolean,p_kind text,p_id text,p_revision text,p_action text,p_reason text,p_confirmed boolean,p_patch jsonb DEFAULT '{}',p_fields jsonb DEFAULT '{}',p_metadata jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE src jsonb; item jsonb; body jsonb; audit_id uuid; action_name text; result jsonb; parent_country text;
BEGIN
 IF p_confirmed IS NOT TRUE OR length(trim(coalesce(p_reason,''))) NOT BETWEEN 5 AND 500 THEN RAISE SQLSTATE '22023'; END IF;
 src:=country_admin_source(p_actor,p_admin,p_kind,p_id,true);item:=src->'item';body:=src->'record';
 IF item->>'revision' IS DISTINCT FROM p_revision THEN RAISE SQLSTATE 'PT409'; END IF;
 IF p_action IS NULL THEN RAISE SQLSTATE '22023'; END IF;
 IF p_kind='project_draft' THEN
  IF p_action NOT IN ('approve','edit','changes_requested','delete') THEN RAISE SQLSTATE '22023'; END IF;
  IF p_action='approve' AND p_admin IS NOT TRUE AND p_fields->>'place_country_code' IS DISTINCT FROM item->>'country' THEN RAISE SQLSTATE 'PT409'; END IF;
  -- A parent in another jurisdiction requires a main administrator.
  IF nullif(coalesce(p_patch->>'series_parent_id',body#>>'{draft_data,series_parent_id}'),'') IS NOT NULL THEN
   SELECT place_country_code INTO parent_country FROM projects WHERE id=coalesce(p_patch->>'series_parent_id',body#>>'{draft_data,series_parent_id}')::uuid FOR SHARE;
   IF NOT FOUND OR (p_admin IS NOT TRUE AND parent_country IS DISTINCT FROM item->>'country') THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  END IF;
  action_name:=CASE WHEN p_action='approve' THEN 'projects.approve' ELSE 'projects.review.'||p_action END;
  INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES(p_actor,action_name,'project_draft',p_id,p_reason,'started') RETURNING id INTO audit_id;
  IF p_action='approve' THEN
   result:=jsonb_build_object('projectId',publish_project_draft(p_actor,p_id::uuid,(body->>'updated_at')::timestamptz,p_fields,p_metadata,audit_id));
  ELSE result:=to_jsonb(review_project_draft(p_actor,p_id::uuid,(body->>'updated_at')::timestamptz,p_action,p_patch,p_reason,audit_id)); END IF;
 ELSIF p_kind='project' THEN
  IF p_action NOT IN ('edit','delete') THEN RAISE SQLSTATE '22023'; END IF;
  IF p_action='delete' AND p_admin IS NOT TRUE THEN
   PERFORM 1 FROM projects WHERE series_parent_id=p_id::uuid FOR SHARE;
   IF EXISTS(SELECT 1 FROM projects WHERE series_parent_id=p_id::uuid AND place_country_code IS DISTINCT FROM item->>'country') THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  END IF;
  action_name:=CASE WHEN p_action='delete' THEN 'projects.delete' ELSE 'projects.update' END;
  INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES(p_actor,action_name,'project',p_id,p_reason,'started') RETURNING id INTO audit_id;
  IF p_action='delete' THEN PERFORM admin_delete_project(p_actor,p_id::uuid,(body->>'updated_at')::timestamptz,audit_id);
  ELSE
   IF nullif(trim(p_patch->>'title'),'') IS NULL OR nullif(trim(p_patch->>'type'),'') IS NULL THEN RAISE SQLSTATE '22023'; END IF;
   UPDATE projects SET title=p_patch->>'title',type=p_patch->>'type',year=(p_patch->>'year')::int,description=p_patch->>'description',director=p_patch->>'director',updated_at=clock_timestamp() WHERE id=p_id::uuid;
   UPDATE admin_audit_log SET outcome='succeeded' WHERE id=audit_id;
  END IF;
 ELSIF p_kind IN ('organization','entry') THEN
  IF p_action NOT IN ('approved','changes_requested','rejected','hidden','ended') OR (p_kind='organization' AND p_action='ended') THEN RAISE SQLSTATE '22023'; END IF;
  IF p_action='ended' AND body->>'moderation_status' NOT IN ('approved','ended') THEN RAISE SQLSTATE 'PT409'; END IF;
  IF p_kind='entry' AND p_action IN ('approved','ended') THEN
   PERFORM 1 FROM organizations WHERE id=(body->>'organization_id')::uuid AND moderation_status='approved' FOR SHARE;
   IF NOT FOUND THEN RAISE SQLSTATE 'PT409'; END IF;
  END IF;
  IF p_kind='organization' THEN
   -- Parent publication controls every child; a country lead cannot alter foreign entries indirectly.
   PERFORM 1 FROM organization_entries WHERE organization_id=p_id::uuid FOR SHARE;
   IF p_admin IS NOT TRUE AND EXISTS(SELECT 1 FROM organization_entries WHERE organization_id=p_id::uuid AND place_country_code IS DISTINCT FROM item->>'country') THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
   UPDATE organizations SET moderation_status=p_action,moderation_reason=CASE WHEN p_action='approved' THEN '' ELSE p_reason END,reviewed_at=clock_timestamp(),reviewed_by=p_actor,last_actor_user_id=p_actor,updated_at=clock_timestamp(),published_at=CASE WHEN p_action='approved' THEN clock_timestamp() ELSE published_at END WHERE id=p_id::uuid;
  ELSE
   UPDATE organization_entries SET moderation_status=p_action,moderation_reason=CASE WHEN p_action='approved' THEN '' ELSE p_reason END,reviewed_at=clock_timestamp(),reviewed_by=p_actor,last_actor_user_id=p_actor,updated_at=clock_timestamp(),published_at=CASE WHEN p_action='approved' THEN clock_timestamp() ELSE published_at END,publication_authority=CASE WHEN p_action='approved' THEN 'admin' ELSE publication_authority END WHERE id=p_id::uuid;
  END IF;
 ELSIF p_kind='report' THEN
  IF p_action NOT IN ('pending','reviewed','resolved','dismissed') THEN RAISE SQLSTATE '22023'; END IF;
  UPDATE reports SET status=p_action WHERE id=p_id::uuid;
 ELSIF p_kind='community' THEN
  IF p_action<>'hide' THEN RAISE SQLSTATE '22023'; END IF;
  UPDATE community_posts SET expires_at=least(expires_at,clock_timestamp()) WHERE id=p_id::uuid;
 ELSE RAISE SQLSTATE '22023'; END IF;
 INSERT INTO country_admin_events(country,area,kind,source_id,actor,action,reason) VALUES(item->>'country',item->>'area',p_kind,p_id,p_actor,p_action,p_reason);
 -- Never return the private draft or its external crew entries from a moderation write.
 RETURN CASE WHEN p_kind='project_draft' AND p_action='approve' THEN jsonb_build_object('saved',true,'projectId',result->'projectId') ELSE jsonb_build_object('saved',true) END;
END $$;

CREATE FUNCTION public.country_admin_support(p_actor text,p_admin boolean,p_id text,p_content text DEFAULT NULL,p_key text DEFAULT NULL,p_page int DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE src jsonb; existing record; reply record; rows_json jsonb;
BEGIN
 src:=country_admin_source(p_actor,p_admin,'support',p_id,p_content IS NOT NULL);
 IF p_content IS NOT NULL THEN
  IF length(trim(p_content)) NOT BETWEEN 1 AND 5000 OR p_key IS NULL OR p_key !~ '^[0-9a-f-]{36}$' THEN RAISE SQLSTATE '22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('country-support:'||p_key,0));
  SELECT s.actor_user_id,s.conversation_id,m.content INTO existing FROM support_message_sends s LEFT JOIN messages m ON m.id=s.message_id WHERE s.idempotency_key=p_key;
  IF FOUND AND (existing.actor_user_id IS DISTINCT FROM p_actor OR existing.conversation_id IS DISTINCT FROM p_id::uuid OR existing.content IS DISTINCT FROM trim(p_content)) THEN RAISE SQLSTATE 'PT409'; END IF;
  SELECT * INTO reply FROM send_support_message(p_id::uuid,p_actor,p_content,p_key);
  IF reply.created THEN INSERT INTO country_admin_events(country,area,kind,source_id,actor,action,reason) VALUES(src#>>'{item,country}','support','support',p_id,p_actor,'reply',''); END IF;
  RETURN jsonb_build_object('messageId',reply.message_id,'created',reply.created);
 END IF;
 IF p_page IS NULL OR p_page NOT BETWEEN 0 AND 1000 THEN RAISE SQLSTATE '22023'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO rows_json FROM (
  SELECT m.id,m.content,m.created_at "createdAt",m.sender_id='cinegenius-support' "fromSupport",
   EXISTS(SELECT 1 FROM message_attachments a WHERE a.message_id=m.id) "hasAttachments"
  FROM messages m WHERE m.conversation_id=p_id::uuid ORDER BY m.created_at DESC,m.id DESC LIMIT 50 OFFSET p_page*50
 )q;
 RETURN rows_json;
END $$;

CREATE FUNCTION public.country_admin_new_support_route() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE code text;
BEGIN
 IF NEW.kind<>'support' THEN RETURN NEW; END IF;
 IF NEW.support_target_type='profile' THEN SELECT place_country_code INTO code FROM profiles WHERE user_id=NEW.support_user_id;
 ELSIF NEW.support_target_type='company' THEN SELECT place_country_code INTO code FROM companies WHERE id::text=NEW.support_target_id;
 ELSIF NEW.support_target_type IN ('location','marketplace') THEN SELECT place_country_code INTO code FROM listings WHERE id::text=NEW.support_target_id;
 END IF;
 IF nullif(code,'') IS NOT NULL THEN
  INSERT INTO country_admin_routing(kind,source_id,country,source_binding,updated_by)
  VALUES('support',NEW.id::text,code,country_admin_route_binding('support',to_jsonb(NEW)),NEW.created_by);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER country_admin_support_routing AFTER INSERT ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.country_admin_new_support_route();

CREATE FUNCTION public.country_admin_attachment(p_actor text,p_admin boolean,p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE file jsonb; conversation uuid;
BEGIN
 SELECT jsonb_build_object('storage_path',a.storage_path,'mime_type',a.mime_type,'filename',a.filename),m.conversation_id INTO file,conversation
 FROM message_attachments a JOIN messages m ON m.id=a.message_id WHERE a.id=p_id FOR SHARE OF a,m;
 IF file IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 PERFORM country_admin_source(p_actor,p_admin,'support',conversation::text,false);
 RETURN file;
END $$;

-- The API resolves an existing account and canonical onboarding country for account-only cases.
-- Stored profiles/offers always repeat jurisdiction and ownership checks here.
CREATE FUNCTION public.country_admin_contact(p_actor text,p_admin boolean,p_kind text,p_id text,p_revision text,p_country text,p_target jsonb,p_content text,p_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE src jsonb; body jsonb; target_country text; recipient text; existing record; sent record; conversation conversations;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('person','company','listing','account') OR length(trim(coalesce(p_content,''))) NOT BETWEEN 1 AND 5000 OR p_key IS NULL OR p_key !~ '^[0-9a-f-]{36}$' THEN RAISE SQLSTATE '22023'; END IF;
 IF p_kind='account' THEN
  target_country:=p_country;recipient:=p_id;
  PERFORM 1 FROM profiles WHERE user_id=p_id FOR SHARE;
  IF FOUND THEN SELECT coalesce(nullif(place_country_code,''),p_country) INTO target_country FROM profiles WHERE user_id=p_id; END IF;
  IF target_country IS DISTINCT FROM p_country OR NOT service_review_access(p_actor,p_admin,target_country,'people',false) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 ELSE
  src:=country_admin_source(p_actor,p_admin,p_kind,p_id,false);body:=src->'record';target_country:=src#>>'{item,country}';
  IF src#>>'{item,revision}' IS DISTINCT FROM p_revision THEN RAISE SQLSTATE 'PT409'; END IF;
  recipient:=CASE WHEN p_kind='person' THEN body->>'user_id' WHEN p_kind='company' THEN body->>'owner_user_id' ELSE body->>'user_id' END;
  IF p_kind='listing' AND nullif(body->>'company_id','') IS NOT NULL THEN SELECT owner_user_id INTO recipient FROM companies WHERE id=(body->>'company_id')::uuid FOR SHARE; END IF;
 END IF;
 IF NOT service_review_access(p_actor,p_admin,target_country,'support',true) OR nullif(recipient,'') IS NULL OR recipient IS DISTINCT FROM p_target->>'recipientUserId' OR p_target->>'targetId' IS DISTINCT FROM p_id THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('country-support:'||p_key,0));
 SELECT c.id,c.support_user_id,c.support_target_type,c.support_target_id,m.content INTO existing
 FROM conversations c JOIN messages m ON m.conversation_id=c.id WHERE c.created_by=p_actor AND c.support_idempotency_key=p_key ORDER BY m.created_at,m.id LIMIT 1;
 IF FOUND AND (existing.support_user_id IS DISTINCT FROM recipient OR existing.support_target_type IS DISTINCT FROM p_target->>'targetType' OR existing.support_target_id IS DISTINCT FROM p_id OR existing.content IS DISTINCT FROM trim(p_content)) THEN RAISE SQLSTATE 'PT409'; END IF;
 SELECT * INTO sent FROM create_support_conversation(p_actor,recipient,p_target->>'targetType',p_id,p_target->>'targetLabel',p_target->>'editUrl',p_content,p_key);
 IF sent.created THEN
  SELECT * INTO conversation FROM conversations WHERE id=sent.conversation_id FOR UPDATE;
  IF target_country IS NOT NULL THEN
   INSERT INTO country_admin_routing(kind,source_id,country,source_binding,updated_by) VALUES('support',sent.conversation_id::text,target_country,country_admin_route_binding('support',to_jsonb(conversation)),p_actor)
   ON CONFLICT(kind,source_id) DO NOTHING;
  END IF;
  INSERT INTO country_admin_events(country,area,kind,source_id,actor,action,reason) VALUES(target_country,'support','support',sent.conversation_id::text,p_actor,'reply','');
 END IF;
 RETURN jsonb_build_object('conversationId',sent.conversation_id,'messageId',sent.message_id,'created',sent.created);
END $$;

DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY[
 'country_admin_contact(text,boolean,text,text,text,text,jsonb,text,text)','country_admin_new_support_route()','country_admin_attachment(text,boolean,uuid)','country_admin_submit_project(text,uuid,timestamptz,jsonb,text)','country_admin_decide(text,boolean,text,text,text,text,text,boolean,jsonb,jsonb,jsonb)','country_admin_support(text,boolean,text,text,text,integer)','country_admin_route_binding(text,jsonb)','country_admin_report_country(text,text)','country_admin_catalog()','country_admin_overview(text,boolean)',
 'country_admin_list(text,boolean,text,text,integer,text,text)','country_admin_source(text,boolean,text,text,boolean)',
 'country_admin_save_work(text,boolean,text,text,text,integer,text,boolean,text)','country_admin_assign(text,boolean,text,text,text,text,text)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
-- Private case notes expire with their source. Shared catalogue projects are not
-- owned by their submitter and are never removed by account cleanup.
CREATE FUNCTION public.country_admin_erase_source() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE source_kind text:=TG_ARGV[0]; deleted_source_id text;
BEGIN
 deleted_source_id:=CASE WHEN source_kind='person' THEN to_jsonb(OLD)->>'user_id' ELSE to_jsonb(OLD)->>'id' END;
 DELETE FROM country_admin_work w WHERE w.kind=source_kind AND w.source_id=deleted_source_id;
 DELETE FROM country_admin_routing r WHERE r.kind=source_kind AND r.source_id=deleted_source_id;
 DELETE FROM country_admin_events e WHERE e.kind=source_kind AND e.source_id=deleted_source_id;
 RETURN OLD;
END $$;
DO $$ DECLARE mapping text[]; BEGIN
 FOREACH mapping SLICE 1 IN ARRAY ARRAY[['profiles','person'],['verification_requests','verification'],['companies','company'],['listings','listing'],['projects','project'],['project_drafts','project_draft'],['organizations','organization'],['organization_entries','entry'],['community_posts','community'],['reports','report'],['conversations','support']] LOOP
  EXECUTE format('CREATE TRIGGER country_admin_source_deleted AFTER DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.country_admin_erase_source(%L)',mapping[1],mapping[2]);
 END LOOP;
END $$;

CREATE FUNCTION public.country_admin_erase_account(p_actor text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE target record;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR length(p_actor)>160 THEN RAISE SQLSTATE '22023'; END IF;
 -- No client can call this. The authenticated erasure route / signed identity
 -- webhook supplies the account. Remove access before identity is invalidated.
 DELETE FROM service_review_grants WHERE user_id=p_actor;
 -- Personal cases must be cleared even when a signed identity-deletion webhook
 -- arrives before the legacy source cleanup. Shared company/catalogue records stay.
 FOR target IN
  SELECT 'person'::text kind,p_actor source_id
  UNION SELECT 'verification',id::text FROM verification_requests WHERE user_id=p_actor
  UNION SELECT 'support',id::text FROM conversations WHERE support_user_id=p_actor
  UNION SELECT 'project_draft',id::text FROM project_drafts WHERE user_id=p_actor
  UNION SELECT 'listing',id::text FROM listings WHERE user_id=p_actor AND company_id IS NULL
  UNION SELECT 'community',id::text FROM community_posts WHERE author_id=p_actor
  UNION SELECT 'report',id::text FROM reports WHERE reporter_id=p_actor OR (target_type IN ('user','profile') AND target_id=p_actor)
 LOOP
  DELETE FROM country_admin_work w WHERE w.kind=target.kind AND w.source_id=target.source_id;
  DELETE FROM country_admin_routing r WHERE r.kind=target.kind AND r.source_id=target.source_id;
  DELETE FROM country_admin_events e WHERE e.kind=target.kind AND e.source_id=target.source_id;
 END LOOP;
 -- Keep other teams' cases and their business records, without the departed
 -- worker's identity or an assignment that nobody can take over.
 UPDATE country_admin_work SET assigned_to=CASE WHEN assigned_to=p_actor THEN NULL ELSE assigned_to END,
  state=CASE WHEN assigned_to=p_actor AND state='in_progress' THEN 'open' ELSE state END,
  note=CASE WHEN updated_by=p_actor THEN '' ELSE note END,
  updated_by=CASE WHEN updated_by=p_actor THEN 'deleted-account' ELSE updated_by END,
  revision=revision+1,updated_at=clock_timestamp() WHERE assigned_to=p_actor OR updated_by=p_actor;
 UPDATE country_admin_routing SET updated_by='deleted-account',revision=revision+1,updated_at=clock_timestamp() WHERE updated_by=p_actor;
 UPDATE country_admin_events SET actor='deleted-account',reason='' WHERE actor=p_actor;
END $$;
REVOKE ALL ON FUNCTION public.country_admin_erase_source(),public.country_admin_erase_account(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.country_admin_erase_source(),public.country_admin_erase_account(text) TO service_role;

NOTIFY pgrst,'reload schema';
COMMIT;

-- Correct read-only queue semantics. No conversations, profiles, rights or messages are changed.
BEGIN;

-- A report grants inspection of its exact subject, never another record or private contact fields.
CREATE FUNCTION public.country_admin_report_subject(p_type text,p_id text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE body jsonb; keys text[];
BEGIN
 CASE p_type
  WHEN 'user','profile' THEN SELECT to_jsonb(p) INTO body FROM profiles p WHERE user_id=p_id;keys:=ARRAY['display_name','bio','bio_short','role'];
  WHEN 'listing' THEN SELECT to_jsonb(l) INTO body FROM listings l WHERE id::text=p_id;keys:=ARRAY['title','description','type','moderation_status'];
  WHEN 'company' THEN SELECT to_jsonb(c) INTO body FROM companies c WHERE id::text=p_id;keys:=ARRAY['name','description','published'];
  WHEN 'project' THEN SELECT to_jsonb(p) INTO body FROM projects p WHERE id::text=p_id;keys:=ARRAY['title','description','type','year'];
  WHEN 'review' THEN SELECT to_jsonb(r) INTO body FROM reviews r WHERE id::text=p_id;keys:=ARRAY['rating','text'];
  ELSE RETURN NULL;
 END CASE;
 IF body IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('title',coalesce(body->>'display_name',body->>'title',body->>'name',''),
  'fields',(SELECT coalesce(jsonb_agg(jsonb_build_object('key',CASE key WHEN 'display_name' THEN 'name' WHEN 'bio' THEN 'description' WHEN 'bio_short' THEN 'summary' WHEN 'text' THEN 'body' ELSE key END,'value',body->key) ORDER BY n),'[]') FROM unnest(keys) WITH ORDINALITY k(key,n) WHERE body->key IS NOT NULL AND body->key<>'null'::jsonb AND body->key<>'""'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.country_admin_report_subject(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.country_admin_report_subject(text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.country_admin_catalog()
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
  SELECT 'company',c.id::text,'company',nullif(c.place_country_code,''),c.name,CASE WHEN c.published THEN 'published' ELSE 'draft' END,false,md5(to_jsonb(c)::text),c.created_at FROM companies c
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
  SELECT 'report',r.id::text,'report',country_admin_report_country(r.target_type,r.target_id),r.reason,r.status,r.status='pending',md5(jsonb_build_array(to_jsonb(r),country_admin_report_subject(r.target_type,r.target_id))::text),r.created_at FROM reports r
  UNION ALL
  SELECT 'support',c.id::text,'support',NULL,coalesce(nullif(trim(p.display_name),''),c.support_target_label,''),
   CASE WHEN latest.id IS NULL THEN 'support_empty' WHEN latest.sender_id='cinegenius-support' THEN 'support_sent' ELSE 'support_reply_needed' END,
   coalesce(latest.sender_id<>'cinegenius-support',false),
   md5(jsonb_build_array(to_jsonb(c),latest.id,latest.created_at,latest.sender_id,latest.content)::text),coalesce(latest.created_at,c.created_at)
   FROM conversations c LEFT JOIN profiles p ON p.user_id=c.support_user_id
   LEFT JOIN LATERAL (SELECT m.id,m.sender_id,m.created_at,m.content FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1) latest ON true
   WHERE c.kind='support' AND NOT EXISTS(SELECT 1 FROM service_cases sc WHERE sc.id=c.id)
 ), bindings AS (
 SELECT 'support' kind,c.id::text id,country_admin_route_binding('support',to_jsonb(c)) binding FROM conversations c WHERE c.kind='support'
 UNION ALL SELECT 'community',c.id::text,country_admin_route_binding('community',to_jsonb(c)) FROM community_posts c
 UNION ALL SELECT 'project_draft',d.id::text,country_admin_route_binding('project_draft',to_jsonb(d)) FROM project_drafts d
 UNION ALL SELECT 'report',r.id::text,country_admin_route_binding('report',to_jsonb(r)) FROM reports r
 ) SELECT s.kind,s.id,s.area,coalesce(s.country,r.country),s.title,CASE WHEN s.kind IN ('support','person','community') AND w.state='reviewed' AND w.source_revision=md5(s.revision||coalesce(r.revision::text,'')) THEN CASE WHEN s.kind='support' THEN 'support_resolved' ELSE 'reviewed' END ELSE s.status END,
   s.pending AND NOT coalesce(w.state='reviewed' AND w.source_revision=md5(s.revision||coalesce(r.revision::text,'')),false),md5(s.revision||coalesce(r.revision::text,'')),s.created_at
 FROM source s LEFT JOIN bindings b ON b.kind=s.kind AND b.id=s.id LEFT JOIN country_admin_routing r ON r.kind=s.kind AND r.source_id=s.id AND r.source_binding=b.binding AND s.country IS NULL
 LEFT JOIN country_admin_work w ON w.kind=s.kind AND w.source_id=s.id AND w.country=coalesce(s.country,r.country,'');
$$;


-- Only identities belonging to currently accessible support conversations; used on explicit name searches.
CREATE FUNCTION public.country_admin_support_members(p_actor text,p_admin boolean,p_country text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF NOT service_review_access(p_actor,p_admin,p_country,'support',false) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 IF (SELECT count(DISTINCT c.support_user_id) FROM country_admin_catalog() q JOIN conversations c ON c.id::text=q.id WHERE q.kind='support' AND (p_country IS NULL OR q.country=p_country))>10000 THEN RAISE SQLSTATE 'PT409'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO result FROM (
  SELECT DISTINCT c.support_user_id user_id,p.display_name,NULL::text slug,NULL::text avatar_url
  FROM country_admin_catalog() s JOIN conversations c ON c.id::text=s.id LEFT JOIN profiles p ON p.user_id=c.support_user_id
  WHERE s.kind='support' AND (p_country IS NULL OR s.country=p_country) AND c.support_user_id IS NOT NULL
 ) q;
 RETURN result;
END $$;

CREATE FUNCTION public.country_admin_support_list(p_actor text,p_admin boolean,p_country text,p_page int,p_search text,p_filter text,p_matches text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb; total_count bigint;
BEGIN
 IF NOT service_review_access(p_actor,p_admin,p_country,'support',false) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 IF p_page IS NULL OR p_search IS NULL OR p_filter IS NULL OR p_matches IS NULL OR p_page NOT BETWEEN 0 AND 1000 OR length(p_search)>100 OR cardinality(p_matches)>10000 OR p_filter NOT IN ('all','pending','reviewed','unassigned') OR (p_filter='unassigned' AND p_admin IS NOT TRUE) THEN RAISE SQLSTATE '22023'; END IF;
 WITH matching AS (
  SELECT q.* FROM country_admin_catalog() q JOIN conversations c ON c.id::text=q.id
  WHERE q.kind='support' AND (p_country IS NULL OR q.country=p_country)
   AND (strpos(lower(q.title),lower(p_search))>0 OR strpos(lower(coalesce(c.support_target_label,'')),lower(p_search))>0 OR c.support_user_id=ANY(p_matches))
   AND (p_filter='all' OR p_filter='pending' AND q.pending OR p_filter='reviewed' AND NOT q.pending OR p_filter='unassigned' AND q.country IS NULL AND q.pending)
 ), page AS (SELECT * FROM matching ORDER BY pending DESC,created_at DESC NULLS LAST,id LIMIT 30 OFFSET p_page*30), detailed AS (
  SELECT q.kind,q.id,q.area,q.country,q.title,q.status,q.pending,q.revision,q.created_at "createdAt",
   service_review_access(p_actor,p_admin,q.country,q.area,true) "canDecide",
   CASE WHEN w.source_id IS NOT NULL THEN jsonb_build_object('assignedTo',w.assigned_to,'assignedName',sp.display_name,'state',CASE WHEN w.source_revision=q.revision THEN w.state ELSE 'open' END,'revision',w.revision) END assignment,
   jsonb_build_object('userId',c.support_user_id,'memberName',nullif(trim(p.display_name),''),'subject',c.support_target_label,
    'preview',left(coalesce(latest.content,''),240),'createdAt',latest.created_at,'fromSupport',latest.sender_id='cinegenius-support',
    'hasAttachments',EXISTS(SELECT 1 FROM message_attachments a WHERE a.message_id=latest.id)) support
  FROM page q JOIN conversations c ON c.id::text=q.id LEFT JOIN profiles p ON p.user_id=c.support_user_id
   LEFT JOIN country_admin_work w ON w.kind=q.kind AND w.source_id=q.id AND w.country=coalesce(q.country,'') LEFT JOIN service_profiles sp ON sp.user_id=w.assigned_to
   LEFT JOIN LATERAL (SELECT m.id,m.sender_id,m.content,m.created_at FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1) latest ON true
 ) SELECT (SELECT count(*) FROM matching),coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY pending DESC,"createdAt" DESC NULLS LAST,id) FROM detailed d),'[]') INTO total_count,result;
 RETURN jsonb_build_object('rows',result,'total',total_count,'page',p_page,'pageSize',30);
END $$;
REVOKE ALL ON FUNCTION public.country_admin_support_members(text,boolean,text),public.country_admin_support_list(text,boolean,text,int,text,text,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.country_admin_support_members(text,boolean,text),public.country_admin_support_list(text,boolean,text,int,text,text,text[]) TO service_role;
CREATE FUNCTION public.country_admin_report_context(p_actor text,p_admin boolean,p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE src jsonb;
BEGIN
 src:=country_admin_source(p_actor,p_admin,'report',p_id,false);
 RETURN country_admin_report_subject(src#>>'{record,target_type}',src#>>'{record,target_id}');
END $$;
REVOKE ALL ON FUNCTION public.country_admin_report_context(text,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.country_admin_report_context(text,boolean,text) TO service_role;
COMMIT;

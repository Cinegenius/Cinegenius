-- Explicit country/content permissions; no global admin privilege is granted.
BEGIN;
CREATE FUNCTION public.service_review_access(p_actor text,p_admin boolean,p_country text,p_kind text,p_decide boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR p_kind NOT IN ('company','profile','location','market') THEN RETURN false; END IF;
 IF p_admin THEN RETURN true; END IF;
 IF p_country IS NULL THEN RETURN false; END IF;
 PERFORM 1 FROM service_review_grants WHERE user_id=p_actor AND country=p_country AND kind=p_kind AND active AND (NOT p_decide OR can_decide) FOR SHARE;
 RETURN FOUND;
END $$;
CREATE FUNCTION public.service_review_grant(p_actor text,p_admin boolean,p_user text,p_country text,p_kind text,p_active boolean,p_decide boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT p_admin OR nullif(trim(p_actor),'') IS NULL OR nullif(trim(p_user),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 INSERT INTO service_review_grants(user_id,country,kind,active,can_decide,updated_by) VALUES(p_user,p_country,p_kind,p_active,p_decide,p_actor)
 ON CONFLICT(user_id,country,kind) DO UPDATE SET active=excluded.active,can_decide=excluded.can_decide,updated_by=p_actor,updated_at=now();
 INSERT INTO service_audit(actor,action,entity_id) VALUES(p_actor,'reviewGrant',p_country||':'||p_kind||':'||p_user);
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE FUNCTION public.service_review_members(p_actor text,p_admin boolean,p_country text,p_page int DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT p_admin OR nullif(trim(p_actor),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT g.user_id,g.country,g.kind,g.active,g.can_decide,pr.display_name FROM service_review_grants g LEFT JOIN service_profiles pr ON pr.user_id=g.user_id
 WHERE g.country=p_country ORDER BY g.user_id,g.kind LIMIT 50 OFFSET least(1000,greatest(p_page,0))*50) r),'[]');
END $$;
-- The queue reads the current canonical country. Unknown countries stay with main admins.
-- A private draft is labelled as such; it is never counted as a submitted offer.
CREATE FUNCTION public.service_review_queue(p_actor text,p_admin boolean,p_country text,p_kind text,p_page int DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE rows_json jsonb; total_count bigint;
BEGIN
 IF NOT service_review_access(p_actor,p_admin,p_country,p_kind,false) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 IF p_kind='company' THEN
  SELECT count(*) INTO total_count FROM companies WHERE published IS FALSE AND (p_country IS NULL OR place_country_code=p_country);
  SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO rows_json FROM (SELECT id,name title,place_country_code country,'company' kind,'draft' status FROM companies
   WHERE published IS FALSE AND (p_country IS NULL OR place_country_code=p_country) ORDER BY created_at,id LIMIT 30 OFFSET least(1000,greatest(p_page,0))*30) q;
 ELSIF p_kind='profile' THEN
  SELECT count(*) INTO total_count FROM verification_requests vr JOIN profiles pr ON pr.user_id=vr.user_id WHERE vr.status='pending' AND (p_country IS NULL OR pr.place_country_code=p_country);
  SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO rows_json FROM (SELECT vr.id,pr.display_name title,pr.place_country_code country,'profile' kind,vr.status FROM verification_requests vr JOIN profiles pr ON pr.user_id=vr.user_id
   WHERE vr.status='pending' AND (p_country IS NULL OR pr.place_country_code=p_country) ORDER BY vr.submitted_at,vr.id LIMIT 30 OFFSET least(1000,greatest(p_page,0))*30) q;
 ELSE
  SELECT count(*) INTO total_count FROM listings WHERE moderation_status IN ('pending','legacy_review_required') AND (p_country IS NULL OR place_country_code=p_country)
   AND ((p_kind='location' AND type='location') OR (p_kind='market' AND type IN ('prop','vehicle','service','animal')));
  SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]') INTO rows_json FROM (SELECT id,title,place_country_code country,'listing' kind,moderation_status status FROM listings
   WHERE moderation_status IN ('pending','legacy_review_required') AND (p_country IS NULL OR place_country_code=p_country)
    AND ((p_kind='location' AND type='location') OR (p_kind='market' AND type IN ('prop','vehicle','service','animal')))
   ORDER BY submitted_at NULLS FIRST,created_at,id LIMIT 30 OFFSET least(1000,greatest(p_page,0))*30) q;
 END IF;
 RETURN jsonb_build_object('rows',rows_json,'total',total_count,'canDecide',service_review_access(p_actor,p_admin,p_country,p_kind,true));
END $$;
-- Only server code receives complete snapshots. DTO/media projections retain existing rules.
CREATE FUNCTION public.service_review_source(p_actor text,p_admin boolean,p_kind text,p_id text,p_decide boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE row_json jsonb; request_json jsonb; country_code text; permission_kind text; request_user text;
BEGIN
 IF p_kind='company' THEN
  SELECT to_jsonb(c) INTO row_json FROM companies c WHERE id=p_id::uuid FOR UPDATE;
  permission_kind:='company';
 ELSIF p_kind='listing' THEN
  SELECT to_jsonb(l) INTO row_json FROM listings l WHERE id=p_id::uuid FOR UPDATE;
  permission_kind:=CASE WHEN row_json->>'type'='location' THEN 'location' WHEN row_json->>'type' IN ('prop','vehicle','service','animal') THEN 'market' END;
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
-- Repeat access, country and source-version checks inside the final write transaction.
CREATE FUNCTION public.service_review_decision(p_actor text,p_admin boolean,p_kind text,p_id text,p_expected jsonb,p_provider_company jsonb,p_provider_profile jsonb,p_action text,p_reason text,p_notification jsonb,p_request jsonb DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE source jsonb; outcome text;
BEGIN
 source:=service_review_source(p_actor,p_admin,p_kind,p_id,true);
 IF source->'record' IS DISTINCT FROM p_expected THEN RETURN 'stale'; END IF;
 IF p_kind='profile' THEN
  IF source->'request' IS DISTINCT FROM p_request THEN RETURN 'stale'; END IF;
  outcome:=verification_review(p_id::uuid,(p_request->>'review_version')::bigint,(p_expected->>'verification_revision')::bigint,p_action,p_actor,p_reason,p_notification);
 ELSIF p_kind='company' THEN
  IF p_action<>'approve' THEN RETURN 'invalid'; END IF;
  outcome:=admin_review_company_publication(p_id::uuid,p_expected,p_provider_profile,p_actor,p_reason);
 ELSE
  IF p_action NOT IN ('approve','changes_requested','reject','hide') THEN RETURN 'invalid'; END IF;
  outcome:=offer_review_transition('listing',p_id::uuid,p_expected,p_provider_company,p_provider_profile,p_action,p_actor,p_reason,p_notification);
 END IF;
 IF outcome='saved' THEN INSERT INTO service_audit(actor,action,entity_id) VALUES(p_actor,'reviewDecision',p_kind||':'||p_id); END IF;
 RETURN outcome;
END $$;
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['service_review_access(text,boolean,text,text,boolean)','service_review_grant(text,boolean,text,text,text,boolean,boolean)','service_review_members(text,boolean,text,integer)','service_review_queue(text,boolean,text,text,integer)','service_review_source(text,boolean,text,text,boolean)','service_review_decision(text,boolean,text,text,jsonb,jsonb,jsonb,text,text,jsonb,jsonb)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;

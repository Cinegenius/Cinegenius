-- Additional, explicitly confirmed content only. Existing account requests,
-- provider webhooks and retries cannot acquire consent retroactively.
BEGIN;
CREATE FUNCTION public.account_owned_content(p_actor text, p_confirm text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $$
DECLARE
  v_companies uuid[]; v_listings uuid[]; v_posts uuid[]; v_equipment uuid[];
  v_media text[]; version text; preview jsonb; receipt jsonb; affected int;
BEGIN
  IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{3,128}$' OR
     (p_confirm IS NOT NULL AND p_confirm !~ '^[0-9a-f]{64}$') THEN
    RAISE EXCEPTION 'invalid' USING ERRCODE='PT400';
  END IF;
  IF p_confirm IS NOT NULL THEN
    IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||p_actor,0))
       OR NOT account_erasure_private.active_ready() THEN
      RAISE EXCEPTION 'unavailable' USING ERRCODE='PT409';
    END IF;
    IF EXISTS(SELECT 1 FROM account_erasure_private.requests WHERE owner_id=p_actor) THEN
      RAISE EXCEPTION 'already requested' USING ERRCODE='PT409';
    END IF;
    -- Lock parents first. New FK memberships, replies and offers cannot
    -- slip between eligibility checks and a cascading delete.
    PERFORM 1 FROM public.companies WHERE owner_user_id=p_actor ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.company_members WHERE company_id IN
      (SELECT id FROM public.companies WHERE owner_user_id=p_actor) FOR UPDATE;
    PERFORM 1 FROM public.company_catalog_entitlements WHERE company_id IN
      (SELECT id FROM public.companies WHERE owner_user_id=p_actor) FOR UPDATE;
    PERFORM 1 FROM public.company_website_sources WHERE company_id IN
      (SELECT id FROM public.companies WHERE owner_user_id=p_actor) FOR UPDATE;
    PERFORM 1 FROM public.company_equipment WHERE company_id IN
      (SELECT id FROM public.companies WHERE owner_user_id=p_actor) ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.company_services WHERE company_id IN
      (SELECT id FROM public.companies WHERE owner_user_id=p_actor) ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.listings WHERE user_id=p_actor ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.community_posts WHERE author_id=p_actor ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.community_replies WHERE post_id IN
      (SELECT id FROM public.community_posts WHERE author_id=p_actor) FOR UPDATE;
    PERFORM 1 FROM public.media_assets WHERE owner_user_id=p_actor ORDER BY storage_path FOR UPDATE;
  END IF;

  -- Only the owner can opt in. A creator ID on a company offer alone
  -- confers no deletion authority. Shared/managed records stay for review.
  WITH owned AS (
    SELECT id FROM public.companies WHERE owner_user_id=p_actor
  ), unsafe_media AS (
    SELECT source_type,source_id FROM public.media_assets m
    WHERE source_type IN ('company','company_equipment','listing','community_post')
      AND (owner_user_id IS DISTINCT FROM p_actor OR legacy_reference IS NOT NULL OR legacy_bucket IS NOT NULL
           OR storage_path !~ ('^((profile-media/avatars|profile-media|avatars)/)?'||p_actor||'/[a-fA-F0-9]{32}\.(jpg|png|webp)$')
           OR reference_url IS DISTINCT FROM '/api/media/'||storage_path)
  ), eligible_offers AS (
    SELECT l.id,l.company_id FROM public.listings l WHERE l.user_id=p_actor
      AND (l.company_id IS NULL OR l.company_id IN (SELECT id FROM owned))
      AND coalesce(l.last_editor_id,p_actor)=p_actor AND coalesce(l.submitted_by,p_actor)=p_actor
      AND NOT EXISTS(SELECT 1 FROM public.bookings WHERE listing_id=l.id::text)
      AND NOT EXISTS(SELECT 1 FROM public.applications WHERE job_id=l.id::text)
      AND NOT EXISTS(SELECT 1 FROM public.conversations WHERE listing_id=l.id::text)
      AND NOT EXISTS(SELECT 1 FROM public.service_listings WHERE listing_id=l.id)
      AND NOT EXISTS(SELECT 1 FROM public.service_cases WHERE listing_id=l.id)
      AND NOT EXISTS(SELECT 1 FROM public.service_inquiry_sends WHERE listing_id=l.id)
      AND NOT EXISTS(SELECT 1 FROM public.service_offer_uploads WHERE listing_id=l.id OR target_id=l.id)
      AND NOT EXISTS(SELECT 1 FROM public.workspace_team_browser_collaboration_references WHERE listing_id=l.id)
      AND NOT EXISTS(SELECT 1 FROM public.location_photo_requests WHERE listing_id=l.id)
      AND NOT EXISTS(SELECT 1 FROM public.listing_freshness_outbox WHERE listing_id=l.id)
      AND NOT EXISTS(SELECT 1 FROM public.listing_freshness_state WHERE listing_id=l.id AND provider_user_id IS DISTINCT FROM p_actor)
      AND NOT EXISTS(SELECT 1 FROM public.reports WHERE target_id=l.id::text)
      AND NOT EXISTS(SELECT 1 FROM public.reviews WHERE target_id=l.id::text)
      AND NOT EXISTS(SELECT 1 FROM unsafe_media WHERE source_type='listing' AND source_id=l.id::text)
  ), eligible_firms AS (
    SELECT c.id FROM owned c
      WHERE NOT EXISTS(SELECT 1 FROM public.company_members WHERE company_id=c.id AND user_id IS DISTINCT FROM p_actor)
      AND NOT EXISTS(SELECT 1 FROM public.company_invitations WHERE company_id=c.id)
      AND NOT EXISTS(SELECT 1 FROM public.company_member_title_change_requests WHERE company_id=c.id
        OR company_member_id IN (SELECT id FROM public.company_members WHERE company_id=c.id))
      AND NOT EXISTS(SELECT 1 FROM public.organization_company_links WHERE company_id=c.id)
      AND NOT EXISTS(SELECT 1 FROM public.company_catalog_entitlements WHERE company_id=c.id AND plan_key<>'free')
      AND NOT EXISTS(SELECT 1 FROM public.company_website_sources WHERE company_id=c.id AND lease_id IS NOT NULL)
      AND NOT EXISTS(SELECT 1 FROM public.reports WHERE target_id=c.id::text)
      AND NOT EXISTS(SELECT 1 FROM public.reviews WHERE target_id=c.id::text)
      AND NOT EXISTS(SELECT 1 FROM unsafe_media WHERE source_type='company' AND source_id=c.id::text)
      AND NOT EXISTS(SELECT 1 FROM public.listings l WHERE l.company_id=c.id
        AND NOT EXISTS(SELECT 1 FROM eligible_offers o WHERE o.id=l.id))
      AND NOT EXISTS(SELECT 1 FROM public.company_catalog_marketplace a JOIN public.company_equipment e ON e.id=a.equipment_id
        WHERE (a.company_id=c.id OR e.company_id=c.id) AND a.company_id IS DISTINCT FROM e.company_id)
      AND NOT EXISTS(SELECT 1 FROM public.company_equipment e WHERE e.company_id=c.id AND
        (coalesce(e.last_editor_id,p_actor)<>p_actor OR coalesce(e.submitted_by,p_actor)<>p_actor
         OR EXISTS(SELECT 1 FROM unsafe_media WHERE source_type='company_equipment' AND source_id=e.id::text)
         OR EXISTS(SELECT 1 FROM public.service_offer_uploads WHERE target_id=e.id)
         OR EXISTS(SELECT 1 FROM public.reports WHERE target_id=e.id::text)))
  )
  SELECT ARRAY(SELECT id FROM eligible_firms ORDER BY id),
         ARRAY(SELECT id FROM eligible_offers WHERE company_id IS NULL OR company_id IN (SELECT id FROM eligible_firms) ORDER BY id),
         ARRAY(SELECT p.id FROM public.community_posts p WHERE p.author_id=p_actor
           AND NOT EXISTS(SELECT 1 FROM public.community_replies WHERE post_id=p.id AND author_id IS DISTINCT FROM p_actor)
           AND NOT EXISTS(SELECT 1 FROM public.reports WHERE target_id=p.id::text)
           AND NOT EXISTS(SELECT 1 FROM unsafe_media WHERE source_type='community_post' AND source_id=p.id::text) ORDER BY p.id)
  INTO v_companies,v_listings,v_posts;

  v_equipment:=ARRAY(SELECT id FROM public.company_equipment WHERE company_id=ANY(v_companies) ORDER BY id);
  v_media:=ARRAY(SELECT storage_path FROM public.media_assets WHERE owner_user_id=p_actor AND
    ((source_type='company' AND source_id=ANY(v_companies::text[]))
    OR (source_type='listing' AND source_id=ANY(v_listings::text[]))
    OR (source_type='company_equipment' AND source_id=ANY(v_equipment::text[]))
    OR (source_type='community_post' AND source_id=ANY(v_posts::text[]))) ORDER BY storage_path);
  -- Bind the confirmation to actual rows, including unpublished contents.
  -- No title, address, media path or account identifier is logged.
  SELECT encode(sha256(convert_to(p_actor||':'||coalesce(string_agg(kind||digest,',' ORDER BY kind,digest),''),'UTF8')),'hex')
    INTO version FROM (
      SELECT 'c' kind, encode(sha256(convert_to(to_jsonb(c)::text,'UTF8')),'hex') digest FROM public.companies c WHERE id=ANY(v_companies)
      UNION ALL SELECT 'l',encode(sha256(convert_to(to_jsonb(l)::text,'UTF8')),'hex') FROM public.listings l WHERE id=ANY(v_listings)
      UNION ALL SELECT 'e',encode(sha256(convert_to(to_jsonb(e)::text,'UTF8')),'hex') FROM public.company_equipment e WHERE id=ANY(v_equipment)
      UNION ALL SELECT 's',encode(sha256(convert_to(to_jsonb(s)::text,'UTF8')),'hex') FROM public.company_services s WHERE company_id=ANY(v_companies)
      UNION ALL SELECT 'p',encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex') FROM public.community_posts p WHERE id=ANY(v_posts)
      UNION ALL SELECT 'r',encode(sha256(convert_to(to_jsonb(r)::text,'UTF8')),'hex') FROM public.community_replies r WHERE post_id=ANY(v_posts)
      UNION ALL SELECT 'm',encode(sha256(convert_to(to_jsonb(m)::text,'UTF8')),'hex') FROM public.media_assets m WHERE storage_path=ANY(v_media)
    ) manifest;
  preview:=jsonb_build_object('companies',cardinality(v_companies),'listings',cardinality(v_listings),
    'posts',cardinality(v_posts),'equipment',cardinality(v_equipment),
    'services',(SELECT count(*) FROM public.company_services WHERE company_id=ANY(v_companies)),
    'files',cardinality(v_media),
    'review',EXISTS(SELECT 1 FROM public.companies WHERE owner_user_id=p_actor AND NOT id=ANY(v_companies))
      OR EXISTS(SELECT 1 FROM public.listings WHERE user_id=p_actor AND NOT id=ANY(v_listings))
      OR EXISTS(SELECT 1 FROM public.community_posts WHERE author_id=p_actor AND NOT id=ANY(v_posts))
      OR EXISTS(SELECT 1 FROM public.organizations WHERE owner_user_id=p_actor)
      OR EXISTS(SELECT 1 FROM public.app_catalog_entries WHERE owner_user_id=p_actor));
  IF p_confirm IS NULL THEN
    RETURN preview||jsonb_build_object('version',version,'names',ARRAY(SELECT name FROM public.companies WHERE id=ANY(v_companies) ORDER BY id));
  END IF;
  IF version IS DISTINCT FROM p_confirm OR cardinality(v_companies)+cardinality(v_listings)+cardinality(v_posts)=0 THEN
    RAISE EXCEPTION 'selection changed' USING ERRCODE='PT409';
  END IF;
  -- Keep owned files in the protected-media manifest until the existing
  -- worker acknowledges each storage removal. Never delete Storage rows here.
  UPDATE public.media_assets SET source_type=NULL,source_id=NULL
    WHERE storage_path=ANY(v_media) AND owner_user_id=p_actor;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>cardinality(v_media) THEN RAISE EXCEPTION 'media changed' USING ERRCODE='PT409'; END IF;
  DELETE FROM public.listings WHERE id=ANY(v_listings) AND user_id=p_actor;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>cardinality(v_listings) THEN RAISE EXCEPTION 'listing changed' USING ERRCODE='PT409'; END IF;
  DELETE FROM public.companies WHERE id=ANY(v_companies) AND owner_user_id=p_actor;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>cardinality(v_companies) THEN RAISE EXCEPTION 'company changed' USING ERRCODE='PT409'; END IF;
  DELETE FROM public.community_posts WHERE id=ANY(v_posts) AND author_id=p_actor;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>cardinality(v_posts) THEN RAISE EXCEPTION 'post changed' USING ERRCODE='PT409'; END IF;
  -- Any failure (including missing restore acknowledgement) rolls back everything.
  receipt:=public.account_erasure(p_actor,'request');
  INSERT INTO account_erasure_private.events(request_id,actor_id,action,detail)
    VALUES((receipt->>'id')::uuid,p_actor,'owned_content',preview);
  RETURN receipt;
END;
$$;
REVOKE ALL ON FUNCTION public.account_owned_content(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.account_owned_content(text,text) TO service_role;
COMMIT;

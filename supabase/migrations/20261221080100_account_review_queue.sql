-- Only the authenticated admin route may expose this service-only projection.
-- No notification address, worker token or raw event payload leaves the DB.
BEGIN;
CREATE FUNCTION public.account_review_queue(p_filter text, p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result jsonb;
BEGIN
  IF p_filter IS NULL OR p_filter NOT IN ('all','needs_review','processing','waiting','completed') THEN
    RAISE EXCEPTION 'invalid filter' USING ERRCODE='PT400';
  END IF;
  WITH queue AS (
    SELECT id,owner_id,state,requested_at,response_due_at,revision,reason,active_removed_at,active_notice_at,completed_at,
      CASE WHEN state IN ('pending','running') THEN 'processing' ELSE state END AS bucket,
      CASE state WHEN 'needs_review' THEN 0 WHEN 'pending' THEN 1 WHEN 'running' THEN 1 WHEN 'waiting' THEN 2 ELSE 3 END AS priority
    FROM account_erasure_private.requests
  ), page AS (
    SELECT q.* FROM queue q WHERE (p_filter='all' OR q.bucket=p_filter)
      AND (p_after IS NULL OR (q.priority,q.response_due_at,q.id)>
        (SELECT priority,response_due_at,id FROM queue WHERE id=p_after AND (p_filter='all' OR bucket=p_filter)))
    ORDER BY q.priority,q.response_due_at,q.id LIMIT 51
  )
  SELECT jsonb_build_object(
    'counts',(SELECT jsonb_build_object('all',count(*),'needs_review',count(*) FILTER(WHERE bucket='needs_review'),
      'processing',count(*) FILTER(WHERE bucket='processing'),'waiting',count(*) FILTER(WHERE bucket='waiting'),
      'completed',count(*) FILTER(WHERE bucket='completed')) FROM queue),
    'requests',coalesce((SELECT jsonb_agg((to_jsonb(p)-'priority'-'bucket')||jsonb_build_object(
      'owned',(SELECT jsonb_build_object('companies',detail->'companies','listings',detail->'listings',
        'equipment',detail->'equipment','services',detail->'services','posts',detail->'posts','files',detail->'files')
        FROM account_erasure_private.events WHERE request_id=p.id AND action='owned_content' ORDER BY id LIMIT 1),
      'firms',ARRAY(SELECT jsonb_build_object('name',c.name,
          'others',(SELECT count(*) FROM public.company_members WHERE company_id=c.id AND user_id IS DISTINCT FROM p.owner_id),
          'invitations',(SELECT count(*) FROM public.company_invitations WHERE company_id=c.id),
          'listings',(SELECT count(*) FROM public.listings WHERE company_id=c.id))
        FROM public.companies c WHERE c.owner_user_id=p.owner_id AND p.active_removed_at IS NULL ORDER BY c.id))
      ORDER BY p.priority,p.response_due_at,p.id) FROM page p),'[]'::jsonb)) INTO result;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.account_review_queue(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.account_review_queue(text,uuid) TO service_role;
COMMIT;

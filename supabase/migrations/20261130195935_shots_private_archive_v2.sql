-- Candidate only. 24h public visibility; published media persist privately until owner deletion.
-- Requires the exact v1 base; no flag activation, no old photos erased or regrouped.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE shots_private.shots ADD COLUMN kind text NOT NULL DEFAULT 'photo' CHECK(kind IN('photo','video'));
-- Preserve any legacy 30h timestamps while new publications use exactly 24h.
ALTER TABLE shots_private.shots DROP CONSTRAINT shots_check1;
ALTER TABLE shots_private.shots ADD CONSTRAINT shots_public_lifetime CHECK(expires_at IS NULL OR expires_at IN(published_at+interval '24 hours',published_at+interval '30 hours'));
ALTER TABLE shots_private.assets DROP CONSTRAINT assets_check;
ALTER TABLE shots_private.assets ADD CONSTRAINT assets_canonical_key CHECK(object_key=shot_id::text||'/'||variant||'.webp' OR (variant='full' AND object_key=shot_id::text||'/full.mp4'));
UPDATE storage.buckets SET allowed_mime_types=ARRAY['image/webp','video/mp4'] WHERE id='shots-ephemeral-v1' AND NOT public;
-- Remove destructive expiry scheduling for every existing successfully published item.
DELETE FROM shots_private.cleanup WHERE shot_id IN(SELECT id FROM shots_private.shots WHERE state='published');
CREATE TABLE shots_private.purge_rechecks(
 shot_id uuid PRIMARY KEY REFERENCES shots_private.closed_requests(shot_id),paths jsonb NOT NULL,
 due_at timestamptz NOT NULL DEFAULT(clock_timestamp()+interval '5 minutes'),token uuid,lease_until timestamptz,checks integer NOT NULL DEFAULT 0,last_error boolean NOT NULL DEFAULT false
);
CREATE INDEX shots_recheck_due_v2 ON shots_private.purge_rechecks(due_at,lease_until);
ALTER TABLE shots_private.purge_rechecks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shots_private.purge_rechecks FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON shots_private.purge_rechecks TO service_role;
ALTER TABLE shots_private.shots ADD COLUMN moderation_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE shots_private.shots ADD COLUMN moderation_revision bigint NOT NULL DEFAULT 0;
CREATE TABLE shots_private.erased_accounts(actor_digest text PRIMARY KEY);
CREATE TABLE shots_private.member_actions(actor_id text NOT NULL,shot_id uuid NOT NULL REFERENCES shots_private.shots(id) ON DELETE CASCADE,action text NOT NULL CHECK(action='block'),PRIMARY KEY(actor_id,shot_id,action));
ALTER TABLE shots_private.erased_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE shots_private.member_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shots_private.erased_accounts,shots_private.member_actions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON shots_private.erased_accounts,shots_private.member_actions TO service_role;
ALTER TABLE public.reports DROP CONSTRAINT reports_target_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_target_type_check CHECK(target_type IN('user','listing','review','shot'));
-- A legacy permissive report policy must never admit forged Shot IDs directly.
CREATE POLICY shots_no_direct_reports_v2 ON public.reports AS RESTRICTIVE FOR ALL TO anon,authenticated USING(target_type<>'shot') WITH CHECK(target_type<>'shot');
CREATE OR REPLACE FUNCTION shots_private.ready() RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM shots_private.config WHERE singleton AND enabled AND cleanup_ready)
 AND EXISTS(SELECT 1 FROM storage.buckets WHERE id='shots-ephemeral-v1' AND NOT public);
$$;
-- Read access is independent of worker health; publication fails closed on any failed/due cleanup.
CREATE OR REPLACE FUNCTION shots_private.publish_ready() RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT shots_private.ready()
 AND EXISTS(SELECT 1 FROM shots_private.config WHERE singleton AND worker_seen_at>clock_timestamp()-interval '10 minutes' AND (worker_failed_at IS NULL OR worker_failed_at<worker_seen_at))
 AND NOT EXISTS(SELECT 1 FROM shots_private.cleanup WHERE due_at<=clock_timestamp() OR last_error IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM shots_private.purge_rechecks WHERE due_at<=clock_timestamp() OR last_error);
$$;
CREATE OR REPLACE FUNCTION shots_private.can_read(s shots_private.shots,actor text) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT actor IS NOT NULL AND NOT EXISTS(SELECT 1 FROM shots_private.erased_accounts WHERE actor_digest=md5(actor)) AND NOT EXISTS(SELECT 1 FROM shots_private.erased_accounts WHERE actor_digest=md5(s.owner_id)) AND shots_private.ready() AND s.state='published' 
 AND (s.owner_id=actor OR (least(s.expires_at,s.published_at+interval '24 hours')>clock_timestamp() AND NOT s.moderation_hidden AND 
  NOT EXISTS(SELECT 1 FROM public.user_settings u WHERE u.user_id=s.owner_id AND u.ghost_mode)
  AND NOT EXISTS(SELECT 1 FROM public.blocks b WHERE (b.blocker_id=actor AND b.blocked_id=s.owner_id) OR (b.blocker_id=s.owner_id AND b.blocked_id=actor))
  AND (s.audience='community' OR EXISTS(SELECT 1 FROM public.friendships f WHERE f.status='accepted' AND
   ((f.sender_id=s.owner_id AND f.receiver_id=actor AND f.sender_favorite) OR (f.receiver_id=s.owner_id AND f.sender_id=actor AND f.receiver_favorite))))
 ));
$$;
CREATE OR REPLACE FUNCTION shots_private.dto(s shots_private.shots,actor text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('id',s.id,'requestId',CASE WHEN s.owner_id=actor THEN s.request_id ELSE NULL END,
  'createdAt',s.published_at,'expiresAt',least(s.expires_at,s.published_at+interval '24 hours'),'audience',s.audience,'format',s.format,'look',s.look,'grain',s.grain,
  'width',s.width,'height',s.height,'isMine',s.owner_id=actor,'kind',s.kind,
  'media',jsonb_build_object('full','/api/shots/'||s.id||'/media/full','thumbnail','/api/shots/'||s.id||'/media/thumbnail'));
$$;
CREATE OR REPLACE FUNCTION public.shots_v1(p_action text,p_actor text DEFAULT NULL,p jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE s shots_private.shots;a shots_private.assets;j shots_private.cleanup;c shots_private.closed_requests;asset jsonb;rows jsonb;next_row jsonb;v_token uuid;stamp timestamptz:=clock_timestamp();size_sum bigint;row_count integer;result jsonb:='[]'::jsonb;paths jsonb;
BEGIN
 IF p_action='health' THEN
  RETURN jsonb_build_object('status','ok','serverNow',stamp,'enabled',(SELECT enabled FROM shots_private.config WHERE singleton),'cleanupReady',(SELECT cleanup_ready FROM shots_private.config WHERE singleton),'privateBucket',EXISTS(SELECT 1 FROM storage.buckets WHERE id='shots-ephemeral-v1' AND NOT public),'workerSeenAt',(SELECT worker_seen_at FROM shots_private.config WHERE singleton),'workerFailedAt',(SELECT worker_failed_at FROM shots_private.config WHERE singleton),'due',(SELECT count(*) FROM shots_private.cleanup WHERE due_at<=stamp),'errors',(SELECT count(*) FROM shots_private.cleanup WHERE last_error IS NOT NULL),'repairDue',(SELECT count(*) FROM shots_private.purge_rechecks WHERE due_at<=stamp),'publishReady',shots_private.publish_ready());
 END IF;
 IF p_action IN('cleanup_claim','cleanup_finish','cleanup_retry','cleanup_complete','cleanup_failed') THEN
  IF p_action='cleanup_failed' THEN
   UPDATE shots_private.config SET worker_failed_at=stamp WHERE singleton;
   RETURN jsonb_build_object('status','ok','serverNow',stamp);
  END IF;
  IF p_action='cleanup_complete' THEN
   IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='shots-ephemeral-v1' AND NOT public) OR EXISTS(SELECT 1 FROM shots_private.cleanup WHERE due_at<=stamp OR last_error IS NOT NULL) OR EXISTS(SELECT 1 FROM shots_private.purge_rechecks WHERE due_at<=stamp OR last_error) THEN
    UPDATE shots_private.config SET worker_failed_at=stamp WHERE singleton;
    RETURN jsonb_build_object('status','backlog','serverNow',stamp);
   END IF;
   -- Only a fully successful run, including Storage absence ACKs, may renew readiness.
   UPDATE shots_private.config SET worker_seen_at=stamp WHERE singleton;
   RETURN jsonb_build_object('status','healthy','serverNow',stamp);
  END IF;
  IF p_action='cleanup_claim' THEN
   -- Caller verifies private Storage readiness before reaching this operation.
   FOR s IN SELECT sh.* FROM shots_private.shots sh JOIN shots_private.cleanup cj ON cj.shot_id=sh.id WHERE sh.state<>'published' AND cj.due_at<=stamp AND (cj.lease_until IS NULL OR cj.lease_until<=stamp) ORDER BY cj.due_at,sh.id FOR UPDATE OF sh SKIP LOCKED LIMIT 5 LOOP
    SELECT * INTO j FROM shots_private.cleanup WHERE shot_id=s.id FOR UPDATE SKIP LOCKED;
    IF NOT FOUND OR j.due_at>stamp OR j.lease_until>stamp THEN CONTINUE;END IF;
    IF s.state='published' OR s.state='preparing' AND s.draft_deadline>stamp OR s.upload_until+interval '2 minutes'>stamp THEN CONTINUE;END IF;
    UPDATE shots_private.shots SET state=CASE WHEN state='deleted' THEN 'deleted' ELSE 'expired' END,upload_token=NULL,upload_until=NULL WHERE id=s.id;
    v_token:=gen_random_uuid();UPDATE shots_private.cleanup SET token=v_token,lease_until=stamp+interval '90 seconds',attempts=attempts+1 WHERE shot_id=j.shot_id RETURNING * INTO j;
    SELECT jsonb_agg(jsonb_build_object('key',object_key,'variant',variant) ORDER BY variant) INTO paths FROM shots_private.assets WHERE shot_id=j.shot_id;
    result:=result||jsonb_build_array(jsonb_build_object('id',j.shot_id,'token',v_token,'paths',paths));
   END LOOP;
   RETURN jsonb_build_object('status','ok','serverNow',stamp,'jobs',result);
  END IF;
  PERFORM 1 FROM shots_private.shots WHERE id=(p->>'id')::uuid FOR UPDATE;
  SELECT * INTO j FROM shots_private.cleanup WHERE shot_id=(p->>'id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status',CASE WHEN EXISTS(SELECT 1 FROM shots_private.closed_requests WHERE shot_id=(p->>'id')::uuid) THEN 'done' ELSE 'missing' END,'serverNow',stamp);END IF;
  IF j.token IS DISTINCT FROM (p->>'token')::uuid OR j.lease_until<=stamp THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
  IF p_action='cleanup_retry' THEN
   UPDATE shots_private.cleanup SET token=NULL,lease_until=NULL,due_at=stamp+make_interval(secs=>least(3600,15*power(2,least(attempts,8)))::integer),last_error='storage_unavailable' WHERE shot_id=j.shot_id;
   RETURN jsonb_build_object('status','retry','serverNow',stamp);
  END IF;
  SELECT coalesce(jsonb_agg(object_key ORDER BY object_key),'[]'::jsonb) INTO paths FROM shots_private.assets WHERE shot_id=j.shot_id;
  IF jsonb_typeof(p->'removed')<>'array' OR (SELECT coalesce(jsonb_agg(value ORDER BY value),'[]'::jsonb) FROM jsonb_array_elements(p->'removed')) IS DISTINCT FROM paths THEN RETURN jsonb_build_object('status','invalid','serverNow',stamp);END IF;
  SELECT * INTO s FROM shots_private.shots WHERE id=j.shot_id FOR UPDATE;
  IF s.state='published' OR s.state='preparing' AND s.draft_deadline>stamp THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
  INSERT INTO shots_private.closed_requests(request_scope,shot_id,status) VALUES(s.request_scope,s.id,CASE WHEN s.state='deleted' THEN 'deleted' ELSE 'expired' END) ON CONFLICT DO NOTHING;
  INSERT INTO shots_private.purge_rechecks(shot_id,paths) VALUES(s.id,paths) ON CONFLICT DO NOTHING;
  DELETE FROM shots_private.shots WHERE id=s.id;
  RETURN jsonb_build_object('status','done','serverNow',stamp);
 END IF;
 IF p_action='repair_claim' THEN
  FOR c IN SELECT cr.* FROM shots_private.closed_requests cr JOIN shots_private.purge_rechecks r ON r.shot_id=cr.shot_id WHERE r.due_at<=stamp AND (r.lease_until IS NULL OR r.lease_until<=stamp) ORDER BY r.due_at,cr.shot_id FOR UPDATE OF r SKIP LOCKED LIMIT 5 LOOP
   v_token:=gen_random_uuid();
   UPDATE shots_private.purge_rechecks SET token=v_token,lease_until=stamp+interval '90 seconds' WHERE shot_id=c.shot_id RETURNING purge_rechecks.paths INTO paths;
   result:=result||jsonb_build_array(jsonb_build_object('id',c.shot_id,'token',v_token,'paths',paths));
  END LOOP;
  RETURN jsonb_build_object('status','ok','serverNow',stamp,'jobs',result);
 END IF;
 IF p_action IN('repair_finish','repair_retry') THEN
  SELECT r.paths INTO paths FROM shots_private.purge_rechecks r WHERE r.shot_id=(p->>'id')::uuid AND r.token=(p->>'token')::uuid AND r.lease_until>stamp FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp); END IF;
  IF p_action='repair_retry' THEN
   UPDATE shots_private.purge_rechecks SET token=NULL,lease_until=NULL,due_at=stamp+interval '5 minutes',last_error=true WHERE shot_id=(p->>'id')::uuid;
   RETURN jsonb_build_object('status','retry','serverNow',stamp);
  END IF;
  IF (SELECT jsonb_agg(value ORDER BY value) FROM jsonb_array_elements(p->'removed')) IS DISTINCT FROM paths THEN RETURN jsonb_build_object('status','invalid','serverNow',stamp); END IF;
  UPDATE shots_private.purge_rechecks SET token=NULL,lease_until=NULL,checks=checks+1,last_error=false,due_at=stamp+CASE WHEN checks=0 THEN interval '1 hour' ELSE interval '24 hours' END WHERE shot_id=(p->>'id')::uuid;
  DELETE FROM shots_private.purge_rechecks WHERE shot_id=(p->>'id')::uuid AND checks>=3;
  RETURN jsonb_build_object('status','done','serverNow',stamp);
 END IF;
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' THEN RETURN jsonb_build_object('status','invalid','serverNow',stamp);END IF;
 IF p_action='erase_owner' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('shots:'||p_actor,0));
  INSERT INTO shots_private.erased_accounts(actor_digest) VALUES(md5(p_actor)) ON CONFLICT DO NOTHING;
  DELETE FROM shots_private.member_actions WHERE actor_id=p_actor;
  FOR s IN SELECT * FROM shots_private.shots WHERE owner_id=p_actor ORDER BY id FOR UPDATE LOOP
   UPDATE shots_private.shots SET state='deleted',upload_token=NULL WHERE id=s.id;
   INSERT INTO shots_private.cleanup(shot_id,due_at) VALUES(s.id,stamp) ON CONFLICT(shot_id) DO UPDATE SET due_at=excluded.due_at;
  END LOOP;
  RETURN jsonb_build_object('status','ok','serverNow',stamp);
 END IF;
 IF p_action IN('prepare','uploaded','publish') AND EXISTS(SELECT 1 FROM shots_private.erased_accounts WHERE actor_digest=md5(p_actor)) THEN RETURN jsonb_build_object('status','unavailable','serverNow',stamp);END IF;
 IF p_action NOT IN('delete','cancel') AND NOT shots_private.ready() THEN RETURN jsonb_build_object('status','unavailable','serverNow',stamp);END IF;
 IF p_action='cancel' THEN
  IF p->>'requestScope' !~ '^[0-9a-f]{64}$' OR p->>'requestId' IS NULL THEN RETURN jsonb_build_object('status','invalid','serverNow',stamp); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('shots:'||p_actor,0));
  SELECT * INTO s FROM shots_private.shots WHERE request_id=(p->>'requestId')::uuid AND owner_id=p_actor FOR UPDATE;
  IF NOT FOUND THEN
   INSERT INTO shots_private.closed_requests(request_scope,shot_id,status) VALUES(p->>'requestScope',gen_random_uuid(),'deleted') ON CONFLICT(request_scope) DO NOTHING;
   RETURN jsonb_build_object('status','deleted','serverNow',stamp,'purgePending',false);
  END IF;
  IF s.state='published' THEN RETURN jsonb_build_object('status','published','serverNow',stamp,'item',shots_private.dto(s,p_actor));END IF;
  UPDATE shots_private.shots SET state='deleted',upload_token=NULL WHERE id=s.id;
  INSERT INTO shots_private.cleanup(shot_id,due_at) VALUES(s.id,stamp) ON CONFLICT(shot_id) DO UPDATE SET due_at=excluded.due_at;
  RETURN jsonb_build_object('status','deleted','serverNow',stamp,'purgePending',true);
 END IF;
 IF p_action='capabilities' THEN RETURN jsonb_build_object('status','ok','serverNow',stamp,'publishAllowed',shots_private.publish_ready() AND NOT EXISTS(SELECT 1 FROM public.user_settings WHERE user_id=p_actor AND ghost_mode));END IF;
 IF p_action IN('feed','archive') THEN
  IF p_action='feed' AND p->>'audience' NOT IN('community','homies') THEN RETURN jsonb_build_object('status','invalid','serverNow',stamp);END IF;
  SELECT coalesce(jsonb_agg(shots_private.dto(q,p_actor) ORDER BY q.published_at DESC,q.id DESC),'[]'::jsonb) INTO rows FROM
   (SELECT * FROM shots_private.shots sh WHERE ((p_action='archive' AND sh.owner_id=p_actor) OR (p_action='feed' AND sh.audience=p->>'audience' AND least(sh.expires_at,sh.published_at+interval '24 hours')>stamp)) AND shots_private.can_read(sh,p_actor)
    AND (p->>'beforeId' IS NULL OR (sh.published_at,sh.id)<((p->>'beforeAt')::timestamptz,(p->>'beforeId')::uuid)) ORDER BY sh.published_at DESC,sh.id DESC LIMIT 25) q;
  next_row:=CASE WHEN jsonb_array_length(rows)>24 THEN rows->23 ELSE NULL END;
  IF next_row IS NOT NULL THEN rows:=rows-24;END IF;
  RETURN jsonb_build_object('status','ok','serverNow',stamp,'items',rows,'publishAllowed',shots_private.publish_ready() AND NOT EXISTS(SELECT 1 FROM public.user_settings WHERE user_id=p_actor AND ghost_mode),'next',CASE WHEN next_row IS NOT NULL THEN jsonb_build_object('id',next_row->'id','createdAt',next_row->'createdAt') ELSE NULL END);
 END IF;
 IF p_action='request' THEN
  SELECT * INTO s FROM shots_private.shots WHERE request_id=(p->>'requestId')::uuid AND owner_id=p_actor;
  IF NOT FOUND THEN
   SELECT * INTO c FROM shots_private.closed_requests WHERE request_scope=p->>'requestScope';
   RETURN jsonb_build_object('status',CASE WHEN FOUND THEN c.status ELSE 'absent' END,'serverNow',stamp,'item',NULL,'retryAllowed',NOT FOUND);
  END IF;
  RETURN jsonb_build_object('status',CASE WHEN s.state='deleted' THEN 'deleted' WHEN s.state='preparing' AND s.draft_deadline>stamp THEN 'pending' WHEN s.state='published' THEN 'published' ELSE 'expired' END,'serverNow',stamp,
   'retryAllowed',s.state='preparing' AND s.draft_deadline>stamp AND (s.upload_until IS NULL OR s.upload_until<=stamp),'item',CASE WHEN shots_private.can_read(s,p_actor) THEN shots_private.dto(s,p_actor) ELSE NULL END);
 END IF;
 IF p_action IN('prepare','uploaded','publish') AND NOT shots_private.publish_ready() THEN RETURN jsonb_build_object('status','unavailable','serverNow',stamp);END IF;
 IF p_action='prepare' THEN
  IF NOT pg_try_advisory_xact_lock(hashtextextended('shots:'||p_actor,0)) THEN RETURN jsonb_build_object('status','pending','serverNow',stamp);END IF;
  IF EXISTS(SELECT 1 FROM shots_private.erased_accounts WHERE actor_digest=md5(p_actor)) THEN RETURN jsonb_build_object('status','unavailable','serverNow',stamp);END IF;
  IF EXISTS(SELECT 1 FROM shots_private.closed_requests WHERE request_scope=p->>'requestScope') THEN RETURN jsonb_build_object('status','expired','serverNow',stamp);END IF;
  SELECT * INTO s FROM shots_private.shots WHERE request_id=(p->>'requestId')::uuid FOR UPDATE;
  IF FOUND THEN
   IF s.owner_id<>p_actor OR s.payload_hash IS DISTINCT FROM p->>'payloadHash' THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
   IF s.state='published' THEN RETURN jsonb_build_object('status','published','serverNow',stamp,'item',shots_private.dto(s,p_actor));END IF;
   IF s.state<>'preparing' OR s.draft_deadline<=stamp THEN RETURN jsonb_build_object('status','expired','serverNow',stamp);END IF;
   IF s.upload_until>stamp THEN RETURN jsonb_build_object('status','pending','serverNow',stamp);END IF;
  ELSE
   IF EXISTS(SELECT 1 FROM public.user_settings WHERE user_id=p_actor AND ghost_mode) THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
   SELECT count(*),coalesce(sum((SELECT sum(bytes) FROM shots_private.assets WHERE shot_id=sh.id)),0) INTO row_count,size_sum FROM shots_private.shots sh WHERE owner_id=p_actor AND ((state='published' AND expires_at>stamp) OR (state='preparing' AND draft_deadline>stamp));
   IF jsonb_typeof(p->'assets')<>'array' OR jsonb_array_length(p->'assets')<>2 OR (SELECT count(DISTINCT x->>'variant') FROM jsonb_array_elements(p->'assets') x WHERE x->>'variant' IN('full','thumbnail') AND (x->>'bytes')::integer BETWEEN 1 AND 3145728 AND x->>'sha256' ~ '^[0-9a-f]{64}$')<>2 THEN RETURN jsonb_build_object('status','invalid','serverNow',stamp);END IF;
   IF (SELECT count(*) FROM shots_private.shots WHERE owner_id=p_actor AND state IN('preparing','published'))>=200 OR (SELECT coalesce(sum(ast.bytes),0) FROM shots_private.assets ast JOIN shots_private.shots sh ON sh.id=ast.shot_id WHERE sh.owner_id=p_actor AND sh.state IN('preparing','published'))+(SELECT sum((x->>'bytes')::integer) FROM jsonb_array_elements(p->'assets') x)>104857600 THEN RETURN jsonb_build_object('status','capacity','serverNow',stamp); END IF;
   IF row_count>=6 OR size_sum+(SELECT sum((x->>'bytes')::integer) FROM jsonb_array_elements(p->'assets') x)>12582912 THEN RETURN jsonb_build_object('status','capacity','serverNow',stamp);END IF;
   INSERT INTO shots_private.shots(request_id,owner_id,request_scope,payload_hash,audience,format,look,grain,width,height,kind)
    VALUES((p->>'requestId')::uuid,p_actor,p->>'requestScope',p->>'payloadHash',p->>'audience',p->>'format',p->>'look',(p->>'grain')::integer,(p->>'width')::integer,(p->>'height')::integer,coalesce(p->>'kind','photo')) RETURNING * INTO s;
   FOR asset IN SELECT value FROM jsonb_array_elements(p->'assets') LOOP
    INSERT INTO shots_private.assets(shot_id,variant,object_key,bytes,sha256) VALUES(s.id,asset->>'variant',s.id::text||'/'||(asset->>'variant')||CASE WHEN s.kind='video' AND asset->>'variant'='full' THEN '.mp4' ELSE '.webp' END,(asset->>'bytes')::integer,asset->>'sha256');
   END LOOP;
   INSERT INTO shots_private.cleanup(shot_id,due_at) VALUES(s.id,s.draft_deadline);
  END IF;
  v_token:=gen_random_uuid();UPDATE shots_private.shots SET upload_token=v_token,upload_until=stamp+interval '90 seconds' WHERE id=s.id;
  SELECT jsonb_agg(jsonb_build_object('variant',variant,'key',object_key,'bytes',bytes,'sha256',sha256,'stored',stored) ORDER BY variant) INTO rows FROM shots_private.assets WHERE shot_id=s.id;
  RETURN jsonb_build_object('status','prepared','serverNow',stamp,'id',s.id,'token',v_token,'assets',rows);
 END IF;
 IF p_action IN('uploaded','publish','delete','report','block','admin_moderate') THEN SELECT * INTO s FROM shots_private.shots WHERE id=(p->>'id')::uuid FOR UPDATE;ELSE SELECT * INTO s FROM shots_private.shots WHERE id=(p->>'id')::uuid;END IF;
 IF NOT FOUND THEN
  IF p_action='delete' THEN RETURN jsonb_build_object('status','deleted','serverNow',stamp,'purgePending',false);END IF;
  RETURN jsonb_build_object('status','missing','serverNow',stamp);
 END IF;
 IF p_action IN('report','block') THEN
  IF p_action='block' AND EXISTS(SELECT 1 FROM shots_private.member_actions WHERE actor_id=p_actor AND shot_id=s.id AND action='block') AND EXISTS(SELECT 1 FROM public.blocks WHERE blocker_id=p_actor AND blocked_id=s.owner_id) THEN RETURN jsonb_build_object('status','ok','serverNow',stamp);END IF;
  IF p_action='report' AND EXISTS(SELECT 1 FROM public.reports WHERE reporter_id=p_actor AND target_type='shot' AND target_id=s.id::text) THEN RETURN jsonb_build_object('status','ok','serverNow',stamp);END IF;
  IF s.owner_id=p_actor OR NOT shots_private.can_read(s,p_actor) THEN RETURN jsonb_build_object('status','missing','serverNow',stamp);END IF;
  IF p_action='report' THEN
   INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(p_actor,'shot',s.id::text,'inappropriate_content') ON CONFLICT(reporter_id,target_id,target_type) DO NOTHING;
  ELSE
   PERFORM public.set_member_block(p_actor,s.owner_id,true);
   INSERT INTO shots_private.member_actions(actor_id,shot_id,action) VALUES(p_actor,s.id,'block') ON CONFLICT DO NOTHING;
  END IF;
  RETURN jsonb_build_object('status','ok','serverNow',stamp);
 END IF;
 IF p_action IN('admin_get','admin_media','admin_moderate') THEN
  IF s.state<>'published' OR NOT EXISTS(SELECT 1 FROM public.reports WHERE target_type='shot' AND target_id=s.id::text AND status IN('pending','reviewed')) THEN RETURN jsonb_build_object('status','missing','serverNow',stamp);END IF;
  IF p_action='admin_get' THEN RETURN jsonb_build_object('status','ok','serverNow',stamp,'item',shots_private.dto(s,s.owner_id)-'requestId','hidden',s.moderation_hidden,'revision',s.moderation_revision);END IF;
  IF p_action='admin_media' THEN
   SELECT * INTO a FROM shots_private.assets WHERE shot_id=s.id AND variant=p->>'variant' AND stored;
   IF NOT FOUND THEN RETURN jsonb_build_object('status','missing','serverNow',stamp);END IF;
   RETURN jsonb_build_object('status','ok','serverNow',stamp,'key',a.object_key,'sha256',a.sha256,'bytes',a.bytes,'kind',s.kind);
  END IF;
  IF s.moderation_revision IS DISTINCT FROM (p->>'revision')::bigint OR jsonb_typeof(p->'hidden')<>'boolean' THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
  PERFORM 1 FROM public.admin_audit_log WHERE id=(p->>'auditId')::uuid AND actor_user_id=p_actor AND entity_type='shot' AND entity_id=s.id::text AND action='shot_moderate' AND outcome='started' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','invalid','serverNow',stamp);END IF;
  UPDATE shots_private.shots SET moderation_hidden=(p->>'hidden')::boolean,moderation_revision=moderation_revision+1 WHERE id=s.id;
  UPDATE public.admin_audit_log SET outcome='succeeded' WHERE id=(p->>'auditId')::uuid;
  RETURN jsonb_build_object('status','ok','serverNow',stamp);
 END IF;
 IF p_action='get' THEN RETURN jsonb_build_object('status',CASE WHEN shots_private.can_read(s,p_actor) THEN 'ok' ELSE 'missing' END,'serverNow',stamp,'item',CASE WHEN shots_private.can_read(s,p_actor) THEN shots_private.dto(s,p_actor) ELSE NULL END);END IF;
 IF p_action='media' THEN
  IF NOT shots_private.can_read(s,p_actor) THEN RETURN jsonb_build_object('status','missing','serverNow',stamp);END IF;
  SELECT * INTO a FROM shots_private.assets WHERE shot_id=s.id AND variant=p->>'variant' AND stored;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','missing','serverNow',stamp);END IF;
  RETURN jsonb_build_object('status','ok','serverNow',stamp,'key',a.object_key,'sha256',a.sha256,'bytes',a.bytes,'kind',s.kind);
 END IF;
 IF s.owner_id<>p_actor THEN RETURN jsonb_build_object('status','missing','serverNow',stamp);END IF;
 IF p_action='delete' THEN
  UPDATE shots_private.shots SET state='deleted',upload_token=NULL WHERE id=s.id;
  INSERT INTO shots_private.cleanup(shot_id,due_at) VALUES(s.id,stamp) ON CONFLICT(shot_id) DO UPDATE SET due_at=excluded.due_at;
  RETURN jsonb_build_object('status','deleted','serverNow',stamp,'purgePending',true);
 END IF;
 IF s.upload_token IS DISTINCT FROM (p->>'token')::uuid OR s.upload_until<=clock_timestamp() OR s.state<>'preparing' OR s.draft_deadline<=clock_timestamp() THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
 IF p_action='uploaded' THEN
  UPDATE shots_private.assets SET stored=true WHERE shot_id=s.id AND variant=p->>'variant' AND sha256=p->>'sha256';
  IF NOT FOUND THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
  RETURN jsonb_build_object('status','ok','serverNow',stamp);
 END IF;
 IF p_action='publish' THEN
  -- Wire timestamps and stable pagination share the same millisecond precision.
  stamp:=date_trunc('milliseconds',clock_timestamp());
  IF NOT shots_private.publish_ready() THEN RETURN jsonb_build_object('status','unavailable','serverNow',stamp);END IF;
  IF EXISTS(SELECT 1 FROM public.user_settings WHERE user_id=p_actor AND ghost_mode) OR EXISTS(SELECT 1 FROM shots_private.assets WHERE shot_id=s.id AND NOT stored) THEN RETURN jsonb_build_object('status','conflict','serverNow',stamp);END IF;
  UPDATE shots_private.shots SET state='published',published_at=stamp,expires_at=stamp+interval '24 hours',upload_token=NULL,upload_until=NULL WHERE id=s.id RETURNING * INTO s;
  DELETE FROM shots_private.cleanup WHERE shot_id=s.id;
  RETURN jsonb_build_object('status','published','serverNow',stamp,'item',shots_private.dto(s,p_actor));
 END IF;
 RETURN jsonb_build_object('status','invalid','serverNow',stamp);
EXCEPTION WHEN lock_not_available THEN RETURN jsonb_build_object('status','pending','serverNow',clock_timestamp());
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA shots_private FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA shots_private TO service_role;
REVOKE ALL ON FUNCTION public.shots_v1(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.shots_v1(text,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;

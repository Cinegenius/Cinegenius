BEGIN;
-- Organization-owned opt-in cache. No copied account identity, contact details,
-- uploaded media, private website login or paid model credentials.
CREATE TABLE public.organization_website_sources (
 organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
 source_url text NOT NULL CHECK(length(source_url)<=2048),
 approved_website text NOT NULL CHECK(length(approved_website)<=2048),
 enabled boolean NOT NULL DEFAULT false,
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 consent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 events jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(events)='array' AND jsonb_array_length(events)<=100 AND octet_length(events::text)<=200000),
 content_hash text NOT NULL CHECK(content_hash ~ '^[a-f0-9]{64}$'),
 webhook_hash text CHECK(webhook_hash ~ '^[a-f0-9]{64}$'),
 checked_at timestamptz, succeeded_at timestamptz,
 error_code text CHECK(error_code IN ('source_unavailable','source_unsupported','source_changed')),
 next_check_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 lease_id uuid, lease_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.organization_website_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.organization_website_sources FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.organization_website_sources TO service_role;
CREATE INDEX organization_website_due ON public.organization_website_sources(next_check_at,organization_id) WHERE enabled;

CREATE FUNCTION public.organization_website_configure(p_org uuid,p_actor text,p_revision bigint,p_website text,p_source text,p_events jsonb,p_hash text,p_action text,p_webhook text DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE o public.organizations; s public.organization_website_sources; n bigint;
BEGIN
 SELECT * INTO o FROM public.organizations WHERE id=p_org FOR UPDATE;
 IF NOT FOUND OR p_actor IS NULL THEN RAISE SQLSTATE 'PT403' USING MESSAGE='forbidden'; END IF;
 IF (o.owner_user_id=p_actor) IS DISTINCT FROM true THEN
  PERFORM 1 FROM public.organization_members WHERE organization_id=p_org AND user_id=p_actor AND status='active' AND role IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE='forbidden'; END IF;
 END IF;
 SELECT * INTO s FROM public.organization_website_sources WHERE organization_id=p_org FOR UPDATE;
 IF coalesce(s.revision,0) IS DISTINCT FROM p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='conflict'; END IF;
 IF p_action='disconnect' THEN DELETE FROM public.organization_website_sources WHERE organization_id=p_org; RETURN 0; END IF;
 IF p_action='pause' THEN UPDATE public.organization_website_sources SET enabled=false,revision=revision+1,lease_id=NULL,lease_until=NULL,updated_at=clock_timestamp() WHERE organization_id=p_org RETURNING revision INTO n; RETURN n; END IF;
 IF o.moderation_status IS DISTINCT FROM 'approved' OR o.website_url IS DISTINCT FROM p_website OR nullif(o.website_url,'') IS NULL THEN RAISE SQLSTATE 'PT409' USING MESSAGE='source_changed'; END IF;
 IF p_action='token' AND s.organization_id IS NOT NULL THEN
  IF p_webhook IS NULL OR p_webhook !~ '^[a-f0-9]{64}$' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='token'; END IF;
  UPDATE public.organization_website_sources SET webhook_hash=p_webhook,revision=revision+1,lease_id=NULL,lease_until=NULL,updated_at=clock_timestamp() WHERE organization_id=p_org RETURNING revision INTO n; RETURN n;
 END IF;
 IF p_action<>'connect' OR p_source IS NULL OR p_source !~ '^https://' OR p_events IS NULL OR p_hash IS NULL THEN RAISE SQLSTATE 'PT400' USING MESSAGE='source'; END IF;
 INSERT INTO public.organization_website_sources(organization_id,source_url,approved_website,enabled,revision,events,content_hash,checked_at,succeeded_at,next_check_at)
 VALUES(p_org,p_source,p_website,true,1,p_events,p_hash,clock_timestamp(),clock_timestamp(),clock_timestamp()+interval '2 minutes')
 ON CONFLICT(organization_id) DO UPDATE SET source_url=excluded.source_url,approved_website=excluded.approved_website,enabled=true,revision=organization_website_sources.revision+1,events=excluded.events,content_hash=excluded.content_hash,checked_at=excluded.checked_at,succeeded_at=excluded.succeeded_at,next_check_at=excluded.next_check_at,consent_at=clock_timestamp(),error_code=NULL,lease_id=NULL,lease_until=NULL,webhook_hash=NULL,updated_at=clock_timestamp()
 RETURNING revision INTO n; RETURN n;
END $$;

CREATE FUNCTION public.organization_website_claim(p_org uuid DEFAULT NULL) RETURNS SETOF public.organization_website_sources
LANGUAGE sql SECURITY INVOKER SET search_path=public,pg_temp AS $$
 WITH next AS (
 SELECT s.organization_id FROM public.organization_website_sources s JOIN public.organizations o ON o.id=s.organization_id
 WHERE s.enabled AND o.moderation_status='approved' AND o.website_url=s.approved_website
 AND (s.lease_until IS NULL OR s.lease_until<clock_timestamp())
 AND ((p_org IS NULL AND s.next_check_at<=clock_timestamp()) OR s.organization_id=p_org)
 ORDER BY s.next_check_at,s.organization_id LIMIT 1 FOR UPDATE OF s SKIP LOCKED
 ) UPDATE public.organization_website_sources s SET lease_id=gen_random_uuid(),lease_until=clock_timestamp()+interval '90 seconds'
 FROM next WHERE s.organization_id=next.organization_id RETURNING s.*;
$$;

CREATE FUNCTION public.organization_website_finish(p_org uuid,p_revision bigint,p_lease uuid,p_events jsonb,p_hash text,p_error text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE n integer;
BEGIN
 IF p_error IS NULL AND (p_events IS NULL OR p_hash IS NULL) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='source'; END IF;
 UPDATE public.organization_website_sources s SET
 events=CASE WHEN p_error IS NULL THEN p_events ELSE s.events END,
 content_hash=CASE WHEN p_error IS NULL THEN p_hash ELSE s.content_hash END,
 checked_at=clock_timestamp(),succeeded_at=CASE WHEN p_error IS NULL THEN clock_timestamp() ELSE s.succeeded_at END,
 error_code=p_error,next_check_at=clock_timestamp()+CASE WHEN p_error IS NULL THEN interval '2 minutes' ELSE interval '10 minutes' END,
 lease_id=NULL,lease_until=NULL,updated_at=clock_timestamp()
 WHERE s.organization_id=p_org AND s.revision=p_revision AND s.lease_id=p_lease AND s.lease_until>clock_timestamp() AND s.enabled
 AND EXISTS(SELECT 1 FROM public.organizations o WHERE o.id=p_org AND o.moderation_status='approved' AND o.website_url=s.approved_website);
 GET DIAGNOSTICS n=ROW_COUNT;RETURN n=1;
END $$;
REVOKE ALL ON FUNCTION public.organization_website_configure(uuid,text,bigint,text,text,jsonb,text,text,text),public.organization_website_claim(uuid),public.organization_website_finish(uuid,bigint,uuid,jsonb,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.organization_website_configure(uuid,text,bigint,text,text,jsonb,text,text,text),public.organization_website_claim(uuid),public.organization_website_finish(uuid,bigint,uuid,jsonb,text,text) TO service_role;
COMMIT;

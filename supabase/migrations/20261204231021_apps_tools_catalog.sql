-- Free, moderated app presentations. Service-role API only; no seeded listings.
BEGIN;
CREATE TABLE public.app_catalog_entries (
 id uuid PRIMARY KEY, owner_user_id text NOT NULL, content jsonb NOT NULL,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN('draft','pending','changes_requested','approved','rejected','hidden')),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0), reason text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(jsonb_typeof(content)='object' AND octet_length(content::text)<=30000)
);
CREATE INDEX app_catalog_owner ON public.app_catalog_entries(owner_user_id,updated_at DESC,id);
CREATE INDEX app_catalog_public ON public.app_catalog_entries(status,updated_at DESC,id);
CREATE INDEX app_catalog_category ON public.app_catalog_entries((content->>'category')) WHERE status='approved';
CREATE TABLE public.app_catalog_identities (
 identity text PRIMARY KEY CHECK(length(identity)<=2100), app_id uuid NOT NULL REFERENCES public.app_catalog_entries(id) ON DELETE CASCADE
);
CREATE INDEX app_catalog_identity_app ON public.app_catalog_identities(app_id);
CREATE TABLE public.app_catalog_metrics (
 app_id uuid NOT NULL REFERENCES public.app_catalog_entries(id) ON DELETE CASCADE,
 day date NOT NULL DEFAULT CURRENT_DATE, event text NOT NULL CHECK(event IN('view','click')),
 platform text NOT NULL DEFAULT '' CHECK(platform IN('','ios','android','web','macos','windows','linux')),
 count bigint NOT NULL DEFAULT 1 CHECK(count>0), PRIMARY KEY(app_id,day,event,platform)
);
DO $$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['app_catalog_entries','app_catalog_identities','app_catalog_metrics'] LOOP
 EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
 EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',t);
 END LOOP;
END $$;
ALTER TABLE public.media_assets DROP CONSTRAINT media_assets_source_type_check;
ALTER TABLE public.media_assets ADD CONSTRAINT media_assets_source_type_check CHECK(source_type IN('profile','company','listing','project','project_draft','community_post','company_equipment','organization','organization_entry','message','workspace_team_file','app_catalog'));
ALTER TABLE public.service_review_grants DROP CONSTRAINT service_review_grants_kind_check;
ALTER TABLE public.service_review_grants ADD CONSTRAINT service_review_grants_kind_check CHECK(kind IN('people','profile','company','location','market','job','project','news','community','report','support','apps'));
DO $$ DECLARE d text;needle text:='''community'',''report'',''support'')';BEGIN
 d:=pg_get_functiondef('public.service_review_access(text,boolean,text,text,boolean)'::regprocedure);
 IF position(needle in d)=0 THEN RAISE EXCEPTION 'review_access_dependency'; END IF;
 EXECUTE replace(d,needle,'''community'',''report'',''support'',''apps'')');
END $$;

CREATE FUNCTION public.app_catalog_command(p_actor text,p_admin boolean,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE item app_catalog_entries; result jsonb; v_content jsonb; ref text; asset media_assets; next_status text; identifier text; requested_id uuid;
BEGIN
 IF nullif(p_actor,'') IS NULL OR p_admin IS NULL OR NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501';END IF;
 IF p_action IN('mine','reviewList') THEN
  IF p_action='reviewList' AND NOT p_admin AND NOT EXISTS(SELECT 1 FROM service_review_grants WHERE user_id=p_actor AND kind='apps' AND active) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501';END IF;
  WITH candidates AS (
   SELECT e.* FROM app_catalog_entries e WHERE (p_action='mine' AND e.owner_user_id=p_actor OR p_action='reviewList' AND e.status<>'draft' AND NOT workspace_team_file_actor_blocked(e.owner_user_id) AND service_review_access(p_actor,p_admin,e.content->>'publisherCountry','apps',false))
    AND (coalesce(p->>'status','')='' OR e.status=p->>'status')
    AND (coalesce(p->>'country','')='' OR e.content->>'publisherCountry'=p->>'country')
    AND (coalesce(p->>'q','')='' OR position(lower(p->>'q') in lower(concat_ws(' ',e.content->>'name',e.content->>'publisher')))>0)
  ) SELECT jsonb_build_object('total',(SELECT count(*) FROM candidates),'rows',coalesce((SELECT jsonb_agg(to_jsonb(r)-'owner_user_id') FROM (SELECT c.*,service_review_access(p_actor,p_admin,c.content->>'publisherCountry','apps',true) "canDecide" FROM candidates c ORDER BY updated_at DESC,id LIMIT 24 OFFSET least(greatest(coalesce((p->>'page')::int,0),0),1000)*24) r),'[]')) INTO result;
  RETURN result;
 END IF;
 requested_id:=(p->>'id')::uuid;
 PERFORM pg_advisory_xact_lock(hashtextextended('app-catalog:'||requested_id::text,0));
 SELECT * INTO item FROM app_catalog_entries WHERE id=requested_id FOR UPDATE;
 IF p_action='save' AND NOT FOUND THEN
  IF EXISTS(SELECT 1 FROM media_assets WHERE source_type='app_catalog' AND source_id=requested_id::text) OR coalesce((p->>'revision')::bigint,0)<>0 THEN RAISE EXCEPTION 'conflict' USING errcode='PT409';END IF;
  INSERT INTO app_catalog_entries(id,owner_user_id,content) VALUES(requested_id,p_actor,'{}') RETURNING * INTO item;
 ELSE
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING errcode='P0002';END IF;
 END IF;
 IF p_action IN('save','delete','stats') AND item.owner_user_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING errcode='42501';END IF;
 IF p_action='stats' THEN
  RETURN jsonb_build_object('rows',coalesce((SELECT jsonb_agg(to_jsonb(m)-'app_id') FROM app_catalog_metrics m WHERE app_id=item.id AND day>=CURRENT_DATE-29),'[]'));
 END IF;
 IF p_action='review' AND (workspace_team_file_actor_blocked(item.owner_user_id) OR NOT service_review_access(p_actor,p_admin,item.content->>'publisherCountry','apps',true)) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501';END IF;
 IF p_action NOT IN('save','review','delete') THEN RAISE EXCEPTION 'invalid' USING errcode='22023';END IF;
 IF item.revision<>(p->>'revision')::bigint AND NOT (p_action='save' AND (p->>'revision')::bigint=0 AND item.content='{}') OR p->>'revision' IS NULL THEN RAISE EXCEPTION 'conflict' USING errcode='PT409';END IF;
 IF p_action='delete' THEN
  DELETE FROM app_catalog_entries WHERE id=item.id;
  INSERT INTO service_audit(actor,action,entity_id) VALUES(p_actor,'appDelete',item.id::text);
  RETURN jsonb_build_object('deleted',true);
 END IF;
 IF p_action='review' THEN
  next_status:=p->>'status';
  IF item.status='draft' OR next_status NOT IN('approved','changes_requested','rejected','hidden') OR coalesce(length(p->>'reason'),0)>2000 OR (next_status<>'approved' AND nullif(trim(p->>'reason'),'') IS NULL) THEN RAISE EXCEPTION 'invalid' USING errcode='22023';END IF;
  IF next_status='approved' AND (item.status<>'pending' OR p->>'reviewed' IS DISTINCT FROM 'true') THEN RAISE EXCEPTION 'invalid' USING errcode='22023';END IF;
  UPDATE app_catalog_entries SET status=next_status,reason=coalesce(p->>'reason',''),revision=revision+1,updated_at=now() WHERE id=item.id RETURNING * INTO item;
  INSERT INTO service_audit(actor,action,entity_id) VALUES(p_actor,'appReview:'||next_status,item.id::text);
 ELSE
  v_content:=p->'content';next_status:=CASE WHEN p->>'submit'='true' THEN 'pending' ELSE 'draft' END;
  IF jsonb_typeof(v_content)<>'object' OR octet_length(v_content::text)>30000 OR jsonb_typeof(v_content->'screenshots')<>'array' OR jsonb_array_length(v_content->'screenshots')>6 OR jsonb_typeof(p->'identities')<>'array' OR jsonb_array_length(p->'identities')>6 THEN RAISE EXCEPTION 'invalid' USING errcode='22023';END IF;
  IF next_status='pending' AND (p->>'rights' IS DISTINCT FROM 'true' OR coalesce(length(trim(v_content->>'name')),0)=0 OR coalesce(length(trim(v_content->>'publisher')),0)=0 OR coalesce(length(trim(v_content->>'summary')),0)=0 OR coalesce(length(trim(v_content->>'description')),0)=0 OR coalesce(length(v_content->>'publisherCountry'),0)<>2 OR jsonb_array_length(p->'identities')=0 OR jsonb_array_length(v_content->'languages')=0 OR (v_content->>'worldwide'<>'true' AND jsonb_array_length(v_content->'countries')=0)) THEN RAISE EXCEPTION 'invalid' USING errcode='22023';END IF;
  FOR ref IN SELECT value FROM jsonb_array_elements_text(v_content->'screenshots') UNION SELECT v_content->>'logo' WHERE nullif(v_content->>'logo','') IS NOT NULL LOOP
   SELECT * INTO asset FROM media_assets WHERE reference_url=ref FOR UPDATE;
   IF NOT FOUND OR asset.owner_user_id<>p_actor OR asset.source_type IS NOT NULL AND (asset.source_type<>'app_catalog' OR asset.source_id<>item.id::text) THEN RAISE EXCEPTION 'media_forbidden' USING errcode='42501';END IF;
   UPDATE media_assets SET source_type='app_catalog',source_id=item.id::text WHERE storage_path=asset.storage_path;
  END LOOP;
  DELETE FROM app_catalog_identities WHERE app_id=item.id;
  -- Pending/approved presentations reserve store identities; hidden/draft copies do not.
  IF next_status='pending' THEN
   FOR identifier IN SELECT DISTINCT value FROM jsonb_array_elements_text(p->'identities') ORDER BY value LOOP
    INSERT INTO app_catalog_identities(identity,app_id) VALUES(identifier,item.id);
   END LOOP;
  END IF;
  UPDATE app_catalog_entries SET content=v_content,status=next_status,reason='',revision=CASE WHEN item.content='{}' THEN 1 ELSE revision+1 END,updated_at=now() WHERE id=item.id RETURNING * INTO item;
 END IF;
 IF item.status NOT IN('approved','pending') THEN DELETE FROM app_catalog_identities WHERE app_id=item.id;END IF;
 RETURN to_jsonb(item)-'owner_user_id';
END $$;

CREATE FUNCTION public.app_catalog_metric(p_id uuid,p_event text,p_platform text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_event NOT IN('view','click') OR (p_event='view' AND p_platform<>'') OR (p_event='click' AND p_platform NOT IN('ios','android','web','macos','windows','linux')) THEN RETURN;END IF;
 PERFORM 1 FROM app_catalog_entries WHERE id=p_id AND status='approved' AND NOT workspace_team_file_actor_blocked(owner_user_id) AND (p_event='view' OR nullif(content->'links'->>p_platform,'') IS NOT NULL) FOR SHARE;
 IF NOT FOUND THEN RETURN;END IF;
 INSERT INTO app_catalog_metrics(app_id,event,platform) VALUES(p_id,p_event,p_platform)
 ON CONFLICT(app_id,day,event,platform) DO UPDATE SET count=app_catalog_metrics.count+1;
END $$;

CREATE FUNCTION public.app_catalog_browse(p jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 WITH candidates AS (
 SELECT e.id,e.content,e.status,e.revision,e.created_at,e.updated_at FROM app_catalog_entries e
 WHERE e.status='approved' AND NOT workspace_team_file_actor_blocked(e.owner_user_id)
 AND (coalesce(p->>'id','')='' OR e.id::text=p->>'id')
 AND (coalesce(p->>'q','')='' OR position(lower(p->>'q') in lower(concat_ws(' ',e.content->>'name',e.content->>'publisher',e.content->>'summary')))>0)
 AND (coalesce(p->>'category','')='' OR e.content->>'category'=p->>'category')
 AND (coalesce(p->>'platform','')='' OR nullif(e.content->'links'->>(p->>'platform'),'') IS NOT NULL)
 AND (coalesce(p->>'country','')='' OR e.content->>'worldwide'='true' OR (e.content->'countries') ? (p->>'country'))
 AND (coalesce(p->>'language','')='' OR (e.content->'languages') ? (p->>'language'))
 AND (coalesce(p->>'pricing','')='' OR e.content->>'pricing'=p->>'pricing')
 ) SELECT jsonb_build_object('total',(SELECT count(*) FROM candidates),'rows',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (
 SELECT * FROM candidates ORDER BY CASE WHEN p->>'sort'='name' THEN lower(content->>'name') END,updated_at DESC,id
 LIMIT least(greatest(coalesce((p->>'limit')::int,24),1),24) OFFSET least(greatest(coalesce((p->>'page')::int,0),0),1000)*24
 ) r),'[]'));
$$;
REVOKE ALL ON FUNCTION public.app_catalog_browse(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.app_catalog_browse(jsonb) TO service_role;

-- Every asset request checks the current presentation and its current media list.
DO $$ DECLARE d text;needle text:=' if a.source_type is null then';addition text:=$insert$
 if a.source_type='app_catalog' then
  if exists(select 1 from app_catalog_entries e where e.id::text=a.source_id
   and (e.status='approved' or e.owner_user_id=p_viewer)
   and (e.content->>'logo'=a.reference_url or (e.content->'screenshots') ? a.reference_url)
   and not public.workspace_team_file_actor_blocked(e.owner_user_id)) then
   return query select a.storage_path,a.mime_type;
  end if;
  return;
 end if;
$insert$;BEGIN
 d:=pg_get_functiondef('public.readable_media_asset(text,text)'::regprocedure);
 IF position(needle in d)=0 THEN RAISE EXCEPTION 'media_reader_dependency';END IF;
 EXECUTE replace(d,needle,addition||needle);
END $$;

-- The existing worker still owns deletion, media manifests and exact-lease checks.
INSERT INTO account_erasure_private.guarded_tables VALUES('public','app_catalog_entries',ARRAY['owner_user_id']);
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.app_catalog_entries FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('owner_user_id');
ALTER FUNCTION public.account_erasure_service_inventory(uuid,uuid) RENAME TO app_catalog_erasure_inventory_base;
CREATE FUNCTION public.account_erasure_service_inventory(p_id uuid,p_token uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE owner text;BEGIN
 PERFORM account_erasure_private.team_assert_lease(p_id,p_token);
 SELECT owner_id INTO STRICT owner FROM account_erasure_private.requests WHERE id=p_id FOR UPDATE;
 DELETE FROM public.app_catalog_entries WHERE owner_user_id=owner;
 RETURN public.app_catalog_erasure_inventory_base(p_id,p_token);
END $$;
REVOKE ALL ON FUNCTION public.app_catalog_erasure_inventory_base(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.app_catalog_command(text,boolean,text,jsonb),public.app_catalog_metric(uuid,text,text),public.account_erasure_service_inventory(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.app_catalog_command(text,boolean,text,jsonb),public.app_catalog_metric(uuid,text,text),public.account_erasure_service_inventory(uuid,uuid) TO service_role;

-- Private reviewer images bypass the shared image optimizer and recheck both actors.
CREATE FUNCTION public.app_catalog_review_media(p_actor text,p_admin boolean,p_id uuid,p_ref text)
RETURNS TABLE(storage_path text,mime_type text) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT a.storage_path,a.mime_type FROM media_assets a JOIN app_catalog_entries e ON a.source_id=e.id::text AND a.source_type='app_catalog'
 WHERE e.id=p_id AND a.reference_url=p_ref AND e.status<>'draft'
 AND (e.content->>'logo'=p_ref OR (e.content->'screenshots') ? p_ref)
 AND NOT workspace_team_file_actor_blocked(p_actor) AND NOT workspace_team_file_actor_blocked(e.owner_user_id)
 AND service_review_access(p_actor,p_admin,e.content->>'publisherCountry','apps',false);
$$;
-- The existing asset row is a durable retry record after its parent is deleted.
-- IDs with remaining assets cannot be recreated, so no new parent can race cleanup.
CREATE FUNCTION public.app_catalog_orphan_media(p_path text DEFAULT NULL,p_finish boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_finish THEN
  DELETE FROM media_assets a WHERE a.storage_path=p_path AND a.source_type='app_catalog'
   AND NOT EXISTS(SELECT 1 FROM app_catalog_entries e WHERE e.id::text=a.source_id);
  RETURN jsonb_build_object('removed',FOUND);
 END IF;
 DELETE FROM app_catalog_metrics WHERE day<CURRENT_DATE-29;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (
  SELECT a.storage_path FROM media_assets a WHERE a.source_type='app_catalog'
   AND NOT EXISTS(SELECT 1 FROM app_catalog_entries e WHERE e.id::text=a.source_id)
  ORDER BY a.storage_path LIMIT 20
 ) r),'[]');
END $$;
REVOKE ALL ON FUNCTION public.app_catalog_review_media(text,boolean,uuid,text),public.app_catalog_orphan_media(text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.app_catalog_review_media(text,boolean,uuid,text),public.app_catalog_orphan_media(text,boolean) TO service_role;
-- Include the new deletion wrapper, its preserved predecessor and all catalog helpers.
DO $$ DECLARE d text;needle text:=$needle$p.proname IN('account_erasure','account_erasure_service_inventory')$needle$;BEGIN
 d:=pg_get_functiondef('account_erasure_private.fingerprint()'::regprocedure);
 IF position(needle in d)=0 THEN RAISE EXCEPTION 'erasure_fingerprint_dependency';END IF;
 EXECUTE replace(d,needle,needle||$extra$ OR p.proname LIKE 'app\_catalog\_%' ESCAPE '\'$extra$);
END $$;

COMMIT;

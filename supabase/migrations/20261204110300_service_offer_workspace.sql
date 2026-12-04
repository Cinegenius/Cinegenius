-- Private service workspace. No existing listing, membership or publication is
-- changed by installing this migration. Legacy transfers are explicit commands.
BEGIN;
ALTER TABLE public.service_vendors ADD COLUMN links jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(links)='array' AND jsonb_array_length(links)<=20);
CREATE FUNCTION public.service_offer_owner(p_type text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
 SELECT CASE WHEN p_type='location' THEN 'cinegenius-location-service' WHEN p_type IN('prop','vehicle','animal') THEN 'cinegenius-market-service' END
$$;
CREATE TABLE public.service_offer_uploads(
 id uuid PRIMARY KEY, listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL, target_id uuid NOT NULL,
 scope_id uuid NOT NULL REFERENCES public.service_scopes(id), actor text NOT NULL, session_hash text NOT NULL,
 revision text NOT NULL, storage_path text NOT NULL UNIQUE, bytes_hash text NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','committed')),
 created_at timestamptz NOT NULL DEFAULT now(), CHECK(length(bytes_hash)=64 AND length(session_hash)=64)
);
ALTER TABLE public.service_offer_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_offer_uploads FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.service_offer_uploads TO service_role;
CREATE INDEX service_offer_uploads_listing ON public.service_offer_uploads(listing_id);
CREATE INDEX service_offer_uploads_actor ON public.service_offer_uploads(actor);

-- Restored memberships cannot reopen private service records for blocked actors.
DO $$ DECLARE d text;marker text:=' IF nullif(trim(p_actor),'''') IS NULL THEN RETURN false; END IF;';BEGIN
 d:=pg_get_functiondef('public.service_access(text,boolean,uuid)'::regprocedure);
 IF position(marker in d)=0 THEN RAISE EXCEPTION 'service_access_dependency';END IF;
 EXECUTE replace(d,marker,marker||E'\n IF NOT pg_try_advisory_xact_lock_shared(hashtextextended(''account-erasure:''||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RETURN false; END IF;');
END $$;

-- Extend the existing provider editor without changing its concurrency/audit
-- semantics. Links remain in the private provider table, never listing metadata.
ALTER FUNCTION public.service_command(text,boolean,text,uuid,jsonb) RENAME TO service_command_before_offers;
CREATE FUNCTION public.service_command(p_actor text,p_admin boolean,p_action text,p_scope uuid DEFAULT NULL,p jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb; entry jsonb;
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501'; END IF;
 IF p_action='vendor' AND p ? 'links' THEN
  IF jsonb_typeof(p->'links')<>'array' OR jsonb_array_length(p->'links')>20 THEN RAISE EXCEPTION 'invalid' USING errcode='22023'; END IF;
  FOR entry IN SELECT value FROM jsonb_array_elements(p->'links') LOOP
   IF jsonb_typeof(entry)<>'object' OR (entry-ARRAY['label','url'])<>'{}'::jsonb OR coalesce(length(entry->>'label'),0) NOT BETWEEN 1 AND 160
    OR coalesce(length(entry->>'url'),0) NOT BETWEEN 9 AND 2000 OR (entry->>'url') !~ '^https://[^/@[:space:]]+([/?#]|$)' THEN RAISE EXCEPTION 'invalid' USING errcode='22023'; END IF;
  END LOOP;
 END IF;
 IF p_action='assign' AND EXISTS(SELECT 1 FROM listings l JOIN service_scopes s ON s.id=p_scope WHERE l.id=(p->>'listingId')::uuid AND l.user_id=service_offer_owner(l.type) AND l.place_country_code IS DISTINCT FROM s.country) THEN RAISE EXCEPTION 'country_mismatch' USING errcode='22023'; END IF;
 IF p_action='unassign' AND EXISTS(SELECT 1 FROM listings WHERE id=(p->>'listingId')::uuid AND user_id=service_offer_owner(type)) THEN RAISE EXCEPTION 'service_owned' USING errcode='22023'; END IF;
 result:=service_command_before_offers(p_actor,p_admin,p_action,p_scope,p);
 IF p_action='vendor' AND p ? 'links' THEN UPDATE service_vendors SET links=p->'links' WHERE id=(p->>'id')::uuid AND scope_id=p_scope; END IF;
 RETURN result;
END $$;
-- Old clients keep their existing behaviour, including animal market listings.
DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.service_command_before_offers(text,boolean,text,uuid,jsonb)'::regprocedure);
 IF position('(''prop'',''vehicle'')' in d)=0 THEN RAISE EXCEPTION 'service_type_dependency'; END IF;
 EXECUTE replace(d,'(''prop'',''vehicle'')','(''prop'',''vehicle'',''animal'')');
END $$;

CREATE FUNCTION public.service_offer_revision(p_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT md5(to_jsonb(l)::text||to_jsonb(b)::text) FROM listings l JOIN service_listings b ON b.listing_id=l.id WHERE l.id=p_id
$$;
CREATE FUNCTION public.service_offer_command(p_actor text,p_admin boolean,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
#variable_conflict use_column
DECLARE l listings; b service_listings; sc service_scopes; v service_vendors; result jsonb; total_n bigint; entity uuid;
 fields jsonb; images text[]; ref text; asset media_assets; up service_offer_uploads; old_action text; old_actor text;
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501'; END IF;
 IF nullif(trim(p_actor),'') IS NULL OR p_admin IS NULL OR NOT service_access(p_actor,p_admin,NULL) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501'; END IF;
 IF p_action='list' THEN
  WITH candidates AS(
   SELECT l.id,l.title,l.type,l.city,l.published,l.moderation_status,l.content_revision,l.image_url,
    b.scope_id,b.vendor_id,s.country,s.service,v.name vendor_name,v.contacts<>'[]'::jsonb contact_complete,
    service_offer_revision(l.id) revision,l.user_id=service_offer_owner(l.type) service_owned
   FROM service_listings b JOIN listings l ON l.id=b.listing_id JOIN service_scopes s ON s.id=b.scope_id JOIN service_vendors v ON v.id=b.vendor_id
   WHERE service_access(p_actor,p_admin,b.scope_id)
    AND (coalesce(p->>'country','')='' OR s.country=p->>'country')
    AND (coalesce(p->>'scope','')='' OR b.scope_id::text=p->>'scope')
    AND (coalesce(p->>'service','')='' OR s.service=p->>'service')
    AND (coalesce(p->>'city','')='' OR position(lower(p->>'city') in lower(coalesce(l.city,'')))>0)
    AND (coalesce(p->>'status','')='' OR l.moderation_status=p->>'status')
    AND (coalesce(p->>'q','')='' OR position(lower(p->>'q') in lower(concat_ws(' ',l.title,l.city,v.name)))>0)
  ) SELECT jsonb_build_object('total',(SELECT count(*) FROM candidates),'rows',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT * FROM candidates ORDER BY country,city,title,id LIMIT 30 OFFSET least(greatest(coalesce((p->>'page')::int,0),0),1000)*30) r),'[]')) INTO result;
  RETURN result;
 END IF;
 entity:=(p->>'id')::uuid;
 IF p_action='create' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(entity::text,0));
  SELECT * INTO sc FROM service_scopes WHERE id=(p->>'scope')::uuid FOR SHARE;
  IF NOT FOUND OR NOT service_access(p_actor,p_admin,sc.id) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501'; END IF;
  PERFORM 1 FROM service_members WHERE scope_id=sc.id AND user_id=p_actor AND active FOR SHARE;
  IF (p->>'newVendor')::boolean IS TRUE AND NOT EXISTS(SELECT 1 FROM listings WHERE id=entity) THEN
   IF (p->>'vendor')::uuid IS DISTINCT FROM entity THEN RAISE EXCEPTION 'invalid_vendor' USING errcode='22023'; END IF;
   INSERT INTO service_vendors(id,scope_id,name,contacts,notes,mandate,updated_by)
    VALUES(entity,sc.id,left(trim(p->>'title'),160),'[]','','',p_actor);
  END IF;
  SELECT * INTO v FROM service_vendors WHERE id=(p->>'vendor')::uuid AND scope_id=sc.id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_vendor' USING errcode='22023'; END IF;
  IF NOT ((sc.service='location' AND p->>'type'='location') OR (sc.service='market' AND p->>'type' IN('prop','vehicle','animal'))) OR length(trim(p->>'title')) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'invalid' USING errcode='22023'; END IF;
  SELECT * INTO l FROM listings WHERE id=entity FOR UPDATE;
  IF FOUND THEN
   -- Acknowledgement retry returns the existing draft only to this creator and
   -- identical scope/provider/type. It never resets later edits.
   IF l.user_id IS DISTINCT FROM service_offer_owner(p->>'type') OR NOT EXISTS(SELECT 1 FROM service_listings WHERE listing_id=entity AND scope_id=sc.id AND vendor_id=v.id) OR NOT EXISTS(SELECT 1 FROM service_audit WHERE scope_id=sc.id AND actor=p_actor AND action='offerCreate' AND entity_id=entity::text) THEN RAISE EXCEPTION 'stale' USING errcode='PT409'; END IF;
  ELSE
   INSERT INTO listings(id,user_id,type,title,city,price,metadata,moderation_status,last_editor_id,place_country_code)
    VALUES(entity,service_offer_owner(p->>'type'),p->>'type',trim(p->>'title'),'','0','{"price_currency":"EUR","price_on_request":true}','draft',p_actor,sc.country);
   INSERT INTO service_listings(listing_id,scope_id,vendor_id,updated_by) VALUES(entity,sc.id,v.id,p_actor);
   INSERT INTO service_audit(scope_id,actor,action,entity_id) VALUES(sc.id,p_actor,'offerCreate',entity::text);
  END IF;
 ELSIF p_action NOT IN('get','save','submit','uploadBegin','uploadCommit','uploadRead') THEN RAISE EXCEPTION 'invalid' USING errcode='22023';
 END IF;
 -- Every mutation uses the same listing -> binding lock order as assignment.
 SELECT * INTO l FROM listings WHERE id=entity FOR UPDATE;
 SELECT * INTO b FROM service_listings WHERE listing_id=entity FOR SHARE;
 IF b.listing_id IS NULL OR NOT service_access(p_actor,p_admin,b.scope_id) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501'; END IF;
 PERFORM 1 FROM service_members WHERE scope_id=b.scope_id AND user_id=p_actor AND active FOR SHARE;
 SELECT * INTO sc FROM service_scopes WHERE id=b.scope_id;
 SELECT * INTO v FROM service_vendors WHERE id=b.vendor_id AND scope_id=b.scope_id FOR SHARE;
 IF p_action NOT IN('get','create','uploadRead') AND service_offer_revision(entity) IS DISTINCT FROM p->>'revision' THEN RAISE EXCEPTION 'stale' USING errcode='PT409'; END IF;
 IF p_action='save' THEN
  fields:=p->'fields';
  IF jsonb_typeof(fields)<>'object' OR fields-ARRAY['title','description','city','category','price','currency','images','place','production_details','priceOnRequest','priceNegotiable','marketplace']<>'{}'::jsonb
   OR length(trim(fields->>'title')) NOT BETWEEN 1 AND 200 OR length(coalesce(fields->>'description',''))>5000
   OR length(coalesce(fields->>'city',''))>250 OR (fields->>'price')::numeric<0 OR fields->>'currency' !~ '^[A-Z]{3}$'
   OR fields->'place'->>'place_country_code' IS DISTINCT FROM sc.country THEN RAISE EXCEPTION 'invalid' USING errcode='22023'; END IF;
  IF jsonb_typeof(fields->'images')<>'array' OR jsonb_array_length(fields->'images')>20 THEN RAISE EXCEPTION 'images' USING errcode='22023'; END IF;
  SELECT coalesce(array_agg(value),'{}') INTO images FROM jsonb_array_elements_text(fields->'images');
  FOREACH ref IN ARRAY images LOOP
   -- Existing references stay; additions must come from a committed, currently
   -- bound upload for this exact listing, not just a shared technical owner.
   IF ref IS DISTINCT FROM l.image_url AND NOT ref=ANY(coalesce(l.extra_images,'{}')) AND NOT EXISTS(SELECT 1 FROM service_offer_uploads u JOIN media_assets a ON a.storage_path=u.storage_path WHERE u.listing_id=entity AND u.scope_id=b.scope_id AND u.state='committed' AND a.reference_url=ref AND a.source_type='listing' AND a.source_id=entity::text) THEN RAISE EXCEPTION 'foreign_image' USING errcode='42501'; END IF;
  END LOOP;
  UPDATE listings SET title=trim(fields->>'title'),description=fields->>'description',city=fields->>'city',category=fields->>'category',price=(fields->>'price')::numeric,image_url=images[1],extra_images=coalesce(images[2:cardinality(images)],'{}'),
   place_country_code=fields->'place'->>'place_country_code',place_region_id=fields->'place'->>'place_region_id',place_city_id=fields->'place'->>'place_city_id',place_status=fields->'place'->>'place_status',place_city_name=fields->'place'->>'place_city_name',place_region_name=fields->'place'->>'place_region_name',
   metadata=coalesce(metadata,'{}')||CASE WHEN fields ? 'marketplace' THEN jsonb_build_object('marketplace',fields->'marketplace','rental_type',CASE fields->'marketplace'->>'mode' WHEN 'sale' THEN 'kauf' WHEN 'both' THEN 'beides' WHEN 'service' THEN 'dienstleistung' ELSE 'miete' END) ELSE '{}'::jsonb END||jsonb_build_object('price_currency',fields->>'currency','price_on_request',coalesce((fields->>'priceOnRequest')::boolean,false),'price_negotiable',coalesce((fields->>'priceNegotiable')::boolean,false),'production_details',coalesce(metadata->'production_details','{}')||coalesce(fields->'production_details','{}')),last_editor_id=p_actor WHERE id=entity;
  INSERT INTO service_audit(scope_id,actor,action,entity_id) VALUES(b.scope_id,p_actor,'offerSave',entity::text);
 ELSIF p_action='submit' THEN
  IF length(trim(coalesce(v.mandate,'')))=0 OR nullif(trim(l.title),'') IS NULL OR nullif(trim(l.city),'') IS NULL OR nullif(trim(l.category),'') IS NULL THEN RAISE EXCEPTION 'incomplete' USING errcode='22023'; END IF;
  PERFORM offer_review_transition('listing',entity,to_jsonb(l),NULL,NULL,'submit',p_actor,NULL,NULL);
  INSERT INTO service_audit(scope_id,actor,action,entity_id) VALUES(b.scope_id,p_actor,'offerSubmit',entity::text);
 ELSIF p_action IN('uploadBegin','uploadCommit') THEN
  IF l.user_id IS DISTINCT FROM service_offer_owner(l.type) THEN RAISE EXCEPTION 'transfer_required' USING errcode='22023'; END IF;
  IF p->>'path' !~ ('^'||service_offer_owner(l.type)||'/[a-f0-9]{32}\.(jpg|png|webp)$') OR p->>'hash' !~ '^[a-f0-9]{64}$' OR p->>'session' !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'invalid' USING errcode='22023'; END IF;
  IF p_action='uploadBegin' THEN
   INSERT INTO service_offer_uploads(id,listing_id,target_id,scope_id,actor,session_hash,revision,storage_path,bytes_hash)
    VALUES((p->>'uploadId')::uuid,entity,entity,b.scope_id,p_actor,p->>'session',p->>'revision',p->>'path',p->>'hash') ON CONFLICT(id) DO NOTHING;
  END IF;
  SELECT * INTO up FROM service_offer_uploads WHERE id=(p->>'uploadId')::uuid FOR UPDATE;
  IF NOT FOUND OR up.listing_id IS DISTINCT FROM entity OR up.target_id IS DISTINCT FROM entity OR up.scope_id<>b.scope_id OR up.actor<>p_actor OR up.session_hash<>p->>'session' OR up.storage_path<>p->>'path' OR up.bytes_hash<>p->>'hash' OR up.revision<>p->>'revision' THEN RAISE EXCEPTION 'stale' USING errcode='PT409'; END IF;
  IF p_action='uploadCommit' THEN
   SELECT * INTO asset FROM media_assets WHERE storage_path=up.storage_path FOR UPDATE;
   IF NOT FOUND OR asset.owner_user_id<>l.user_id OR asset.content_sha256<>up.bytes_hash OR (asset.source_type IS NOT NULL AND (asset.source_type<>'listing' OR asset.source_id<>entity::text)) THEN RAISE EXCEPTION 'foreign_image' USING errcode='42501'; END IF;
   UPDATE media_assets SET source_type='listing',source_id=entity::text WHERE storage_path=up.storage_path;
   UPDATE service_offer_uploads SET state='committed' WHERE id=up.id;
  END IF;
  RETURN jsonb_build_object('owner',l.user_id,'path',up.storage_path,'state',up.state);
 ELSIF p_action='uploadRead' THEN
  SELECT a.* INTO asset FROM media_assets a JOIN service_offer_uploads u ON u.storage_path=a.storage_path WHERE u.listing_id=entity AND u.scope_id=b.scope_id AND u.state='committed' AND a.source_type='listing' AND a.source_id=entity::text AND a.reference_url=p->>'reference';
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING errcode='42501'; END IF;
  RETURN jsonb_build_object('reference',asset.reference_url,'revision',service_offer_revision(entity));
 END IF;
 SELECT * INTO l FROM listings WHERE id=entity;
 RETURN jsonb_build_object('listing',to_jsonb(l)-ARRAY['user_id','responsible_person','submitted_by','reviewed_by','last_editor_id'], 'scope',to_jsonb(sc)-'created_by','vendor',to_jsonb(v)-'updated_by','revision',service_offer_revision(entity),'serviceOwned',l.user_id=service_offer_owner(l.type));
END $$;

-- Technical ownership transfer alone must preserve the already reviewed public
-- content. This narrowly scoped branch cannot approve or change any content.
DO $$ DECLARE d text; marker text:=' changed:=(to_jsonb(NEW)-ignored) IS DISTINCT FROM (to_jsonb(OLD)-ignored);'; BEGIN
 d:=pg_get_functiondef('public.guard_offer_moderation()'::regprocedure);
 IF position(marker in d)=0 THEN RAISE EXCEPTION 'offer_guard_dependency'; END IF;
 EXECUTE replace(d,marker,$new$
 IF TG_TABLE_NAME='listings' AND nullif(current_setting('cinegenius.service_scrub',true),'') IN(OLD.last_editor_id,OLD.submitted_by,OLD.reviewed_by)
  AND public.workspace_team_file_actor_blocked(current_setting('cinegenius.service_scrub',true))
  AND OLD.user_id=public.service_offer_owner(OLD.type) AND EXISTS(SELECT 1 FROM public.service_listings WHERE listing_id=OLD.id)
  AND (to_jsonb(NEW)-ARRAY['last_editor_id','submitted_by','reviewed_by'])=(to_jsonb(OLD)-ARRAY['last_editor_id','submitted_by','reviewed_by'])
  AND NEW.last_editor_id IS NOT DISTINCT FROM (CASE WHEN public.workspace_team_file_actor_blocked(OLD.last_editor_id) THEN 'deleted-account' ELSE OLD.last_editor_id END)
  AND NEW.submitted_by IS NOT DISTINCT FROM (CASE WHEN public.workspace_team_file_actor_blocked(OLD.submitted_by) THEN 'deleted-account' ELSE OLD.submitted_by END)
  AND NEW.reviewed_by IS NOT DISTINCT FROM (CASE WHEN public.workspace_team_file_actor_blocked(OLD.reviewed_by) THEN 'deleted-account' ELSE OLD.reviewed_by END) THEN
  RETURN NEW;
 END IF;
 IF TG_TABLE_NAME='listings' AND current_setting('cinegenius.service_transfer',true)=OLD.id::text
  AND NEW.user_id=public.service_offer_owner(NEW.type) AND EXISTS(SELECT 1 FROM public.service_listings WHERE listing_id=OLD.id)
  AND (NEW.place_country_code IS NOT DISTINCT FROM OLD.place_country_code OR (OLD.place_country_code IS NULL AND NEW.place_country_code=(SELECT s.country FROM public.service_listings b JOIN public.service_scopes s ON s.id=b.scope_id WHERE b.listing_id=OLD.id)))
  AND (to_jsonb(NEW)-ARRAY['user_id','responsible_person','place_country_code'])=(to_jsonb(OLD)-ARRAY['user_id','responsible_person','place_country_code']) THEN
  RETURN NEW;
 END IF;
$new$||marker);
END $$;
DO $$ DECLARE d text;marker text:='eligible := coalesce(l.published,false)';BEGIN
 d:=pg_get_functiondef('public._listing_freshness_context(uuid,text,boolean)'::regprocedure);
 IF position(marker in d)=0 THEN RAISE EXCEPTION 'freshness_service_dependency';END IF;
 EXECUTE replace(d,marker,'eligible := l.user_id IS DISTINCT FROM public.service_offer_owner(l.type) AND coalesce(l.published,false)');
END $$;
CREATE FUNCTION public.service_offer_transfer(p_actor text,p_id uuid,p_owner text,p_revision bigint,p_scope uuid,p_vendor uuid,p_confirmed_country text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE l listings;sc service_scopes;v service_vendors;prior text;
BEGIN
 -- Operator-only RPC, never reachable from generic client action dispatch.
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION 'forbidden' USING errcode='42501'; END IF;

 SELECT * INTO l FROM listings WHERE id=p_id FOR UPDATE;
 SELECT * INTO sc FROM service_scopes WHERE id=p_scope FOR SHARE;
 SELECT * INTO v FROM service_vendors WHERE id=p_vendor AND scope_id=p_scope FOR SHARE;
 IF l.id IS NULL OR sc.id IS NULL OR v.id IS NULL OR nullif(trim(v.mandate),'') IS NULL OR l.user_id IS DISTINCT FROM p_owner OR l.content_revision<>p_revision OR l.company_id IS NOT NULL
  OR coalesce(l.place_country_code,p_confirmed_country) IS DISTINCT FROM sc.country OR NOT ((l.type='location' AND sc.service='location') OR (l.type IN('prop','vehicle','animal') AND sc.service='market')) THEN RAISE EXCEPTION 'stale' USING errcode='PT409'; END IF;
 IF EXISTS(SELECT 1 FROM service_listings WHERE listing_id=p_id) THEN RAISE EXCEPTION 'already_managed' USING errcode='PT409'; END IF;
 INSERT INTO service_listings(listing_id,scope_id,vendor_id,updated_by) VALUES(p_id,p_scope,p_vendor,p_actor);
 prior:=current_setting('cinegenius.service_transfer',true);PERFORM set_config('cinegenius.service_transfer',p_id::text,true);
 UPDATE listings SET user_id=service_offer_owner(type),responsible_person=NULL,place_country_code=coalesce(place_country_code,p_confirmed_country) WHERE id=p_id;
 PERFORM set_config('cinegenius.service_transfer',coalesce(prior,''),true);
 INSERT INTO service_audit(scope_id,actor,action,entity_id) VALUES(p_scope,p_actor,'offerTransfer',p_id::text);
 RETURN jsonb_build_object('saved',true,'id',p_id);
END $$;

-- Do not relax the legacy-media deletion guard: old Support paths stay inventoried.
-- Only staff attribution on verified service-owned business records is anonymised.
INSERT INTO account_erasure_private.guarded_tables VALUES('public','service_offer_uploads',ARRAY['actor']) ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields;
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.service_offer_uploads FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('actor');
ALTER FUNCTION public.account_erasure_service_inventory(uuid,uuid) RENAME TO service_offer_erasure_inventory_base;
CREATE FUNCTION public.account_erasure_service_inventory(p_id uuid,p_token uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE owner text;result jsonb;
BEGIN
 PERFORM account_erasure_private.team_assert_lease(p_id,p_token);
 SELECT owner_id INTO STRICT owner FROM account_erasure_private.requests WHERE id=p_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.service_offer_uploads WHERE actor=owner AND state='pending') THEN RETURN jsonb_build_object('state','review','reason','account_data_remaining'); END IF;
 UPDATE public.service_offer_uploads SET actor='deleted-account',session_hash=repeat('0',64) WHERE actor=owner;
 PERFORM set_config('cinegenius.service_scrub',owner,true);
 UPDATE public.listings l SET last_editor_id=CASE WHEN public.workspace_team_file_actor_blocked(last_editor_id) THEN 'deleted-account' ELSE last_editor_id END,
  submitted_by=CASE WHEN public.workspace_team_file_actor_blocked(submitted_by) THEN 'deleted-account' ELSE submitted_by END,
  reviewed_by=CASE WHEN public.workspace_team_file_actor_blocked(reviewed_by) THEN 'deleted-account' ELSE reviewed_by END
  WHERE l.user_id=public.service_offer_owner(l.type) AND EXISTS(SELECT 1 FROM public.service_listings b WHERE b.listing_id=l.id) AND owner IN(last_editor_id,submitted_by,reviewed_by);
 PERFORM set_config('cinegenius.service_scrub','',true);
 UPDATE public.offer_moderation_events e SET actor_user_id='deleted-account' WHERE actor_user_id=owner AND offer_kind='listing'
  AND EXISTS(SELECT 1 FROM public.listings l JOIN public.service_listings b ON b.listing_id=l.id WHERE l.id=e.offer_id AND l.user_id=public.service_offer_owner(l.type));
 UPDATE public.listing_freshness_events e SET actor_user_id='deleted-account' WHERE actor_user_id=owner
  AND EXISTS(SELECT 1 FROM public.listings l JOIN public.service_listings b ON b.listing_id=l.id WHERE l.id=e.listing_id AND l.user_id=public.service_offer_owner(l.type));
 result:=public.service_offer_erasure_inventory_base(p_id,p_token);
 RETURN result;
END $$;
DO $$ DECLARE f text;BEGIN
 FOREACH f IN ARRAY ARRAY['service_offer_owner(text)','service_command(text,boolean,text,uuid,jsonb)','service_offer_revision(uuid)','service_offer_command(text,boolean,text,jsonb)','service_offer_transfer(text,uuid,text,bigint,uuid,uuid,text)','account_erasure_service_inventory(uuid,uuid)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.service_command_before_offers(text,boolean,text,uuid,jsonb),public.service_offer_erasure_inventory_base(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
-- Invoker wrapper needs this private helper; never an authenticated database role.
GRANT EXECUTE ON FUNCTION public.service_command_before_offers(text,boolean,text,uuid,jsonb) TO service_role;
COMMIT;

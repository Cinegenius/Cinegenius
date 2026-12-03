-- Private service operations. Existing listings, ownership, URLs and media are retained.
BEGIN;
CREATE TABLE public.service_scopes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), service text NOT NULL CHECK(service IN ('location','market')),
 country text NOT NULL CHECK(country ~ '^[A-Z]{2}$'), created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(service,country)
);
CREATE TABLE public.service_members (
 scope_id uuid NOT NULL REFERENCES public.service_scopes(id), user_id text NOT NULL,
 active boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(scope_id,user_id)
);
CREATE INDEX service_members_actor ON public.service_members(user_id,scope_id) WHERE active;
CREATE TABLE public.service_review_grants (
 user_id text NOT NULL, country text NOT NULL CHECK(country ~ '^[A-Z]{2}$'),
 kind text NOT NULL CHECK(kind IN ('company','profile','location','market')),
 can_decide boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true,
 updated_by text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,country,kind)
);
CREATE INDEX service_review_grants_actor ON public.service_review_grants(user_id,country,kind) WHERE active;
CREATE TABLE public.service_profiles (
 user_id text PRIMARY KEY, display_name text NOT NULL CHECK(length(trim(display_name)) BETWEEN 1 AND 100),
 role text NOT NULL DEFAULT '' CHECK(length(role)<=100), languages text NOT NULL DEFAULT '' CHECK(length(languages)<=150), use_photo boolean NOT NULL DEFAULT false
);
CREATE TABLE public.service_vendors (
 id uuid PRIMARY KEY, scope_id uuid NOT NULL REFERENCES public.service_scopes(id), name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 contacts jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(contacts)='array' AND jsonb_array_length(contacts)<=20 AND octet_length(contacts::text)<14000),
 notes text NOT NULL DEFAULT '' CHECK(length(notes)<=5000), mandate text NOT NULL DEFAULT '' CHECK(length(mandate)<=2000),
 revision integer NOT NULL DEFAULT 1, updated_by text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,scope_id)
);
CREATE INDEX service_vendors_scope ON public.service_vendors(scope_id,name,id);
CREATE TABLE public.service_listings (
 listing_id uuid PRIMARY KEY REFERENCES public.listings(id) ON DELETE CASCADE,
 scope_id uuid NOT NULL REFERENCES public.service_scopes(id), vendor_id uuid NOT NULL,
 updated_by text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(vendor_id,scope_id) REFERENCES public.service_vendors(id,scope_id)
);
CREATE INDEX service_listings_scope ON public.service_listings(scope_id,listing_id);
CREATE TABLE public.service_cases (
 id uuid PRIMARY KEY REFERENCES public.conversations(id) ON DELETE CASCADE,
 scope_id uuid NOT NULL REFERENCES public.service_scopes(id), listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL, listing_title text NOT NULL,
 requester_id text NOT NULL, status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','provider','offer','completed','cancelled')),
 assigned_to text, notes text NOT NULL DEFAULT '' CHECK(length(notes)<=5000), revision integer NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(scope_id,listing_id,requester_id)
);
CREATE INDEX service_cases_scope ON public.service_cases(scope_id,updated_at DESC,id);
CREATE TABLE public.service_inquiry_sends (
 actor text NOT NULL, request_key uuid NOT NULL, listing_id uuid NOT NULL, scope_id uuid NOT NULL,
 conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE, PRIMARY KEY(actor,request_key)
);
CREATE TABLE public.service_chat (
 id uuid PRIMARY KEY, channel text NOT NULL CHECK(channel IN ('team','international','admins')),
 scope_id uuid REFERENCES public.service_scopes(id), sender_id text NOT NULL, content text NOT NULL CHECK(length(trim(content)) BETWEEN 1 AND 5000),
 created_at timestamptz NOT NULL DEFAULT now(), CHECK((channel='team')=(scope_id IS NOT NULL))
);
CREATE INDEX service_chat_channel ON public.service_chat(channel,scope_id,created_at DESC,id DESC);
CREATE TABLE public.service_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scope_id uuid REFERENCES public.service_scopes(id),
 actor text NOT NULL, action text NOT NULL, entity_id text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX service_audit_scope ON public.service_audit(scope_id,created_at DESC);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['service_scopes','service_review_grants','service_members','service_profiles','service_vendors','service_listings','service_cases','service_inquiry_sends','service_chat','service_audit'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',t);
 END LOOP;
END $$;

-- Service-role-only; p_admin is derived from the current server-verified session, never a client body.
CREATE FUNCTION public.service_access(p_actor text,p_admin boolean,p_scope uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF nullif(trim(p_actor),'') IS NULL THEN RETURN false; END IF;
 IF p_scope IS NOT NULL THEN
  PERFORM 1 FROM service_scopes WHERE id=p_scope FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
 END IF;
 IF p_admin THEN RETURN true; END IF;
 PERFORM 1 FROM service_members WHERE user_id=p_actor AND active AND (p_scope IS NULL OR scope_id=p_scope) FOR SHARE;
 IF FOUND THEN RETURN true; END IF;
 IF p_scope IS NULL THEN
  PERFORM 1 FROM service_review_grants WHERE user_id=p_actor AND active FOR SHARE;
  RETURN FOUND;
 END IF;
 RETURN false;
END $$;

CREATE FUNCTION public.service_command(p_actor text,p_admin boolean,p_action text,p_scope uuid,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb; entity uuid; sc service_scopes; vendor service_vendors; binding service_listings; cs service_cases;
 offset_n int:=least(1000,greatest(0,coalesce((p->>'page')::int,0)))*50; channel_name text:=coalesce(p->>'channel','team'); old_message service_chat; previous_reply text;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR jsonb_typeof(p)<>'object' OR octet_length(p::text)>24000 THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
 IF p_action='overview' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(s) - 'created_by' - 'created_at' ORDER BY s.country,s.service),'[]') INTO result FROM service_scopes s
   WHERE p_admin OR EXISTS(SELECT 1 FROM service_members m WHERE m.scope_id=s.id AND m.user_id=p_actor AND m.active);
  RETURN jsonb_build_object('admin',p_admin,'scopes',result,'reviewCountries',coalesce((SELECT jsonb_agg(r) FROM (SELECT country,jsonb_agg(jsonb_build_object('kind',kind,'canDecide',can_decide) ORDER BY kind) rights FROM service_review_grants WHERE user_id=p_actor AND active GROUP BY country ORDER BY country) r),'[]'));
 END IF;
 IF p_action='openScope' THEN
  IF NOT p_admin THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  INSERT INTO service_scopes(service,country,created_by) VALUES(p->>'service',p->>'country',p_actor)
   ON CONFLICT(service,country) DO NOTHING RETURNING id INTO entity;
  IF entity IS NULL THEN SELECT id INTO entity FROM service_scopes WHERE service=p->>'service' AND country=p->>'country'; END IF;
 ELSIF p_action IN ('directory','profile') OR (p_action='audit' AND p_admin AND p_scope IS NULL) OR (p_action IN ('chat','postChat') AND channel_name<>'team') THEN
  IF NOT service_access(p_actor,p_admin,NULL) OR (channel_name='admins' AND p_action IN ('chat','postChat') AND NOT p_admin) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 ELSE
  IF p_scope IS NULL OR NOT service_access(p_actor,p_admin,p_scope) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  SELECT * INTO sc FROM service_scopes WHERE id=p_scope;
 END IF;
 IF p_action='directory' THEN
  SELECT coalesce(jsonb_agg(r ORDER BY r->>'display_name'),'[]') INTO result FROM (
   SELECT to_jsonb(pr)||jsonb_build_object('scopes',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'service',s.service,'country',s.country))
    FROM service_members m JOIN service_scopes s ON s.id=m.scope_id WHERE m.user_id=pr.user_id AND m.active),'[]'),
    'review_countries',(SELECT coalesce(jsonb_agg(g.country),'[]') FROM (SELECT DISTINCT country FROM service_review_grants WHERE user_id=pr.user_id AND active) g),
    'main_admin',coalesce(p->'mainAdmins','[]') ? pr.user_id) r
   FROM service_profiles pr WHERE (pr.user_id=p_actor OR coalesce(p->'mainAdmins','[]') ? pr.user_id OR EXISTS(SELECT 1 FROM service_members m WHERE m.user_id=pr.user_id AND m.active) OR EXISTS(SELECT 1 FROM service_review_grants g WHERE g.user_id=pr.user_id AND g.active))
    AND (coalesce((p->>'own')::boolean,false)=false OR pr.user_id=p_actor)
   ORDER BY pr.display_name,pr.user_id LIMIT 50 OFFSET offset_n
  ) q; RETURN result;
 ELSIF p_action='profile' THEN
  INSERT INTO service_profiles(user_id,display_name,role,languages,use_photo) VALUES(p_actor,trim(p->>'name'),coalesce(p->>'role',''),coalesce(p->>'languages',''),coalesce((p->>'usePhoto')::boolean,false))
   ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,role=excluded.role,languages=excluded.languages,use_photo=excluded.use_photo;
 ELSIF p_action='members' THEN
  IF NOT p_admin THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  SELECT coalesce(jsonb_agg(r),'[]') INTO result FROM (SELECT jsonb_build_object('user_id',m.user_id,'active',m.active,'display_name',pr.display_name) r
   FROM service_members m LEFT JOIN service_profiles pr ON pr.user_id=m.user_id WHERE m.scope_id=p_scope ORDER BY m.user_id LIMIT 50 OFFSET offset_n) q; RETURN result;
 ELSIF p_action='member' THEN
  IF NOT p_admin OR nullif(trim(p->>'userId'),'') IS NULL THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  INSERT INTO service_members(scope_id,user_id,active) VALUES(p_scope,p->>'userId',(p->>'active')::boolean)
   ON CONFLICT(scope_id,user_id) DO UPDATE SET active=excluded.active,updated_at=now();
 ELSIF p_action='vendors' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(v)),'[]') INTO result FROM (SELECT * FROM service_vendors WHERE scope_id=p_scope ORDER BY name,id LIMIT 50 OFFSET offset_n) v; RETURN result;
 ELSIF p_action='vendor' THEN
  entity:=(p->>'id')::uuid;
  IF coalesce((p->>'revision')::int,0)=0 THEN
   INSERT INTO service_vendors(id,scope_id,name,contacts,notes,mandate,updated_by)
    VALUES(entity,p_scope,trim(p->>'name'),coalesce(p->'contacts','[]'),coalesce(p->>'notes',''),coalesce(p->>'mandate',''),p_actor);
  ELSE
   UPDATE service_vendors SET name=trim(p->>'name'),contacts=p->'contacts',notes=coalesce(p->>'notes',''),mandate=coalesce(p->>'mandate',''),revision=revision+1,updated_by=p_actor,updated_at=now()
    WHERE id=entity AND scope_id=p_scope AND revision=(p->>'revision')::int;
   IF NOT FOUND THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
  END IF;
 ELSIF p_action='searchListings' THEN
  IF NOT p_admin OR length(trim(p->>'q'))<2 THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  SELECT coalesce(jsonb_agg(r),'[]') INTO result FROM (SELECT jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'type',l.type,'published',l.published,'scope_id',b.scope_id,'vendor_id',b.vendor_id) r
   FROM listings l LEFT JOIN service_listings b ON b.listing_id=l.id WHERE ((sc.service='location' AND l.type='location') OR (sc.service='market' AND l.type IN ('prop','vehicle')))
    AND position(lower(trim(p->>'q')) in lower(l.title))>0 ORDER BY l.title,l.id LIMIT 30) q; RETURN result;
 ELSIF p_action='listings' THEN
  SELECT coalesce(jsonb_agg(r),'[]') INTO result FROM (SELECT jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'type',l.type,'description',l.description,'published',l.published,'content_revision',l.content_revision,'scope_id',b.scope_id,'vendor_id',b.vendor_id) r
   FROM service_listings b JOIN listings l ON l.id=b.listing_id WHERE b.scope_id=p_scope ORDER BY l.title,l.id LIMIT 50 OFFSET offset_n) q; RETURN result;
 ELSIF p_action IN ('assign','unassign') THEN
  IF NOT p_admin OR (p->>'confirmed')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  entity:=(p->>'listingId')::uuid;
  -- Lock the listing even when no assignment row exists yet.
  PERFORM 1 FROM listings WHERE id=entity AND ((sc.service='location' AND type='location') OR (sc.service='market' AND type IN ('prop','vehicle'))) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
  SELECT * INTO binding FROM service_listings WHERE listing_id=entity FOR UPDATE;
  IF binding.scope_id IS DISTINCT FROM (p->>'expectedScope')::uuid OR binding.vendor_id IS DISTINCT FROM (p->>'expectedVendor')::uuid THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
  IF p_action='unassign' THEN
   IF binding.scope_id IS DISTINCT FROM p_scope THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
   DELETE FROM service_listings WHERE listing_id=entity;
  ELSE
   SELECT * INTO vendor FROM service_vendors WHERE id=(p->>'vendorId')::uuid AND scope_id=p_scope FOR SHARE;
   IF NOT FOUND OR nullif(trim(vendor.mandate),'') IS NULL THEN RAISE EXCEPTION USING errcode='22023',message='mandate'; END IF;
   INSERT INTO service_listings(listing_id,scope_id,vendor_id,updated_by) VALUES(entity,p_scope,vendor.id,p_actor)
    ON CONFLICT(listing_id) DO UPDATE SET scope_id=excluded.scope_id,vendor_id=excluded.vendor_id,updated_by=p_actor,updated_at=now();
  END IF;
  -- Existing conversations keep their original access scope on a transfer.
  IF binding.scope_id IS NOT NULL AND binding.scope_id<>p_scope THEN INSERT INTO service_audit(scope_id,actor,action,entity_id) VALUES(binding.scope_id,p_actor,'transferOut',entity::text); END IF;
 ELSIF p_action='editListing' THEN
  entity:=(p->>'listingId')::uuid;
  -- Same listing-before-binding order as assignment and removal.
  PERFORM 1 FROM listings l WHERE l.id=entity AND EXISTS(SELECT 1 FROM service_listings b WHERE b.listing_id=l.id AND b.scope_id=p_scope) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  PERFORM 1 FROM service_listings WHERE listing_id=entity AND scope_id=p_scope FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  IF length(trim(p->>'title')) NOT BETWEEN 1 AND 200 OR length(p->>'description')>5000 THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
  UPDATE listings SET title=trim(p->>'title'),description=p->>'description',last_editor_id=p_actor WHERE id=entity AND content_revision=(p->>'revision')::int;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
  -- Existing moderation triggers remain authoritative; this never sets published/reviewed fields.
 ELSIF p_action='cases' THEN
  SELECT coalesce(jsonb_agg(r),'[]') INTO result FROM (SELECT to_jsonb(c)-'requester_id'||jsonb_build_object('title',c.listing_title,'assigned_name',pr.display_name) r FROM service_cases c LEFT JOIN service_profiles pr ON pr.user_id=c.assigned_to
   WHERE c.scope_id=p_scope ORDER BY c.updated_at DESC,c.id LIMIT 50 OFFSET offset_n) q; RETURN result;
 ELSIF p_action IN ('case','caseMessages','reply') THEN
  entity:=(p->>'id')::uuid;
  -- Existing support sends lock conversation before their message/case activity.
  IF p_action='reply' THEN
   PERFORM 1 FROM conversations c WHERE c.id=entity AND EXISTS(SELECT 1 FROM service_cases x WHERE x.id=c.id AND x.scope_id=p_scope) FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  END IF;
  SELECT * INTO cs FROM service_cases WHERE id=entity AND scope_id=p_scope FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  IF p_action='caseMessages' THEN
   SELECT coalesce(jsonb_agg(r ORDER BY r->>'created_at',r->>'id'),'[]') INTO result FROM (
    SELECT jsonb_build_object('id',m.id,'sender_id',m.sender_id,'content',m.content,'created_at',m.created_at,'fromService',m.sender_id='cinegenius-support') r
    FROM messages m WHERE m.conversation_id=entity ORDER BY m.created_at DESC,m.id DESC LIMIT 50 OFFSET offset_n) q; RETURN result;
  ELSIF p_action='reply' THEN
   SELECT m.content INTO previous_reply FROM support_message_sends ss JOIN messages m ON m.id=ss.message_id
    WHERE ss.idempotency_key=p_actor||':'||(p->>'key');
   IF FOUND AND previous_reply IS DISTINCT FROM trim(p->>'content') THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
   SELECT to_jsonb(s) INTO result FROM send_support_message(entity,p_actor,p->>'content',p_actor||':'||(p->>'key')) s;
   RETURN result;
  ELSE
   IF p->>'status' NOT IN ('new','provider','offer','completed','cancelled') OR p->>'notes' IS NULL THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
   UPDATE service_cases SET status=p->>'status',notes=p->>'notes',assigned_to=CASE WHEN (p->>'take')::boolean THEN p_actor ELSE assigned_to END,revision=revision+1,updated_at=now()
    WHERE id=entity AND revision=(p->>'revision')::int;
   IF NOT FOUND THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
  END IF;
 ELSIF p_action IN ('chat','postChat') THEN
  IF channel_name NOT IN ('team','international','admins') OR (channel_name='team' AND p_scope IS NULL) THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
  IF p_action='chat' THEN
   SELECT coalesce(jsonb_agg(r ORDER BY r->>'created_at',r->>'id'),'[]') INTO result FROM (
    SELECT to_jsonb(c)||jsonb_build_object('display_name',pr.display_name) r FROM service_chat c LEFT JOIN service_profiles pr ON pr.user_id=c.sender_id
     WHERE c.channel=channel_name AND c.scope_id IS NOT DISTINCT FROM (CASE WHEN channel_name='team' THEN p_scope ELSE NULL END)
     ORDER BY c.created_at DESC,c.id DESC LIMIT 50 OFFSET offset_n) q; RETURN result;
  ELSE
   entity:=(p->>'key')::uuid;
   SELECT * INTO old_message FROM service_chat WHERE id=entity;
   IF FOUND THEN
    IF old_message.sender_id<>p_actor OR old_message.channel<>channel_name OR old_message.scope_id IS DISTINCT FROM (CASE WHEN channel_name='team' THEN p_scope ELSE NULL END) OR old_message.content IS DISTINCT FROM trim(p->>'content') THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
   ELSE
    INSERT INTO service_chat(id,channel,scope_id,sender_id,content) VALUES(entity,channel_name,CASE WHEN channel_name='team' THEN p_scope ELSE NULL END,p_actor,trim(p->>'content'));
   END IF;
  END IF;
 ELSIF p_action='audit' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]') INTO result FROM (SELECT actor,action,entity_id,created_at FROM service_audit WHERE scope_id=p_scope OR (p_admin AND p_scope IS NULL) ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET offset_n) r; RETURN result;
 ELSIF p_action NOT IN ('openScope') THEN
  RAISE EXCEPTION USING errcode='22023',message='invalid';
 END IF;
 INSERT INTO service_audit(scope_id,actor,action,entity_id) VALUES(CASE WHEN p_action='openScope' THEN entity WHEN p_action='profile' OR (p_action='postChat' AND channel_name<>'team') THEN NULL ELSE p_scope END,p_actor,p_action,coalesce(entity::text,p->>'userId'));
 RETURN jsonb_build_object('ok',true,'id',entity);
END $$;

-- Only public routing metadata; never join vendor contacts, notes or requester data.
CREATE FUNCTION public.service_public_routes(p_ids uuid[]) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('listing_id',a.listing_id,'scope_id',s.id,'service',s.service,'country',s.country)),'[]')
 FROM service_listings a JOIN service_scopes s ON s.id=a.scope_id WHERE a.listing_id=ANY(p_ids);
$$;
CREATE FUNCTION public.service_conversation_labels(p_ids uuid[]) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'service',s.service,'country',s.country)),'[]')
 FROM service_cases c JOIN service_scopes s ON s.id=c.scope_id WHERE c.id=ANY(p_ids);
$$;

CREATE FUNCTION public.service_inquire(p_actor text,p_listing uuid,p_scope uuid,p_content text,p_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE b service_listings; s service_scopes; c uuid; mid uuid; old service_inquiry_sends; previous text; title_text text; listing_type text;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR p_actor='cinegenius-support' OR length(trim(p_content)) NOT BETWEEN 1 AND 5000 OR p_key IS NULL THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('service-inquiry:'||p_actor,0)) THEN RAISE EXCEPTION USING errcode='PT409',message='busy'; END IF;
 SELECT * INTO old FROM service_inquiry_sends WHERE actor=p_actor AND request_key=p_key;
 IF FOUND THEN
  SELECT content INTO previous FROM messages WHERE id=old.message_id;
  IF old.listing_id<>p_listing OR old.scope_id<>p_scope OR previous IS DISTINCT FROM trim(p_content) THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
  RETURN jsonb_build_object('conversationId',old.conversation_id,'messageId',old.message_id,'created',false);
 END IF;
 -- Match current assignment under lock. Never trust a client-selected recipient/country.
 SELECT title,type INTO title_text,listing_type FROM listings WHERE id=p_listing AND published FOR SHARE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM privacy_visible_listings WHERE id=p_listing) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 SELECT * INTO b FROM service_listings WHERE listing_id=p_listing AND scope_id=p_scope FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING errcode='PT409',message='stale'; END IF;
 SELECT * INTO s FROM service_scopes WHERE id=p_scope;
 SELECT id INTO c FROM service_cases WHERE scope_id=p_scope AND listing_id=p_listing AND requester_id=p_actor;
 IF c IS NULL THEN
  c:=gen_random_uuid();
  INSERT INTO conversations(id,sender_id,receiver_id,kind,created_by,support_user_id,support_target_type,support_target_id,support_target_label,support_edit_url,support_idempotency_key,listing_id,listing_title,listing_type)
   VALUES(c,'cinegenius-support',p_actor,'support',p_actor,p_actor,CASE WHEN s.service='location' THEN 'location' ELSE 'marketplace' END,
    p_listing::text,title_text,'/services','service:'||c::text,p_listing,title_text,listing_type);
  INSERT INTO conversation_members(conversation_id,user_id,role,joined_at) VALUES(c,'cinegenius-support','admin',now()),(c,p_actor,'member',now());
  INSERT INTO service_cases(id,scope_id,listing_id,listing_title,requester_id) VALUES(c,p_scope,p_listing,title_text,p_actor);
 END IF;
 PERFORM 1 FROM conversations WHERE id=c FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM conversation_members WHERE conversation_id=c AND user_id=p_actor AND left_at IS NULL) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 INSERT INTO messages(conversation_id,sender_id,content) VALUES(c,p_actor,trim(p_content)) RETURNING id INTO mid;
 INSERT INTO service_inquiry_sends VALUES(p_actor,p_key,p_listing,p_scope,c,mid);
 UPDATE conversations SET updated_at=now() WHERE id=c;
 RETURN jsonb_build_object('conversationId',c,'messageId',mid,'created',true);
END $$;
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['service_access(text,boolean,uuid)','service_command(text,boolean,text,uuid,jsonb)','service_public_routes(uuid[])','service_conversation_labels(uuid[])','service_inquire(text,uuid,uuid,text,uuid)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon,authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role';
 END LOOP;
END $$;
CREATE FUNCTION public.service_case_activity() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE service_cases SET updated_at=now(),revision=revision+1,status=CASE WHEN NEW.sender_id='cinegenius-support' THEN status ELSE 'new' END WHERE id=NEW.conversation_id;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.service_case_activity() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.service_case_activity() TO service_role;
CREATE TRIGGER service_case_message_activity AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.service_case_activity();
-- Account-private recovery shares the existing versioned writer, but access is
-- rechecked under the same scope lock. Revoked staff cannot read old recovery copies.
CREATE FUNCTION public.service_draft(p_actor text,p_admin boolean,p_key text,p_write boolean,p_revision bigint DEFAULT 0,p_data jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE parts text[]:=string_to_array(p_key,':'); sc uuid; target uuid; result jsonb;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR cardinality(parts)<>4 OR parts[1]<>'service' OR length(p_key)>100 THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
 sc:=CASE WHEN parts[2]='global' THEN NULL ELSE parts[2]::uuid END;
 IF parts[3]='inquiry' THEN
  target:=parts[4]::uuid;
  PERFORM 1 FROM listings WHERE id=target AND published FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  PERFORM 1 FROM service_listings WHERE scope_id=sc AND listing_id=target FOR SHARE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM privacy_visible_listings WHERE id=target) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 ELSE
  IF NOT service_access(p_actor,p_admin,sc) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  IF parts[3]='profile' AND parts[2]='global' AND parts[4]='own' THEN NULL;
  ELSIF parts[3]='chat' THEN
   IF (parts[4]='team' AND sc IS NOT NULL) OR (parts[4]='international' AND sc IS NULL) OR (parts[4]='admins' AND sc IS NULL AND p_admin) THEN NULL;
   ELSE RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  ELSIF parts[3]='vendor' AND sc IS NOT NULL THEN
   IF parts[4]<>'new' THEN
    target:=parts[4]::uuid;
    PERFORM 1 FROM service_vendors WHERE id=target AND scope_id=sc FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
   END IF;
  ELSIF parts[3] IN ('listing','case','reply') AND sc IS NOT NULL THEN
   target:=parts[4]::uuid;
   IF parts[3]='listing' THEN PERFORM 1 FROM service_listings WHERE listing_id=target AND scope_id=sc FOR SHARE;
   ELSE PERFORM 1 FROM service_cases WHERE id=target AND scope_id=sc FOR SHARE; END IF;
   IF NOT FOUND THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
  ELSE RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
 END IF;
 IF p_write THEN
  IF p_revision<0 OR (p_data IS NOT NULL AND (jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>250000)) THEN RAISE EXCEPTION USING errcode='22023',message='invalid'; END IF;
  SELECT jsonb_build_object('revision',r.revision,'data',r.draft_data) INTO result FROM save_private_form_draft(p_actor,p_key,p_revision,p_data) r;
 ELSE
  SELECT jsonb_build_object('revision',revision,'data',draft_data) INTO result FROM private_form_drafts WHERE user_id=p_actor AND form_key=p_key;
 END IF;
 RETURN coalesce(result,jsonb_build_object('revision',0,'data',NULL));
END $$;
REVOKE ALL ON FUNCTION public.service_draft(text,boolean,text,boolean,bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.service_draft(text,boolean,text,boolean,bigint,jsonb) TO service_role;
CREATE FUNCTION public.service_attachment(p_actor text,p_admin boolean,p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE file jsonb; sc uuid;
BEGIN
 SELECT jsonb_build_object('storage_path',a.storage_path,'mime_type',a.mime_type,'filename',a.filename),c.scope_id INTO file,sc
 FROM message_attachments a JOIN messages m ON m.id=a.message_id JOIN service_cases c ON c.id=m.conversation_id WHERE a.id=p_id FOR SHARE OF a,m,c;
 IF file IS NULL OR NOT service_access(p_actor,p_admin,sc) THEN RAISE EXCEPTION USING errcode='42501',message='forbidden'; END IF;
 RETURN file;
END $$;
REVOKE ALL ON FUNCTION public.service_attachment(text,boolean,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.service_attachment(text,boolean,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;

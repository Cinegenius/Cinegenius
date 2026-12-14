-- Opt-in per photo. Existing galleries and bytes are unchanged.
CREATE TABLE public.location_photo_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
 requester_id text NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 controller_id text NOT NULL,
 request_key uuid NOT NULL,
 context text NOT NULL CHECK(length(context) BETWEEN 10 AND 1500),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected','revoked')),
 photo_revision bigint NOT NULL,
 requested_refs text[] NOT NULL,
 granted_refs text[] NOT NULL DEFAULT '{}',
 revision bigint NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(listing_id,requester_id), UNIQUE(requester_id,request_key)
);
ALTER TABLE public.location_photo_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.location_photo_requests FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.location_photo_requests TO service_role;
CREATE INDEX location_photo_requests_pending ON public.location_photo_requests(listing_id,status);
INSERT INTO account_erasure_private.guarded_tables VALUES('public','location_photo_requests',ARRAY['requester_id','controller_id']);
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.location_photo_requests FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('requester_id','controller_id');

CREATE FUNCTION public.location_photo_controller(p_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT CASE WHEN l.company_id IS NULL THEN l.user_id ELSE c.owner_user_id END FROM listings l LEFT JOIN companies c ON c.id=l.company_id WHERE l.id=p_id AND l.type='location'
$$;
CREATE FUNCTION public.location_photo_editor(p_id uuid,p_actor text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT nullif(p_actor,'') IS NOT NULL AND NOT public.workspace_team_file_actor_blocked(p_actor) AND EXISTS(SELECT 1 FROM listings l WHERE l.id=p_id AND l.type='location' AND ((l.company_id IS NULL AND l.user_id=p_actor) OR public.media_company_editor(l.company_id::text,p_actor)))
$$;
CREATE FUNCTION public.location_photo_allowed(p_id uuid,p_ref text,p_actor text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT public.location_photo_editor(p_id,p_actor) OR (
 nullif(p_actor,'') IS NOT NULL AND NOT public.workspace_team_file_actor_blocked(p_actor)
 AND EXISTS(SELECT 1 FROM privacy_visible_listings l JOIN location_photo_requests r ON r.listing_id=l.id
 WHERE l.id=p_id AND r.requester_id=p_actor AND r.status='approved'
 AND r.controller_id=public.location_photo_controller(l.id)
 AND NOT public.workspace_team_file_actor_blocked(r.controller_id)
 AND r.photo_revision=coalesce((l.metadata->>'private_photos_revision')::bigint,0)
 AND p_ref=ANY(r.granted_refs)
 AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.blocker_id=r.controller_id AND b.blocked_id=p_actor) OR (b.blocked_id=r.controller_id AND b.blocker_id=p_actor))))
$$;

-- Keep the source binding immutable, and never present legacy public URLs as private.
CREATE FUNCTION public.guard_location_photo_choices() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE refs text[]; ref text; a media_assets; previous jsonb; v bigint:=0;
BEGIN
 IF TG_OP='UPDATE' THEN previous:=coalesce(OLD.metadata->'private_photos','[]');v:=coalesce((OLD.metadata->>'private_photos_revision')::bigint,0);END IF;
 IF NEW.type<>'location' THEN
  IF NEW.metadata ? 'private_photos' OR NEW.metadata ? 'private_photos_revision' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='location_photos_invalid';END IF;RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND coalesce(OLD.metadata,'{}') ? 'private_photos' AND NOT coalesce(NEW.metadata,'{}') ? 'private_photos' THEN NEW.metadata:=coalesce(NEW.metadata,'{}')||jsonb_build_object('private_photos',previous);END IF;
 IF NOT coalesce(NEW.metadata,'{}') ? 'private_photos' THEN
  IF coalesce(NEW.metadata,'{}') ? 'private_photos_revision' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='location_photos_invalid';END IF;
  RETURN NEW;
 END IF;
 IF jsonb_typeof(NEW.metadata->'private_photos')<>'array' OR jsonb_array_length(NEW.metadata->'private_photos')>30 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='location_photos_invalid';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.metadata->'private_photos') x WHERE jsonb_typeof(x)<>'string') THEN RAISE SQLSTATE 'PT400' USING MESSAGE='location_photos_invalid';END IF;
 SELECT coalesce(array_agg(DISTINCT x ORDER BY x),'{}') INTO refs FROM jsonb_array_elements_text(NEW.metadata->'private_photos') x;
 FOREACH ref IN ARRAY refs LOOP
  IF ref=NEW.image_url OR NOT ref=ANY(coalesce(NEW.extra_images,'{}')) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='location_photos_invalid';END IF;
  SELECT * INTO a FROM media_assets WHERE reference_url=ref;
  IF NOT FOUND OR a.legacy_reference IS NOT NULL OR NOT ((a.source_type='listing' AND a.source_id=NEW.id::text) OR (a.source_type IS NULL AND (a.owner_user_id=NEW.user_id OR public.media_company_editor(NEW.company_id::text,a.owner_user_id)))) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='location_photos_reupload';END IF;
 END LOOP;
 NEW.metadata:=coalesce(NEW.metadata,'{}')||jsonb_build_object('private_photos',to_jsonb(refs),'private_photos_revision',CASE WHEN coalesce(previous,'[]')=to_jsonb(refs) THEN v ELSE v+1 END);
 RETURN NEW;
END $$;
CREATE TRIGGER a_location_photo_choices BEFORE INSERT OR UPDATE ON public.listings FOR EACH ROW EXECUTE FUNCTION public.guard_location_photo_choices();

-- Add only an early denial; preserve the entire current reader and its other rights.
DO $$ DECLARE d text; needle text:=' if a.source_type is null then'; addition text:=$guard$
 if a.source_type='listing' and exists(select 1 from listings l where l.id::text=a.source_id and l.type='location' and coalesce(l.metadata->'private_photos','[]'::jsonb) ? a.reference_url)
 and not public.location_photo_allowed(a.source_id::uuid,a.reference_url,p_viewer) then return;end if;
$guard$;BEGIN
 d:=pg_get_functiondef('public.readable_media_asset(text,text)'::regprocedure);
 IF position(needle in d)=0 OR position('location_photo_allowed' in d)>0 THEN RAISE EXCEPTION 'location_photo_reader_dependency';END IF;
 EXECUTE replace(d,needle,addition||needle);
END $$;

CREATE FUNCTION public.location_photo_state(p_id uuid,p_actor text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE l listings; editor boolean; controller text; photos jsonb; requests jsonb; v_revision bigint;
BEGIN
 SELECT * INTO l FROM listings WHERE id=p_id AND type='location';IF NOT FOUND THEN RETURN NULL;END IF;
 editor:=public.location_photo_editor(p_id,p_actor);controller:=public.location_photo_controller(p_id);
 IF NOT editor AND (NOT EXISTS(SELECT 1 FROM privacy_visible_listings WHERE id=p_id) OR public.workspace_team_file_actor_blocked(controller) OR (p_actor IS NOT NULL AND (public.workspace_team_file_actor_blocked(p_actor) OR EXISTS(SELECT 1 FROM blocks b WHERE (b.blocker_id=controller AND b.blocked_id=p_actor) OR (b.blocked_id=controller AND b.blocker_id=p_actor))))) THEN RETURN NULL;END IF;
 v_revision:=coalesce((l.metadata->>'private_photos_revision')::bigint,0);
 SELECT coalesce(jsonb_agg(jsonb_build_object('reference',CASE WHEN locked THEN '/api/locations/'||p_id||'/photos/preview?photo='||n ELSE ref END,'locked',locked) ORDER BY n),'[]') INTO photos FROM (
 SELECT ref,n,coalesce(l.metadata->'private_photos','[]') ? ref AND NOT public.location_photo_allowed(p_id,ref,p_actor) AS locked
 FROM unnest(array_prepend(l.image_url,coalesce(l.extra_images,'{}'))) WITH ORDINALITY AS x(ref,n) WHERE nullif(ref,'') IS NOT NULL) q;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',CASE WHEN editor THEN p.display_name ELSE NULL END,'context',r.context,'status',CASE WHEN r.photo_revision<>v_revision OR r.controller_id<>controller THEN 'expired' ELSE r.status END,'revision',r.revision,'createdAt',r.created_at) ORDER BY r.created_at DESC),'[]') INTO requests
 FROM location_photo_requests r JOIN profiles p ON p.user_id=r.requester_id WHERE r.listing_id=p_id AND (editor OR r.requester_id=p_actor);
 RETURN jsonb_build_object('photos',photos,'editor',editor,'requests',requests,'hasPrivate',jsonb_array_length(coalesce(l.metadata->'private_photos','[]'))>0);
END $$;

CREATE FUNCTION public.location_photo_preview(p_id uuid,p_photo int,p_actor text DEFAULT NULL) RETURNS TABLE(storage_path text,mime_type text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT a.storage_path,a.mime_type FROM listings l JOIN media_assets a ON a.reference_url=(array_prepend(l.image_url,coalesce(l.extra_images,'{}')))[p_photo]
 WHERE l.id=p_id AND l.type='location' AND a.source_type='listing' AND a.source_id=l.id::text
 AND coalesce(l.metadata->'private_photos','[]') ? a.reference_url
 AND public.location_photo_state(p_id,p_actor) IS NOT NULL
$$;

CREATE FUNCTION public.location_photo_action(p_id uuid,p_actor text,p_action text,p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp SET lock_timeout='1500ms' AS $$
DECLARE l listings; r location_photo_requests; controller text; rev bigint; refs text[]; target text; k text; changed boolean:=false;
BEGIN
 IF nullif(p_actor,'') IS NULL OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE SQLSTATE 'PT404' USING MESSAGE='unavailable';END IF;
 SELECT * INTO l FROM listings WHERE id=p_id AND type='location' FOR UPDATE;
 IF NOT FOUND OR public.location_photo_state(p_id,p_actor) IS NULL THEN RAISE SQLSTATE 'PT404' USING MESSAGE='unavailable';END IF;
 controller:=public.location_photo_controller(p_id);rev:=coalesce((l.metadata->>'private_photos_revision')::bigint,0);
 SELECT coalesce(array_agg(x),'{}') INTO refs FROM jsonb_array_elements_text(coalesce(l.metadata->'private_photos','[]')) x;
 IF cardinality(refs)=0 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='conflict';END IF;
 IF p_action='request' THEN
  IF public.location_photo_editor(p_id,p_actor) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid';END IF;
  IF NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=p_actor AND nullif(trim(display_name),'') IS NOT NULL) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='profileRequired';END IF;
  IF jsonb_typeof(p->'context')<>'string' OR length(trim(p->>'context')) NOT BETWEEN 10 AND 1500 OR p->>'key' IS NULL THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid';END IF;
  SELECT * INTO r FROM location_photo_requests WHERE listing_id=p_id AND requester_id=p_actor FOR UPDATE;
  IF FOUND AND r.request_key=(p->>'key')::uuid THEN
   IF r.context<>trim(p->>'context') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='conflict';END IF;
   RETURN public.location_photo_state(p_id,p_actor);
  END IF;
  IF r.id IS NOT NULL AND r.photo_revision=rev AND r.controller_id=controller AND r.status IN('pending','approved') THEN RETURN public.location_photo_state(p_id,p_actor);END IF;
  IF r.id IS NOT NULL AND r.photo_revision=rev AND r.status IN('rejected','revoked') AND r.updated_at>now()-interval '1 day' THEN RAISE SQLSTATE 'PT429' USING MESSAGE='tryLater';END IF;
  INSERT INTO location_photo_requests(listing_id,requester_id,controller_id,request_key,context,photo_revision,requested_refs)
  VALUES(p_id,p_actor,controller,(p->>'key')::uuid,trim(p->>'context'),rev,refs)
  ON CONFLICT(listing_id,requester_id) DO UPDATE SET controller_id=excluded.controller_id,request_key=excluded.request_key,context=excluded.context,photo_revision=excluded.photo_revision,requested_refs=excluded.requested_refs,granted_refs='{}',status='pending',revision=location_photo_requests.revision+1,created_at=now(),updated_at=now();
  target:=controller;k:='requestNotice';changed:=true;
 ELSIF p_action IN('approve','reject','revoke') THEN
  IF NOT public.location_photo_editor(p_id,p_actor) THEN RAISE SQLSTATE 'PT404' USING MESSAGE='unavailable';END IF;
  SELECT * INTO r FROM location_photo_requests WHERE id=(p->>'id')::uuid AND listing_id=p_id FOR UPDATE;
  IF NOT FOUND OR r.revision<>coalesce((p->>'revision')::bigint,-1) OR r.photo_revision<>rev OR r.controller_id<>controller THEN RAISE SQLSTATE 'PT409' USING MESSAGE='conflict';END IF;
  IF (p_action IN('approve','reject') AND r.status<>'pending') OR (p_action='revoke' AND r.status<>'approved') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='conflict';END IF;
  UPDATE location_photo_requests SET status=CASE p_action WHEN 'approve' THEN 'approved' WHEN 'reject' THEN 'rejected' ELSE 'revoked' END,
  granted_refs=CASE WHEN p_action='approve' THEN r.requested_refs ELSE '{}' END,revision=revision+1,updated_at=now() WHERE id=r.id;
  target:=r.requester_id;k:=CASE p_action WHEN 'approve' THEN 'approvedNotice' WHEN 'reject' THEN 'rejectedNotice' ELSE 'revokedNotice' END;changed:=true;
 ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='invalid';END IF;
 IF changed THEN
  INSERT INTO notifications(user_id,type,title,body,href,localization) VALUES(target,'location_photos',p->'notice'->>'title',l.title,'/locations/'||p_id||'#photo-access',p->'notice'->'localization');
 END IF;
 RETURN public.location_photo_state(p_id,p_actor);
END $$;
REVOKE ALL ON FUNCTION public.location_photo_controller(uuid),public.location_photo_editor(uuid,text),public.location_photo_allowed(uuid,text,text),public.guard_location_photo_choices(),public.location_photo_state(uuid,text),public.location_photo_preview(uuid,int,text),public.location_photo_action(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.location_photo_controller(uuid),public.location_photo_editor(uuid,text),public.location_photo_allowed(uuid,text,text),public.guard_location_photo_choices(),public.location_photo_state(uuid,text),public.location_photo_preview(uuid,int,text),public.location_photo_action(uuid,text,text,jsonb) TO service_role;

-- Personal request text and withdrawn grants must not survive either account's cleanup.
DO $$ DECLARE d text; needle text:=' -- Keep peers'' conversations, including their attachments. No message cascade.';
BEGIN
 d:=pg_get_functiondef('account_erasure_private.personal_cleanup(uuid,uuid)'::regprocedure);
 IF (length(d)-length(replace(d,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION 'location_photo_cleanup_dependency';END IF;
 EXECUTE replace(d,needle,' DELETE FROM public.location_photo_requests WHERE requester_id=owner OR controller_id=owner;'||E'\n'||needle);
END $$;

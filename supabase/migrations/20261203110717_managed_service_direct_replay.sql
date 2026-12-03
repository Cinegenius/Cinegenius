-- Preserve acknowledged sends while routing every new managed request atomically.
BEGIN;
CREATE FUNCTION public.service_check_direct_listing(p_listing uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_listing IS NULL THEN RETURN; END IF;
 -- Assignment takes the same listing lock before changing its binding.
 PERFORM 1 FROM listings WHERE id=p_listing FOR SHARE;
 IF EXISTS(SELECT 1 FROM service_listings WHERE listing_id=p_listing) THEN
  RAISE EXCEPTION USING errcode='PT409',message='service_inquiry_required';
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.service_check_direct_listing(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.service_check_direct_listing(uuid) TO service_role;

-- Keep the installed messaging definitions, including later Team-channel checks.
-- Require one exact insertion point after the existing actor/payload-bound replay.
DO $$ DECLARE definition text; marker text; updated text; signature text; BEGIN
 signature:='public.start_direct_conversation(text,text,text,text,uuid,text,text)';
 definition:=pg_get_functiondef(signature::regprocedure);
 marker:='IF replay IS NOT NULL THEN RETURN replay; END IF;';
 IF (length(definition)-length(replace(definition,marker,'')))/length(marker)<>1 OR position('service_check_direct_listing' in definition)>0 THEN
  RAISE EXCEPTION 'Unexpected direct-message definition; inspect before migration';
 END IF;
 updated:=replace(definition,marker,marker||E'\n  PERFORM public.service_check_direct_listing(p_listing_id);');
 EXECUTE updated;
 signature:='public.send_message_with_attachments(text,text,text,uuid[],uuid,text,uuid,text,text)';
 definition:=pg_get_functiondef(signature::regprocedure);
 marker:=' -- Lock unbound uploads before sending. No client URL, filename or MIME grants access.';
 IF (length(definition)-length(replace(definition,marker,'')))/length(marker)<>1 OR position('service_check_direct_listing' in definition)>0 THEN
  RAISE EXCEPTION 'Unexpected attachment-message definition; inspect before migration';
 END IF;
 updated:=replace(definition,marker,E' IF p_conversation IS NULL THEN PERFORM public.service_check_direct_listing(p_listing_id); END IF;\n'||marker);
 EXECUTE updated;
END $$;

CREATE FUNCTION public.service_booking_route() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.listing_id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
  PERFORM public.service_check_direct_listing(NEW.listing_id::uuid);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.service_booking_route() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.service_booking_route() TO service_role;
CREATE TRIGGER service_booking_route BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.service_booking_route();
NOTIFY pgrst,'reload schema';
COMMIT;

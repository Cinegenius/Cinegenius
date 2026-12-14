-- The shared trigger also runs for company_equipment, whose rows do not have
-- user_id, type or place_country_code. A boolean AND is not a PL/pgSQL branch:
-- PostgreSQL still resolves those record fields when it prepares the expression.
-- Retain every existing service-transfer/scrub predicate, inside a table branch.
BEGIN;
DO $migration$
DECLARE d text; previous text;
BEGIN
 d:=pg_get_functiondef('public.guard_offer_moderation()'::regprocedure);
 IF position('company_equipment_has_no_listing_fields' in d)>0 THEN RETURN; END IF;
 previous:=$previous$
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
$previous$;
 IF length(d)-length(replace(d,previous,''))<>length(previous) THEN
  RAISE EXCEPTION 'offer_guard_table_dependency';
 END IF;
 EXECUTE replace(d,previous,$replacement$
 -- company_equipment_has_no_listing_fields: branch before parsing OLD/NEW fields.
 IF TG_TABLE_NAME='listings' THEN
 IF nullif(current_setting('cinegenius.service_scrub',true),'') IN(OLD.last_editor_id,OLD.submitted_by,OLD.reviewed_by)
  AND public.workspace_team_file_actor_blocked(current_setting('cinegenius.service_scrub',true))
  AND OLD.user_id=public.service_offer_owner(OLD.type) AND EXISTS(SELECT 1 FROM public.service_listings WHERE listing_id=OLD.id)
  AND (to_jsonb(NEW)-ARRAY['last_editor_id','submitted_by','reviewed_by'])=(to_jsonb(OLD)-ARRAY['last_editor_id','submitted_by','reviewed_by'])
  AND NEW.last_editor_id IS NOT DISTINCT FROM (CASE WHEN public.workspace_team_file_actor_blocked(OLD.last_editor_id) THEN 'deleted-account' ELSE OLD.last_editor_id END)
  AND NEW.submitted_by IS NOT DISTINCT FROM (CASE WHEN public.workspace_team_file_actor_blocked(OLD.submitted_by) THEN 'deleted-account' ELSE OLD.submitted_by END)
  AND NEW.reviewed_by IS NOT DISTINCT FROM (CASE WHEN public.workspace_team_file_actor_blocked(OLD.reviewed_by) THEN 'deleted-account' ELSE OLD.reviewed_by END) THEN
  RETURN NEW;
 END IF;
 IF current_setting('cinegenius.service_transfer',true)=OLD.id::text
  AND NEW.user_id=public.service_offer_owner(NEW.type) AND EXISTS(SELECT 1 FROM public.service_listings WHERE listing_id=OLD.id)
  AND (NEW.place_country_code IS NOT DISTINCT FROM OLD.place_country_code OR (OLD.place_country_code IS NULL AND NEW.place_country_code=(SELECT s.country FROM public.service_listings b JOIN public.service_scopes s ON s.id=b.scope_id WHERE b.listing_id=OLD.id)))
  AND (to_jsonb(NEW)-ARRAY['user_id','responsible_person','place_country_code'])=(to_jsonb(OLD)-ARRAY['user_id','responsible_person','place_country_code']) THEN
  RETURN NEW;
 END IF;
 END IF;
$replacement$);
END $migration$;
COMMIT;

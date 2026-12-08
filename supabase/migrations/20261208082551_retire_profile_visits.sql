-- Retire only personal profile visits. Keep table identities for account-erasure
-- rules and old deployments; no likes, analytics, messages or profiles are removed.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- A trigger also protects against old deployed clients and service-role writers.
-- RETURN NULL makes their obsolete insert harmless instead of breaking a page.
CREATE OR REPLACE FUNCTION public.discard_retired_profile_visit()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.discard_retired_profile_visit() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['profile_views','profile_view_daily'] LOOP
    IF to_regclass('public.' || target) IS NULL THEN
      RAISE EXCEPTION 'Required profile-visit table is missing: %', target;
    END IF;
    EXECUTE format('LOCK TABLE public.%I IN SHARE ROW EXCLUSIVE MODE', target);
    EXECUTE format('DROP TRIGGER IF EXISTS discard_retired_profile_visit ON public.%I', target);
    EXECUTE format('CREATE TRIGGER discard_retired_profile_visit BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.discard_retired_profile_visit()', target);
    EXECUTE format('ALTER TABLE public.%I ENABLE ALWAYS TRIGGER discard_retired_profile_visit', target);
    EXECUTE format('DELETE FROM public.%I', target);
  END LOOP;
END;
$$;
COMMIT;

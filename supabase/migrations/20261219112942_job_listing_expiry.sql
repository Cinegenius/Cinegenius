-- Expiry is independent of shoot dates and moderation. No existing row is
-- rewritten, deleted, assigned a guessed date or automatically republished.
BEGIN;
CREATE FUNCTION public.job_expiry_valid(p_expiry jsonb) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE d date;
BEGIN
 IF jsonb_typeof(p_expiry) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF (p_expiry-ARRAY['date','timeZone'])<>'{}'::jsonb
  OR jsonb_typeof(p_expiry->'date') IS DISTINCT FROM 'string'
  OR jsonb_typeof(p_expiry->'timeZone') IS DISTINCT FROM 'string'
  OR (p_expiry->>'date') !~ '^\d{4}-\d{2}-\d{2}$'
  OR (p_expiry->>'date') NOT BETWEEN '2000-01-01' AND '9998-12-31'
  OR length(p_expiry->>'timeZone')>100
  OR (p_expiry->>'timeZone') !~ '^(UTC|[A-Za-z_]+/[A-Za-z0-9_+/-]+)$'
  OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_expiry->>'timeZone') THEN RETURN false; END IF;
 BEGIN d:=(p_expiry->>'date')::date; EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RETURN false; END;
 RETURN to_char(d,'YYYY-MM-DD')=p_expiry->>'date';
END $$;

CREATE FUNCTION public.job_expiry_open(p_metadata jsonb,p_at timestamptz DEFAULT now()) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE expiry jsonb:=p_metadata->'job_expiry';
BEGIN
 IF NOT coalesce(p_metadata ? 'job_expiry',false) THEN RETURN true; END IF;
 IF NOT public.job_expiry_valid(expiry) THEN RETURN false; END IF;
 RETURN (p_at AT TIME ZONE (expiry->>'timeZone'))::date <= (expiry->>'date')::date;
END $$;
REVOKE ALL ON FUNCTION public.job_expiry_valid(jsonb),public.job_expiry_open(jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.job_expiry_valid(jsonb),public.job_expiry_open(jsonb,timestamptz) TO service_role;

-- Append the predicate to the current view instead of replacing privacy rules.
-- Keep its identity, columns, grants and security_invoker option for dependents.
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_viewdef('public.privacy_visible_listings'::regclass,true) INTO definition;
 IF position('job_expiry_open' in definition)>0 OR position('published' in definition)=0
  OR position('ghost_mode' in definition)=0 THEN RAISE EXCEPTION 'job_expiry_view_dependency'; END IF;
 definition:=regexp_replace(definition,';\s*$','');
 EXECUTE 'CREATE OR REPLACE VIEW public.privacy_visible_listings WITH (security_invoker=true) AS SELECT visible.* FROM ('||definition||') visible WHERE visible.type IS DISTINCT FROM ''job'' OR public.job_expiry_open(visible.metadata)';
END $$;

CREATE FUNCTION public.guard_job_expiry() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE changed boolean; needs_date boolean; explicit_expiry boolean;
BEGIN
 IF NEW.type IS DISTINCT FROM 'job' THEN RETURN NEW; END IF;
 explicit_expiry:=coalesce(NEW.metadata ? 'job_expiry',false);
 IF explicit_expiry AND NOT public.job_expiry_valid(NEW.metadata->'job_expiry') THEN
  RAISE EXCEPTION 'job_expiry_invalid' USING errcode='22023';
 END IF;
 IF TG_OP='INSERT' THEN
  needs_date:=NEW.moderation_status<>'draft';
 ELSE
  -- Never let an old client turn a dated job back into an unlimited legacy job.
  IF coalesce(OLD.metadata ? 'job_expiry',false) AND NOT explicit_expiry THEN
   RAISE EXCEPTION 'job_expiry_required' USING errcode='22023';
  END IF;
  changed:=NEW.content_revision IS DISTINCT FROM OLD.content_revision;
  needs_date:=(changed AND (NEW.published OR NEW.moderation_status='pending'))
   OR (NEW.moderation_status='pending' AND OLD.moderation_status IS DISTINCT FROM 'pending')
   OR (NEW.published AND NOT OLD.published)
   OR (NEW.moderation_status='approved' AND OLD.moderation_status IS DISTINCT FROM 'approved');
 END IF;
 IF needs_date AND NOT explicit_expiry THEN RAISE EXCEPTION 'job_expiry_required' USING errcode='22023'; END IF;
 IF needs_date AND NOT public.job_expiry_open(NEW.metadata) THEN RAISE EXCEPTION 'job_expiry_past' USING errcode='22023'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_job_expiry() FROM PUBLIC,anon,authenticated;
-- Runs after the existing moderation trigger so renewal retains review policy.
CREATE TRIGGER zz_job_expiry_guard BEFORE INSERT OR UPDATE ON public.listings
 FOR EACH ROW EXECUTE FUNCTION public.guard_job_expiry();

-- Explicitly dated jobs use their chosen expiry, not the independent 90-day
-- confirmation/reminder cycle. Keep that cycle unchanged for legacy undated jobs
-- and every other type, including all delivery/ownership and service protections.
DO $$ DECLARE definition text; marker text; replacement text; BEGIN
 definition:=pg_get_functiondef('public._listing_freshness_context(uuid,text,boolean)'::regprocedure);
 marker:='eligible := ';
 IF array_length(string_to_array(definition,marker),1)<>2 THEN RAISE EXCEPTION 'job_expiry_freshness_dependency'; END IF;
 definition:=replace(definition,marker,marker||'NOT (l.type=''job'' AND coalesce(l.metadata ? ''job_expiry'',false)) AND ');
 marker:='''published'',l.published';
 IF array_length(string_to_array(definition,marker),1)<>2 THEN RAISE EXCEPTION 'job_expiry_freshness_projection_dependency'; END IF;
 EXECUTE replace(definition,marker,marker||',''job_expiry'',CASE WHEN l.type=''job'' THEN l.metadata->''job_expiry'' ELSE NULL END');
 definition:=pg_get_functiondef('public.claim_listing_freshness_reminders(integer,text)'::regprocedure);
 marker:='cross join lateral (select coalesce(l.published,false)';
 IF array_length(string_to_array(definition,marker),1)<>2 THEN RAISE EXCEPTION 'job_expiry_freshness_worker_dependency'; END IF;
 replacement:='cross join lateral (select NOT (l.type=''job'' AND coalesce(l.metadata ? ''job_expiry'',false)) AND coalesce(l.published,false)';
 EXECUTE replace(definition,marker,replacement);
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;

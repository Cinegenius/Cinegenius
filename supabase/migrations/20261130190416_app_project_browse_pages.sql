-- Candidate only. Apply atomically before separately enabling APP_PROJECT_BROWSE_ENABLED.
-- A STABLE RPC uses the caller's single MVCC snapshot for revision AND rows.
CREATE TABLE public.project_browse_revision (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  revision bigint NOT NULL DEFAULT 1
);
INSERT INTO public.project_browse_revision(singleton) VALUES (true);
ALTER TABLE public.project_browse_revision ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_browse_revision FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.project_browse_revision TO service_role;

CREATE FUNCTION public.bump_project_browse_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE public.project_browse_revision SET revision = revision + 1 WHERE singleton;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.bump_project_browse_revision() FROM PUBLIC, anon, authenticated;
-- Statement triggers include cascades, DELETEs and empty statements. No count or identity cache.
CREATE TRIGGER project_browse_projects AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.projects
FOR EACH STATEMENT EXECUTE FUNCTION public.bump_project_browse_revision();
CREATE TRIGGER project_browse_credits AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.project_credits
FOR EACH STATEMENT EXECUTE FUNCTION public.bump_project_browse_revision();
CREATE TRIGGER project_browse_profiles_write AFTER INSERT OR DELETE OR TRUNCATE ON public.profiles
FOR EACH STATEMENT EXECUTE FUNCTION public.bump_project_browse_revision();
CREATE TRIGGER project_browse_profiles_update AFTER UPDATE OF user_id, display_name ON public.profiles
FOR EACH STATEMENT EXECUTE FUNCTION public.bump_project_browse_revision();
CREATE TRIGGER project_browse_settings_write AFTER INSERT OR DELETE OR TRUNCATE ON public.user_settings
FOR EACH STATEMENT EXECUTE FUNCTION public.bump_project_browse_revision();
CREATE TRIGGER project_browse_settings_update AFTER UPDATE OF user_id, ghost_mode, profile_visibility ON public.user_settings
FOR EACH STATEMENT EXECUTE FUNCTION public.bump_project_browse_revision();

CREATE FUNCTION public.project_browse_snapshot_v1(p_metadata boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE v_revision text; v_rows jsonb;
BEGIN
  SELECT revision::text INTO STRICT v_revision FROM public.project_browse_revision WHERE singleton;
  IF p_metadata THEN
    IF (SELECT count(*) FROM public.projects) > 10000 THEN
      RAISE EXCEPTION 'catalogue_capacity' USING ERRCODE = 'PT503';
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY id), '[]'::jsonb) INTO v_rows FROM (
      SELECT id, title, year, type, director, created_at, updated_at,
        series_parent_id, season_number, episode_title,
        coalesce(nullif(metadata->'project_details'->'country', 'null'::jsonb), metadata->'country') AS country,
        coalesce(nullif(metadata->'project_details'->'alt_title', 'null'::jsonb), metadata->'alt_title') AS alt_title
      FROM public.projects
    ) p;
  END IF;
  -- Cold metadata contains only public search/order fields. No media, owner, licensing notes, people or credits.
  RETURN jsonb_build_object('revision', v_revision, 'projects', v_rows);
END $$;
REVOKE ALL ON FUNCTION public.project_browse_snapshot_v1(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.project_browse_snapshot_v1(boolean) TO service_role;

CREATE FUNCTION public.project_browse_page_v1(
  p_revision text, p_groups jsonb, p_crew_sort boolean DEFAULT false,
  p_offset integer DEFAULT 0, p_limit integer DEFAULT 24
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE v_revision text; v_items jsonb;
BEGIN
  SELECT revision::text INTO STRICT v_revision FROM public.project_browse_revision WHERE singleton;
  IF p_revision IS DISTINCT FROM v_revision THEN
    RAISE EXCEPTION 'catalogue_changed' USING ERRCODE = 'PT409';
  END IF;
  IF jsonb_typeof(p_groups) IS DISTINCT FROM 'array' OR jsonb_array_length(p_groups) > 10000
    OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 48 OR p_offset IS NULL OR p_offset < 0 OR p_offset > 10000 THEN
    RAISE EXCEPTION 'invalid_page' USING ERRCODE = 'PT400';
  END IF;
  -- Canonical filtering, locale ICU order and complete facets are evaluated on the
  -- revision-bound public metadata projection. These ranks come only from our server.
  -- For ordinary sorts count only this page. Crew sort necessarily counts all matching groups.
  WITH candidates AS MATERIALIZED (
    SELECT g.id, g.rank, g.geo FROM jsonb_to_recordset(p_groups) AS g(id uuid, rank integer, geo integer)
    JOIN public.projects p ON p.id = g.id
  ), counted AS MATERIALIZED (
    SELECT * FROM candidates ORDER BY geo, rank LIMIT CASE WHEN p_crew_sort THEN 10000 ELSE p_limit END
      OFFSET CASE WHEN p_crew_sort THEN 0 ELSE p_offset END
  ), totals AS (
    SELECT g.id, g.rank, g.geo, count(DISTINCT pr.user_id)::integer AS crew_count
    FROM counted g
    LEFT JOIN public.projects production ON production.id = g.id OR production.series_parent_id = g.id
    LEFT JOIN public.project_credits c ON c.project_id = production.id
    LEFT JOIN public.user_settings s ON s.user_id = c.user_id
    LEFT JOIN public.profiles pr ON pr.user_id = c.user_id
      AND length(btrim(pr.display_name, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')) > 0
      AND coalesce(s.ghost_mode, false) = false
      AND (s.user_id IS NULL OR s.profile_visibility = 'public')
    GROUP BY g.id, g.rank, g.geo
  ), page AS (
    SELECT * FROM totals ORDER BY geo, CASE WHEN p_crew_sort THEN crew_count END DESC, rank
    LIMIT p_limit OFFSET CASE WHEN p_crew_sort THEN p_offset ELSE 0 END
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', page.id, 'crew_count', page.crew_count,
    'media', jsonb_build_object('id', p.id, 'poster_url', p.poster_url, 'created_by', p.created_by,
      'metadata', jsonb_build_object('media_rights', p.metadata->'media_rights')))
    ORDER BY geo, CASE WHEN p_crew_sort THEN crew_count END DESC, rank), '[]'::jsonb) INTO v_items
    FROM page JOIN public.projects p ON p.id = page.id;
  -- Media grants are server-only, loaded for this page alone, and projected with
  -- the existing publicProjectMedia contract before any client serialization.
  RETURN jsonb_build_object('revision', v_revision, 'items', v_items);
END $$;
REVOKE ALL ON FUNCTION public.project_browse_page_v1(text,jsonb,boolean,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.project_browse_page_v1(text,jsonb,boolean,integer,integer) TO service_role;

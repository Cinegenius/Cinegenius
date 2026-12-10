BEGIN;
-- Independent episode numbers, no legacy backfill or media/credit reassignment.
ALTER TABLE public.projects ADD COLUMN episode_number integer
 CONSTRAINT projects_episode_number_range CHECK (episode_number BETWEEN 1 AND 9999);
-- A missing season is its own namespace, never inferred to mean season 1.
-- The root can itself be a numbered production in the same series.
CREATE UNIQUE INDEX projects_series_episode_number_unique
 ON public.projects(coalesce(series_parent_id,id),coalesce(season_number,0),episode_number)
 WHERE episode_number IS NOT NULL;

CREATE FUNCTION public.project_episode_number(value jsonb) RETURNS integer
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SECURITY INVOKER SET search_path='' AS $$
DECLARE raw text; number_value numeric;
BEGIN
 IF value IS NULL OR value='null'::jsonb OR value='""'::jsonb THEN RETURN NULL; END IF;
 IF jsonb_typeof(value)='string' THEN
  raw:=value#>>'{}';
  IF raw !~ '^[0-9]{1,4}$' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_episode_number'; END IF;
  number_value:=raw::numeric;
 ELSIF jsonb_typeof(value)='number' THEN
  number_value:=(value#>>'{}')::numeric;
 ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_episode_number';
 END IF;
 IF number_value NOT BETWEEN 1 AND 9999 OR number_value<>trunc(number_value) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_episode_number'; END IF;
 RETURN number_value::integer;
END; $$;

CREATE FUNCTION public.project_creation_key_v2(p_title text,p_type text,p_year integer,p_parent uuid,p_episode text,p_season integer,p_episode_number integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE SECURITY INVOKER SET search_path='' AS $$
 SELECT CASE WHEN public.is_series_project(p_type) AND p_parent IS NOT NULL AND p_episode_number IS NOT NULL
 THEN encode(sha256(convert_to(jsonb_build_array('numbered-production',p_parent,p_season,p_episode_number)::text,'UTF8')),'hex')
 ELSE public.project_creation_key(p_title,p_type,p_year,p_parent,p_episode,p_season) END;
$$;

CREATE OR REPLACE FUNCTION public.guard_project_creation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE identity_key text;
BEGIN
 -- Apply the number invariant to INSERT and UPDATE, including grouping via the old RPC.
 IF NEW.episode_number IS NOT NULL AND EXISTS(
  SELECT 1 FROM public.projects p WHERE p.id<>NEW.id
   AND coalesce(p.series_parent_id,p.id)=coalesce(NEW.series_parent_id,NEW.id)
   AND p.season_number IS NOT DISTINCT FROM NEW.season_number AND p.episode_number=NEW.episode_number
 ) THEN RAISE SQLSTATE 'PT409' USING MESSAGE='project_duplicate'; END IF;
 identity_key:=public.project_creation_key_v2(NEW.title,NEW.type,NEW.year,NEW.series_parent_id,NEW.episode_title,NEW.season_number,NEW.episode_number);
 IF TG_OP='UPDATE' THEN
  NEW.creation_identity_key:=CASE WHEN identity_key=public.project_creation_key_v2(OLD.title,OLD.type,OLD.year,OLD.series_parent_id,OLD.episode_title,OLD.season_number,OLD.episode_number)
   THEN OLD.creation_identity_key ELSE NULL END;
  RETURN NEW;
 END IF;
 IF EXISTS(SELECT 1 FROM public.projects p WHERE public.project_creation_key_v2(p.title,p.type,p.year,
  coalesce(p.series_parent_id,CASE WHEN p.id=NEW.series_parent_id THEN p.id END),p.episode_title,p.season_number,p.episode_number)=identity_key) THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='project_duplicate';
 END IF;
 NEW.creation_identity_key:=identity_key;
 RETURN NEW;
END; $$;

CREATE FUNCTION public.find_project_duplicates_v2(p_candidate jsonb)
RETURNS TABLE(id uuid,title text,year integer,type text,series_parent_id uuid,episode_title text,season_number integer,episode_number integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT p.id,p.title,p.year,p.type,p.series_parent_id,p.episode_title,p.season_number,p.episode_number
 FROM public.projects p
 WHERE nullif(public.project_match_text(p_candidate->>'title'),'') IS NOT NULL AND
 CASE WHEN nullif(public.project_match_text(p_candidate->>'type'),'') IS NULL
  THEN p.series_parent_id IS NULL AND public.project_match_text(p.title)=public.project_match_text(p_candidate->>'title')
  ELSE public.project_creation_key_v2(p.title,p.type,p.year,coalesce(p.series_parent_id,
     CASE WHEN p.id=nullif(p_candidate->>'series_parent_id','')::uuid THEN p.id END),p.episode_title,p.season_number,p.episode_number)
   = public.project_creation_key_v2(p_candidate->>'title',p_candidate->>'type',nullif(p_candidate->>'year','')::integer,
      nullif(p_candidate->>'series_parent_id','')::uuid,p_candidate->>'episode_title',nullif(p_candidate->>'season_number','')::integer,
      public.project_episode_number(p_candidate->'episode_number'))
 END
 ORDER BY p.year DESC NULLS LAST,p.id LIMIT 20;
$$;

-- Preserve the old function identity, return shape, grants and callers.
CREATE OR REPLACE FUNCTION public.find_project_duplicates(p_candidate jsonb)
RETURNS TABLE(id uuid,title text,year integer,type text,series_parent_id uuid,episode_title text,season_number integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT m.id,m.title,m.year,m.type,m.series_parent_id,m.episode_title,m.season_number
 FROM public.find_project_duplicates_v2(p_candidate) m;
$$;
CREATE OR REPLACE FUNCTION public.check_project_series() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.episode_number IS NOT NULL AND NEW.episode_number NOT BETWEEN 1 AND 9999 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_episode_number'; END IF;
 IF NEW.series_parent_id IS NOT NULL THEN
  IF NOT public.is_series_project(NEW.type) OR NEW.series_parent_id=NEW.id THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_series'; END IF;
  PERFORM 1 FROM public.projects WHERE id=NEW.series_parent_id AND series_parent_id IS NULL AND public.is_series_project(type);
  IF NOT FOUND OR EXISTS(SELECT 1 FROM public.projects WHERE series_parent_id=NEW.id) THEN RAISE SQLSTATE 'PT409' USING MESSAGE='series_changed'; END IF;
 END IF;
 IF NOT public.is_series_project(NEW.type) AND (NEW.episode_number IS NOT NULL OR NEW.season_number IS NOT NULL OR nullif(btrim(NEW.episode_title),'') IS NOT NULL
  OR EXISTS(SELECT 1 FROM public.projects WHERE series_parent_id=NEW.id)) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_series'; END IF;
 IF TG_OP='UPDATE' AND (NEW.series_parent_id IS DISTINCT FROM OLD.series_parent_id OR NEW.season_number IS DISTINCT FROM OLD.season_number OR NEW.episode_title IS DISTINCT FROM OLD.episode_title OR NEW.episode_number IS DISTINCT FROM OLD.episode_number) THEN
  NEW.updated_at := clock_timestamp();
 END IF;
 NEW.episode_title := nullif(btrim(NEW.episode_title),'');
 RETURN NEW;
END; $$;

CREATE FUNCTION public.admin_group_project_series_v2(p_actor text,p_project uuid,p_revision timestamptz,p_parent uuid,p_parent_revision timestamptz,p_season integer,p_episode text,p_episode_number integer,p_audit uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE original public.projects; parent public.projects;
BEGIN
 PERFORM pg_advisory_xact_lock(715019,1);
 PERFORM 1 FROM public.admin_audit_log WHERE id=p_audit AND actor_user_id=p_actor AND entity_type='project'
  AND entity_id=p_project::text AND action='projects.series' AND outcome='started' AND length(btrim(reason)) BETWEEN 5 AND 500 FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT403'; END IF;
 SELECT * INTO original FROM public.projects WHERE id=p_project FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404'; END IF;
 IF p_revision IS NULL OR original.updated_at IS DISTINCT FROM p_revision THEN RAISE SQLSTATE 'PT409'; END IF;
 IF NOT public.is_series_project(original.type) OR (p_season IS NOT NULL AND p_season NOT BETWEEN 1 AND 9999) OR (p_episode_number IS NOT NULL AND p_episode_number NOT BETWEEN 1 AND 9999) OR length(coalesce(p_episode,''))>300 THEN RAISE SQLSTATE 'PT400'; END IF;
 IF p_parent IS NOT NULL THEN
  SELECT * INTO parent FROM public.projects WHERE id=p_parent FOR UPDATE;
  IF NOT FOUND OR p_parent_revision IS NULL OR parent.updated_at IS DISTINCT FROM p_parent_revision THEN RAISE SQLSTATE 'PT409'; END IF;
 END IF;
 UPDATE public.projects SET series_parent_id=p_parent,season_number=p_season,episode_title=p_episode,episode_number=p_episode_number,updated_at=clock_timestamp() WHERE id=p_project;
 UPDATE public.projects SET updated_at=clock_timestamp() WHERE id IN (original.series_parent_id,p_parent) AND id<>p_project;
 UPDATE public.admin_audit_log SET outcome='succeeded' WHERE id=p_audit;
END; $$;

CREATE OR REPLACE FUNCTION public.review_project_draft(p_actor text,p_draft uuid,p_revision timestamptz,p_action text,p_patch jsonb,p_feedback text,p_audit uuid)
RETURNS public.project_drafts LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE d public.project_drafts; safe_patch jsonb;
BEGIN
 IF p_action NOT IN ('edit','changes_requested','delete') THEN RAISE SQLSTATE 'PT400'; END IF;
 PERFORM 1 FROM public.admin_audit_log WHERE id=p_audit AND actor_user_id=p_actor
  AND entity_type='project_draft' AND entity_id=p_draft::text AND action='projects.review.'||p_action AND outcome='started' FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT403'; END IF;
 SELECT * INTO d FROM public.project_drafts WHERE id=p_draft FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404'; END IF;
 IF d.source_project_id IS NOT NULL OR d.published_project_id IS NOT NULL OR d.review_status NOT IN ('pending','changes_requested')
  OR p_revision IS NULL OR d.updated_at IS DISTINCT FROM p_revision THEN RAISE SQLSTATE 'PT409'; END IF;
 IF length(btrim(coalesce(p_feedback,''))) NOT BETWEEN 5 AND 500 THEN RAISE SQLSTATE 'PT400'; END IF;
 IF p_action='edit' THEN
  -- Administrative metadata edits cannot alter someone else's participation or media consent.
  SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) INTO safe_patch FROM jsonb_each(p_patch)
   WHERE key IN ('title','alt_title','year','type','description','director','production_company','series_parent_id','season_number','episode_title','episode_number');
  IF jsonb_typeof(safe_patch->'title') IS DISTINCT FROM 'string' OR nullif(btrim(safe_patch->>'title'),'') IS NULL
   OR jsonb_typeof(safe_patch->'type') IS DISTINCT FROM 'string' OR nullif(btrim(safe_patch->>'type'),'') IS NULL THEN RAISE SQLSTATE 'PT400'; END IF;
  d.draft_data := d.draft_data || safe_patch;
  IF d.draft_data ? 'episode_number' THEN
   safe_patch := jsonb_build_object('episode_number',public.project_episode_number(d.draft_data->'episode_number'));
   IF safe_patch->'episode_number' <> 'null'::jsonb AND NOT public.is_series_project(d.draft_data->>'type') THEN RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_series'; END IF;
   d.draft_data := d.draft_data || safe_patch;
  END IF;
 END IF;
 UPDATE public.project_drafts SET draft_data=d.draft_data,
  review_status=CASE p_action WHEN 'delete' THEN 'deleted' WHEN 'changes_requested' THEN 'changes_requested' ELSE d.review_status END,
  review_feedback=p_feedback,updated_at=clock_timestamp() WHERE id=d.id RETURNING * INTO d;
 UPDATE public.admin_audit_log SET outcome='succeeded' WHERE id=p_audit;
 RETURN d;
END; $$;

CREATE OR REPLACE FUNCTION public.publish_project_draft(
  p_actor text, p_draft_id uuid, p_expected_updated_at timestamptz,
  p_fields jsonb, p_metadata jsonb, p_admin_audit uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  d public.project_drafts%ROWTYPE;
  current_project public.projects%ROWTYPE;
  fields public.projects%ROWTYPE;
  v_project_id uuid;
  profile_id uuid;
  entry jsonb;
  crew_name text;
  crew_role text;
  publication_metadata jsonb;
BEGIN
  IF nullif(btrim(p_actor), '') IS NULL THEN
    RAISE SQLSTATE 'PT401' USING MESSAGE = 'authentication_required';
  END IF;
  SELECT * INTO d FROM public.project_drafts
    WHERE id = p_draft_id FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE = 'draft_not_found'; END IF;
  IF d.source_project_id IS NULL THEN
    PERFORM 1 FROM public.admin_audit_log WHERE id = p_admin_audit
      AND actor_user_id = p_actor AND action = 'projects.approve' AND entity_type = 'project_draft'
      AND entity_id = d.id::text AND outcome = 'started' FOR UPDATE;
    IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE = 'admin_review_required'; END IF;
    IF d.review_status <> 'pending' THEN RAISE SQLSTATE 'PT409' USING MESSAGE = 'not_pending'; END IF;
  ELSIF d.user_id IS DISTINCT FROM p_actor THEN
    RAISE SQLSTATE 'PT404';
  END IF;
  IF d.published_project_id IS NOT NULL THEN RETURN d.published_project_id; END IF;
  IF p_expected_updated_at IS NULL OR d.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'draft_changed';
  END IF;
  PERFORM pg_advisory_xact_lock(715019,1);
  fields := jsonb_populate_record(NULL::public.projects, p_fields);
  fields.series_parent_id := nullif(d.draft_data->>'series_parent_id','')::uuid;
  fields.season_number := nullif(d.draft_data->>'season_number','')::integer;
  fields.episode_title := nullif(btrim(d.draft_data->>'episode_title'),'');
  fields.episode_number := public.project_episode_number(d.draft_data->'episode_number');
  IF nullif(btrim(fields.title), '') IS NULL OR nullif(btrim(fields.type), '') IS NULL THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'project_details_required';
  END IF;
  -- The server prepares metadata from the exact owner-scoped draft revision.
  -- Member publication can never confer or preserve administrative verification.
  publication_metadata := (coalesce(p_metadata, '{}'::jsonb) - 'verified') ||
    jsonb_build_object('project_details', (coalesce(p_metadata->'project_details', '{}'::jsonb) - 'verified') || '{"verified":false}'::jsonb);

  IF d.source_project_id IS NULL AND fields.series_parent_id IS NOT NULL THEN
    PERFORM 1 FROM public.projects WHERE id=fields.series_parent_id AND series_parent_id IS NULL
      AND public.is_series_project(type) AND updated_at=(p_fields->>'series_parent_revision')::timestamptz FOR UPDATE;
    IF NOT FOUND THEN RAISE SQLSTATE 'PT409' USING MESSAGE='series_changed'; END IF;
  END IF;
  IF d.source_project_id IS NULL THEN
    publication_metadata := jsonb_set(publication_metadata, '{media_rights}', coalesce(d.review_media_rights, 'null'::jsonb));
  END IF;
  IF d.source_project_id IS NOT NULL THEN
    -- Only a fresh server-authorized admin operation can change published content.
    PERFORM 1 FROM public.admin_audit_log WHERE id = p_admin_audit
      AND actor_user_id = p_actor AND action = 'projects.update' AND entity_type = 'project'
      AND entity_id = d.source_project_id::text AND outcome = 'started' FOR UPDATE;
    IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE = 'admin_required'; END IF;
    SELECT * INTO current_project FROM public.projects
      WHERE id = d.source_project_id FOR UPDATE NOWAIT;
    IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE = 'project_not_found'; END IF;
    IF current_project.updated_at IS DISTINCT FROM (d.draft_data->>'updated_at')::timestamptz THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'project_changed';
    END IF;
    v_project_id := current_project.id;
    IF p_metadata->'media_rights' IS NULL OR p_metadata->'media_rights' = 'null'::jsonb THEN
      IF fields.poster_url IS DISTINCT FROM current_project.poster_url OR coalesce(fields.images,'{}'::text[]) IS DISTINCT FROM coalesce(current_project.images,'{}'::text[]) THEN
        IF fields.poster_url IS NOT NULL OR cardinality(coalesce(fields.images,'{}'::text[])) > 0 THEN RAISE SQLSTATE 'PT400' USING MESSAGE = 'media_rights_required'; END IF;
      ELSE
        publication_metadata := jsonb_set(publication_metadata, '{media_rights}', coalesce(current_project.metadata->'media_rights','null'::jsonb));
      END IF;
    ELSE
      -- v2 records the real administrative confirmer, never impersonates the creator.
      publication_metadata := jsonb_set(publication_metadata, '{media_rights}',
        (p_metadata->'media_rights') || jsonb_build_object('version',2,'confirmed_by',p_actor,
          'approved_for',current_project.created_by,'project_id',v_project_id,'admin_audit_id',p_admin_audit));
    END IF;
    UPDATE public.projects SET title = fields.title, year = fields.year,
      type = fields.type, description = fields.description, director = fields.director,
      episode_number = CASE WHEN d.draft_data ? 'episode_number' THEN fields.episode_number ELSE current_project.episode_number END,
      poster_url = fields.poster_url, images = coalesce(fields.images, '{}'::text[]),
      place_country_code = fields.place_country_code, place_region_id = fields.place_region_id,
      place_city_id = fields.place_city_id, place_city_name = fields.place_city_name,
      place_region_name = fields.place_region_name, place_status = fields.place_status,
      place_original = fields.place_original, metadata = publication_metadata - 'draft_id',
      updated_at = clock_timestamp()
    WHERE id = v_project_id;
  ELSE
    -- A normal new-project publication cannot manufacture administrative approval.
    IF coalesce(p_metadata->'media_rights'->>'version','1') <> '1' THEN RAISE SQLSTATE 'PT403'; END IF;
    -- Earlier non-transactional partial publications need explicit reconciliation.
    -- Never silently overwrite their potentially newer public edits.
    SELECT id INTO v_project_id FROM public.projects WHERE created_by = d.user_id AND metadata->>'draft_id' = d.id::text FOR UPDATE NOWAIT;
    IF v_project_id IS NOT NULL THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'legacy_publication_needs_review';
    END IF;
    IF v_project_id IS NULL THEN
      INSERT INTO public.projects (title, year, type, description, director, poster_url, images,
        created_by, metadata, series_parent_id, season_number, episode_title, episode_number, place_country_code, place_region_id, place_city_id,
        place_city_name, place_region_name, place_status, place_original)
      VALUES (fields.title, fields.year, fields.type, fields.description, fields.director,
        fields.poster_url, coalesce(fields.images, '{}'::text[]), d.user_id,
        publication_metadata || jsonb_build_object('draft_id', d.id), fields.series_parent_id, fields.season_number, fields.episode_title, fields.episode_number,
        fields.place_country_code, fields.place_region_id, fields.place_city_id,
        fields.place_city_name, fields.place_region_name, fields.place_status, fields.place_original)
      RETURNING id INTO v_project_id;
    END IF;
  END IF;

  IF d.source_project_id IS NULL AND fields.series_parent_id IS NOT NULL THEN
    UPDATE public.projects SET updated_at=clock_timestamp() WHERE id=fields.series_parent_id;
  END IF;
  IF d.source_project_id IS NULL THEN
  IF nullif(btrim(d.draft_data->>'myRole'), '') IS NOT NULL THEN
    INSERT INTO public.project_credits (project_id, user_id, role)
      VALUES (v_project_id, d.user_id, btrim(d.draft_data->>'myRole'))
      ON CONFLICT ON CONSTRAINT project_credits_project_id_user_id_key DO UPDATE SET role = EXCLUDED.role;
  END IF;
  FOR entry IN SELECT value FROM jsonb_array_elements(
    CASE WHEN jsonb_typeof(d.draft_data->'crew_entries') = 'array' THEN d.draft_data->'crew_entries' ELSE '[]'::jsonb END) LIMIT 40
  LOOP
    crew_name := left(btrim(entry->>'name'), 100);
    crew_role := left(btrim(entry->>'role'), 100);
    IF nullif(crew_name, '') IS NULL OR nullif(crew_role, '') IS NULL THEN CONTINUE; END IF;
    -- Reuse only an already linked entry in this project. Equal names on
    -- unrelated projects are not sufficient evidence of the same identity.
    SELECT c.unclaimed_profile_id INTO profile_id FROM public.project_credits c
      JOIN public.unclaimed_profiles u ON u.id = c.unclaimed_profile_id
      WHERE c.project_id = v_project_id AND u.name = crew_name AND c.role = crew_role LIMIT 1;
    IF profile_id IS NULL THEN
      profile_id := gen_random_uuid();
      INSERT INTO public.unclaimed_profiles (id, name, slug, primary_role, created_by)
        VALUES (profile_id, crew_name, 'project-credit-' || profile_id::text, crew_role, d.user_id);
      INSERT INTO public.project_credits (project_id, unclaimed_profile_id, role)
        VALUES (v_project_id, profile_id, crew_role);
    END IF;
  END LOOP;
  END IF;
  IF p_admin_audit IS NOT NULL THEN
    UPDATE public.admin_audit_log SET outcome = 'succeeded' WHERE id = p_admin_audit;
  END IF;
  UPDATE public.project_drafts SET published_project_id = v_project_id, review_status = 'approved', updated_at = clock_timestamp()
    WHERE id = d.id;
  RETURN v_project_id;
EXCEPTION WHEN lock_not_available THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE = 'publication_busy';
END;
$$;

CREATE OR REPLACE FUNCTION public.project_browse_snapshot_v1(p_metadata boolean DEFAULT false) RETURNS jsonb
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
        series_parent_id, season_number, episode_title, episode_number,
        coalesce(nullif(metadata->'project_details'->'country', 'null'::jsonb), metadata->'country') AS country,
        coalesce(nullif(metadata->'project_details'->'alt_title', 'null'::jsonb), metadata->'alt_title') AS alt_title
      FROM public.projects
    ) p;
  END IF;
  -- Cold metadata contains only public search/order fields. No media, owner, licensing notes, people or credits.
  RETURN jsonb_build_object('revision', v_revision, 'projects', v_rows);
END $$;
REVOKE ALL ON FUNCTION public.project_episode_number(jsonb),public.project_creation_key_v2(text,text,integer,uuid,text,integer,integer),public.find_project_duplicates_v2(jsonb),public.admin_group_project_series_v2(text,uuid,timestamptz,uuid,timestamptz,integer,text,integer,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.project_episode_number(jsonb),public.project_creation_key_v2(text,text,integer,uuid,text,integer,integer),public.find_project_duplicates_v2(jsonb),public.admin_group_project_series_v2(text,uuid,timestamptz,uuid,timestamptz,integer,text,integer,uuid) TO service_role;
COMMIT;

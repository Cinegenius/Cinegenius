-- Prepared only: production phases are independent of moderation state. No backfill.
BEGIN;
-- Old unknown phases remain untouched. Only new/changed values are validated.
CREATE FUNCTION public.check_project_draft_phase() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE phase jsonb; previous jsonb;
BEGIN
 phase := NEW.draft_data->'status';
 IF TG_OP='UPDATE' AND phase IS NOT DISTINCT FROM OLD.draft_data->'status' THEN RETURN NEW; END IF;
 IF phase IS NULL OR phase IN ('null'::jsonb, '""'::jsonb) THEN RETURN NEW; END IF;
 IF jsonb_typeof(phase)='string' AND phase #>> '{}' IN
  ('entwicklung','finanzierung','vorbereitung','dreh','postproduktion','fertiggestellt','veroeffentlicht') THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' AND NEW.source_project_id IS NOT NULL THEN
  SELECT coalesce(nullif(metadata->'project_details'->'status','null'::jsonb),metadata->'status') INTO previous FROM public.projects WHERE id=NEW.source_project_id;
  IF phase IS NOT DISTINCT FROM previous THEN RETURN NEW; END IF;
 END IF;
 RAISE SQLSTATE 'PT400' USING MESSAGE='invalid_project_phase';
END $$;
REVOKE ALL ON FUNCTION public.check_project_draft_phase() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.check_project_draft_phase() TO service_role;
CREATE TRIGGER project_draft_phase BEFORE INSERT OR UPDATE OF draft_data ON public.project_drafts
FOR EACH ROW EXECUTE FUNCTION public.check_project_draft_phase();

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
   WHERE key IN ('title','alt_title','year','type','description','director','production_company','status','series_parent_id','season_number','episode_title','episode_number');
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

  -- Bind explicit phase edits to the locked draft, never caller metadata.
  -- Old source drafts may omit the phase; preserve it from the locked source below.
  IF d.draft_data ? 'status' OR d.source_project_id IS NULL THEN
    publication_metadata := jsonb_set(publication_metadata - 'status', '{project_details,status}', coalesce(d.draft_data->'status','null'::jsonb));
  END IF;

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
    IF NOT (d.draft_data ? 'status') THEN
      -- Preserve each old phase key exactly, including absence and legacy unknowns.
      publication_metadata := (publication_metadata - 'status') ||
        jsonb_build_object('project_details', (publication_metadata->'project_details') - 'status');
      IF current_project.metadata ? 'status' THEN
        publication_metadata := publication_metadata || jsonb_build_object('status',current_project.metadata->'status');
      END IF;
      IF current_project.metadata->'project_details' ? 'status' THEN
        publication_metadata := jsonb_set(publication_metadata,'{project_details,status}',current_project.metadata->'project_details'->'status');
      END IF;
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
        coalesce(nullif(metadata->'project_details'->'status', 'null'::jsonb), metadata->'status') AS status,
        coalesce(nullif(metadata->'project_details'->'country', 'null'::jsonb), metadata->'country') AS country,
        coalesce(nullif(metadata->'project_details'->'alt_title', 'null'::jsonb), metadata->'alt_title') AS alt_title
      FROM public.projects
    ) p;
  END IF;
  -- Cold metadata contains only public search/order fields. No media, owner, licensing notes, people or credits.
  RETURN jsonb_build_object('revision', v_revision, 'projects', v_rows, 'phase_contract', 1);
END $$;
COMMIT;

-- Prevent new catalogue duplicates without merging or rewriting legacy projects.
-- Admin corrections, grouping, ungrouping and parent deletion remain reversible.
CREATE FUNCTION public.project_match_text(value text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path='' AS $$
 SELECT lower(btrim(regexp_replace(normalize(coalesce(value,''),NFKC),'[[:space:]]+',' ','g')));
$$;
CREATE FUNCTION public.project_creation_key(p_title text,p_type text,p_year integer,p_parent uuid,p_episode text,p_season integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path='' AS $$
 SELECT encode(sha256(convert_to(
  CASE WHEN public.is_series_project(p_type) AND p_parent IS NULL
   THEN jsonb_build_array('series',public.project_match_text(p_title))
  WHEN public.is_series_project(p_type)
   THEN jsonb_build_array('production',p_parent,p_year,coalesce(nullif(public.project_match_text(p_episode),''),public.project_match_text(p_title)),p_season)
  ELSE jsonb_build_array('project',public.project_match_text(p_title),public.project_match_text(p_type),p_year)
  END::text,'UTF8')),'hex');
$$;

-- Old rows remain NULL, including existing same-name series. The index provides
-- a final concurrent-insert guard; the trigger also checks the legacy catalogue.
ALTER TABLE public.projects ADD COLUMN creation_identity_key text;
CREATE UNIQUE INDEX projects_creation_identity_unique ON public.projects(creation_identity_key) WHERE creation_identity_key IS NOT NULL;
CREATE FUNCTION public.guard_project_creation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE identity_key text;
BEGIN
 identity_key:=public.project_creation_key(NEW.title,NEW.type,NEW.year,NEW.series_parent_id,NEW.episode_title,NEW.season_number);
 IF TG_OP='UPDATE' THEN
  -- Only real admins can change published metadata. Preserve explicit corrections
  -- and FK-driven detachment; an old creation key must not reserve a renamed title.
  NEW.creation_identity_key:=CASE WHEN identity_key=public.project_creation_key(OLD.title,OLD.type,OLD.year,OLD.series_parent_id,OLD.episode_title,OLD.season_number)
   THEN OLD.creation_identity_key ELSE NULL END;
  RETURN NEW;
 END IF;
 -- The existing BEFORE STATEMENT catalogue lock serializes normal API writes.
 IF EXISTS(SELECT 1 FROM public.projects p WHERE public.project_creation_key(p.title,p.type,p.year,
  coalesce(p.series_parent_id,CASE WHEN p.id=NEW.series_parent_id THEN p.id END),p.episode_title,p.season_number)=identity_key) THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='project_duplicate';
 END IF;
 NEW.creation_identity_key:=identity_key;
 RETURN NEW;
END; $$;
CREATE TRIGGER project_creation_guard BEFORE INSERT OR UPDATE ON public.projects
 FOR EACH ROW EXECUTE FUNCTION public.guard_project_creation();

CREATE FUNCTION public.find_project_duplicates(p_candidate jsonb)
RETURNS TABLE(id uuid,title text,year integer,type text,series_parent_id uuid,episode_title text,season_number integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT p.id,p.title,p.year,p.type,p.series_parent_id,p.episode_title,p.season_number
 FROM public.projects p
 WHERE nullif(public.project_match_text(p_candidate->>'title'),'') IS NOT NULL AND
 CASE WHEN nullif(public.project_match_text(p_candidate->>'type'),'') IS NULL
  THEN p.series_parent_id IS NULL AND public.project_match_text(p.title)=public.project_match_text(p_candidate->>'title')
  ELSE public.project_creation_key(p.title,p.type,p.year,coalesce(p.series_parent_id,
     CASE WHEN p.id=nullif(p_candidate->>'series_parent_id','')::uuid THEN p.id END),p.episode_title,p.season_number)
   = public.project_creation_key(p_candidate->>'title',p_candidate->>'type',nullif(p_candidate->>'year','')::integer,
      nullif(p_candidate->>'series_parent_id','')::uuid,p_candidate->>'episode_title',nullif(p_candidate->>'season_number','')::integer)
 END
 ORDER BY p.year DESC NULLS LAST,p.id LIMIT 20;
$$;
REVOKE ALL ON FUNCTION public.project_match_text(text),public.project_creation_key(text,text,integer,uuid,text,integer),public.guard_project_creation(),public.find_project_duplicates(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.project_match_text(text),public.project_creation_key(text,text,integer,uuid,text,integer),public.guard_project_creation(),public.find_project_duplicates(jsonb) TO service_role;

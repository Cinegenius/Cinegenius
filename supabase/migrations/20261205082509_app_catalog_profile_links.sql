-- Optional, owner-confirmed placement of approved apps on existing profiles.
-- No backfill, new ownership, public profile requirement or media re-parenting.
BEGIN;
CREATE FUNCTION public.app_catalog_company_access(p_actor text,p_company uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM companies c WHERE c.id=p_company
  AND NOT workspace_team_file_actor_blocked(c.owner_user_id)
  AND (c.owner_user_id=p_actor OR EXISTS(SELECT 1 FROM company_members m
   WHERE m.company_id=c.id AND m.user_id=p_actor AND m.status='accepted'
    AND m.role IN('admin','editor','manager'))));
$$;

CREATE FUNCTION public.app_catalog_profile_association_valid(p_actor text,p_association jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_association IS NULL OR p_association='null'::jsonb THEN RETURN true; END IF;
 IF jsonb_typeof(p_association)<>'object' THEN RETURN false; END IF;
 IF p_association='{"kind":"person"}'::jsonb THEN RETURN true; END IF;
 IF p_association->>'kind'='company' AND (p_association-'kind'-'companyId')='{}'::jsonb
  AND coalesce(p_association->>'companyId','') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 THEN RETURN app_catalog_company_access(p_actor,(p_association->>'companyId')::uuid); END IF;
 RETURN false;
END $$;

-- Add read choices behind the same actor/erasure gate, and validate placement
-- inside the existing save/review transaction. Keep original ownership/revision gates.
DO $$ DECLARE d text; needle text; addition text; BEGIN
 d:=pg_get_functiondef('public.app_catalog_command(text,boolean,text,jsonb)'::regprocedure);
 needle:=$n$ IF p_action IN('mine','reviewList') THEN$n$;
 addition:=$a$ IF p_action='profileOptions' THEN
  RETURN jsonb_build_object('companies',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (
   SELECT c.id,c.name,c.published FROM companies c
   WHERE app_catalog_company_access(p_actor,c.id) ORDER BY lower(c.name),c.id
  ) r),'[]'::jsonb));
 END IF;
$a$;
 IF position(needle in d)=0 THEN RAISE EXCEPTION 'app_command_options_dependency'; END IF;
 d:=replace(d,needle,addition||needle);
 needle:=$n$  UPDATE app_catalog_entries SET status=next_status$n$;
 addition:=$a$  IF next_status='approved' AND NOT app_catalog_profile_association_valid(item.owner_user_id,item.content->'profileAssociation') THEN
   RAISE EXCEPTION 'profile_association_unavailable' USING errcode='PT422';
  END IF;
$a$;
 IF position(needle in d)=0 THEN RAISE EXCEPTION 'app_command_review_dependency'; END IF;
 d:=replace(d,needle,addition||needle);
 needle:=$n$  FOR ref IN SELECT value FROM jsonb_array_elements_text(v_content->'screenshots')$n$;
 addition:=$a$  IF NOT app_catalog_profile_association_valid(p_actor,v_content->'profileAssociation') THEN
   RAISE EXCEPTION 'profile_association_unavailable' USING errcode='PT422';
  END IF;
$a$;
 IF position(needle in d)=0 THEN RAISE EXCEPTION 'app_command_save_dependency'; END IF;
 EXECUTE replace(d,needle,addition||needle);
 -- Internal associations never expose hidden account/company identifiers in the catalog.
 d:=pg_get_functiondef('public.app_catalog_browse(jsonb)'::regprocedure);
 needle:='SELECT e.id,e.content,e.status';
 IF position(needle in d)=0 THEN RAISE EXCEPTION 'app_browse_projection_dependency'; END IF;
 EXECUTE replace(d,needle,'SELECT e.id,e.content-''profileAssociation'' AS content,e.status');
END $$;

-- Private server reader. Personal visibility is checked per request by the
-- existing profile policy before calling this function; no browser RPC grants.
CREATE FUNCTION public.app_catalog_profile(p_user text DEFAULT NULL,p_company uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 WITH candidates AS (
  SELECT e.id,e.content-'profileAssociation' AS content,e.status,e.revision,e.created_at,e.updated_at
  FROM app_catalog_entries e
  WHERE e.status='approved' AND NOT workspace_team_file_actor_blocked(e.owner_user_id)
   AND ((p_company IS NULL AND p_user IS NOT NULL AND e.owner_user_id=p_user
     AND e.content->'profileAssociation'='{"kind":"person"}'::jsonb
     AND EXISTS(SELECT 1 FROM profiles WHERE user_id=p_user))
    OR (p_user IS NULL AND p_company IS NOT NULL
     AND e.content->'profileAssociation'=jsonb_build_object('kind','company','companyId',p_company::text)
     AND EXISTS(SELECT 1 FROM companies WHERE id=p_company AND published=true)
     AND app_catalog_company_access(e.owner_user_id,p_company)))
 ) SELECT jsonb_build_object('total',(SELECT count(*) FROM candidates),'rows',coalesce(
  (SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT * FROM candidates ORDER BY updated_at DESC,id LIMIT 6) r),'[]'::jsonb));
$$;
REVOKE ALL ON FUNCTION public.app_catalog_company_access(text,uuid),public.app_catalog_profile_association_valid(text,jsonb),public.app_catalog_profile(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.app_catalog_company_access(text,uuid),public.app_catalog_profile_association_valid(text,jsonb),public.app_catalog_profile(text,uuid) TO service_role;
-- app_catalog_* is already included in the erasure fingerprint. Deployment must
-- verify/rebind that inventory before enabling this migration, not bypass it.
COMMIT;

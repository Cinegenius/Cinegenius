-- Third-party names are private notes. Matching is a suggestion, not identity verification.
CREATE TABLE public.project_credit_responses (
  credit_id uuid NOT NULL REFERENCES public.project_credits(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  response text NOT NULL CHECK (response IN ('accepted','declined')),
  responded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (credit_id, user_id)
);
ALTER TABLE public.project_credit_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_credit_responses FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.project_credit_responses TO service_role;
REVOKE ALL ON public.unclaimed_profiles FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.project_credit_name(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SECURITY INVOKER SET search_path = '' AS $$
 SELECT lower(btrim(regexp_replace(value, '[[:space:]]+', ' ', 'g')));
$$;
CREATE INDEX unclaimed_profiles_private_name_idx ON public.unclaimed_profiles
  (public.project_credit_name(name)) WHERE claimed_by IS NULL;

CREATE FUNCTION public.project_credit_suggestions(p_actor text)
RETURNS TABLE(credit_id uuid, project_id uuid, title text, year integer, role text, own_name text, project_revision timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
 SELECT c.id, p.id, p.title, p.year, split_part(c.role,'||',1), me.display_name, p.updated_at
 FROM public.profiles me
 JOIN public.unclaimed_profiles u ON public.project_credit_name(u.name) = public.project_credit_name(me.display_name)
 JOIN public.project_credits c ON c.unclaimed_profile_id = u.id
 JOIN public.projects p ON p.id = c.project_id
 WHERE me.user_id = p_actor AND nullif(public.project_credit_name(me.display_name), '') IS NOT NULL
   AND u.claimed_by IS NULL AND c.user_id IS NULL
   AND NOT EXISTS(SELECT 1 FROM public.project_credits own WHERE own.project_id = p.id AND own.user_id = p_actor)
   AND NOT EXISTS(SELECT 1 FROM public.project_credit_responses r WHERE r.credit_id = c.id AND r.user_id = p_actor)
 ORDER BY p.year DESC NULLS LAST, c.id LIMIT 10;
$$;

CREATE FUNCTION public.respond_project_credit(p_actor text, p_credit uuid, p_response text,
 p_name text, p_role text, p_project uuid, p_revision timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE c public.project_credits%ROWTYPE; u public.unclaimed_profiles%ROWTYPE;
 p public.projects%ROWTYPE; own_name text; prior text;
BEGIN
 IF nullif(btrim(p_actor),'') IS NULL THEN RAISE SQLSTATE 'PT401'; END IF;
 IF p_response IS NULL OR p_response NOT IN ('accepted','declined') THEN RAISE SQLSTATE 'PT400'; END IF;
 SELECT display_name INTO own_name FROM public.profiles WHERE user_id = p_actor FOR SHARE;
 IF nullif(public.project_credit_name(own_name),'') IS NULL OR own_name IS DISTINCT FROM p_name THEN
   RAISE SQLSTATE 'PT409' USING MESSAGE = 'profile_changed';
 END IF;
 SELECT * INTO p FROM public.projects WHERE id = p_project FOR SHARE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404'; END IF;
 SELECT * INTO c FROM public.project_credits WHERE id = p_credit AND project_id = p_project FOR UPDATE NOWAIT;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404'; END IF;
 SELECT response INTO prior FROM public.project_credit_responses WHERE credit_id = c.id AND user_id = p_actor;
 -- Retrying the same explicit response is safe; never recreate a withdrawn credit.
 IF prior = p_response AND (prior = 'declined' OR c.user_id = p_actor) THEN RETURN p.id; END IF;
 IF prior IS NOT NULL OR c.user_id IS NOT NULL THEN RAISE SQLSTATE 'PT409'; END IF;
 SELECT * INTO u FROM public.unclaimed_profiles WHERE id = c.unclaimed_profile_id FOR SHARE;
 IF NOT FOUND OR u.claimed_by IS NOT NULL OR public.project_credit_name(u.name) IS DISTINCT FROM public.project_credit_name(own_name) THEN
   RAISE SQLSTATE 'PT404';
 END IF;
 IF p.updated_at IS DISTINCT FROM p_revision OR split_part(c.role,'||',1) IS DISTINCT FROM p_role THEN RAISE SQLSTATE 'PT409'; END IF;
 IF EXISTS(SELECT 1 FROM public.project_credits WHERE project_id = p.id AND user_id = p_actor) THEN RAISE SQLSTATE 'PT409'; END IF;
 IF p_response = 'accepted' THEN
   UPDATE public.project_credits SET user_id = p_actor, unclaimed_profile_id = NULL WHERE id = c.id;
 END IF;
 INSERT INTO public.project_credit_responses(credit_id,user_id,response) VALUES(c.id,p_actor,p_response);
 RETURN p.id;
EXCEPTION WHEN lock_not_available OR unique_violation THEN
 RAISE SQLSTATE 'PT409' USING MESSAGE = 'credit_changed';
END;
$$;
REVOKE ALL ON FUNCTION public.project_credit_name(text), public.project_credit_suggestions(text),
 public.respond_project_credit(text,uuid,text,text,text,uuid,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.project_credit_name(text), public.project_credit_suggestions(text),
 public.respond_project_credit(text,uuid,text,text,text,uuid,timestamptz) TO service_role;
NOTIFY pgrst, 'reload schema';

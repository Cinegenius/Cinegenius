-- Contention is temporary; it is not a revoked service permission. Keep every
-- account-erasure and country check, the function body and existing grants.
DO $$
DECLARE signature text; definition text; old_guard text; new_guard text;
BEGIN
 FOREACH signature IN ARRAY ARRAY[
  'public.service_access(text,boolean,uuid)',
  'public.service_command(text,boolean,text,uuid,jsonb)',
  'public.service_offer_command(text,boolean,text,jsonb)'
 ] LOOP
  definition := pg_get_functiondef(signature::regprocedure);
  old_guard := 'IF NOT pg_try_advisory_xact_lock_shared(hashtextextended(''account-erasure:''||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN ';
  new_guard := 'IF NOT pg_try_advisory_xact_lock_shared(hashtextextended(''account-erasure:''||p_actor,0)) THEN RAISE EXCEPTION ''service_busy'' USING errcode=''55P03''; END IF; IF public.workspace_team_file_actor_blocked(p_actor) THEN ';
  IF (length(definition) - length(replace(definition, old_guard, ''))) / length(old_guard) <> 1 THEN
   RAISE EXCEPTION 'service_access_busy_dependency';
  END IF;
  EXECUTE replace(definition, old_guard, new_guard);
 END LOOP;
END $$;

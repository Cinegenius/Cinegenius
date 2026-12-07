-- An invitation that was never accepted is personal account data, not team ownership.
-- Active memberships and invitations with a prior join remain explicit review cases.
BEGIN;
DO $$ DECLARE source text; needle text; replacement text;
BEGIN
 SELECT pg_get_functiondef('account_erasure_private.personal_cleanup(uuid,uuid)'::regprocedure) INTO source;
 IF md5(source) IS DISTINCT FROM 'a86dcacfe13794c9824025463d05fc67' THEN
  RAISE EXCEPTION 'personal_cleanup_dependency_changed';
 END IF;
 needle:=$old$ DELETE FROM public.conversation_members WHERE user_id=owner;$old$;
 replacement:=$new$ DELETE FROM public.conversation_members WHERE user_id=owner;
 -- The existing lease and completed Team file phase still protect this cleanup.
 DELETE FROM public.workspace_team_members
 WHERE user_id=owner AND status='invited' AND joined_at IS NULL;$new$;
 IF array_length(string_to_array(source,needle),1) IS DISTINCT FROM 2 THEN
  RAISE EXCEPTION 'personal_cleanup_invite_dependency_changed';
 END IF;
 EXECUTE replace(source,needle,replacement);
END $$;
-- Existing review pins must be checked/rebound separately. No flags or deadlines change.
COMMIT;

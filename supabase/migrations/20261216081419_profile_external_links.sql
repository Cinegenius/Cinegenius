BEGIN;
-- Additive public links live on their existing owner records: no new accounts,
-- ownership tables, foreign keys, public RPCs or changes to deletion paths.
CREATE FUNCTION public.profile_links_valid(value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog AS $$
DECLARE link jsonb; seen text[] := '{}';
BEGIN
 IF value IS NULL THEN RETURN true; END IF;
 IF jsonb_typeof(value) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF jsonb_array_length(value)>2 THEN RETURN false; END IF;
 FOR link IN SELECT * FROM jsonb_array_elements(value) LOOP
  IF jsonb_typeof(link) IS DISTINCT FROM 'object'
   OR jsonb_typeof(link->'label') IS DISTINCT FROM 'string'
   OR jsonb_typeof(link->'url') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(link) k WHERE k NOT IN ('label','url'))
   OR length(link->>'label')>60 OR length(link->>'url')>2000
   OR link->>'label' ~ '[[:cntrl:]]'
   OR link->>'url' !~ '^https?://[^/@[:space:]]+\.[^/@[:space:]]+([/?#][^[:space:]]*)?$'
   OR link->>'url' ~ '[[:cntrl:]\\]'
   OR (link->>'url')=ANY(seen) THEN RETURN false; END IF;
  seen := array_append(seen,link->>'url');
 END LOOP;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.profile_links_valid(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.profile_links_valid(jsonb) TO service_role;
ALTER TABLE public.profiles ADD COLUMN profile_links jsonb CHECK (public.profile_links_valid(profile_links));
ALTER TABLE public.companies ADD COLUMN profile_links jsonb CHECK (public.profile_links_valid(profile_links));
ALTER TABLE public.organizations ADD COLUMN profile_links jsonb CHECK (public.profile_links_valid(profile_links));
ALTER TABLE public.company_equipment ADD COLUMN profile_links jsonb CHECK (public.profile_links_valid(profile_links));

-- Legacy website writers remain compatible: keep the first destination in sync,
-- preserve the second destination and labels. NULL is a legacy, unconverted row.
CREATE FUNCTION public.sync_profile_links() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE old_row jsonb; row_data jsonb := to_jsonb(NEW); links jsonb; website text;
BEGIN
 IF TG_OP='UPDATE' THEN old_row:=to_jsonb(OLD); END IF;
 links:=row_data->'profile_links'; website:=nullif(btrim(row_data->>TG_ARGV[0]),'');
 IF links IS NULL OR links='null'::jsonb THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' OR links IS DISTINCT FROM old_row->'profile_links' THEN
  website:=links->0->>'url';
 ELSIF row_data->TG_ARGV[0] IS DISTINCT FROM old_row->TG_ARGV[0] THEN
  IF website IS NOT NULL AND website !~ '^[a-zA-Z][a-zA-Z0-9+.-]*:' THEN website:='https://'||website; END IF;
  IF website IS NULL THEN links:=links-0;
  ELSIF jsonb_array_length(links)=0 THEN links:=jsonb_build_array(jsonb_build_object('label','','url',website));
  ELSE links:=jsonb_set(links,'{0,url}',to_jsonb(website)); END IF;
  website:=links->0->>'url';
 END IF;
 NEW:=jsonb_populate_record(NEW,jsonb_build_object('profile_links',links,TG_ARGV[0],website));
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sync_profile_links() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER a_profile_links_sync BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.sync_profile_links('website_url');
CREATE TRIGGER a_profile_links_sync BEFORE INSERT OR UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.sync_profile_links('website');
CREATE TRIGGER a_profile_links_sync BEFORE INSERT OR UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.sync_profile_links('website_url');

-- Extend only the existing art-save allowlists, retaining current function
-- identities, permissions, expected versions and current intervening fixes.
DO $$
DECLARE signature text; body text;
BEGIN
 FOREACH signature IN ARRAY ARRAY[
  'public.profile_art_save_profile(text,jsonb,jsonb,timestamptz,uuid,boolean)',
  'public.profile_art_save_profile_v2(text,jsonb,jsonb,timestamptz,uuid,boolean,jsonb)'
 ] LOOP
  body:=pg_get_functiondef(signature::regprocedure);
  IF position('''website_url'',' IN body)=0 OR position('''profile_links''' IN body)>0 THEN RAISE EXCEPTION 'Unexpected profile save body'; END IF;
  EXECUTE replace(body,'''website_url'',','''website_url'',''profile_links'',');
 END LOOP;
END $$;

-- Catalogue save keeps its existing actor/company/revision guard and one write.
-- Full-row offer moderation already invalidates publication on material edits.
DO $$
DECLARE body text;
BEGIN
 body:=pg_get_functiondef('public.company_catalog_save(uuid,text,uuid,integer,jsonb,text[])'::regprocedure);
 IF position('images=p_images,last_editor_id=p_actor' IN body)=0
  OR position('price_on_request,images,moderation_status' IN body)=0
  OR position('p_images,''draft'',false,p_actor' IN body)=0 THEN RAISE EXCEPTION 'Unexpected catalogue save body'; END IF;
 body:=replace(body,'images=p_images,last_editor_id=p_actor','images=p_images,profile_links=CASE WHEN p_values ? ''profile_links'' THEN p_values->''profile_links'' ELSE profile_links END,last_editor_id=p_actor');
 body:=replace(body,'price_on_request,images,moderation_status','price_on_request,images,profile_links,moderation_status');
 body:=replace(body,'p_images,''draft'',false,p_actor','p_images,p_values->''profile_links'',''draft'',false,p_actor');
 EXECUTE body;
END $$;
COMMIT;

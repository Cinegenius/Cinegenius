-- Accept Arabic/Swahili in existing locale validation only. No data, grants,
-- ownership, frozen messages, quotas or worker flags are changed.
-- Account-erasure restore fingerprints must be refreshed before live activation.
DO $locales$
DECLARE
 target record; fn record; original jsonb := '{}'::jsonb; before_body text;
 after_body text; definition text; constraint_row record;
 old_list constant text := $old$('de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk')$old$;
 new_list constant text := $new$('de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk','ar','sw')$new$;
BEGIN
 PERFORM set_config('lock_timeout','5s',true);
 FOR target IN SELECT * FROM (VALUES
    ('public.bind_listing_freshness_delivery(uuid,uuid,text,jsonb)','e31216fe0bc16aaad00c6c3b7a48b7ff','de32199c7663bd7a5c9d9f46ba4518be'),
    ('public.listing_freshness_transition(uuid,text,text,bigint,bigint,uuid,text)','92044c47b787fa64cfdaaac77164fd3e','f2083723e5d218c0fe9f006392bcdf80'),
    ('public.claim_content_translation(text,text,text,text,integer,text)','2d14447cbb3c5bc59f8fadf38b929893','6bbea32662f6cd12ea2d9cbee511e44b'),
    ('public.account_erasure(text,text,uuid,jsonb)','0bab57fccd39d81a0d3105a0bdc67c6e','de65c7ae4ff8b21f94ec7ee285c3987b')
 ) AS expected(signature,old_hash,new_hash) LOOP
  SELECT p.*,p.oid AS function_oid INTO fn FROM pg_catalog.pg_proc p WHERE p.oid=to_regprocedure(target.signature);
  IF NOT FOUND OR md5(fn.prosrc) NOT IN(target.old_hash,target.new_hash) OR fn.prokind<>'f'
    OR NOT fn.prosecdef OR fn.prolang<>(SELECT oid FROM pg_catalog.pg_language WHERE lanname='plpgsql') THEN
   RAISE EXCEPTION 'Unexpected locale function: %',target.signature;
  END IF;
  original := original || jsonb_build_object(fn.function_oid::text,to_jsonb(fn)-'prosrc');
 END LOOP;
 FOR constraint_row IN SELECT c.oid,c.conname,c.conrelid,c.contype,c.convalidated,c.connoinherit,pg_get_expr(c.conbin,c.conrelid) expression
  FROM pg_catalog.pg_constraint c
  WHERE (c.conrelid='public.listing_freshness_state'::regclass AND c.conname='listing_freshness_state_provider_locale_check')
     OR (c.conrelid='content_translation_private.cache'::regclass AND c.conname='cache_locale_check') LOOP
  IF constraint_row.contype<>'c' OR NOT constraint_row.convalidated OR constraint_row.connoinherit
    OR NOT ((constraint_row.conname='listing_freshness_state_provider_locale_check' AND md5(constraint_row.expression) IN('e17894fe630db2cb05576b0ae45be334','0b430322bb21aa5e3e07cea60165f986')) OR (constraint_row.conname='cache_locale_check' AND md5(constraint_row.expression) IN('57c7dbd8fdddb61c6032a4cd76cf283b','8f6b2371af63c00188c05c16b839ee6f'))) THEN
   RAISE EXCEPTION 'Unexpected locale constraint: %',constraint_row.conname;
  END IF;
 END LOOP;
 IF (SELECT count(*) FROM pg_catalog.pg_constraint c WHERE
   (c.conrelid='public.listing_freshness_state'::regclass AND c.conname='listing_freshness_state_provider_locale_check') OR
   (c.conrelid='content_translation_private.cache'::regclass AND c.conname='cache_locale_check'))<>2 THEN RAISE EXCEPTION 'Missing locale constraints'; END IF;
 FOR target IN SELECT * FROM (VALUES
    ('public.bind_listing_freshness_delivery(uuid,uuid,text,jsonb)','e31216fe0bc16aaad00c6c3b7a48b7ff','de32199c7663bd7a5c9d9f46ba4518be'),
    ('public.listing_freshness_transition(uuid,text,text,bigint,bigint,uuid,text)','92044c47b787fa64cfdaaac77164fd3e','f2083723e5d218c0fe9f006392bcdf80'),
    ('public.claim_content_translation(text,text,text,text,integer,text)','2d14447cbb3c5bc59f8fadf38b929893','6bbea32662f6cd12ea2d9cbee511e44b'),
    ('public.account_erasure(text,text,uuid,jsonb)','0bab57fccd39d81a0d3105a0bdc67c6e','de65c7ae4ff8b21f94ec7ee285c3987b')
 ) AS expected(signature,old_hash,new_hash) LOOP
  SELECT p.*,p.oid AS function_oid INTO fn FROM pg_catalog.pg_proc p WHERE p.oid=to_regprocedure(target.signature);
  IF md5(fn.prosrc)=target.old_hash THEN
   before_body:=fn.prosrc; after_body:=replace(before_body,old_list,new_list);
   IF md5(after_body)<>target.new_hash THEN RAISE EXCEPTION 'Unexpected locale replacement'; END IF;
   definition:=pg_get_functiondef(fn.function_oid);
   EXECUTE replace(definition,before_body,after_body);
  END IF;
  SELECT p.*,p.oid AS function_oid INTO fn FROM pg_catalog.pg_proc p WHERE p.oid=to_regprocedure(target.signature);
  IF md5(fn.prosrc)<>target.new_hash OR to_jsonb(fn)-'prosrc' IS DISTINCT FROM original->fn.function_oid::text THEN
   RAISE EXCEPTION 'Locale function metadata changed';
  END IF;
 END LOOP;
 FOR constraint_row IN SELECT c.oid,c.conname,c.conrelid,pg_get_expr(c.conbin,c.conrelid) expression
  FROM pg_catalog.pg_constraint c
  WHERE (c.conrelid='public.listing_freshness_state'::regclass AND c.conname='listing_freshness_state_provider_locale_check')
     OR (c.conrelid='content_translation_private.cache'::regclass AND c.conname='cache_locale_check') LOOP
  IF constraint_row.expression NOT LIKE '%''ar''::text%' THEN
   after_body:=replace(constraint_row.expression,'''uk''::text]','''uk''::text, ''ar''::text, ''sw''::text]');
   IF after_body=constraint_row.expression THEN RAISE EXCEPTION 'Unexpected locale constraint expression'; END IF;
   EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',constraint_row.conrelid::regclass,constraint_row.conname);
   EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I CHECK (%s)',constraint_row.conrelid::regclass,constraint_row.conname,after_body);
  END IF;
 END LOOP;
END
$locales$;

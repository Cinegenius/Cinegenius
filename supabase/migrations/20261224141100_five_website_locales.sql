-- Add hi, pt-BR, ta, te and tr to delivery and account-notice validation.
-- Newsletter campaigns store the interface locale and still had the original
-- six-language check. Bring it in line with all 24 interface languages.
-- Do not rewrite queued messages, preferences, translation caches or grants.
-- Reconcile the erasure and restore fingerprints separately before activation.
DO $locales$
DECLARE
  old_list constant text := $old$('de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk','ar','sw')$old$;
  new_list constant text := $new$('de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk','ar','sw','hi','pt-BR','ta','te','tr')$new$;
  target record;
  fn pg_catalog.pg_proc%ROWTYPE;
  original_metadata jsonb;
  definition text;
  check_row record;
BEGIN
  PERFORM set_config('lock_timeout','5s',true);

  -- Pin both the body and its complete declaration, including the search path.
  -- account_erasure includes the school-clip manifest added on 22 December.
  FOR target IN SELECT * FROM (VALUES
    ('public.listing_freshness_transition(uuid,text,text,bigint,bigint,uuid,text)',
     'f2083723e5d218c0fe9f006392bcdf80','e8aed973c8331c0c1ad2bf6663a06b2e',
     'b1c978fd6d3923f24860046c675f3789','4239a1f55e285522d2a65bce7ba15bef'),
    ('public.bind_listing_freshness_delivery(uuid,uuid,text,jsonb)',
     'de32199c7663bd7a5c9d9f46ba4518be','974eda89b860be5381d3739cbc515a30',
     '1144c5fc1da064d6b347a3addef562b7','ecd825ea589a74c8b1ac8820eb9bdc47'),
    ('public.account_erasure(text,text,uuid,jsonb)',
     'fbaeb31dc179b54d1352a301f6d71a64','5931a40d71fd9ec564661bebad6b9f24',
     '9801b604ab7dcc933e165d312b7ef0b0','44132d56fe909362fbeec525d16e6677')
  ) AS expected(signature,old_body,new_body,old_def,new_def) LOOP
    SELECT * INTO fn FROM pg_catalog.pg_proc WHERE oid=to_regprocedure(target.signature);
    IF NOT FOUND OR fn.prokind<>'f' OR NOT fn.prosecdef
       OR fn.prolang<>(SELECT oid FROM pg_catalog.pg_language WHERE lanname='plpgsql')
       OR NOT has_function_privilege('service_role',fn.oid,'EXECUTE')
       OR has_function_privilege('anon',fn.oid,'EXECUTE')
       OR has_function_privilege('authenticated',fn.oid,'EXECUTE')
       OR EXISTS (SELECT 1 FROM aclexplode(coalesce(fn.proacl,acldefault('f',fn.proowner))) a
                  WHERE a.grantee NOT IN (fn.proowner,'service_role'::regrole)) THEN
      RAISE EXCEPTION 'Unexpected locale function access: %',target.signature;
    END IF;
    original_metadata := to_jsonb(fn)-'prosrc';
    definition := pg_get_functiondef(fn.oid);
    IF md5(fn.prosrc)=target.old_body AND md5(definition)=target.old_def THEN
      definition := replace(definition,old_list,new_list);
      IF md5(definition)<>target.new_def THEN
        RAISE EXCEPTION 'Unexpected locale replacement: %',target.signature;
      END IF;
      EXECUTE definition;
    END IF;
    SELECT * INTO fn FROM pg_catalog.pg_proc WHERE oid=to_regprocedure(target.signature);
    IF NOT FOUND OR md5(fn.prosrc)<>target.new_body OR md5(pg_get_functiondef(fn.oid))<>target.new_def
       OR to_jsonb(fn)-'prosrc' IS DISTINCT FROM original_metadata THEN
      RAISE EXCEPTION 'Unexpected locale function definition or metadata: %',target.signature;
    END IF;
  END LOOP;

  LOCK TABLE public.listing_freshness_state, public.newsletter_campaigns IN ACCESS EXCLUSIVE MODE;
  FOR target IN SELECT * FROM (VALUES
    ('public.listing_freshness_state'::regclass,'listing_freshness_state_provider_locale_check','provider_locale',
     '0b430322bb21aa5e3e07cea60165f986','e1daa1b4140fd4a476051e52e9946a23'),
    ('public.newsletter_campaigns'::regclass,'newsletter_campaigns_locale_check','locale',
     '7250956518fda80e95d28d51a75dcb6d','227ae8a1d573466824c56fa8fc9e71b2')
  ) AS expected(relation,check_name,column_name,old_expr,new_expr) LOOP
    SELECT c.*,md5(pg_get_expr(c.conbin,c.conrelid)) AS expression_hash INTO check_row
    FROM pg_catalog.pg_constraint c WHERE c.conrelid=target.relation AND c.conname=target.check_name;
    IF NOT FOUND OR check_row.contype<>'c' OR NOT check_row.convalidated OR check_row.connoinherit
       OR NOT check_row.conislocal OR check_row.coninhcount<>0
       OR check_row.expression_hash NOT IN (target.old_expr,target.new_expr) THEN
      RAISE EXCEPTION 'Unexpected locale constraint: %',target.check_name;
    END IF;
    IF check_row.expression_hash=target.old_expr THEN
      EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I, ADD CONSTRAINT %I CHECK (%I IN %s)',
                     target.relation,target.check_name,target.check_name,target.column_name,new_list);
      IF (SELECT md5(pg_get_expr(c.conbin,c.conrelid)) FROM pg_catalog.pg_constraint c
          WHERE c.conrelid=target.relation AND c.conname=target.check_name AND c.convalidated)
         IS DISTINCT FROM target.new_expr THEN
        RAISE EXCEPTION 'Unexpected updated locale constraint: %',target.check_name;
      END IF;
    END IF;
  END LOOP;
END
$locales$;

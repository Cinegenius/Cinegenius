-- Coordinate with the worker release. Keep frozen deliveries immutable.
-- Only the expected Reply-To check changes. Preserve existing locale checks,
-- grants, transaction locks and recipient/idempotency checks in the deployed RPC.
do $migration$
declare
  target constant regprocedure := 'public.bind_listing_freshness_delivery(uuid,uuid,text,jsonb)'::regprocedure;
  old_check constant text := $old$p_payload->>'replyTo' is distinct from 'cinegenius.co@gmail.com'$old$;
  new_check constant text := $new$p_payload->>'replyTo' is distinct from 'hello@cinegenius.co'$new$;
  definition text := pg_catalog.pg_get_functiondef(target);
  old_metadata jsonb;
begin
  perform set_config('lock_timeout','5s',true);
  if array_length(string_to_array(definition,old_check),1) <> 2
     or position(new_check in definition) <> 0 then
    raise exception 'Unexpected listing reminder mailbox check';
  end if;
  if exists (select 1 from public.listing_freshness_outbox
             where status in ('claimed','retry','pending') and frozen_payload is not null
               and frozen_payload->>'replyTo' is distinct from 'hello@cinegenius.co') then
    raise exception 'Resolve active frozen deliveries before changing the reply address';
  end if;
  select to_jsonb(p) - 'prosrc' into strict old_metadata from pg_catalog.pg_proc p where oid=target;
  execute replace(definition,old_check,new_check);
  if (select to_jsonb(p) - 'prosrc' from pg_catalog.pg_proc p where oid=target) is distinct from old_metadata
    or pg_catalog.pg_get_functiondef(target) is distinct from replace(definition,old_check,new_check)
    or has_function_privilege('anon',target,'EXECUTE')
    or has_function_privilege('authenticated',target,'EXECUTE')
    or not has_function_privilege('service_role',target,'EXECUTE') then
    raise exception 'Unexpected change to listing delivery function or permissions';
  end if;
end $migration$;

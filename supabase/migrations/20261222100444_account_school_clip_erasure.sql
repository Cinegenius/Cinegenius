BEGIN;
-- Extend the existing leased, owner-bound file manifest. Never delete Storage
-- catalogue rows directly or change retention, activation, or approval pins here.
DO $migration$
DECLARE source text; needle text; replacement text; constraint_name text; matches integer;
BEGIN
 SELECT count(*),min(conname) INTO matches,constraint_name FROM pg_constraint
 WHERE conrelid='account_erasure_private.files'::regclass AND contype='c'
 AND pg_get_constraintdef(oid) LIKE '%bucket%protected-media%message-documents%';
 IF matches<>1 THEN RAISE EXCEPTION 'school_clip_files_contract_changed'; END IF;
 EXECUTE format('ALTER TABLE account_erasure_private.files DROP CONSTRAINT %I',constraint_name);
 ALTER TABLE account_erasure_private.files ADD CONSTRAINT erasure_files_bucket
 CHECK(bucket IN('protected-media','message-documents','school-clips-v1'));

 SELECT pg_get_functiondef('public.account_erasure(text,text,uuid,jsonb)'::regprocedure) INTO source;
 needle:=$old$  select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)),'[]') into result from($old$;
 replacement:=$new$  insert into account_erasure_private.files(request_id,bucket,path)
   select r.id,'school-clips-v1',o.name from storage.objects o
   where o.bucket_id='school-clips-v1' and o.name ~ ('^'||r.owner_id||'/[a-f0-9]{32}[.]mp4$')
   and not exists(select 1 from public.media_assets m
    where m.storage_path=left(o.name,-4)||'.webp' and m.owner_user_id<>r.owner_id)
   on conflict do nothing;
  select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)),'[]') into result from($new$;
 IF array_length(string_to_array(source,needle),1) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'school_clip_prepare_contract_changed'; END IF;
 source:=replace(source,needle,replacement);
 needle:=$old$or x->>'bucket' not in('protected-media','message-documents')$old$;
 replacement:=$new$or x->>'bucket' not in('protected-media','message-documents','school-clips-v1')$new$;
 IF array_length(string_to_array(source,needle),1) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'school_clip_ack_contract_changed'; END IF;
 EXECUTE replace(source,needle,replacement);

 SELECT pg_get_functiondef('account_erasure_private.storage_guard()'::regprocedure) INTO source;
 needle:=$old$ elsif new.bucket_id in('work-mail-private','message-documents') then$old$;
 replacement:=$new$ elsif new.bucket_id='school-clips-v1' then
  account=(regexp_match(new.name,'^([A-Za-z0-9_-]{1,128})/[a-f0-9]{32}[.]mp4$'))[1];
 elsif new.bucket_id in('work-mail-private','message-documents') then$new$;
 IF array_length(string_to_array(source,needle),1) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'school_clip_storage_guard_contract_changed'; END IF;
 EXECUTE replace(source,needle,replacement);
END $migration$;
COMMIT;

-- Personal records are removed only inside the existing leased, reviewed worker.
-- Shared parents and other members' messages, media and uploads are preserved.
BEGIN;

CREATE OR REPLACE FUNCTION account_erasure_private.personal_cleanup(request uuid, token uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$
DECLARE owner text; resource record;
BEGIN
 PERFORM account_erasure_private.team_assert_lease(request,token);
 SELECT owner_id INTO STRICT owner FROM account_erasure_private.requests WHERE id=request FOR UPDATE;
 IF EXISTS(SELECT 1 FROM account_erasure_private.files WHERE request_id=request AND removed_at IS NULL) THEN
  RAISE EXCEPTION 'personal_files_pending' USING errcode='PT409';
 END IF;
 -- A failed/ambiguous Storage delete cannot remove the attachment journal.
 IF EXISTS(SELECT 1 FROM public.message_attachments a WHERE a.owner_user_id=owner AND NOT EXISTS(
  SELECT 1 FROM account_erasure_private.files f WHERE f.request_id=request AND f.path=a.storage_path
   AND f.bucket=CASE WHEN a.mime_type LIKE 'image/%' THEN 'protected-media' ELSE 'message-documents' END AND f.removed_at IS NOT NULL)) THEN
  RAISE EXCEPTION 'personal_files_pending' USING errcode='PT409';
 END IF;
 DELETE FROM public.media_assets m USING public.message_attachments a
 WHERE m.owner_user_id=owner AND m.source_type='message' AND a.owner_user_id=owner
 AND a.storage_path=m.storage_path AND a.reference_url=m.reference_url AND a.message_id::text=m.source_id
 AND a.mime_type=m.mime_type AND a.mime_type LIKE 'image/%'
 AND EXISTS(SELECT 1 FROM account_erasure_private.files f WHERE f.request_id=request AND f.bucket='protected-media' AND f.path=m.storage_path AND f.removed_at IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM public.message_attachments other WHERE other.reference_url=m.reference_url AND other.owner_user_id<>owner);
 DELETE FROM public.message_attachments WHERE owner_user_id=owner;
 UPDATE public.messages m SET sender_id='deleted-account',content='',hidden_for_sender_at=NULL
 WHERE m.sender_id=owner AND EXISTS(SELECT 1 FROM public.message_attachments a WHERE a.message_id=m.id AND a.owner_user_id<>owner);
 DELETE FROM public.messages WHERE sender_id=owner;
 DELETE FROM public.conversation_members WHERE user_id=owner;
 -- Do not race a provider send already in flight. Obsolete personal reminder
 -- snapshots are removed; shared offers and their publication remain unchanged.
 IF EXISTS(SELECT 1 FROM public.listing_freshness_outbox WHERE provider_user_id=owner AND lease_until>clock_timestamp()) THEN
  RAISE EXCEPTION 'personal_delivery_pending' USING errcode='PT409';
 END IF;
 DELETE FROM public.listing_freshness_outbox WHERE provider_user_id=owner;
 DELETE FROM public.listing_freshness_state WHERE provider_user_id=owner;
 -- Keep peers' conversations, including their attachments. No message cascade.
 UPDATE public.conversations SET
  sender_id=CASE WHEN sender_id=owner THEN 'deleted-account' ELSE sender_id END,
  receiver_id=CASE WHEN receiver_id=owner THEN NULL ELSE receiver_id END,
  created_by=CASE WHEN created_by=owner THEN NULL ELSE created_by END,
  support_user_id=CASE WHEN support_user_id=owner THEN 'deleted-account' ELSE support_user_id END,
  support_target_id=CASE WHEN support_user_id=owner AND support_target_type='profile' THEN 'deleted-account' ELSE support_target_id END,
  support_target_label=CASE WHEN support_user_id=owner AND support_target_type='profile' THEN '' ELSE support_target_label END,
  support_edit_url=CASE WHEN support_user_id=owner THEN '' ELSE support_edit_url END,
  support_idempotency_key=CASE WHEN support_user_id=owner THEN id::text ELSE support_idempotency_key END
 WHERE owner IN(sender_id,receiver_id,created_by,support_user_id);
 UPDATE public.projects SET created_by=NULL WHERE created_by=owner;
 -- Authorship is not ownership of shared service/editorial content.
 FOR resource IN SELECT * FROM (VALUES
  ('offer_moderation_events','actor_user_id'),
  ('organization_moderation_events','actor_user_id'),
  ('organization_access_events','actor_user_id'),
  ('organization_editorial_events','actor_user_id'),
  ('listing_freshness_events','actor_user_id')
 ) AS rows(table_name,field) LOOP
  IF to_regclass(format('public.%I',resource.table_name)) IS NOT NULL THEN
   EXECUTE format('UPDATE public.%I SET %I=''deleted-account'' WHERE %I=$1',resource.table_name,resource.field,resource.field) USING owner;
  END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION account_erasure_private.personal_cleanup(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

INSERT INTO account_erasure_private.delete_rules(position,schema_name,table_name,field) VALUES
 (510,'public','friendships','sender_id'),(511,'public','friendships','receiver_id'),
 (512,'public','blocks','blocker_id'),(513,'public','blocks','blocked_id'),
 (514,'public','company_members','user_id'),(515,'public','organization_members','user_id'),
 (516,'public','messaging_operations','actor_user_id'),(517,'public','support_contact_sends','user_id'),
 (518,'public','support_message_sends','actor_user_id'),(519,'public','setup_reminder_members','user_id'),
 (520,'public','recommendations','author_id'),(521,'public','recommendations','recipient_id'),
 (522,'public','profile_image_comments','author_id'),(523,'public','profile_image_comments','profile_id'),
 (524,'public','profile_image_likes','profile_id'),(525,'public','profile_image_ratings','profile_id'),
 (526,'public','profile_views','profile_id'),(527,'public','profile_view_daily','profile_id'),
 (528,'public','reviews','reviewer_id'),(529,'public','project_credit_responses','user_id'),
 (530,'public','project_credits','user_id');

-- Acknowledgements identify bucket AND key; equal names in different buckets
-- must never acknowledge each other. Legacy clients retain protected-media only.
DO $$ DECLARE constraint_name text; count_constraints integer; source text; needle text; replacement text;
BEGIN
 SELECT count(*),min(conname) INTO count_constraints,constraint_name FROM pg_constraint
 WHERE conrelid='account_erasure_private.files'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%bucket%protected-media%';
 IF count_constraints<>1 THEN RAISE EXCEPTION 'erasure_files_contract_changed';END IF;
 EXECUTE format('ALTER TABLE account_erasure_private.files DROP CONSTRAINT %I',constraint_name);
 ALTER TABLE account_erasure_private.files ADD CONSTRAINT erasure_files_bucket CHECK(bucket IN('protected-media','message-documents'));
 SELECT pg_get_functiondef('public.account_erasure(text,text,uuid,jsonb)'::regprocedure) INTO source;
 needle:=$old$if exists(select 1 from public.media_assets where owner_user_id=r.owner_id and (legacy_reference is not null or source_type not in('profile','project_draft')))$old$;
 replacement:=$new$if exists(select 1 from public.media_assets m where m.owner_user_id=r.owner_id and (m.legacy_reference is not null or (m.source_type not in('profile','project_draft') and not (
   m.source_type='message' and exists(select 1 from public.message_attachments a join public.messages msg on msg.id=a.message_id
    where a.owner_user_id=r.owner_id and msg.sender_id=r.owner_id and a.message_id::text=m.source_id
    and a.storage_path=m.storage_path and a.reference_url=m.reference_url and a.mime_type=m.mime_type and a.mime_type like 'image/%')
   and not exists(select 1 from public.message_attachments other where other.reference_url=m.reference_url and other.owner_user_id<>r.owner_id)
  ))))$new$;
 IF strpos(source,needle)=0 OR array_length(string_to_array(source,needle),1)<>2 THEN RAISE EXCEPTION 'message_media_contract_changed';END IF;
 source:=replace(source,needle,replacement);
 needle:=$old$  select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)),'[]') into result from($old$;
 replacement:=$new$  insert into account_erasure_private.files(request_id,bucket,path)
   select r.id,CASE WHEN a.mime_type LIKE 'image/%' THEN 'protected-media' ELSE 'message-documents' END,a.storage_path
   from public.message_attachments a where a.owner_user_id=r.owner_id on conflict do nothing;
  insert into account_erasure_private.files(request_id,bucket,path)
   select r.id,'message-documents',o.name from storage.objects o where o.bucket_id='message-documents'
   and o.name ~ ('^'||r.owner_id||'/[a-fA-F0-9]{32}[.](pdf|docx|txt)$')
   and not exists(select 1 from public.message_attachments a where a.storage_path=o.name and a.owner_user_id<>r.owner_id) on conflict do nothing;
  select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)),'[]') into result from($new$;
 IF strpos(source,needle)=0 OR array_length(string_to_array(source,needle),1)<>2 THEN RAISE EXCEPTION 'prepare_contract_changed';END IF;
 source:=replace(source,needle,replacement);
 needle:=substring(source from ' if p_action=''files_removed'' then[\s\S]*? if p_action=''cleanup'' then');
 IF needle IS NULL THEN RAISE EXCEPTION 'files_removed_contract_changed';END IF;
 replacement:=$new$ if p_action='files_removed' then
  if p_payload ? 'files' then result:=p_payload->'files';
  else
   if jsonb_typeof(p_payload->'paths') is distinct from 'array' then raise exception 'invalid' using errcode='PT400';end if;
   select coalesce(jsonb_agg(jsonb_build_object('bucket','protected-media','path',value)),'[]') into result from jsonb_array_elements_text(p_payload->'paths');
  end if;
  if jsonb_typeof(result) is distinct from 'array' or jsonb_array_length(result)>100 or exists(
   select 1 from jsonb_array_elements(result) x where jsonb_typeof(x) is distinct from 'object'
   or x->>'bucket' not in('protected-media','message-documents') or x->>'bucket' is null or x->>'path' is null
   or not exists(select 1 from account_erasure_private.files f where f.request_id=r.id and f.bucket=x->>'bucket' and f.path=x->>'path')) then raise exception 'invalid' using errcode='PT400';end if;
  if exists(select 1 from jsonb_array_elements(result) x join storage.objects o on o.bucket_id=x->>'bucket' and o.name=x->>'path') then raise exception 'storage_remaining' using errcode='PT409';end if;
  update account_erasure_private.files f set removed_at=clock_timestamp() where request_id=r.id
   and exists(select 1 from jsonb_array_elements(result) x where f.bucket=x->>'bucket' and f.path=x->>'path');
  return '{}';
 end if;
 if p_action='cleanup' then$new$;
 source:=replace(source,needle,replacement);
 needle:=$old$  -- Delete safe personal records;$old$;
 replacement:=$new$  perform account_erasure_private.personal_cleanup(r.id,r.lease);
  -- Delete safe personal records;$new$;
 IF strpos(source,needle)=0 THEN RAISE EXCEPTION 'cleanup_contract_changed';END IF;
 source:=replace(source,needle,replacement);
 EXECUTE source;
 SELECT pg_get_functiondef('account_erasure_private.storage_guard()'::regprocedure) INTO source;
 needle:=$old$elsif new.bucket_id='work-mail-private' then$old$;
 IF strpos(source,needle)=0 THEN RAISE EXCEPTION 'storage_guard_contract_changed';END IF;
 source:=replace(source,needle,$new$elsif new.bucket_id in('work-mail-private','message-documents') then$new$);
 EXECUTE source;
END $$;
-- Review fingerprints and active flags are intentionally NOT updated here.
COMMIT;

-- Read-only actual function exports, 2026-12-07 16:58:54Z. No customer rows.
-- Isolated synthetic fixture only; source catalog SHA256 fdc423479a2b277471d0bb352e2e268f045cfbb19133ab578f06769a58afb759.
CREATE OR REPLACE FUNCTION public.account_erasure(p_actor text, p_action text, p_id uuid DEFAULT NULL::uuid, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET lock_timeout TO '2s'
AS $function$
declare r account_erasure_private.requests%rowtype; cfg account_erasure_private.policy%rowtype; resource record;
 result jsonb; cursor_row account_erasure_private.requests%rowtype; days integer;
begin
 if p_actor is null or p_actor !~ '^[A-Za-z0-9_-]{3,128}$' or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'invalid' using errcode='PT400';end if;
 select * into cfg from account_erasure_private.policy where singleton;
 if p_action='policy_read' then return to_jsonb(cfg)||jsonb_build_object('active_cleanup_ready',account_erasure_private.active_ready());end if;
 if p_action='policy_save' then
  if p_payload->>'revision' is distinct from cfg.revision::text or jsonb_typeof(p_payload->'enabled') is distinct from 'boolean' then raise exception 'conflict' using errcode='PT409';end if;
  update account_erasure_private.policy set enabled=(p_payload->>'enabled')::boolean,evidence=p_payload->>'evidence',valid_until=(p_payload->>'validUntil')::timestamptz,
   backup_days=(p_payload->>'backupDays')::integer,provider_days=(p_payload->>'providerDays')::integer,receipt_days=(p_payload->>'receiptDays')::integer,
   revision=revision+1,updated_by=p_actor,updated_at=clock_timestamp() where singleton and revision=cfg.revision returning * into cfg;
  if not found then raise exception 'conflict' using errcode='PT409';end if;
  if cfg.enabled and (cfg.valid_until<=clock_timestamp() or cfg.valid_until>clock_timestamp()+interval '1 year') then raise exception 'invalid' using errcode='PT400';end if;
  insert into account_erasure_private.policy_history(revision,snapshot) values(cfg.revision,to_jsonb(cfg));
  return to_jsonb(cfg);
 end if;
 if p_action in('request','external_deleted') then
  if not exists(select 1 from workspace_team_file_purge_private.account_restore_acks where actor_hash=account_erasure_private.team_actor_hash(p_actor)) then raise exception 'account_restore_ack_required' using errcode='PT409';end if;
  if not pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||p_actor,0)) then raise exception 'busy' using errcode='PT409';end if;
  insert into account_erasure_private.requests(owner_id,source) values(p_actor,case when p_action='external_deleted' then 'clerk_webhook' else 'self_service' end)
   on conflict(owner_id) do nothing returning * into r;
  if found then insert into account_erasure_private.events(request_id,actor_id,action) values(r.id,p_actor,'requested');
  else select * into r from account_erasure_private.requests where owner_id=p_actor for update nowait;end if;
  insert into public.user_settings(user_id,ghost_mode,profile_visibility,show_in_home_crew) values(p_actor,true,'private',false)
   on conflict(user_id) do update set ghost_mode=true,profile_visibility='private',show_in_home_crew=false;
  if p_action='external_deleted' and r.identity_deleted_at is null then
   update account_erasure_private.requests set identity_deleted_at=clock_timestamp(),updated_at=clock_timestamp(),revision=revision+1 where id=r.id returning * into r;
   insert into account_erasure_private.events(request_id,actor_id,action) values(r.id,p_actor,'external_identity_deleted');
  end if;
  return account_erasure_private.summary(r);
 end if;
 if p_action='read_own' then select * into r from account_erasure_private.requests where owner_id=p_actor;return case when found then account_erasure_private.summary(r) else null end;end if;
 if p_action='list' then
  if p_id is not null then select * into cursor_row from account_erasure_private.requests where id=p_id;if not found then raise exception 'invalid_cursor' using errcode='PT400';end if;end if;
  select coalesce(jsonb_agg(to_jsonb(rows)),'[]') into result from(
   select id,owner_id,state,requested_at,response_due_at,revision,reason,attempts,active_removed_at,completed_at from account_erasure_private.requests
   where p_id is null or(requested_at,id)>(cursor_row.requested_at,cursor_row.id) order by requested_at,id limit 51) rows;return result;
 end if;
 if p_action='claim' then
  if NOT account_erasure_private.closure_ready() AND NOT account_erasure_private.active_ready() then return jsonb_build_object('disabled',true);end if;
  -- Completed receipts expire only according to the reviewed policy snapshot.
  for r in select * from account_erasure_private.requests where state='completed' and purge_after<=clock_timestamp() limit 20 for update skip locked loop
   delete from account_erasure_private.requests where id=r.id;
   delete from public.user_settings where user_id=r.owner_id;
  end loop;
  select * into r from account_erasure_private.requests where (state in('pending','running','waiting') or(state='needs_review' and alerted_at is null)) and due_at<=clock_timestamp()
   and(lease_until is null or lease_until<=clock_timestamp()) and(p_id is null or id=p_id)
   and(state<>'waiting' or active_notice_at is null or clock_timestamp()>=active_removed_at+make_interval(days=>greatest(backup_days,provider_days,cfg.backup_days,cfg.provider_days))) order by requested_at limit 1 for update skip locked;
  if not found then return null;end if;
  update account_erasure_private.requests set lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '4 minutes',attempts=attempts+1,
   state=case when state in('waiting','needs_review') then state else 'running' end,policy_revision=coalesce(policy_revision,cfg.revision),
   backup_days=greatest(backup_days,cfg.backup_days),provider_days=greatest(provider_days,cfg.provider_days),receipt_days=greatest(receipt_days,cfg.receipt_days),
   revision=revision+1,updated_at=clock_timestamp() where id=r.id returning * into r;
  return jsonb_build_object('id',r.id,'ownerId',r.owner_id,'token',r.lease,'state',r.state,'identityDeleted',r.identity_deleted_at is not null,'identityReady',r.identity_ready_at is not null);
 end if;
 select * into r from account_erasure_private.requests where id=p_id for update nowait;
 if not found then raise exception 'not_found' using errcode='PT404';end if;
 if p_action='admin_read' then return (to_jsonb(r)-'lease'-'notification_email')||jsonb_build_object('inventory',account_erasure_private.inventory(r.owner_id));end if;
 if p_action='retry' then
  if p_payload->>'revision' is distinct from r.revision::text or r.state not in('needs_review','pending') then raise exception 'conflict' using errcode='PT409';end if;
  update account_erasure_private.requests set state=case when active_removed_at is null then 'pending' else 'waiting' end,reason=null,attempts=0,alerted_at=null,due_at=clock_timestamp(),revision=revision+1 where id=r.id;
  insert into account_erasure_private.events(request_id,actor_id,action) values(r.id,p_actor,'retry');return jsonb_build_object('queued',true);
 end if;
 if r.lease is null or r.lease_until is null or p_payload->>'token' is null or r.lease::text is distinct from p_payload->>'token' or r.lease_until<=clock_timestamp() or r.state not in('running','waiting','needs_review') then raise exception 'conflict' using errcode='PT409';end if;
 if p_action='alert_sent' and r.state='needs_review' then
  update account_erasure_private.requests set alerted_at=clock_timestamp(),lease=null,lease_until=null where id=r.id;return '{}';
 end if;
 if p_action='continue' then
  update account_erasure_private.requests set lease=null,lease_until=null,due_at=clock_timestamp(),attempts=0 where id=r.id;return '{}';
 end if;
 if p_action='failed' then
  update account_erasure_private.requests set state=case when attempts>=8 then 'needs_review' else state end,
   reason='worker_unavailable',lease=null,lease_until=null,due_at=clock_timestamp()+make_interval(secs=>least(3600,30*power(2,least(attempts,7)))::integer),revision=revision+1 where id=r.id;
  insert into account_erasure_private.events(request_id,actor_id,action) values(r.id,p_actor,'worker_unavailable');return '{}';
 end if;
 if p_action='review_required' then
  if p_payload->>'reason' is null or p_payload->>'reason' not in('account_data_remaining','legacy_media','schema_changed','provider_review') then raise exception 'invalid' using errcode='PT400';end if;
  update account_erasure_private.requests set state='needs_review',reason=p_payload->>'reason',alerted_at=null,due_at=clock_timestamp(),lease=null,lease_until=null,revision=revision+1 where id=r.id;
  insert into account_erasure_private.events(request_id,actor_id,action,detail) values(r.id,p_actor,'review_required',jsonb_build_object('reason',p_payload->>'reason'));return '{}';
 end if;
 if NOT account_erasure_private.closure_ready() AND NOT account_erasure_private.active_ready() then raise exception 'policy_required' using errcode='PT409';end if;
 -- Unknown closure can never send the old active/complete promises or acknowledge
 -- either notice, including a stale notice claim that predates policy rollback.
 if p_action in('notice','notice_sent') AND NOT account_erasure_private.closure_ready() then
  if p_action='notice' then return jsonb_build_object('review','provider_review');end if;
  raise exception 'closure_required' using errcode='PT409';
 end if;
 -- Drift and disabled safety triggers prevent automated deletion, not just its acknowledgement.
 if not exists(select 1 from account_erasure_private.schema_review where fingerprint=account_erasure_private.fingerprint())
 or exists(select 1 from account_erasure_private.guarded_tables g where not exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
  where n.nspname=g.schema_name and c.relname=g.table_name and t.tgname='account_erasure_activity' and t.tgenabled in('O','A')))
 or not exists(select 1 from pg_trigger where tgrelid='public.user_settings'::regclass and tgname='account_erasure_visibility' and tgenabled in('O','A'))
 or not exists(select 1 from pg_trigger where tgrelid='storage.objects'::regclass and tgname='account_erasure_storage' and tgenabled in('O','A')) then
  return jsonb_build_object('review','schema_changed');
 end if;
 if p_action in('prepare','cleanup','identity_prepare','identity_deleted','notice','notice_sent') then
  if not exists(select 1 from account_erasure_private.team_review where fingerprint=account_erasure_private.team_fingerprint()) or not exists(select 1 from pg_trigger where tgrelid='account_erasure_private.requests'::regclass and tgname='team_account_block' and tgenabled in('O','A')) or not exists(select 1 from pg_trigger where tgrelid='account_erasure_private.requests'::regclass and tgname='team_request_purge' and tgenabled in('O','A')) then raise exception 'team_erasure_review_required' using errcode='PT409';end if;
  if not account_erasure_private.team_done(r.id) then raise exception 'team_erasure_pending' using errcode='PT409';end if;
 end if;
 if p_action='prepare' then
  -- Legacy originals/CDN copies need their separately verified cutover. Shared
  -- canonical parents are never reclassified merely because the uploader leaves.
  if exists(select 1 from public.media_assets where owner_user_id=r.owner_id and (legacy_reference is not null or source_type not in('profile','project_draft')))
   or exists(select 1 from public.profiles p where p.user_id=r.owner_id and
    jsonb_build_array(p.avatar_url,p.cover_image_url,p.portfolio_images,p.profile_images)::text ~ 'https?://') then
   return jsonb_build_object('review','legacy_media');
  end if;
  insert into account_erasure_private.files(request_id,bucket,path)
   select r.id,'protected-media',storage_path from public.media_assets where owner_user_id=r.owner_id on conflict do nothing;
  -- Exact owner segment only, including unbound files left by interrupted uploads.
  insert into account_erasure_private.files(request_id,bucket,path)
   select r.id,'protected-media',o.name from storage.objects o where o.bucket_id='protected-media'
   and (regexp_match(o.name,'^(?:(?:profile-media/avatars|profile-media|avatars)/)?([A-Za-z0-9_-]{1,128})/[a-fA-F0-9]{32}\.(?:jpg|png|webp)$'))[1]=r.owner_id
   and not exists(select 1 from public.media_assets m where m.storage_path=o.name and m.owner_user_id<>r.owner_id) on conflict do nothing;
  select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)),'[]') into result from(
   select bucket,path from account_erasure_private.files where request_id=r.id and removed_at is null order by path limit 100) f;
  return jsonb_build_object('files',result);
 end if;
 if p_action='files_removed' then
  if jsonb_typeof(p_payload->'paths') is distinct from 'array' or jsonb_array_length(p_payload->'paths')>100 then raise exception 'invalid' using errcode='PT400';end if;
  -- Independently confirm absence in the storage catalogue after the Storage API.
  if exists(select 1 from account_erasure_private.files f join storage.objects o on o.bucket_id=f.bucket and o.name=f.path
   where f.request_id=r.id and p_payload->'paths' ? f.path) then raise exception 'storage_remaining' using errcode='PT409';end if;
  update account_erasure_private.files set removed_at=clock_timestamp() where request_id=r.id and p_payload->'paths' ? path;
  return '{}';
 end if;
 if p_action='cleanup' then
  if jsonb_typeof(p_payload->'rateDigests') is distinct from 'array' or jsonb_array_length(p_payload->'rateDigests')>2
   or exists(select 1 from jsonb_array_elements_text(p_payload->'rateDigests') d where d !~ '^[a-f0-9]{64}$') then raise exception 'invalid' using errcode='PT400';end if;
  update account_erasure_private.requests set rate_digests=array(select jsonb_array_elements_text(p_payload->'rateDigests')) where id=r.id;
  if to_regclass('public.rate_limit_buckets') is not null then
   execute 'delete from public.rate_limit_buckets where $1=any(string_to_array(key,'':'')) or split_part(reverse(key),'':'',1)=any(select reverse(d) from unnest($2::text[]) d) or window_end<clock_timestamp()-interval ''1 hour'''
    using r.owner_id,array(select jsonb_array_elements_text(p_payload->'rateDigests'));
  end if;
  if exists(select 1 from account_erasure_private.files where request_id=r.id and removed_at is null) then return jsonb_build_object('more',true);end if;
  -- Delete safe personal records; shared/business/audit/mail/shot records remain
  -- explicit exceptions. Never cascade a conversation or someone else's project.
  if to_regclass('profile_art_private.claims') is not null then
   execute 'update profile_art_private.artworks set state=''retired'' where id in(select artwork_id from profile_art_private.claims where user_id=$1)' using r.owner_id;
  end if;
  for resource in select * from account_erasure_private.delete_rules order by position loop
   if to_regclass(format('%I.%I',resource.schema_name,resource.table_name)) is not null then
    execute format('delete from %I.%I where %I=$1',resource.schema_name,resource.table_name,resource.field) using r.owner_id;
   end if;
  end loop;
  if to_regclass('content_translation_private.cache') is not null then
   execute 'delete from content_translation_private.cache where kind=''profile'' and source_id=$1' using r.owner_id;
  end if;
  if to_regclass('content_translation_private.usage') is not null then
   execute 'delete from content_translation_private.usage where principal=encode(sha256(convert_to(''content-translation:''||day::text||'':''||$1,''UTF8'')),''hex'')' using r.owner_id;
  end if;
  delete from public.media_assets where owner_user_id=r.owner_id and (source_type is null or source_type in('profile','project_draft'))
   and exists(select 1 from account_erasure_private.files f where f.request_id=r.id and f.path=storage_path and f.removed_at is not null);
  delete from public.profiles where user_id=r.owner_id;
  result=account_erasure_private.inventory(r.owner_id);
  if jsonb_array_length(result)>0 then return jsonb_build_object('review','account_data_remaining');end if;
  return jsonb_build_object('ready',true);
 end if;
 if p_action='identity_prepare' then
  if jsonb_array_length(account_erasure_private.inventory(r.owner_id))>0 then raise exception 'data_remaining' using errcode='PT409';end if;
  if p_payload->>'email' is null or length(p_payload->>'email') not between 3 and 254 or p_payload->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+$'
   or p_payload->>'locale' is null or p_payload->>'locale' not in('de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk') then raise exception 'invalid' using errcode='PT400';end if;
  update account_erasure_private.requests set identity_ready_at=coalesce(identity_ready_at,clock_timestamp()),notification_email=p_payload->>'email',notification_locale=p_payload->>'locale' where id=r.id;
  return '{}';
 end if;
 if p_action='identity_deleted' then
  if r.identity_ready_at is null then raise exception 'provider_review' using errcode='PT409';end if;
  if jsonb_array_length(account_erasure_private.inventory(r.owner_id))>0 or exists(select 1 from account_erasure_private.files where request_id=r.id and removed_at is null) then raise exception 'data_remaining' using errcode='PT409';end if;
  update account_erasure_private.requests set identity_deleted_at=coalesce(identity_deleted_at,clock_timestamp()),active_removed_at=coalesce(active_removed_at,clock_timestamp()),
   state='waiting',lease=null,lease_until=null,due_at=clock_timestamp(),reason=null,revision=revision+1 where id=r.id;
  insert into account_erasure_private.events(request_id,actor_id,action) values(r.id,p_actor,'active_removed');return jsonb_build_object('state','waiting');
 end if;
 if p_action='notice' and r.state='waiting' then
  if r.notification_email is null or r.active_removed_at is null then raise exception 'notice_missing' using errcode='PT409';end if;
  if jsonb_array_length(account_erasure_private.inventory(r.owner_id))>0 then return jsonb_build_object('review','account_data_remaining');end if;
  return jsonb_build_object('email',r.notification_email,'locale',r.notification_locale,'kind',case when r.active_notice_at is null then 'active' else 'complete' end,
   'ready',r.active_notice_at is null or clock_timestamp()>=r.active_removed_at+make_interval(days=>greatest(r.backup_days,r.provider_days,cfg.backup_days,cfg.provider_days)));
 end if;
 if p_action='notice_sent' and r.state='waiting' then
  if p_payload->>'kind'='active' and r.active_notice_at is null then
   update account_erasure_private.requests set active_notice_at=clock_timestamp(),due_at=active_removed_at+make_interval(days=>greatest(backup_days,provider_days)),lease=null,lease_until=null,attempts=0 where id=r.id;
   return jsonb_build_object('state','waiting');
  end if;
  if p_payload->>'kind' is distinct from 'complete' or r.active_notice_at is null or clock_timestamp()<r.active_removed_at+make_interval(days=>greatest(r.backup_days,r.provider_days,cfg.backup_days,cfg.provider_days)) then raise exception 'not_due' using errcode='PT409';end if;
  update account_erasure_private.requests set state='completed',completed_at=clock_timestamp(),purge_after=clock_timestamp()+make_interval(days=>receipt_days),notification_email=null,lease=null,lease_until=null,revision=revision+1 where id=r.id;
  delete from account_erasure_private.files where request_id=r.id;
  insert into account_erasure_private.events(request_id,actor_id,action) values(r.id,p_actor,'completed');return jsonb_build_object('state','completed');
 end if;
 raise exception 'invalid_action' using errcode='PT400';
exception when lock_not_available then raise exception 'busy' using errcode='PT409';
end $function$;

CREATE OR REPLACE FUNCTION account_erasure_private.write_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare account text; field text;
begin
 IF TG_OP='UPDATE' AND TG_TABLE_SCHEMA='public' AND TG_TABLE_NAME IN('workspace_team_files','workspace_team_file_versions') AND public.workspace_team_file_working_scrub_allowed(TG_TABLE_NAME,to_jsonb(OLD),to_jsonb(NEW)) THEN RETURN NEW;END IF;
 if tg_op='UPDATE' and tg_table_schema='public' and tg_table_name='workspace_team_file_operations' and (account_erasure_private.team_receipt_scrub_allowed(to_jsonb(old),to_jsonb(new)) or workspace_team_file_purge_private.receipt_scrub_allowed(to_jsonb(old),to_jsonb(new))) then return new;end if;
 foreach field in array tg_argv loop
  account=to_jsonb(new)->>field;
  if account is null or account='erased-team-actor' then continue; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||account,0)) then raise exception 'busy' using errcode='PT409'; end if;
  if public.workspace_team_file_actor_blocked(account) then
   raise exception 'erasure_pending' using errcode='PT409';
  end if;
 end loop;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION account_erasure_private.active_ready()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 SELECT EXISTS(SELECT 1 FROM account_erasure_private.active_runtime WHERE singleton AND enabled AND length(evidence) BETWEEN 20 AND 1000 AND valid_until>clock_timestamp())
 AND EXISTS(SELECT 1 FROM account_erasure_private.schema_review WHERE fingerprint=account_erasure_private.fingerprint())
 AND EXISTS(SELECT 1 FROM account_erasure_private.team_review WHERE fingerprint=account_erasure_private.team_fingerprint())
$function$;

CREATE OR REPLACE FUNCTION account_erasure_private.inventory(account text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare resource record; predicate text; matched bigint; result jsonb='[]';
begin
 for resource in select * from account_erasure_private.guarded_tables order by schema_name,table_name loop
  select string_agg(format('%I=$1',field),' or ') into predicate from unnest(resource.fields) field;
  execute format('select count(*) from %I.%I where %s',resource.schema_name,resource.table_name,predicate) into matched using account;
  if matched>0 then result=result||jsonb_build_array(jsonb_build_object('schema',resource.schema_name,'table',resource.table_name,'matchingRows',matched));end if;
 end loop;
 if to_regclass('public.rate_limit_buckets') is not null then
  execute 'select count(*) from public.rate_limit_buckets where $1=any(string_to_array(key,'':'')) or split_part(reverse(key),'':'',1)=any(select reverse(d) from account_erasure_private.requests r,unnest(r.rate_digests) d where r.owner_id=$1)' into matched using account;
  if matched>0 then result=result||jsonb_build_array(jsonb_build_object('schema','public','table','rate_limit_buckets','matchingRows',matched));end if;
 end if;
 select count(*) into matched from storage.objects where account=any(string_to_array(name,'/'));
 if matched>0 then result=result||jsonb_build_array(jsonb_build_object('schema','storage','table','objects','matchingRows',matched));end if;
 select count(*) into matched from account_erasure_private.policy_history where snapshot->>'updated_by'=account;
 if matched>0 then result=result||jsonb_build_array(jsonb_build_object('schema','account_erasure_private','table','policy_history','matchingRows',matched));end if;
 select count(*) into matched from account_erasure_private.policy where updated_by=account;
 if matched>0 then result=result||jsonb_build_array(jsonb_build_object('schema','account_erasure_private','table','policy','matchingRows',matched));end if;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION account_erasure_private.team_assert_lease(request uuid, token uuid)
 RETURNS account_erasure_private.requests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE r account_erasure_private.requests;cfg account_erasure_private.policy;
BEGIN
 SELECT * INTO r FROM account_erasure_private.requests WHERE id=request;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_erasure_request';END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||r.owner_id,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_busy';END IF;
 SELECT * INTO r FROM account_erasure_private.requests WHERE id=request FOR UPDATE NOWAIT;
 IF r.state IS DISTINCT FROM 'running' OR token IS NULL OR r.lease IS NULL OR r.lease_until IS NULL OR r.lease IS DISTINCT FROM token OR r.lease_until<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_lease';END IF;
 SELECT * INTO cfg FROM account_erasure_private.policy WHERE singleton;
 IF (NOT account_erasure_private.closure_ready() AND NOT account_erasure_private.active_ready()) OR NOT EXISTS(SELECT 1 FROM account_erasure_private.schema_review WHERE fingerprint=account_erasure_private.fingerprint()) OR NOT EXISTS(SELECT 1 FROM account_erasure_private.team_review WHERE fingerprint=account_erasure_private.team_fingerprint()) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_review_required';END IF;
 IF EXISTS(SELECT 1 FROM account_erasure_private.guarded_tables g WHERE NOT EXISTS(SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=g.schema_name AND c.relname=g.table_name AND t.tgname='account_erasure_activity' AND t.tgenabled IN('O','A')))
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='account_erasure_private.requests'::regclass AND tgname='team_account_block' AND tgenabled IN('O','A')) OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='account_erasure_private.requests'::regclass AND tgname='team_request_purge' AND tgenabled IN('O','A'))
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='storage.objects'::regclass AND tgname='account_erasure_storage' AND tgenabled IN('O','A')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_guards';END IF;
 RETURN r;
EXCEPTION WHEN lock_not_available THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_busy';
END $function$;

CREATE OR REPLACE FUNCTION public.country_admin_erase_account(p_actor text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE target record;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR length(p_actor)>160 THEN RAISE SQLSTATE '22023'; END IF;
 -- No client can call this. The authenticated erasure route / signed identity
 -- webhook supplies the account. Remove access before identity is invalidated.
 DELETE FROM service_review_grants WHERE user_id=p_actor;
 -- Personal cases must be cleared even when a signed identity-deletion webhook
 -- arrives before the legacy source cleanup. Shared company/catalogue records stay.
 FOR target IN
  SELECT 'person'::text kind,p_actor source_id
  UNION SELECT 'verification',id::text FROM verification_requests WHERE user_id=p_actor
  UNION SELECT 'support',id::text FROM conversations WHERE support_user_id=p_actor
  UNION SELECT 'project_draft',id::text FROM project_drafts WHERE user_id=p_actor
  UNION SELECT 'listing',id::text FROM listings WHERE user_id=p_actor AND company_id IS NULL
  UNION SELECT 'community',id::text FROM community_posts WHERE author_id=p_actor
  UNION SELECT 'report',id::text FROM reports WHERE reporter_id=p_actor OR (target_type IN ('user','profile') AND target_id=p_actor)
 LOOP
  DELETE FROM country_admin_work w WHERE w.kind=target.kind AND w.source_id=target.source_id;
  DELETE FROM country_admin_routing r WHERE r.kind=target.kind AND r.source_id=target.source_id;
  DELETE FROM country_admin_events e WHERE e.kind=target.kind AND e.source_id=target.source_id;
 END LOOP;
 -- Keep other teams' cases and their business records, without the departed
 -- worker's identity or an assignment that nobody can take over.
 UPDATE country_admin_work SET assigned_to=CASE WHEN assigned_to=p_actor THEN NULL ELSE assigned_to END,
  state=CASE WHEN assigned_to=p_actor AND state='in_progress' THEN 'open' ELSE state END,
  note=CASE WHEN updated_by=p_actor THEN '' ELSE note END,
  updated_by=CASE WHEN updated_by=p_actor THEN 'deleted-account' ELSE updated_by END,
  revision=revision+1,updated_at=clock_timestamp() WHERE assigned_to=p_actor OR updated_by=p_actor;
 UPDATE country_admin_routing SET updated_by='deleted-account',revision=revision+1,updated_at=clock_timestamp() WHERE updated_by=p_actor;
 UPDATE country_admin_events SET actor='deleted-account',reason='' WHERE actor=p_actor;
END $function$;

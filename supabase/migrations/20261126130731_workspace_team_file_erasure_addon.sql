BEGIN;
-- Team addon to the existing unpublished Account request. No activation/review fingerprint is installed.
CREATE TABLE account_erasure_private.team_actor_blocks(actor_hash text PRIMARY KEY CHECK(actor_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE account_erasure_private.team_path_blocks(bucket text NOT NULL CHECK(bucket IN('protected-media','workspace-team-files')),path_hash text NOT NULL,PRIMARY KEY(bucket,path_hash));
CREATE TABLE account_erasure_private.team_runtime(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),writer_since timestamptz,ticket_finish_grace_seconds integer CHECK(ticket_finish_grace_seconds BETWEEN 0 AND 86400),evidence text);
INSERT INTO account_erasure_private.team_runtime(singleton) VALUES(true);
CREATE TABLE account_erasure_private.team_phases(request_id uuid PRIMARY KEY REFERENCES account_erasure_private.requests(id) ON DELETE CASCADE,state text NOT NULL CHECK(state IN('capturing','metadata','ready','done')),runtime_fingerprint text NOT NULL,frozen_at timestamptz NOT NULL DEFAULT clock_timestamp(),removed_count integer NOT NULL DEFAULT 0);
CREATE TABLE account_erasure_private.team_targets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid NOT NULL REFERENCES account_erasure_private.requests(id) ON DELETE CASCADE,team_id uuid NOT NULL,bucket text NOT NULL CHECK(bucket IN('protected-media','workspace-team-files')),path text NOT NULL,version_id uuid,upload_id uuid,file_id uuid,charged_bytes bigint NOT NULL CHECK(charged_bytes>=0),ticket_until timestamptz NOT NULL,not_before timestamptz NOT NULL,legacy_copy_unknown boolean NOT NULL DEFAULT false,revision integer NOT NULL DEFAULT 1,claimed_lease uuid,confirmed_at timestamptz,UNIQUE(request_id,bucket,path));
CREATE TABLE account_erasure_private.team_affected_files(request_id uuid NOT NULL REFERENCES account_erasure_private.requests(id) ON DELETE CASCADE,file_id uuid NOT NULL,done boolean NOT NULL DEFAULT false,PRIMARY KEY(request_id,file_id));
CREATE TABLE account_erasure_private.team_copy_attempts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),upload_id uuid NOT NULL,path text NOT NULL,owner_id text NOT NULL,content_sha256 text NOT NULL,state text NOT NULL DEFAULT 'writing' CHECK(state IN('writing','stored','not_started','unknown')),started_at timestamptz NOT NULL DEFAULT clock_timestamp(),finished_at timestamptz);
CREATE INDEX team_targets_due ON account_erasure_private.team_targets(request_id,not_before,id) WHERE confirmed_at IS NULL;
CREATE INDEX team_copy_by_upload ON account_erasure_private.team_copy_attempts(upload_id,state);
CREATE INDEX workspace_team_versions_uploader ON public.workspace_team_file_versions(uploaded_by,team_id,id);
CREATE INDEX workspace_team_files_uploader ON public.workspace_team_files(uploaded_by,team_id,id);
CREATE TABLE account_erasure_private.team_review(fingerprint text PRIMARY KEY);

CREATE FUNCTION account_erasure_private.team_actor_hash(actor text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$ SELECT encode(sha256(convert_to('team-erasure-v1:'||actor,'UTF8')),'hex') $$;
CREATE FUNCTION public.workspace_team_file_actor_blocked(actor text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT actor='erased-team-actor' OR EXISTS(SELECT 1 FROM account_erasure_private.requests WHERE owner_id=actor) OR EXISTS(SELECT 1 FROM account_erasure_private.team_actor_blocks WHERE actor_hash=account_erasure_private.team_actor_hash(actor)) $$;
CREATE FUNCTION account_erasure_private.team_request_block() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ BEGIN INSERT INTO account_erasure_private.team_actor_blocks(actor_hash) VALUES(account_erasure_private.team_actor_hash(NEW.owner_id)) ON CONFLICT DO NOTHING;RETURN NEW;END $$;
CREATE TRIGGER team_account_block AFTER INSERT ON account_erasure_private.requests FOR EACH ROW EXECUTE FUNCTION account_erasure_private.team_request_block();
INSERT INTO account_erasure_private.team_actor_blocks(actor_hash) SELECT account_erasure_private.team_actor_hash(owner_id) FROM account_erasure_private.requests ON CONFLICT DO NOTHING;

-- Preserve charges while physical targets survive, without counting an original still charged by v1 twice.
CREATE FUNCTION public.workspace_team_file_erasure_charge(team uuid) RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(sum(t.charged_bytes),0)::bigint FROM account_erasure_private.team_targets t WHERE t.team_id=team AND t.confirmed_at IS NULL
 AND NOT EXISTS(SELECT 1 FROM public.workspace_team_file_versions v WHERE v.storage_bucket=t.bucket AND v.storage_path=t.path)
 AND NOT EXISTS(SELECT 1 FROM public.workspace_team_file_uploads u WHERE u.id=t.upload_id AND u.storage_cleaned_at IS NULL AND (u.committed_at IS NULL OR u.mime_type LIKE 'image/%' AND t.bucket='workspace-team-files'))
$$;
CREATE FUNCTION account_erasure_private.team_fingerprint() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS(
 SELECT 'column:'||c.relname||':'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||coalesce(a.attacl::text,'default')||':'||c.relrowsecurity||':'||coalesce(c.relacl::text,'default') value FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname='account_erasure_private' AND c.relname LIKE 'team_%'
 UNION ALL SELECT 'constraint:'||c.relname||':'||pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='account_erasure_private' AND c.relname LIKE 'team_%'
 UNION ALL SELECT 'schema:'||coalesce(nspacl::text,'default') FROM pg_namespace WHERE nspname='account_erasure_private'
 UNION ALL SELECT 'trigger:'||c.relname||':'||t.tgenabled::text||':'||pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='account_erasure_private' AND (c.relname LIKE 'team_%' OR t.tgname IN('team_account_block','team_request_purge')) AND NOT t.tgisinternal
 UNION ALL SELECT 'policy:'||c.relname||':'||pol.polname||':'||pol.polcmd::text||':'||pol.polroles::text||':'||coalesce(pg_get_expr(pol.polqual,pol.polrelid),'')||':'||coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'') FROM pg_policy pol JOIN pg_class c ON c.oid=pol.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='account_erasure_private' AND c.relname LIKE 'team_%'
 UNION ALL SELECT 'function:'||p.oid::regprocedure::text||':'||coalesce(p.proacl::text,'default')||':'||pg_get_functiondef(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname='account_erasure_private' AND p.proname LIKE 'team_%') OR (n.nspname='public' AND (p.proname LIKE 'workspace_team_file%' OR p.proname IN('workspace_teams_v1','account_erasure')))
 ) SELECT md5(account_erasure_private.fingerprint()||coalesce(string_agg(value,',' ORDER BY value),'')) FROM parts;
$$;
CREATE FUNCTION account_erasure_private.team_assert_lease(request uuid,token uuid) RETURNS account_erasure_private.requests LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r account_erasure_private.requests;cfg account_erasure_private.policy;
BEGIN
 SELECT * INTO r FROM account_erasure_private.requests WHERE id=request;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_erasure_request';END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||r.owner_id,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_busy';END IF;
 SELECT * INTO r FROM account_erasure_private.requests WHERE id=request FOR UPDATE NOWAIT;
 IF r.state IS DISTINCT FROM 'running' OR token IS NULL OR r.lease IS NULL OR r.lease_until IS NULL OR r.lease IS DISTINCT FROM token OR r.lease_until<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_lease';END IF;
 SELECT * INTO cfg FROM account_erasure_private.policy WHERE singleton;
 IF cfg.singleton IS DISTINCT FROM true OR cfg.enabled IS DISTINCT FROM true OR cfg.valid_until IS NULL OR cfg.valid_until<=clock_timestamp() OR NOT EXISTS(SELECT 1 FROM account_erasure_private.schema_review WHERE fingerprint=account_erasure_private.fingerprint()) OR NOT EXISTS(SELECT 1 FROM account_erasure_private.team_review WHERE fingerprint=account_erasure_private.team_fingerprint()) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_review_required';END IF;
 IF EXISTS(SELECT 1 FROM account_erasure_private.guarded_tables g WHERE NOT EXISTS(SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=g.schema_name AND c.relname=g.table_name AND t.tgname='account_erasure_activity' AND t.tgenabled IN('O','A')))
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='account_erasure_private.requests'::regclass AND tgname='team_account_block' AND tgenabled IN('O','A')) OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='account_erasure_private.requests'::regclass AND tgname='team_request_purge' AND tgenabled IN('O','A'))
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='storage.objects'::regclass AND tgname='account_erasure_storage' AND tgenabled IN('O','A')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_guards';END IF;
 RETURN r;
EXCEPTION WHEN lock_not_available THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_busy';
END $$;

-- Shared writer admission for exact Team image paths. Owner is derived, never an RPC argument.
CREATE FUNCTION public.workspace_team_file_media_write_begin(p_path text,p_sha256 text,p_mime text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE owner text;u public.workspace_team_file_uploads;attempt uuid;
BEGIN
 owner:=(regexp_match(p_path,'^(?:(?:profile-media/avatars|profile-media|avatars)/)?([A-Za-z0-9_-]{1,128})/[a-f0-9]{32}\.(jpg|png|webp)$'))[1];
 IF owner IS NULL THEN RETURN jsonb_build_object('team',false);END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||owner,0)) OR public.workspace_team_file_actor_blocked(owner) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 SELECT * INTO u FROM public.workspace_team_file_uploads WHERE owner_user_id=owner AND mime_type LIKE 'image/%' AND owner_user_id||'/'||replace(version_id::text,'-','')||'.'||CASE WHEN mime_type='image/jpeg' THEN 'jpg' ELSE substring(mime_type FROM 7) END=p_path FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('team',false);END IF;
 IF p_sha256 IS DISTINCT FROM u.content_sha256 OR p_mime IS DISTINCT FROM u.mime_type THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_content_changed';END IF;
 IF u.committed_at IS NOT NULL OR u.commit_until<clock_timestamp() OR u.storage_cleaned_at IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_closed';END IF;
 IF EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts WHERE upload_id=u.id AND state IN('writing','unknown')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_unknown';END IF;
 INSERT INTO account_erasure_private.team_copy_attempts(upload_id,path,owner_id,content_sha256) VALUES(u.id,p_path,owner,u.content_sha256) RETURNING id INTO attempt;
 RETURN jsonb_build_object('team',true,'attemptId',attempt,'uploadId',u.id,'path',p_path);
END $$;
CREATE FUNCTION public.workspace_team_file_media_write_end(p_attempt uuid,p_state text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE a account_erasure_private.team_copy_attempts;
BEGIN
 SELECT * INTO a FROM account_erasure_private.team_copy_attempts WHERE id=p_attempt FOR UPDATE;
 IF NOT FOUND OR p_state NOT IN('stored','not_started','unknown') THEN RAISE EXCEPTION USING ERRCODE='PT400',MESSAGE='team_copy_invalid';END IF;
 IF a.state<> 'writing' AND a.state<>p_state THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_terminal';END IF;
 IF p_state='stored' AND NOT EXISTS(SELECT 1 FROM public.media_assets WHERE storage_path=a.path AND owner_user_id=a.owner_id AND content_sha256=a.content_sha256) AND NOT EXISTS(SELECT 1 FROM account_erasure_private.team_targets t JOIN account_erasure_private.requests r ON r.id=t.request_id JOIN storage.objects o ON o.bucket_id=t.bucket AND o.name=t.path WHERE t.bucket='protected-media' AND t.path=a.path AND t.upload_id=a.upload_id AND r.owner_id=a.owner_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_unconfirmed';END IF;
 IF p_state='not_started' AND (EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='protected-media' AND name=a.path) OR EXISTS(SELECT 1 FROM public.media_assets WHERE storage_path=a.path)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_started';END IF;
 UPDATE account_erasure_private.team_copy_attempts SET state=p_state,finished_at=CASE WHEN p_state='unknown' THEN NULL ELSE clock_timestamp() END WHERE id=p_attempt;
 RETURN jsonb_build_object('recorded',true);
END $$;

CREATE FUNCTION public.workspace_team_file_copy_confirmed(upload uuid,path text,sha text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT EXISTS(SELECT 1 FROM public.workspace_team_file_uploads u CROSS JOIN account_erasure_private.team_runtime c WHERE u.id=upload AND (c.writer_since IS NULL OR u.created_at<c.writer_since OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts a WHERE a.upload_id=u.id AND a.path=$2 AND a.content_sha256=$3 AND a.state='stored'))) $$;
-- A narrowly scoped foreign receipt scrub may run even if that actor also erases.
-- Keys/fingerprints/other columns cannot change; current request/lease and typed references are mandatory.
CREATE FUNCTION account_erasure_private.team_receipt_scrub_allowed(old_row jsonb,new_row jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE request_text text;token_text text;r account_erasure_private.requests;
BEGIN
 IF new_row-'result' IS DISTINCT FROM old_row-'result' OR new_row->'result'<>'{"invalidated":true}'::jsonb THEN RETURN false;END IF;
 request_text:=current_setting('cg.team_erasure_request',true);token_text:=current_setting('cg.team_erasure_token',true);
 IF coalesce(request_text,'') !~ '^[a-f0-9-]{36}$' OR coalesce(token_text,'') !~ '^[a-f0-9-]{36}$' THEN RETURN false;END IF;
 r:=account_erasure_private.team_assert_lease(request_text::uuid,token_text::uuid);
 IF old_row->>'actor'=r.owner_id THEN RETURN false;END IF;
 RETURN old_row#>>'{result,file,uploadedBy}'=r.owner_id OR EXISTS(SELECT 1 FROM account_erasure_private.team_affected_files a WHERE a.request_id=r.id AND a.file_id::text=old_row#>>'{result,file,id}') OR EXISTS(SELECT 1 FROM account_erasure_private.team_targets a WHERE a.request_id=r.id AND a.version_id::text=old_row#>>'{result,committedVersionId}');
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;
CREATE FUNCTION public.workspace_team_file_has_open_copy(upload uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts WHERE upload_id=upload AND state IN('writing','unknown')) $$;

CREATE FUNCTION account_erasure_private.team_envelope(request uuid,state text,targets jsonb DEFAULT '[]',not_before timestamptz DEFAULT NULL,deferred boolean DEFAULT false) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$ SELECT jsonb_build_object('version',1,'requestId',request,'state',state,'targets',targets,'notBefore',not_before,'deferred',deferred) $$;
CREATE FUNCTION account_erasure_private.team_own_rows(owner text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.workspace_team_file_versions WHERE uploaded_by=owner) OR EXISTS(SELECT 1 FROM public.workspace_team_files WHERE uploaded_by=owner) OR EXISTS(SELECT 1 FROM public.workspace_team_folders WHERE created_by=owner) OR EXISTS(SELECT 1 FROM public.workspace_team_file_uploads WHERE owner_user_id=owner) OR EXISTS(SELECT 1 FROM public.workspace_team_file_operations WHERE actor=owner)
$$;
CREATE FUNCTION account_erasure_private.team_done(request uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM account_erasure_private.team_phases p JOIN account_erasure_private.requests r ON r.id=p.request_id WHERE p.request_id=request AND p.state='done' AND NOT account_erasure_private.team_own_rows(r.owner_id)) AND NOT EXISTS(SELECT 1 FROM account_erasure_private.team_targets WHERE request_id=request AND confirmed_at IS NULL)
$$;
CREATE FUNCTION public.workspace_team_file_erasure(p_request uuid,p_token uuid,p_action text,p_payload jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE r account_erasure_private.requests;phase account_erasure_private.team_phases;runtime account_erasure_private.team_runtime;
 v record;u public.workspace_team_file_uploads;f public.workspace_team_files;survivor public.workspace_team_file_versions;selected_target account_erasure_private.team_targets;item jsonb;out jsonb;image_path text;deadline timestamptz;cnt integer:=0;lim integer:=20;pending_at timestamptz;
BEGIN
 r:=account_erasure_private.team_assert_lease(p_request,p_token);
 PERFORM set_config('cg.team_erasure_request',r.id::text,true);PERFORM set_config('cg.team_erasure_token',p_token::text,true);
 IF p_action NOT IN('prepare','next','confirm','finish') OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION USING ERRCODE='PT400',MESSAGE='team_erasure_action';END IF;
 IF p_action IN('prepare','next') AND p_payload-'limit'<>'{}'::jsonb OR p_action='confirm' AND p_payload-'targets'<>'{}'::jsonb OR p_action='finish' AND p_payload<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='PT400',MESSAGE='team_erasure_payload';END IF;
 IF p_payload?'limit' THEN IF coalesce(p_payload->>'limit','') !~ '^[0-9]{1,2}$' OR (p_payload->>'limit')::integer NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION USING ERRCODE='PT400',MESSAGE='team_erasure_limit';END IF;lim:=(p_payload->>'limit')::integer;END IF;
 SELECT * INTO runtime FROM account_erasure_private.team_runtime WHERE singleton FOR SHARE;
 INSERT INTO account_erasure_private.team_phases(request_id,state,runtime_fingerprint) VALUES(r.id,'capturing',md5(to_jsonb(runtime)::text)) ON CONFLICT DO NOTHING;
 SELECT * INTO phase FROM account_erasure_private.team_phases WHERE request_id=r.id FOR UPDATE;
 IF phase.runtime_fingerprint<>md5(to_jsonb(runtime)::text) AND EXISTS(SELECT 1 FROM account_erasure_private.team_targets WHERE request_id=r.id) THEN RETURN account_erasure_private.team_envelope(r.id,'review')||jsonb_build_object('review','provider_review');END IF;
 IF phase.state='done' THEN RETURN account_erasure_private.team_envelope(r.id,'done');END IF;
 IF p_action='prepare' THEN
  IF phase.state='capturing' THEN
   FOR v IN SELECT vv.*,uu.id upload_key,uu.owner_user_id,uu.storage_path raw_path,uu.storage_until FROM public.workspace_team_file_versions vv LEFT JOIN public.workspace_team_file_uploads uu ON uu.version_id=vv.id AND uu.team_id=vv.team_id WHERE vv.uploaded_by=r.owner_id AND NOT EXISTS(SELECT 1 FROM account_erasure_private.team_targets x WHERE x.request_id=r.id AND x.bucket=vv.storage_bucket AND x.path=vv.storage_path) ORDER BY vv.team_id,vv.file_id,vv.id LIMIT lim LOOP
    PERFORM 1 FROM public.workspace_teams WHERE id=v.team_id FOR UPDATE;
    IF v.upload_key IS NULL OR v.owner_user_id<>r.owner_id THEN RETURN account_erasure_private.team_envelope(r.id,'review')||jsonb_build_object('review','provider_review');END IF;
    IF v.storage_bucket='protected-media' THEN
     image_path:=r.owner_id||'/'||replace(v.id::text,'-','')||'.'||CASE WHEN v.mime_type='image/jpeg' THEN 'jpg' ELSE substring(v.mime_type FROM 7) END;
     IF v.storage_path<>image_path OR NOT EXISTS(SELECT 1 FROM public.media_assets WHERE storage_path=image_path AND owner_user_id=r.owner_id AND source_type='workspace_team_file' AND source_id=v.id::text AND content_sha256=v.content_sha256) THEN RETURN account_erasure_private.team_envelope(r.id,'review')||jsonb_build_object('review','provider_review');END IF;
    ELSIF v.storage_path<>v.raw_path OR v.raw_path<>v.team_id::text||'/'||v.upload_key::text||'/original' THEN RETURN account_erasure_private.team_envelope(r.id,'review')||jsonb_build_object('review','provider_review');END IF;
    deadline:=greatest(v.storage_until,phase.frozen_at);
    INSERT INTO account_erasure_private.team_targets(request_id,team_id,bucket,path,version_id,upload_id,file_id,charged_bytes,ticket_until,not_before) VALUES(r.id,v.team_id,v.storage_bucket,v.storage_path,v.id,v.upload_key,v.file_id,v.byte_size,deadline,deadline+make_interval(secs=>coalesce(runtime.ticket_finish_grace_seconds,0)));
    cnt:=cnt+1;
   END LOOP;
   IF cnt<lim THEN
    FOR u IN SELECT uu.* FROM public.workspace_team_file_uploads uu WHERE uu.owner_user_id=r.owner_id AND (NOT EXISTS(SELECT 1 FROM account_erasure_private.team_targets x WHERE x.request_id=r.id AND x.bucket='workspace-team-files' AND x.path=uu.storage_path) OR uu.committed_at IS NULL AND uu.mime_type LIKE 'image/%' AND NOT EXISTS(SELECT 1 FROM account_erasure_private.team_targets x WHERE x.request_id=r.id AND x.bucket='protected-media' AND x.path=r.owner_id||'/'||replace(uu.version_id::text,'-','')||'.'||CASE WHEN uu.mime_type='image/jpeg' THEN 'jpg' ELSE substring(uu.mime_type FROM 7) END)) ORDER BY uu.team_id,uu.id LIMIT lim-cnt LOOP
     PERFORM 1 FROM public.workspace_teams WHERE id=u.team_id FOR UPDATE;
     IF u.storage_path<>u.team_id::text||'/'||u.id::text||'/original' THEN RETURN account_erasure_private.team_envelope(r.id,'review')||jsonb_build_object('review','provider_review');END IF;
     deadline:=greatest(u.storage_until,phase.frozen_at);
     IF NOT EXISTS(SELECT 1 FROM account_erasure_private.team_targets WHERE request_id=r.id AND bucket='workspace-team-files' AND path=u.storage_path) THEN
      INSERT INTO account_erasure_private.team_targets(request_id,team_id,bucket,path,upload_id,file_id,charged_bytes,ticket_until,not_before) VALUES(r.id,u.team_id,'workspace-team-files',u.storage_path,u.id,u.file_id,CASE WHEN u.committed_at IS NOT NULL AND u.mime_type NOT LIKE 'image/%' THEN u.byte_size ELSE 26214400 END,deadline,deadline+make_interval(secs=>coalesce(runtime.ticket_finish_grace_seconds,0)));cnt:=cnt+1;
     END IF;
     IF cnt<lim AND u.committed_at IS NULL AND u.mime_type LIKE 'image/%' THEN
      image_path:=r.owner_id||'/'||replace(u.version_id::text,'-','')||'.'||CASE WHEN u.mime_type='image/jpeg' THEN 'jpg' ELSE substring(u.mime_type FROM 7) END;
      IF EXISTS(SELECT 1 FROM public.media_assets WHERE storage_path=image_path AND (owner_user_id<>r.owner_id OR source_type IS NOT NULL AND NOT(source_type='workspace_team_file' AND source_id=u.version_id::text))) THEN RETURN account_erasure_private.team_envelope(r.id,'review')||jsonb_build_object('review','provider_review');END IF;
      INSERT INTO account_erasure_private.team_targets(request_id,team_id,bucket,path,upload_id,file_id,charged_bytes,ticket_until,not_before,legacy_copy_unknown) VALUES(r.id,u.team_id,'protected-media',image_path,u.id,u.file_id,26214400,deadline,deadline+make_interval(secs=>coalesce(runtime.ticket_finish_grace_seconds,0)),runtime.writer_since IS NULL OR u.created_at<runtime.writer_since) ON CONFLICT DO NOTHING;cnt:=cnt+1;
     END IF;
    END LOOP;
   END IF;
   INSERT INTO account_erasure_private.team_path_blocks(bucket,path_hash) SELECT bucket,encode(sha256(convert_to(path,'UTF8')),'hex') FROM account_erasure_private.team_targets WHERE request_id=r.id ON CONFLICT DO NOTHING;
   IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
   UPDATE account_erasure_private.team_phases SET state='metadata' WHERE request_id=r.id;
  END IF;
  INSERT INTO account_erasure_private.team_affected_files(request_id,file_id) SELECT r.id,id FROM public.workspace_team_files ff WHERE ff.uploaded_by=r.owner_id OR EXISTS(SELECT 1 FROM public.workspace_team_file_versions vv WHERE vv.file_id=ff.id AND vv.uploaded_by=r.owner_id) ON CONFLICT DO NOTHING;
  cnt:=0;
  FOR f IN SELECT ff.* FROM public.workspace_team_files ff JOIN account_erasure_private.team_affected_files a ON a.file_id=ff.id AND a.request_id=r.id AND NOT a.done ORDER BY ff.team_id,ff.id LIMIT lim FOR UPDATE OF ff LOOP
   PERFORM 1 FROM public.workspace_teams WHERE id=f.team_id FOR UPDATE;
   SELECT * INTO survivor FROM public.workspace_team_file_versions vv WHERE vv.file_id=f.id AND vv.uploaded_by<>r.owner_id AND NOT public.workspace_team_file_actor_blocked(vv.uploaded_by) ORDER BY (vv.id=f.head_version) DESC,vv.created_at DESC,vv.id DESC LIMIT 1;
   UPDATE public.workspace_team_files SET head_version=survivor.id,uploaded_by=coalesce(survivor.uploaded_by,'erased-team-actor'),revision=revision+1,updated_at=clock_timestamp() WHERE id=f.id;
   DELETE FROM public.media_assets a WHERE a.owner_user_id=r.owner_id AND a.source_type='workspace_team_file' AND EXISTS(SELECT 1 FROM public.workspace_team_file_versions vv WHERE vv.file_id=f.id AND vv.uploaded_by=r.owner_id AND vv.id::text=a.source_id AND vv.storage_path=a.storage_path);
   DELETE FROM public.workspace_team_file_versions WHERE file_id=f.id AND uploaded_by=r.owner_id;
   IF NOT EXISTS(SELECT 1 FROM public.workspace_team_file_versions WHERE file_id=f.id) THEN DELETE FROM public.workspace_team_files WHERE id=f.id;END IF;
   UPDATE account_erasure_private.team_affected_files SET done=true WHERE request_id=r.id AND file_id=f.id;
   UPDATE public.workspace_team_file_spaces SET revision=revision+1 WHERE team_id=f.team_id;cnt:=cnt+1;
  END LOOP;
  IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
  WITH chosen AS(SELECT id,team_id FROM public.workspace_team_folders WHERE created_by=r.owner_id ORDER BY team_id,id LIMIT lim FOR UPDATE),updated AS(UPDATE public.workspace_team_folders x SET created_by='erased-team-actor',revision=revision+1,updated_at=clock_timestamp() FROM chosen c WHERE x.id=c.id RETURNING x.team_id) UPDATE public.workspace_team_file_spaces SET revision=revision+1 WHERE team_id IN(SELECT team_id FROM updated);
  GET DIAGNOSTICS cnt=ROW_COUNT;IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
  UPDATE public.workspace_team_file_operations op SET result=jsonb_build_object('invalidated',true) WHERE (op.actor,op.request_key) IN(SELECT q.actor,q.request_key FROM public.workspace_team_file_operations q WHERE q.actor<>r.owner_id AND (q.result#>>'{file,uploadedBy}'=r.owner_id OR EXISTS(SELECT 1 FROM account_erasure_private.team_affected_files a WHERE a.request_id=r.id AND a.file_id::text=q.result#>>'{file,id}') OR EXISTS(SELECT 1 FROM account_erasure_private.team_targets a WHERE a.request_id=r.id AND a.version_id::text=q.result->>'committedVersionId')) AND coalesce(q.result->>'invalidated','false')<>'true' ORDER BY q.actor,q.request_key LIMIT lim);
  GET DIAGNOSTICS cnt=ROW_COUNT;IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
  DELETE FROM public.workspace_team_file_operations WHERE (actor,request_key) IN(SELECT actor,request_key FROM public.workspace_team_file_operations WHERE actor=r.owner_id ORDER BY request_key LIMIT lim);
  GET DIAGNOSTICS cnt=ROW_COUNT;IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
  DELETE FROM public.media_assets a WHERE a.storage_path IN(SELECT m.storage_path FROM public.media_assets m WHERE m.owner_user_id=r.owner_id AND m.source_type IS NULL AND EXISTS(SELECT 1 FROM account_erasure_private.team_targets x WHERE x.request_id=r.id AND x.bucket='protected-media' AND x.path=m.storage_path) ORDER BY m.storage_path LIMIT lim);
  GET DIAGNOSTICS cnt=ROW_COUNT;IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
  DELETE FROM public.workspace_team_file_uploads WHERE id IN(SELECT id FROM public.workspace_team_file_uploads WHERE owner_user_id=r.owner_id ORDER BY team_id,id LIMIT lim);
  GET DIAGNOSTICS cnt=ROW_COUNT;IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
  DELETE FROM public.private_form_drafts WHERE (user_id,form_key) IN(SELECT user_id,form_key FROM public.private_form_drafts WHERE user_id=r.owner_id AND form_key LIKE 'workspace-team-files:%' ORDER BY form_key LIMIT lim);
  GET DIAGNOSTICS cnt=ROW_COUNT;IF cnt>0 THEN RETURN account_erasure_private.team_envelope(r.id,'preparing');END IF;
  UPDATE account_erasure_private.team_phases SET state='ready' WHERE request_id=r.id;
  RETURN account_erasure_private.team_envelope(r.id,'ready');
 END IF;
 IF phase.state<>'ready' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_not_prepared';END IF;
 IF (EXISTS(SELECT 1 FROM account_erasure_private.team_targets WHERE request_id=r.id) AND (runtime.writer_since IS NULL OR runtime.ticket_finish_grace_seconds IS NULL OR coalesce(length(runtime.evidence),0)<20)) OR EXISTS(SELECT 1 FROM account_erasure_private.team_targets WHERE request_id=r.id AND legacy_copy_unknown) OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts WHERE owner_id=r.owner_id AND state IN('writing','unknown')) THEN RETURN account_erasure_private.team_envelope(r.id,'review')||jsonb_build_object('review','provider_review');END IF;
 UPDATE account_erasure_private.team_targets SET not_before=ticket_until+make_interval(secs=>runtime.ticket_finish_grace_seconds),revision=revision+1,claimed_lease=NULL WHERE request_id=r.id AND confirmed_at IS NULL AND not_before<ticket_until+make_interval(secs=>runtime.ticket_finish_grace_seconds);
 IF p_action='next' THEN
  UPDATE account_erasure_private.team_targets SET claimed_lease=p_token WHERE id IN(SELECT id FROM account_erasure_private.team_targets WHERE request_id=r.id AND confirmed_at IS NULL AND not_before<=clock_timestamp() ORDER BY not_before,id LIMIT lim FOR UPDATE);
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'bucket',bucket,'path',path,'revision',revision) ORDER BY not_before,id),'[]') INTO out FROM(SELECT * FROM account_erasure_private.team_targets WHERE request_id=r.id AND confirmed_at IS NULL AND claimed_lease=p_token AND not_before<=clock_timestamp() ORDER BY not_before,id LIMIT lim) x;
  IF jsonb_array_length(out)>0 THEN RETURN account_erasure_private.team_envelope(r.id,'targets',out);END IF;
  SELECT min(not_before) INTO pending_at FROM account_erasure_private.team_targets WHERE request_id=r.id AND confirmed_at IS NULL;
  IF pending_at IS NOT NULL THEN UPDATE account_erasure_private.requests SET state='pending',due_at=pending_at,lease=NULL,lease_until=NULL,attempts=0 WHERE id=r.id;RETURN account_erasure_private.team_envelope(r.id,'pending','[]',pending_at,true);END IF;
  RETURN account_erasure_private.team_envelope(r.id,'ready');
 ELSIF p_action='confirm' THEN
  IF jsonb_typeof(p_payload->'targets') IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload->'targets') NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION USING ERRCODE='PT400',MESSAGE='team_erasure_confirm';END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_payload->'targets') LOOP
   IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR item-ARRAY['id','bucket','path','revision']<>'{}'::jsonb OR coalesce(item->>'id','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR jsonb_typeof(item->'revision') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION USING ERRCODE='PT400',MESSAGE='team_erasure_target_shape';END IF;
   SELECT * INTO selected_target FROM account_erasure_private.team_targets WHERE id=(item->>'id')::uuid AND request_id=r.id FOR UPDATE;
   IF NOT FOUND OR selected_target.claimed_lease IS DISTINCT FROM p_token OR selected_target.revision::text IS DISTINCT FROM item->>'revision' OR selected_target.bucket IS DISTINCT FROM item->>'bucket' OR selected_target.path IS DISTINCT FROM item->>'path' OR selected_target.not_before>clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_target';END IF;
   IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id=selected_target.bucket AND name=selected_target.path) OR EXISTS(SELECT 1 FROM public.workspace_team_file_versions WHERE storage_bucket=selected_target.bucket AND storage_path=selected_target.path) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_remaining';END IF;
   UPDATE account_erasure_private.team_targets SET confirmed_at=coalesce(confirmed_at,clock_timestamp()) WHERE id=selected_target.id;cnt:=cnt+1;
  END LOOP;
  RETURN account_erasure_private.team_envelope(r.id,'confirmed')||jsonb_build_object('confirmed',cnt);
 ELSE
  IF EXISTS(SELECT 1 FROM account_erasure_private.team_targets WHERE request_id=r.id AND confirmed_at IS NULL) OR account_erasure_private.team_own_rows(r.owner_id) OR EXISTS(SELECT 1 FROM public.media_assets a JOIN account_erasure_private.team_targets t ON t.path=a.storage_path AND t.bucket='protected-media' WHERE t.request_id=r.id AND a.owner_user_id=r.owner_id) OR EXISTS(SELECT 1 FROM storage.objects o JOIN account_erasure_private.team_targets t ON t.bucket=o.bucket_id AND t.path=o.name WHERE t.request_id=r.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_inventory';END IF;
  SELECT count(*) INTO cnt FROM account_erasure_private.team_targets WHERE request_id=r.id;
  DELETE FROM account_erasure_private.team_targets WHERE request_id=r.id;
  DELETE FROM account_erasure_private.team_copy_attempts WHERE owner_id=r.owner_id;
  DELETE FROM account_erasure_private.team_affected_files WHERE request_id=r.id;
  UPDATE account_erasure_private.team_phases SET state='done',removed_count=cnt WHERE request_id=r.id;
  RETURN account_erasure_private.team_envelope(r.id,'done');
 END IF;
END $$;

CREATE OR REPLACE FUNCTION public.workspace_team_files_v1(p_actor text,p_session_hash text,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;me workspace_team_members;t workspace_teams;space workspace_team_file_spaces;
 folder workspace_team_folders;target workspace_team_folders;item workspace_team_files;upload workspace_team_file_uploads;
 op workspace_team_file_operations;key text;fp bytea;output jsonb;file_id uuid;selected_folder uuid;new_id uuid;cursor_id uuid;parent uuid;
 v_name text;extension text;mime text;expected_mime text;now_at timestamptz:=clock_timestamp();mutating boolean;
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_files_account';END IF;
 IF p_action NOT IN ('list','read_file','create_folder','rename_folder','move_folder','trash_folder','restore_folder','rename_file','move_file','trash_file','restore_file','reserve','inspect_upload','upload_ticket','register_ticket','commit_upload') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
 IF p_action='reserve' AND NOT pg_try_advisory_xact_lock(hashtextextended('workspace-team-file-uploader:'||p_actor,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_busy';END IF;
 team:=(p->>'teamId')::uuid;
 -- Use the same team-row lock as membership removal. No reserve/replay/commit can bypass revocation.
 SELECT * INTO t FROM workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_unavailable';END IF;
 SELECT * INTO me FROM workspace_team_members WHERE team_id=team AND user_id=p_actor AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_unavailable';END IF;
 SELECT * INTO space FROM workspace_team_file_spaces WHERE team_id=team FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='team_files_unavailable';END IF;
 mutating:=p_action NOT IN ('list','read_file','inspect_upload','upload_ticket','register_ticket');
 IF mutating THEN
  key:=p->>'key';IF key IS NULL OR key !~ '^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
  fp:=sha256(convert_to(jsonb_build_object('action',p_action,'payload',p,'session',p_session_hash)::text,'UTF8'));
  SELECT * INTO op FROM workspace_team_file_operations WHERE actor=p_actor AND request_key=key;
  IF FOUND THEN
   IF op.team_id<>team OR op.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_key_reused';END IF;
   IF op.result->>'invalidated'='true' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
   RETURN op.result;
  END IF;
  IF p_action NOT IN ('commit_upload') AND (p->>'teamRevision')::integer IS DISTINCT FROM t.revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
 END IF;
 IF p_action='list' THEN
  selected_folder:=(p->>'folderId')::uuid;cursor_id:=(p->>'cursor')::uuid;
  IF selected_folder IS NOT NULL AND NOT public.workspace_team_folder_live(team,selected_folder) AND NOT (me.role='admin' AND coalesce((p->>'trash')::boolean,false)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
  SELECT jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'teamRevision',t.revision,'filesRevision',space.revision,'role',me.role,
   'folders',coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id,'teamId',f.team_id,'parentId',f.parent_id,'systemKey',f.system_key,'name',f.name,'usesSystemLabel',f.system_key IS NOT NULL AND NOT f.name_overridden,'revision',f.revision,'createdBy',f.created_by,'trashedAt',f.trashed_at,'live',public.workspace_team_folder_live(team,f.id)) ORDER BY f.system_key NULLS LAST,lower(f.name),f.id) FROM workspace_team_folders f WHERE f.team_id=team),'[]'::jsonb),
   'files',coalesce((SELECT jsonb_agg(public.workspace_team_file_json(f.id) ORDER BY f.id) FROM (SELECT f.id FROM workspace_team_files f WHERE f.team_id=team AND f.head_version IS NOT NULL AND (selected_folder IS NULL OR f.folder_id=selected_folder) AND (cursor_id IS NULL OR f.id>cursor_id)
      AND CASE WHEN coalesce((p->>'trash')::boolean,false) THEN (f.trashed_at IS NOT NULL OR NOT public.workspace_team_folder_live(team,f.folder_id)) AND (me.role='admin' OR f.uploaded_by=p_actor)
      ELSE f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id) END ORDER BY f.id LIMIT 101) f),'[]'::jsonb)) INTO output;
  IF jsonb_array_length(output->'files')>100 THEN output:=jsonb_set(output,'{nextCursor}',output->'files'->99->'id');output:=jsonb_set(output,'{files}',(output->'files')-100);ELSE output:=output||jsonb_build_object('nextCursor',NULL);END IF;
  RETURN output;
 END IF;
 IF p_action='read_file' THEN
  SELECT * INTO item FROM workspace_team_files WHERE id=(p->>'fileId')::uuid AND team_id=team AND trashed_at IS NULL AND head_version IS NOT NULL;
  IF NOT FOUND OR NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'file',public.workspace_team_file_json(item.id),'object',(SELECT jsonb_build_object('bucket',storage_bucket,'path',storage_path) FROM workspace_team_file_versions WHERE id=item.head_version));
 END IF;
 IF p_action IN ('inspect_upload','upload_ticket','register_ticket','commit_upload') THEN
  SELECT * INTO upload FROM workspace_team_file_uploads WHERE id=(p->>'uploadId')::uuid AND team_id=team AND owner_user_id=p_actor AND session_hash=p_session_hash FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_upload';END IF;
  IF upload.committed_at IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM workspace_team_files f WHERE f.id=upload.file_id AND f.team_id=team AND f.trashed_at IS NULL AND public.workspace_team_folder_live(team,f.folder_id)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'state','committed','uploadId',upload.id,'committedVersionId',upload.version_id,'file',public.workspace_team_file_json(upload.file_id));
  END IF;
  IF now_at>upload.commit_until THEN RAISE EXCEPTION USING ERRCODE='PT410',MESSAGE='team_files_expired';END IF;
  SELECT * INTO folder FROM workspace_team_folders WHERE id=upload.folder_id AND team_id=team;
  IF NOT FOUND OR folder.revision<>upload.folder_revision OR NOT public.workspace_team_folder_live(team,folder.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_folder_changed';END IF;
  IF upload.file_revision>0 THEN
   SELECT * INTO item FROM workspace_team_files WHERE id=upload.file_id AND team_id=team FOR UPDATE;
   IF NOT FOUND OR item.revision<>upload.file_revision OR item.trashed_at IS NOT NULL OR item.folder_id<>upload.folder_id OR (me.role<>'admin' AND item.uploaded_by<>p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  END IF;
  IF p_action='register_ticket' THEN
   upload.storage_until:=greatest(upload.storage_until,clock_timestamp()+interval '2 hours 5 minutes');
   UPDATE workspace_team_file_uploads SET storage_until=upload.storage_until WHERE id=upload.id;
  END IF;
  IF p_action<>'commit_upload' THEN RETURN jsonb_build_object('version',1,'accountId',p_actor,'teamId',team,'state','pending','uploadId',upload.id,'fileId',upload.file_id,'versionId',upload.version_id,'folderId',upload.folder_id,'name',upload.name,'mime',upload.mime_type,'size',upload.byte_size,'sha256',upload.content_sha256,'path',upload.storage_path,'commitUntil',upload.commit_until,'storageUntil',upload.storage_until);END IF;
  IF p->>'verifiedSha256' IS DISTINCT FROM upload.content_sha256 OR (p->>'verifiedSize')::integer IS DISTINCT FROM upload.byte_size OR p->>'verifiedMime' IS DISTINCT FROM upload.mime_type THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_unverified';END IF;
  IF upload.mime_type LIKE 'image/%' AND NOT public.workspace_team_file_copy_confirmed(upload.id,p->>'path',upload.content_sha256) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_unconfirmed';END IF;
  extension:=lower(substring(upload.name from '\.([^.]+)$'));
  IF upload.mime_type LIKE 'image/%' THEN
   IF p->>'bucket'<>'protected-media' OR p->>'path' IS DISTINCT FROM (p_actor||'/'||replace(upload.version_id::text,'-','')||'.'||CASE WHEN extension='jpeg' THEN 'jpg' ELSE extension END) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_path';END IF;
   PERFORM 1 FROM media_assets WHERE storage_path=p->>'path' AND owner_user_id=p_actor AND content_sha256=upload.content_sha256 AND (source_type IS NULL OR source_type='workspace_team_file' AND source_id=upload.version_id::text) FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_media';END IF;
  ELSIF p->>'bucket'<>'workspace-team-files' OR p->>'path' IS DISTINCT FROM upload.storage_path THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_path';END IF;
  IF upload.file_revision=0 THEN
   INSERT INTO workspace_team_files(id,team_id,folder_id,name,uploaded_by) VALUES(upload.file_id,team,upload.folder_id,upload.name,p_actor);
  END IF;
  INSERT INTO workspace_team_file_versions(id,team_id,file_id,uploaded_by,storage_bucket,storage_path,mime_type,byte_size,content_sha256) VALUES(upload.version_id,team,upload.file_id,p_actor,p->>'bucket',p->>'path',upload.mime_type,upload.byte_size,upload.content_sha256);
  UPDATE workspace_team_files SET head_version=upload.version_id,revision=CASE WHEN upload.file_revision=0 THEN 1 ELSE revision+1 END,updated_at=now_at WHERE id=upload.file_id;
  IF upload.mime_type LIKE 'image/%' THEN
   UPDATE media_assets SET source_type='workspace_team_file',source_id=upload.version_id::text WHERE storage_path=p->>'path' AND source_type IS NULL;
   IF NOT EXISTS(SELECT 1 FROM media_assets WHERE storage_path=p->>'path' AND owner_user_id=p_actor AND content_sha256=upload.content_sha256 AND source_type='workspace_team_file' AND source_id=upload.version_id::text) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_media_parent_changed';END IF;
  END IF;
  UPDATE workspace_team_file_uploads SET committed_at=now_at WHERE id=upload.id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;
  output:=jsonb_build_object('state','committed','uploadId',upload.id,'committedVersionId',upload.version_id,'file',public.workspace_team_file_json(upload.file_id));
 ELSIF p_action='reserve' THEN
  v_name:=p->>'name';mime:=p->>'mime';extension:=lower(substring(v_name from '\.([^.]+)$'));
  expected_mime:=CASE extension WHEN 'pdf' THEN 'application/pdf' WHEN 'jpg' THEN 'image/jpeg' WHEN 'jpeg' THEN 'image/jpeg' WHEN 'png' THEN 'image/png' WHEN 'webp' THEN 'image/webp' WHEN 'txt' THEN 'text/plain' WHEN 'csv' THEN 'text/csv' WHEN 'docx' THEN 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' WHEN 'xlsx' THEN 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' END;
  IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR expected_mime IS NULL OR mime IS DISTINCT FROM expected_mime OR p->>'sha256' IS NULL OR p->>'sha256' !~ '^[a-f0-9]{64}$' OR (p->>'size')::bigint NOT BETWEEN 1 AND 26214400 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
  SELECT * INTO folder FROM workspace_team_folders WHERE id=(p->>'folderId')::uuid AND team_id=team;
  IF NOT FOUND OR folder.revision IS DISTINCT FROM (p->>'folderRevision')::integer OR NOT public.workspace_team_folder_live(team,folder.id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_folder_changed';END IF;
  file_id:=(p->>'fileId')::uuid;
  IF file_id IS NOT NULL THEN
   SELECT * INTO item FROM workspace_team_files WHERE id=file_id AND team_id=team AND trashed_at IS NULL FOR UPDATE;
   IF NOT FOUND OR (me.role<>'admin' AND item.uploaded_by<>p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
   IF item.revision IS DISTINCT FROM (p->>'fileRevision')::integer OR item.folder_id<>folder.id OR item.name<>v_name THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  ELSE
   IF (p->>'fileRevision')::integer IS DISTINCT FROM 0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
   file_id:=gen_random_uuid();
  END IF;
  IF (SELECT count(*) FROM workspace_team_files WHERE team_id=team)>=5000 OR (SELECT count(*) FROM workspace_team_file_uploads WHERE team_id=team AND storage_cleaned_at IS NULL AND committed_at IS NULL)>=50
   OR (SELECT count(*) FROM workspace_team_file_uploads WHERE owner_user_id=p_actor AND storage_cleaned_at IS NULL AND committed_at IS NULL)>=10
   OR coalesce((SELECT sum(byte_size) FROM workspace_team_file_versions WHERE team_id=team),0)+coalesce((SELECT sum(CASE WHEN mime_type LIKE 'image/%' AND committed_at IS NULL THEN 52428800 ELSE 26214400 END) FROM workspace_team_file_uploads WHERE team_id=team AND storage_cleaned_at IS NULL AND (committed_at IS NULL OR mime_type LIKE 'image/%')),0)+public.workspace_team_file_erasure_charge(team)+(CASE WHEN mime LIKE 'image/%' THEN 52428800 ELSE 26214400 END)>1073741824 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_quota';END IF;
  new_id:=gen_random_uuid();
  INSERT INTO workspace_team_file_uploads(id,team_id,folder_id,file_id,owner_user_id,session_hash,request_key,fingerprint,name,mime_type,byte_size,content_sha256,folder_revision,file_revision,storage_path,commit_until,storage_until)
   VALUES(new_id,team,folder.id,file_id,p_actor,p_session_hash,key,fp,v_name,mime,(p->>'size')::integer,p->>'sha256',folder.revision,(p->>'fileRevision')::integer,team::text||'/'||new_id::text||'/original',now_at+interval '15 minutes',now_at+interval '2 hours 15 minutes');
  output:=jsonb_build_object('state','reserved','uploadId',new_id);
 ELSIF p_action='create_folder' THEN
  parent:=(p->>'parentId')::uuid;v_name:=p->>'name';
  IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR v_name IN ('.','..') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
  IF parent IS NOT NULL AND NOT public.workspace_team_folder_live(team,parent) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
  IF (SELECT count(*) FROM workspace_team_folders WHERE team_id=team)>=200 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_limit';END IF;
  IF parent IS NOT NULL AND (WITH RECURSIVE a AS(SELECT id,parent_id,1 depth FROM workspace_team_folders WHERE id=parent AND team_id=team UNION ALL SELECT f.id,f.parent_id,a.depth+1 FROM workspace_team_folders f JOIN a ON f.id=a.parent_id AND f.team_id=team) SELECT max(depth) FROM a)>=12 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_depth';END IF;
  INSERT INTO workspace_team_folders(team_id,parent_id,name,created_by) VALUES(team,parent,v_name,p_actor) RETURNING id INTO new_id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;output:=jsonb_build_object('folderId',new_id);
 ELSIF p_action IN ('rename_folder','move_folder','trash_folder','restore_folder') THEN
  IF me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='team_files_admin';END IF;
  SELECT * INTO folder FROM workspace_team_folders WHERE id=(p->>'folderId')::uuid AND team_id=team FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
  IF folder.revision IS DISTINCT FROM (p->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  IF p_action='restore_folder' THEN
   IF folder.parent_id IS NOT NULL AND NOT public.workspace_team_folder_live(team,folder.parent_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_parent_trashed';END IF;
   UPDATE workspace_team_folders SET trashed_at=NULL WHERE id=folder.id;
  ELSE
   IF NOT public.workspace_team_folder_live(team,folder.id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
   IF p_action='rename_folder' THEN
    v_name:=p->>'name';IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR v_name IN ('.','..') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
    UPDATE workspace_team_folders SET name=v_name,name_overridden=true WHERE id=folder.id;
   ELSIF p_action='trash_folder' THEN UPDATE workspace_team_folders SET trashed_at=now_at WHERE id=folder.id;
   ELSE
    parent:=(p->>'parentId')::uuid;
    IF folder.system_key IS NOT NULL OR parent=folder.id OR parent IS NOT NULL AND NOT public.workspace_team_folder_live(team,parent) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_destination';END IF;
    IF parent IS NOT NULL AND (WITH RECURSIVE d AS(SELECT id FROM workspace_team_folders WHERE id=folder.id UNION ALL SELECT f.id FROM workspace_team_folders f JOIN d ON f.parent_id=d.id WHERE f.team_id=team) SELECT EXISTS(SELECT 1 FROM d WHERE id=parent)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_cycle';END IF;
    IF (WITH RECURSIVE a AS(SELECT id,parent_id,1 depth FROM workspace_team_folders WHERE id=parent AND team_id=team UNION ALL SELECT f.id,f.parent_id,a.depth+1 FROM workspace_team_folders f JOIN a ON f.id=a.parent_id AND f.team_id=team),d AS(SELECT id,1 depth FROM workspace_team_folders WHERE id=folder.id UNION ALL SELECT f.id,d.depth+1 FROM workspace_team_folders f JOIN d ON f.parent_id=d.id WHERE f.team_id=team) SELECT coalesce((SELECT max(depth) FROM a),0)+(SELECT max(depth) FROM d))>12 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='team_files_depth';END IF;
    UPDATE workspace_team_folders SET parent_id=parent WHERE id=folder.id;
   END IF;
  END IF;
  UPDATE workspace_team_folders SET revision=revision+1,updated_at=now_at WHERE id=folder.id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;output:=jsonb_build_object('folderId',folder.id);
 ELSE
  SELECT * INTO item FROM workspace_team_files WHERE id=(p->>'fileId')::uuid AND team_id=team FOR UPDATE;
  IF NOT FOUND OR (me.role<>'admin' AND item.uploaded_by<>p_actor) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
  IF item.revision IS DISTINCT FROM (p->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_changed';END IF;
  IF p_action='restore_file' THEN
   IF NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_folder';END IF;
   UPDATE workspace_team_files SET trashed_at=NULL WHERE id=item.id;
  ELSE
   IF item.trashed_at IS NOT NULL OR NOT public.workspace_team_folder_live(team,item.folder_id) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_file';END IF;
   IF p_action='trash_file' THEN UPDATE workspace_team_files SET trashed_at=now_at WHERE id=item.id;
   ELSIF p_action='move_file' THEN
    IF NOT public.workspace_team_folder_live(team,(p->>'folderId')::uuid) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='team_files_folder';END IF;
    UPDATE workspace_team_files SET folder_id=(p->>'folderId')::uuid WHERE id=item.id;
   ELSE
    v_name:=p->>'name';IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 160 OR v_name<>btrim(v_name) OR v_name ~ '[[:cntrl:]/\\]' OR v_name IN ('.','..') OR lower(substring(v_name from '\.([^.]+)$')) IS DISTINCT FROM lower(substring(item.name from '\.([^.]+)$')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='team_files_invalid';END IF;
    UPDATE workspace_team_files SET name=v_name WHERE id=item.id;
   END IF;
  END IF;
  UPDATE workspace_team_files SET revision=revision+1,updated_at=now_at WHERE id=item.id;
  UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=team;output:=jsonb_build_object('file',public.workspace_team_file_json(item.id));
 END IF;
 output:=output||jsonb_build_object('version',1,'accountId',p_actor,'teamId',team);
 INSERT INTO workspace_team_file_operations(actor,request_key,team_id,fingerprint,result) VALUES(p_actor,key,team,fp,output);
 RETURN output;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_name_or_key_conflict';
END $$;

CREATE OR REPLACE FUNCTION public.workspace_teams_v1(p_actor text,p_action text,p jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE team uuid;channel uuid;target text;key text;fp bytea;prior workspace_team_operations;current_team workspace_teams;me workspace_team_members;
 ch workspace_team_channels;peer record;output jsonb;name text;at_time timestamptz:=clock_timestamp();mutating boolean;last_admin boolean;
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) OR (p_action IN('invite','promote','set_access') AND public.workspace_team_file_actor_blocked(p->>'userId')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_blocked';END IF;
 IF p_actor IS NULL OR p_actor !~ '^[A-Za-z0-9_-]{1,128}$' OR p_actor='cinegenius-support' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_unavailable';END IF;
 IF p_action NOT IN ('list','team','create_team','invite','accept','decline','leave_team','remove_member','promote','create_channel','configure_channel','set_access','join','leave','preference') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
 mutating:=p_action NOT IN ('list','team');
 IF mutating THEN
  key:=p->>'key';IF key IS NULL OR key !~ '^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
  IF NOT pg_try_advisory_xact_lock(hashtextextended('workspace-team-op:'||p_actor||':'||key,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_busy';END IF;
  fp:=sha256(convert_to(jsonb_build_object('action',p_action,'payload',p)::text,'UTF8'));
  SELECT * INTO prior FROM workspace_team_operations WHERE user_id=p_actor AND request_key=key;
  IF FOUND THEN
   IF prior.fingerprint<>fp THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_key_reused';END IF;
   IF prior.team_id IS NOT NULL AND p_action NOT IN ('leave_team','decline') AND NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=prior.team_id AND user_id=p_actor AND status IN ('active','invited')) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
   RETURN prior.result;
  END IF;
 END IF;
 IF p_action='list' THEN
  RETURN jsonb_build_object('version',1,'accountId',p_actor,'showInInbox',coalesce((SELECT show_in_inbox FROM workspace_team_preferences WHERE user_id=p_actor),false),'teams',coalesce((SELECT jsonb_agg(jsonb_build_object('id',wt.id,'name',wt.name,'revision',wt.revision,'role',m.role,'status',m.status) ORDER BY wt.created_at DESC,wt.id) FROM workspace_teams wt JOIN workspace_team_members m ON m.team_id=wt.id AND m.user_id=p_actor AND m.status IN ('active','invited') WHERE wt.archived_at IS NULL),'[]'::jsonb));
 ELSIF p_action='preference' THEN
  IF jsonb_typeof(p->'showInInbox') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
  INSERT INTO workspace_team_preferences VALUES(p_actor,(p->>'showInInbox')::boolean) ON CONFLICT(user_id) DO UPDATE SET show_in_inbox=excluded.show_in_inbox;
  output:=jsonb_build_object('showInInbox',(p->>'showInInbox')::boolean);
 ELSIF p_action='create_team' THEN
  name:=btrim(p->>'name');IF name IS NULL OR length(name) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
  -- Serialize the per-account maximum; no silent truncation in lists.
  PERFORM pg_advisory_xact_lock(hashtextextended('workspace-team-account:'||p_actor,0));
  IF (SELECT count(*) FROM workspace_team_members WHERE user_id=p_actor AND status IN ('active','invited'))>=100 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
  INSERT INTO workspace_teams(name,created_by) VALUES(name,p_actor) RETURNING id INTO team;
  INSERT INTO workspace_team_members VALUES(team,p_actor,'admin','active',p_actor,at_time,NULL);
  output:=jsonb_build_object('teamId',team);
 ELSE
  team:=(p->>'teamId')::uuid;
  SELECT * INTO current_team FROM workspace_teams WHERE id=team AND archived_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
  SELECT * INTO me FROM workspace_team_members WHERE team_id=team AND user_id=p_actor AND status IN ('active','invited');
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
  IF p_action='team' THEN
   IF me.status<>'active' THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
   RETURN jsonb_build_object('version',1,'accountId',p_actor,'id',team,'name',current_team.name,'revision',current_team.revision,'role',me.role,
    'members',coalesce((SELECT jsonb_agg(jsonb_build_object('userId',m.user_id,'name',coalesce(pr.display_name,m.user_id),'role',m.role,'status',m.status) ORDER BY m.role,m.user_id)
     FROM workspace_team_members m LEFT JOIN profiles pr ON pr.user_id=m.user_id WHERE m.team_id=team AND (m.status='active' OR me.role='admin' AND m.status='invited')),'[]'::jsonb),
    'channels',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'conversationId',c.conversation_id,'name',cv.group_name,'visibility',c.visibility,'defaultJoin',c.default_join,'defaultWrite',c.default_write,
     'joined',cm.user_id IS NOT NULL,'canSee',public.workspace_team_right(c.conversation_id,p_actor,'read'),'canJoin',public.workspace_team_right(c.conversation_id,p_actor,'join'),'canWrite',public.workspace_team_right(c.conversation_id,p_actor,'write'),
     'access',CASE WHEN me.role='admin' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('userId',a.user_id,'canSee',a.can_see,'canJoin',a.can_join,'canWrite',a.can_write,'denied',a.denied)) FROM workspace_team_channel_access a WHERE a.channel_id=c.id),'[]'::jsonb) ELSE '[]'::jsonb END) ORDER BY cv.created_at,c.id)
     FROM workspace_team_channels c JOIN conversations cv ON cv.id=c.conversation_id LEFT JOIN conversation_members cm ON cm.conversation_id=c.conversation_id AND cm.user_id=p_actor AND cm.left_at IS NULL
     WHERE c.team_id=team AND c.archived_at IS NULL AND (me.role='admin' OR public.workspace_team_right(c.conversation_id,p_actor,'read'))),'[]'::jsonb));
  END IF;
  IF me.status<>'active' AND p_action NOT IN ('accept','decline') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
  IF coalesce(p->>'revision','') !~ '^[0-9]{1,9}$' OR (p->>'revision')::integer<>current_team.revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_changed';END IF;
  -- All membership changes serialize with sends using the same conversation rows.
  PERFORM 1 FROM conversations cv JOIN workspace_team_channels c ON c.conversation_id=cv.id WHERE c.team_id=team ORDER BY cv.id FOR UPDATE OF cv;
  at_time:=clock_timestamp();
  IF p_action IN ('accept','decline') THEN
   IF me.status<>'invited' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_changed';END IF;
   IF p_action='accept' THEN
    IF NOT public.messaging_recipient_available(p_actor,me.invited_by) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_contact_unavailable';END IF;
    FOR peer IN SELECT user_id FROM workspace_team_members WHERE team_id=team AND status='active' AND user_id<>p_actor ORDER BY user_id LOOP PERFORM public.messaging_assert_group_pair(p_actor,p_actor,peer.user_id);END LOOP;
    UPDATE workspace_team_members SET status='active',joined_at=at_time,left_at=NULL WHERE team_id=team AND user_id=p_actor;
   ELSE UPDATE workspace_team_members SET status='declined',left_at=at_time WHERE team_id=team AND user_id=p_actor;END IF;
  ELSIF p_action IN ('leave_team','remove_member','promote','invite') THEN
   target:=CASE WHEN p_action='leave_team' THEN p_actor ELSE p->>'userId' END;
   IF target IS NULL OR target !~ '^[A-Za-z0-9_-]{1,128}$' OR target='cinegenius-support' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
   IF p_action<>'leave_team' AND me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_admin_required';END IF;
   IF p_action='invite' THEN
    IF target=p_actor OR EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status IN ('active','invited')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_changed';END IF;
    IF (SELECT count(*) FROM workspace_team_members WHERE team_id=team AND status IN ('active','invited'))>=50 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('workspace-team-account:'||target,0));
    IF (SELECT count(*) FROM workspace_team_members WHERE user_id=target AND status IN ('active','invited'))>=100 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
    IF NOT public.messaging_recipient_available(p_actor,target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_contact_unavailable';END IF;
    PERFORM public.messaging_assert_group_pair(p_actor,p_actor,target);
    INSERT INTO workspace_team_members VALUES(team,target,'member','invited',p_actor,NULL,NULL) ON CONFLICT(team_id,user_id) DO UPDATE SET role='member',status='invited',invited_by=p_actor,joined_at=NULL,left_at=NULL;
   ELSE
    IF NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status IN ('active','invited')) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
    IF p_action='promote' THEN
     UPDATE workspace_team_members SET role='admin' WHERE team_id=team AND user_id=target AND status='active';IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
    ELSE
     IF EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status='active' AND role='admin')
      AND EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id<>target AND status IN ('active','invited'))
      AND NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id<>target AND status='active' AND role='admin') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_last_admin';END IF;
     UPDATE workspace_team_members SET status=CASE WHEN p_action='leave_team' THEN 'left' ELSE 'removed' END,left_at=at_time WHERE team_id=team AND user_id=target;
     UPDATE conversation_members cm SET left_at=at_time FROM workspace_team_channels c WHERE c.team_id=team AND cm.conversation_id=c.conversation_id AND cm.user_id=target AND cm.left_at IS NULL;
     IF NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND status='active') THEN UPDATE workspace_teams SET archived_at=at_time WHERE id=team;END IF;
    END IF;
   END IF;
  ELSE
   IF p_action='create_channel' THEN
    IF me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_admin_required';END IF;
    name:=btrim(p->>'name');IF name IS NULL OR length(name) NOT BETWEEN 1 AND 80 OR coalesce(p->>'visibility','team') NOT IN ('team','selected') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
    IF (SELECT count(*) FROM workspace_team_channels WHERE team_id=team AND archived_at IS NULL)>=100 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
    INSERT INTO conversations(sender_id,receiver_id,kind,group_name,created_by,workspace_team_id) VALUES(p_actor,NULL,'group',name,p_actor,team) RETURNING id INTO channel;
    INSERT INTO workspace_team_channels(team_id,conversation_id,visibility) VALUES(team,channel,coalesce(p->>'visibility','team')) RETURNING * INTO ch;
   ELSE
    channel:=(p->>'channelId')::uuid;SELECT * INTO ch FROM workspace_team_channels WHERE id=channel AND team_id=team AND archived_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
    IF p_action IN ('configure_channel','set_access') THEN
     IF me.role<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='teams_admin_required';END IF;
     IF p_action='configure_channel' THEN
      name:=btrim(p->>'name');IF name IS NULL OR length(name) NOT BETWEEN 1 AND 80 OR p->>'visibility' IS NULL OR p->>'visibility' NOT IN ('team','selected')
       OR jsonb_typeof(p->'defaultJoin') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'defaultWrite') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'archived') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
      UPDATE conversations SET group_name=name WHERE id=ch.conversation_id;
      UPDATE workspace_team_channels SET visibility=p->>'visibility',default_join=(p->>'defaultJoin')::boolean,default_write=(p->>'defaultWrite')::boolean,archived_at=CASE WHEN (p->>'archived')::boolean THEN at_time END WHERE id=ch.id;
     ELSE
      target:=p->>'userId';IF NOT EXISTS(SELECT 1 FROM workspace_team_members WHERE team_id=team AND user_id=target AND status='active') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
      IF EXISTS(SELECT 1 FROM unnest(ARRAY['canSee','canJoin','canWrite']) k WHERE p?k AND jsonb_typeof(p->k) NOT IN ('boolean','null')) OR jsonb_typeof(p->'denied') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
      INSERT INTO workspace_team_channel_access VALUES(ch.id,target,(p->>'canSee')::boolean,(p->>'canJoin')::boolean,(p->>'canWrite')::boolean,(p->>'denied')::boolean)
       ON CONFLICT(channel_id,user_id) DO UPDATE SET can_see=excluded.can_see,can_join=excluded.can_join,can_write=excluded.can_write,denied=excluded.denied;
     END IF;
     UPDATE conversation_members cm SET left_at=at_time WHERE cm.conversation_id=ch.conversation_id AND cm.left_at IS NULL AND NOT public.workspace_team_right(cm.conversation_id,cm.user_id,'read');
    ELSIF p_action='join' THEN
     IF NOT public.workspace_team_right(ch.conversation_id,p_actor,'join') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
     IF NOT EXISTS(SELECT 1 FROM conversation_members WHERE conversation_id=ch.conversation_id AND user_id=p_actor AND left_at IS NULL) THEN
      IF (SELECT count(*) FROM conversation_members WHERE conversation_id=ch.conversation_id AND left_at IS NULL)>=50 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='teams_full';END IF;
      FOR peer IN SELECT user_id FROM conversation_members WHERE conversation_id=ch.conversation_id AND left_at IS NULL ORDER BY user_id LOOP PERFORM public.messaging_assert_group_pair(p_actor,p_actor,peer.user_id);END LOOP;
      INSERT INTO conversation_members VALUES(ch.conversation_id,p_actor,'member',clock_timestamp(),NULL) ON CONFLICT(conversation_id,user_id) DO UPDATE SET role='member',joined_at=at_time,left_at=NULL;
     END IF;
    ELSIF p_action='leave' THEN
     IF NOT public.workspace_team_right(ch.conversation_id,p_actor,'read') THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='teams_unavailable';END IF;
     UPDATE conversation_members SET left_at=at_time WHERE conversation_id=ch.conversation_id AND user_id=p_actor AND left_at IS NULL;
    ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='teams_invalid';END IF;
   END IF;
  END IF;
  UPDATE workspace_teams SET revision=revision+1 WHERE id=team;
  output:=jsonb_build_object('teamId',team,'channelId',ch.id);
 END IF;
 INSERT INTO workspace_team_operations VALUES(p_actor,key,fp,team,output);
 RETURN output;
END $$;

create or replace function account_erasure_private.write_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare account text; field text;
begin
 if tg_op='UPDATE' and tg_table_schema='public' and tg_table_name='workspace_team_file_operations' and account_erasure_private.team_receipt_scrub_allowed(to_jsonb(old),to_jsonb(new)) then return new;end if;
 foreach field in array tg_argv loop
  account=to_jsonb(new)->>field;
  if account is null or account='erased-team-actor' then continue; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||account,0)) then raise exception 'busy' using errcode='PT409'; end if;
  if public.workspace_team_file_actor_blocked(account) then
   raise exception 'erasure_pending' using errcode='PT409';
  end if;
 end loop;
 return new;
end $$;

create or replace function account_erasure_private.visibility_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare account text;
begin
 account=case when tg_op='DELETE' then old.user_id else new.user_id end;
 if not pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||account,0)) then raise exception 'busy' using errcode='PT409'; end if;
 if public.workspace_team_file_actor_blocked(account) and not exists(select 1 from account_erasure_private.requests where owner_id=account) and tg_op<>'DELETE' then raise exception 'erasure_pending' using errcode='PT409'; end if;
 if exists(select 1 from account_erasure_private.requests where owner_id=account) then
  if tg_op='DELETE' then raise exception 'erasure_tombstone_required' using errcode='PT409'; end if;
  new.ghost_mode=true;new.profile_visibility='private';new.show_in_home_crew=false;
 end if;
 if tg_op='DELETE' then return old; end if; return new;
end $$;

create or replace function account_erasure_private.storage_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare account text;
begin
 if exists(select 1 from account_erasure_private.team_path_blocks b where b.bucket=new.bucket_id and b.path_hash=encode(sha256(convert_to(new.name,'UTF8')),'hex')) then raise exception 'erasure_pending' using errcode='PT409';end if;
 if new.bucket_id='protected-media' then
  account=(regexp_match(new.name,'^(?:(?:profile-media/avatars|profile-media|avatars)/)?([A-Za-z0-9_-]{1,128})/[a-fA-F0-9]{32}\.(?:jpg|png|webp)$'))[1];
 elsif new.bucket_id='workspace-team-files' then select owner_user_id into account from public.workspace_team_file_uploads where storage_path=new.name;
 elsif new.bucket_id='work-mail-private' then account=split_part(new.name,'/',1);
 elsif new.bucket_id='shots-ephemeral-v1' and to_regclass('shots_private.shots') is not null then
  execute 'select owner_id from shots_private.shots where id::text=$1' into account using split_part(new.name,'/',1);
 end if;
 if account is not null then
  if not pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||account,0)) then raise exception 'busy' using errcode='PT409'; end if;
  if public.workspace_team_file_actor_blocked(account) then raise exception 'erasure_pending' using errcode='PT409'; end if;
 end if;
 return new;
end $$;

create or replace function public.account_erasure(p_actor text,p_action text,p_id uuid default null,p_payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp set lock_timeout='2s' as $$
declare r account_erasure_private.requests%rowtype; cfg account_erasure_private.policy%rowtype; resource record;
 result jsonb; cursor_row account_erasure_private.requests%rowtype; days integer;
begin
 if p_actor is null or p_actor !~ '^[A-Za-z0-9_-]{3,128}$' or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'invalid' using errcode='PT400';end if;
 select * into cfg from account_erasure_private.policy where singleton;
 if p_action='policy_read' then return to_jsonb(cfg);end if;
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
  if cfg.singleton is distinct from true or cfg.enabled is distinct from true or cfg.valid_until is null or cfg.valid_until<=clock_timestamp() then return jsonb_build_object('disabled',true);end if;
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
 if cfg.singleton is distinct from true or cfg.enabled is distinct from true or cfg.valid_until is null or cfg.valid_until<=clock_timestamp() then raise exception 'policy_required' using errcode='PT409';end if;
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
end $$;

CREATE OR REPLACE FUNCTION public.workspace_team_file_stage_cleanup(p_upload uuid,p_confirm boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
DECLARE upload workspace_team_file_uploads;extension text;protected_path text;
BEGIN
 IF public.workspace_team_file_has_open_copy(p_upload) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_copy_unknown';END IF;
 SELECT * INTO upload FROM workspace_team_file_uploads WHERE id=p_upload;
 IF NOT FOUND THEN RETURN NULL;END IF;
 PERFORM 1 FROM workspace_teams WHERE id=upload.team_id FOR UPDATE;
 SELECT * INTO upload FROM workspace_team_file_uploads WHERE id=p_upload FOR UPDATE;
 IF upload.storage_cleaned_at IS NOT NULL OR upload.storage_until>=clock_timestamp() OR upload.committed_at IS NOT NULL AND upload.mime_type NOT LIKE 'image/%' THEN RETURN NULL;END IF;
 IF upload.committed_at IS NULL AND upload.mime_type LIKE 'image/%' THEN
  extension:=CASE WHEN upload.mime_type='image/jpeg' THEN 'jpg' ELSE substring(upload.mime_type from 7) END;
  protected_path:=upload.owner_user_id||'/'||replace(upload.version_id::text,'-','')||'.'||extension;
  IF EXISTS(SELECT 1 FROM media_assets WHERE storage_path=protected_path AND source_type IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_files_bound_media';END IF;
 END IF;
 IF p_confirm THEN UPDATE workspace_team_file_uploads SET storage_cleaned_at=clock_timestamp() WHERE id=upload.id;END IF;
 RETURN jsonb_build_object('uploadId',upload.id,'teamId',upload.team_id,'path',upload.storage_path,'protectedPath',protected_path,'ownerUserId',upload.owner_user_id,'confirmed',p_confirm);
END $$;

-- Existing general guards are explicitly extended for the five new Team identity fields.
DO $$ DECLARE r record;BEGIN
 FOR r IN SELECT * FROM(VALUES('workspace_team_folders','created_by'),('workspace_team_files','uploaded_by'),('workspace_team_file_versions','uploaded_by'),('workspace_team_file_uploads','owner_user_id'),('workspace_team_file_operations','actor')) x(tab,col) LOOP
  INSERT INTO account_erasure_private.guarded_tables(schema_name,table_name,fields) VALUES('public',r.tab,ARRAY[r.col]) ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields;
  EXECUTE format('DROP TRIGGER IF EXISTS account_erasure_activity ON public.%I',r.tab);
  EXECUTE format('CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard(%L)',r.tab,r.col);
 END LOOP;
END $$;
CREATE FUNCTION account_erasure_private.team_request_purge_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM account_erasure_private.team_phases WHERE request_id=OLD.id AND state<>'done') OR EXISTS(SELECT 1 FROM account_erasure_private.team_targets WHERE request_id=OLD.id AND confirmed_at IS NULL) OR account_erasure_private.team_own_rows(OLD.owner_id) OR EXISTS(SELECT 1 FROM account_erasure_private.team_copy_attempts WHERE owner_id=OLD.owner_id AND state IN('writing','unknown')) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='team_erasure_purge_pending';END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER team_request_purge BEFORE DELETE ON account_erasure_private.requests FOR EACH ROW EXECUTE FUNCTION account_erasure_private.team_request_purge_guard();
DO $$ DECLARE r record;BEGIN
 FOR r IN SELECT tablename FROM pg_tables WHERE schemaname='account_erasure_private' AND tablename LIKE 'team_%' LOOP EXECUTE format('ALTER TABLE account_erasure_private.%I ENABLE ROW LEVEL SECURITY',r.tablename);END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA account_erasure_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA account_erasure_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA account_erasure_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.workspace_team_file_has_open_copy(uuid),public.workspace_team_file_copy_confirmed(uuid,text,text),public.workspace_team_file_actor_blocked(text),public.workspace_team_file_erasure_charge(uuid),public.workspace_team_file_media_write_begin(text,text,text),public.workspace_team_file_media_write_end(uuid,text),public.workspace_team_file_erasure(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_file_has_open_copy(uuid),public.workspace_team_file_copy_confirmed(uuid,text,text),public.workspace_team_file_actor_blocked(text),public.workspace_team_file_erasure_charge(uuid),public.workspace_team_file_media_write_begin(text,text,text),public.workspace_team_file_media_write_end(uuid,text),public.workspace_team_file_erasure(uuid,uuid,text,jsonb) TO service_role;
-- Deliberately no policy/feature activation and no schema_review/team_review approval.
NOTIFY pgrst,'reload schema';

COMMIT;

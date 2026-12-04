-- Iteration only. A restored early intent is quarantined for operator review,
-- not treated as an accepted deletion or proof of provider absence.
BEGIN;
-- Provider API can expose only this empty schema during restore replay. The
-- operator config change is separate and never performed by this migration.
CREATE SCHEMA IF NOT EXISTS cg_restore_closed;
REVOKE ALL ON SCHEMA cg_restore_closed FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE workspace_team_file_purge_private.restore_quarantine(
 kind text NOT NULL CHECK(kind IN('account','team','folder','file')),object_id text NOT NULL,team_id uuid,
 ledger_id uuid NOT NULL,subject_hash text NOT NULL CHECK(subject_hash~'^[a-f0-9]{64}$'),
 PRIMARY KEY(kind,object_id),CHECK((kind IN('folder','file'))=(team_id IS NOT NULL))
);
ALTER TABLE workspace_team_file_purge_private.restore_quarantine ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON workspace_team_file_purge_private.restore_quarantine FROM PUBLIC,anon,authenticated,service_role;
-- Derived provenance remains an account proof; never fabricate a Team intent.
CREATE TABLE workspace_team_file_purge_private.restore_account_teams(
 account_kind text NOT NULL DEFAULT 'account' CHECK(account_kind='account'),account_id text NOT NULL,
 team_id uuid NOT NULL REFERENCES public.workspace_teams(id),PRIMARY KEY(account_id,team_id),
 FOREIGN KEY(account_kind,account_id) REFERENCES workspace_team_file_purge_private.restore_quarantine(kind,object_id)
);
ALTER TABLE workspace_team_file_purge_private.restore_account_teams ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON workspace_team_file_purge_private.restore_account_teams FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.workspace_team_file_restore_page(p_kind text,p_cursor text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result jsonb;sql text;resource record;parts text[]:='{}';field text;
BEGIN
 IF p_kind NOT IN('account','team','folder','file') OR length(p_cursor)>128 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='restore_page_scope';END IF;
 IF p_kind='account' THEN
  -- Discovery is not a deletion rule. Include all original reviewed personal
  -- columns plus new editor/actor IDs; no content/name/email field is exported.
  FOR resource IN SELECT n.nspname schema_name,c.relname table_name,a.attname field FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
   WHERE c.relkind='r' AND n.nspname IN('public','country_admin_private','profile_art_private','native_push_private','shots_private','content_translation_private')
   AND a.atttypid IN('text'::regtype,'varchar'::regtype) AND a.attname IN('user_id','owner_id','owner_user_id','author_id','author_user_id','sender_id','receiver_id','applicant_id','created_by','claimed_by','recipient_id','reviewer_id','reporter_id','liker_id','viewer_id','profile_id','actor_user_id','provider_user_id','responsible_user_id','blocker_id','blocked_id','recipient_user_id','invited_by','accepted_by','submitted_by','reviewed_by','last_editor_id','last_actor_user_id','support_user_id','updated_by','requested_by','decided_by','granted_by','original_author_user_id','uploaded_by','actor','working_editor_id','requester_id','assigned_to')
   ORDER BY n.nspname,c.relname,a.attname LOOP
   parts:=array_append(parts,format('SELECT %I::text id,NULL::uuid team_id FROM %I.%I WHERE %I ~ ''^[A-Za-z0-9_-]{1,128}$''',resource.field,resource.schema_name,resource.table_name,resource.field));
  END LOOP;
  IF cardinality(parts)=0 THEN RAISE EXCEPTION 'restore_inventory_missing';END IF;
  sql:=array_to_string(parts,' UNION ');
 ELSE
  sql:=CASE p_kind WHEN 'team' THEN 'SELECT id::text,NULL::uuid team_id FROM public.workspace_teams'
   WHEN 'folder' THEN 'SELECT id::text,team_id FROM public.workspace_team_folders' ELSE 'SELECT id::text,team_id FROM public.workspace_team_files' END;
 END IF;
 sql:='SELECT coalesce(jsonb_agg(value ORDER BY id COLLATE "C"),''[]''::jsonb) FROM (SELECT id,jsonb_build_object(''kind'',$1,''id'',id)||CASE WHEN team_id IS NULL THEN ''{}''::jsonb ELSE jsonb_build_object(''teamID'',team_id) END value FROM ('||sql||') inventory WHERE ($2 IS NULL OR id COLLATE "C">$2 COLLATE "C") ORDER BY id COLLATE "C" LIMIT 51) page';
 EXECUTE sql INTO result USING p_kind,p_cursor;
 RETURN jsonb_build_object('version',1,'kind','restore_scope_page','scopes',CASE WHEN jsonb_array_length(result)>50 THEN result-50 ELSE result END,'nextCursor',CASE WHEN jsonb_array_length(result)>50 THEN result->49->>'id' END);
END $$;
CREATE FUNCTION public.workspace_team_file_restore_quarantine(p_scope jsonb,p_ledger uuid,p_subject_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE kind text:=p_scope->>'kind';object_key text:=p_scope->>'id';team uuid:=(p_scope->>'teamID')::uuid;old workspace_team_file_purge_private.restore_quarantine;affected_team uuid;
BEGIN
 IF kind NOT IN('account','team','folder','file') OR object_key IS NULL OR p_ledger IS NULL OR p_subject_hash IS NULL OR p_subject_hash!~'^[a-f0-9]{64}$'
 OR (kind='account' AND object_key!~'^[A-Za-z0-9_-]{1,128}$') OR (kind<>'account' AND object_key!~'^[a-f0-9-]{36}$')
 OR (kind IN('folder','file'))<>(team IS NOT NULL) OR p_scope-ARRAY['kind','id','teamID']<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='restore_quarantine_scope';END IF;
 IF kind='team' THEN PERFORM 1 FROM public.workspace_teams WHERE workspace_teams.id=object_key::uuid FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_inventory_changed';END IF;
 ELSIF kind IN('folder','file') THEN
  PERFORM 1 FROM public.workspace_teams WHERE workspace_teams.id=team FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_inventory_changed';END IF;
  IF kind='folder' AND NOT EXISTS(SELECT 1 FROM public.workspace_team_folders WHERE workspace_team_folders.id=object_key::uuid AND team_id=team) OR kind='file' AND NOT EXISTS(SELECT 1 FROM public.workspace_team_files WHERE workspace_team_files.id=object_key::uuid AND team_id=team) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_inventory_changed';END IF;
 ELSE
  IF NOT pg_try_advisory_xact_lock(hashtextextended('account-erasure:'||object_key,0)) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_account_busy';END IF;
 END IF;
 INSERT INTO workspace_team_file_purge_private.restore_quarantine(kind,object_id,team_id,ledger_id,subject_hash) VALUES(kind,object_key,team,p_ledger,p_subject_hash) ON CONFLICT ON CONSTRAINT restore_quarantine_pkey DO NOTHING;
 SELECT * INTO old FROM workspace_team_file_purge_private.restore_quarantine q WHERE q.kind=p_scope->>'kind' AND q.object_id=object_key;
 IF old.team_id IS DISTINCT FROM team OR old.ledger_id<>p_ledger OR old.subject_hash<>p_subject_hash THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='restore_quarantine_identity';END IF;
 IF kind='account' THEN
  INSERT INTO workspace_team_file_purge_private.restore_account_teams(account_id,team_id)
  SELECT object_key,t.id FROM public.workspace_teams t WHERE t.created_by=object_key
   OR EXISTS(SELECT 1 FROM public.workspace_team_members m WHERE m.team_id=t.id AND (m.user_id=object_key OR m.invited_by=object_key))
   OR EXISTS(SELECT 1 FROM public.workspace_team_folders f WHERE f.team_id=t.id AND f.created_by=object_key)
   OR EXISTS(SELECT 1 FROM public.workspace_team_files f WHERE f.team_id=t.id AND f.uploaded_by=object_key)
   OR EXISTS(SELECT 1 FROM public.workspace_team_file_versions v WHERE v.team_id=t.id AND (v.uploaded_by=object_key OR v.working_editor_id=object_key))
   OR EXISTS(SELECT 1 FROM public.workspace_team_file_uploads u WHERE u.team_id=t.id AND u.owner_user_id=object_key)
   OR EXISTS(SELECT 1 FROM public.workspace_team_file_working_uploads u WHERE u.team_id=t.id AND u.actor=object_key)
   OR EXISTS(SELECT 1 FROM public.conversations c WHERE c.workspace_team_id=t.id AND (c.created_by=object_key OR c.sender_id=object_key))
   OR EXISTS(SELECT 1 FROM public.messages m JOIN public.conversations c ON c.id=m.conversation_id WHERE c.workspace_team_id=t.id AND m.sender_id=object_key)
   OR EXISTS(SELECT 1 FROM public.message_attachments a JOIN public.conversations c ON a.destination_key='conversation:'||c.id::text WHERE c.workspace_team_id=t.id AND a.owner_user_id=object_key)
  ON CONFLICT DO NOTHING;
  -- Close via the existing canonical predicate used by old/direct/chat readers.
  -- Do this before the actor block: existing user-setting guards reject a
  -- blocked actor even when the restore operator only hides their old profile.
  FOR affected_team IN SELECT q.team_id FROM workspace_team_file_purge_private.restore_account_teams q WHERE q.account_id=object_key ORDER BY q.team_id LOOP
   UPDATE public.workspace_teams SET archived_at=clock_timestamp(),revision=revision+1 WHERE id=affected_team AND archived_at IS NULL;
  END LOOP;
  IF NOT EXISTS(SELECT 1 FROM public.user_settings WHERE user_id=object_key AND ghost_mode AND profile_visibility='private' AND NOT show_in_home_crew) THEN
  INSERT INTO public.user_settings(user_id,ghost_mode,profile_visibility,show_in_home_crew) VALUES(object_key,true,'private',false) ON CONFLICT(user_id) DO UPDATE SET ghost_mode=true,profile_visibility='private',show_in_home_crew=false;
  END IF;
  INSERT INTO account_erasure_private.team_actor_blocks(actor_hash) VALUES(account_erasure_private.team_actor_hash(object_key)) ON CONFLICT DO NOTHING;
 ELSE
  UPDATE public.workspace_teams SET archived_at=clock_timestamp(),revision=revision+1 WHERE id=CASE WHEN kind='team' THEN object_key::uuid ELSE team END AND archived_at IS NULL;
 END IF;
 RETURN jsonb_build_object('quarantined',true);
END $$;
CREATE OR REPLACE FUNCTION workspace_team_file_purge_private.blocked(team uuid,kind text,id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM workspace_team_file_purge_private.scope s WHERE s.team_id=$1 AND s.kind=$2 AND s.object_id=$3)
 OR EXISTS(SELECT 1 FROM workspace_team_file_purge_private.restore_quarantine q WHERE q.kind<>'account' AND CASE WHEN q.kind='team' THEN q.object_id::uuid ELSE q.team_id END=$1)
 OR EXISTS(SELECT 1 FROM workspace_team_file_purge_private.restore_account_teams q WHERE q.team_id=$1)
$$;
DO $$ DECLARE d text;n text;BEGIN
 d:=pg_get_functiondef('public.workspace_teams_v1(text,text,jsonb)'::regprocedure);
 n:=replace(d,$old$WHERE wt.archived_at IS NULL$old$,$new$WHERE wt.archived_at IS NULL AND NOT workspace_team_file_purge_private.blocked(wt.id,'team',wt.id)$new$);
 IF n=d THEN RAISE EXCEPTION 'restore_team_list_dependency';END IF;EXECUTE n;
END $$;

CREATE OR REPLACE FUNCTION public.workspace_team_file_restore_fingerprint() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH parts AS(
 SELECT 'function:'||p.oid::regprocedure::text||pg_get_functiondef(p.oid)||coalesce(p.proacl::text,'') value FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 'workspace_team_file_restore_%'
 UNION ALL SELECT 'column:'||c.relname||':'||a.attname||':'||a.atttypid||':'||a.attnotnull||':'||c.relrowsecurity||':'||coalesce(c.relacl::text,'default') FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE c.relnamespace='workspace_team_file_purge_private'::regnamespace AND c.relname IN('restore_acks','restore_quarantine','restore_account_teams','account_restore_acks')
 UNION ALL SELECT 'constraint:'||c.relname||':'||pg_get_constraintdef(k.oid) FROM pg_class c JOIN pg_constraint k ON k.conrelid=c.oid WHERE c.relnamespace='workspace_team_file_purge_private'::regnamespace AND c.relname IN('restore_acks','restore_quarantine','restore_account_teams','account_restore_acks')
 )SELECT encode(sha256(convert_to(coalesce(string_agg(value,',' ORDER BY value),''),'UTF8')),'hex') FROM parts
$$;
REVOKE ALL ON FUNCTION public.workspace_team_file_restore_page(text,text),public.workspace_team_file_restore_quarantine(jsonb,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_team_file_restore_page(text,text),public.workspace_team_file_restore_quarantine(jsonb,uuid,text) TO service_role;
COMMIT;

-- Private, versioned project planning. No flags, pilots or live approval changes.
BEGIN;
CREATE SEQUENCE public.workspace_team_browser_planning_revision AS integer NO CYCLE;
REVOKE ALL ON SEQUENCE public.workspace_team_browser_planning_revision FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SEQUENCE public.workspace_team_browser_planning_revision TO service_role;
CREATE TABLE public.workspace_team_browser_planning_items (
 id uuid PRIMARY KEY,
 project_id uuid NOT NULL REFERENCES public.workspace_team_browser_projects(id) ON DELETE CASCADE,
 team_id uuid NOT NULL REFERENCES public.workspace_teams(id),
 kind text NOT NULL CHECK(kind IN('detail','task','event')),
 reference_id uuid REFERENCES public.workspace_team_browser_collaboration_references(id) ON DELETE CASCADE,
 revision integer NOT NULL CHECK(revision>0),
 fields jsonb NOT NULL CHECK(jsonb_typeof(fields)='object'),
 assigned_user_id text,
 FOREIGN KEY(team_id,assigned_user_id) REFERENCES public.workspace_team_members(team_id,user_id) ON DELETE SET NULL (assigned_user_id),
 CHECK((kind='detail' AND reference_id IS NOT NULL AND id=reference_id) OR (kind<>'detail' AND reference_id IS NULL))
);
CREATE INDEX workspace_browser_planning_page ON public.workspace_team_browser_planning_items(project_id,kind,id);
CREATE INDEX workspace_browser_planning_assigned ON public.workspace_team_browser_planning_items(team_id,assigned_user_id) WHERE assigned_user_id IS NOT NULL;
CREATE TABLE public.workspace_team_browser_planning_references (
 item_id uuid NOT NULL REFERENCES public.workspace_team_browser_planning_items(id) ON DELETE CASCADE,
 reference_id uuid NOT NULL REFERENCES public.workspace_team_browser_collaboration_references(id) ON DELETE CASCADE,
 PRIMARY KEY(item_id,reference_id)
);
CREATE INDEX workspace_browser_planning_reference ON public.workspace_team_browser_planning_references(reference_id);
CREATE TABLE public.workspace_team_browser_planning_files (
 item_id uuid NOT NULL REFERENCES public.workspace_team_browser_planning_items(id) ON DELETE CASCADE,
 file_id uuid NOT NULL REFERENCES public.workspace_team_files(id) ON DELETE CASCADE,
 PRIMARY KEY(item_id,file_id)
);
CREATE INDEX workspace_browser_planning_file ON public.workspace_team_browser_planning_files(file_id);
-- Operation receipts contain no content snapshots. Reuse the existing actor cleanup.
CREATE TABLE public.workspace_team_browser_planning_receipts (
 actor text NOT NULL, request_key text NOT NULL,
 project_id uuid NOT NULL REFERENCES public.workspace_team_browser_projects(id) ON DELETE CASCADE,
 item_id uuid NOT NULL, revision integer,
 PRIMARY KEY(actor,request_key),
 FOREIGN KEY(actor,request_key) REFERENCES public.workspace_team_browser_collaboration_operations(actor,request_key) ON DELETE CASCADE
);
DO $$ DECLARE n text;BEGIN
 FOREACH n IN ARRAY ARRAY['workspace_team_browser_planning_items','workspace_team_browser_planning_references','workspace_team_browser_planning_files','workspace_team_browser_planning_receipts'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',n);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',n);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO service_role',n);
 END LOOP;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_planning_keys(v jsonb,keys text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
 SELECT jsonb_typeof(v)='object' AND v ?& keys AND v - keys='{}'::jsonb
$$;
CREATE FUNCTION public.workspace_team_file_browser_planning_date(v text) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
BEGIN RETURN coalesce(v ~ '^(19|20|21)[0-9]{2}-[0-9]{2}-[0-9]{2}$' AND to_char(v::date,'YYYY-MM-DD')=v,false);
EXCEPTION WHEN OTHERS THEN RETURN false;END $$;
CREATE FUNCTION public.workspace_team_file_browser_planning_instant(v text) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
BEGIN RETURN coalesce(v ~ '^(19|20|21)[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$'
 AND to_char(v::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')=v,false);
EXCEPTION WHEN OTHERS THEN RETURN false;END $$;
CREATE FUNCTION public.workspace_team_file_browser_planning_text(v jsonb,n integer,multiline boolean DEFAULT false) RETURNS boolean
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(jsonb_typeof(v)='string' AND length(v#>>'{}')<=n AND CASE WHEN multiline
 THEN replace(replace(replace(v#>>'{}',chr(10),''),chr(13),''),chr(9),'')!~'[[:cntrl:]]' ELSE v#>>'{}'!~'[[:cntrl:]]' END,false)
$$;
CREATE FUNCTION public.workspace_team_file_browser_planning_valid(kind text,v jsonb) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE t jsonb;d jsonb;k text;val jsonb;
BEGIN
 IF jsonb_typeof(v) IS DISTINCT FROM 'object' THEN RETURN false;END IF;
 IF kind='detail' THEN
  IF workspace_team_file_browser_planning_keys(v,ARRAY['status','department','functionName','deployment','quantity','estimatedCost','responsibleUserId']) IS DISTINCT FROM true
   OR NOT(v->'status'='null'::jsonb OR v->>'status' IN('shortlisted','selected','rejected')) THEN RETURN false;END IF;
  FOREACH k IN ARRAY ARRAY['department','functionName'] LOOP
   IF v->k<>'null'::jsonb AND (NOT workspace_team_file_browser_planning_text(v->k,120) OR length(v->>k)=0 OR v->>k<>btrim(v->>k)) THEN RETURN false;END IF;
  END LOOP;
  d:=v->'deployment';IF d<>'null'::jsonb AND (workspace_team_file_browser_planning_keys(d,ARRAY['startDate','endDate']) IS DISTINCT FROM true
   OR NOT workspace_team_file_browser_planning_date(d->>'startDate') OR NOT workspace_team_file_browser_planning_date(d->>'endDate') OR d->>'endDate'<d->>'startDate') THEN RETURN false;END IF;
  IF v->'quantity'<>'null'::jsonb AND (jsonb_typeof(v->'quantity')<>'number' OR v->>'quantity'!~'^[0-9]+$' OR (v->>'quantity')::numeric NOT BETWEEN 1 AND 1000000) THEN RETURN false;END IF;
  d:=v->'estimatedCost';IF d<>'null'::jsonb AND (workspace_team_file_browser_planning_keys(d,ARRAY['amount','currency']) IS DISTINCT FROM true OR jsonb_typeof(d->'amount')<>'string'
   OR d->>'amount'!~'^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$' OR d->>'currency' IS NULL OR d->>'currency' NOT IN('AED','AFN','ALL','AMD','AOA','ARS','AUD','AWG','AZN','BAM','BBD','BDT','BHD','BIF','BMD','BND','BOB','BRL','BSD','BTN','BWP','BYN','BZD','CAD','CDF','CHF','CLP','CNY','COP','CRC','CUP','CVE','CZK','DJF','DKK','DOP','DZD','EGP','ERN','ETB','EUR','FJD','FKP','GBP','GEL','GHS','GIP','GMD','GNF','GTQ','GYD','HKD','HNL','HTG','HUF','IDR','ILS','INR','IQD','IRR','ISK','JMD','JOD','JPY','KES','KGS','KHR','KMF','KPW','KRW','KWD','KYD','KZT','LAK','LBP','LKR','LRD','LSL','LYD','MAD','MDL','MGA','MKD','MMK','MNT','MOP','MRU','MUR','MVR','MWK','MXN','MYR','MZN','NAD','NGN','NIO','NOK','NPR','NZD','OMR','PAB','PEN','PGK','PHP','PKR','PLN','PYG','QAR','RON','RSD','RUB','RWF','SAR','SBD','SCR','SDG','SEK','SGD','SHP','SLE','SOS','SRD','SSP','STN','SVC','SYP','SZL','THB','TJS','TMT','TND','TOP','TRY','TTD','TWD','TZS','UAH','UGX','USD','UYU','UZS','VED','VES','VND','VUV','WST','XAF','XCD','XCG','XOF','XPF','YER','ZAR','ZMW','ZWG')) THEN RETURN false;END IF;
  RETURN v->'responsibleUserId'='null'::jsonb OR jsonb_typeof(v->'responsibleUserId')='string' AND v->>'responsibleUserId'~'^user_[A-Za-z0-9]{1,128}$';
 END IF;
 IF kind='task' THEN
  IF workspace_team_file_browser_planning_keys(v,ARRAY['title','note','status','priority','assigneeUserId','due','referenceIds','fileIds']) IS DISTINCT FROM true
   OR v->>'status' NOT IN('open','inProgress','done','cancelled') OR v->'status'='null'::jsonb
   OR v->>'priority' NOT IN('low','normal','high','urgent') OR v->'priority'='null'::jsonb
   OR NOT(v->'assigneeUserId'='null'::jsonb OR jsonb_typeof(v->'assigneeUserId')='string' AND v->>'assigneeUserId'~'^user_[A-Za-z0-9]{1,128}$') THEN RETURN false;END IF;
  t:=v->'due';IF t<>'null'::jsonb THEN
   IF t->>'kind'='date' THEN
    IF workspace_team_file_browser_planning_keys(t,ARRAY['kind','date','timeZone']) IS DISTINCT FROM true OR NOT workspace_team_file_browser_planning_date(t->>'date') THEN RETURN false;END IF;
   ELSIF t->>'kind'='instant' THEN
    IF workspace_team_file_browser_planning_keys(t,ARRAY['kind','at','timeZone']) IS DISTINCT FROM true OR NOT workspace_team_file_browser_planning_instant(t->>'at') THEN RETURN false;END IF;
   ELSE RETURN false;END IF;
  END IF;
 ELSIF kind='event' THEN
  IF workspace_team_file_browser_planning_keys(v,ARRAY['title','note','eventType','time','referenceIds']) IS DISTINCT FROM true
   OR v->>'eventType' NOT IN('scouting','meeting','shootDay') OR v->'eventType'='null'::jsonb THEN RETURN false;END IF;
  t:=v->'time';IF t->>'kind'='allDay' THEN
   IF workspace_team_file_browser_planning_keys(t,ARRAY['kind','startDate','endDate','timeZone']) IS DISTINCT FROM true
    OR NOT workspace_team_file_browser_planning_date(t->>'startDate') OR NOT workspace_team_file_browser_planning_date(t->>'endDate') OR t->>'endDate'<=t->>'startDate' THEN RETURN false;END IF;
  ELSIF t->>'kind'='timed' THEN
   IF workspace_team_file_browser_planning_keys(t,ARRAY['kind','startsAt','endsAt','timeZone']) IS DISTINCT FROM true
    OR NOT workspace_team_file_browser_planning_instant(t->>'startsAt') OR NOT workspace_team_file_browser_planning_instant(t->>'endsAt') OR t->>'endsAt'<=t->>'startsAt' THEN RETURN false;END IF;
  ELSE RETURN false;END IF;
 ELSE RETURN false;END IF;
 IF t<>'null'::jsonb AND (jsonb_typeof(t->'timeZone') IS DISTINCT FROM 'string' OR length(t->>'timeZone')>80
  OR NOT(t->>'timeZone'='UTC' OR t->>'timeZone'~'^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$') OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=t->>'timeZone')) THEN RETURN false;END IF;
 IF NOT workspace_team_file_browser_planning_text(v->'title',160) OR length(v->>'title')=0 OR v->>'title'<>btrim(v->>'title') OR NOT workspace_team_file_browser_planning_text(v->'note',4000,true) THEN RETURN false;END IF;
 FOREACH k IN ARRAY CASE WHEN kind='task' THEN ARRAY['referenceIds','fileIds'] ELSE ARRAY['referenceIds'] END LOOP
  IF jsonb_typeof(v->k) IS DISTINCT FROM 'array' THEN RETURN false;END IF;
  IF jsonb_array_length(v->k)>50 OR (SELECT count(DISTINCT e) FROM jsonb_array_elements(v->k) e)<>jsonb_array_length(v->k) THEN RETURN false;END IF;
  FOR val IN SELECT value FROM jsonb_array_elements(v->k) LOOP
   IF jsonb_typeof(val)<>'string' OR val#>>'{}'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN false;END IF;
  END LOOP;
 END LOOP;
 RETURN true;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END $$;

CREATE FUNCTION public.workspace_team_file_browser_planning_member(project public.workspace_team_browser_projects,account text) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT account IS NOT NULL AND NOT workspace_team_file_actor_blocked(account)
 AND (project.scope<>'mine' OR project.owner_id=account)
 AND EXISTS(SELECT 1 FROM workspace_team_members m WHERE m.team_id=project.team_id AND m.user_id=account AND m.status='active'
 AND (NOT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_projects cp WHERE cp.project_id=project.id)
 OR EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_members cm WHERE cm.project_id=project.id AND cm.user_id=account AND m.role=CASE WHEN cm.role='viewer' THEN 'member' ELSE 'admin' END)))
$$;
CREATE FUNCTION public.workspace_team_file_browser_planning_file(project public.workspace_team_browser_projects,file uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT workspace_team_file_browser_library_file(project,file) AND EXISTS(SELECT 1 FROM workspace_team_files f WHERE f.id=file
 AND f.head_version IS NOT NULL AND f.trashed_at IS NULL AND workspace_team_folder_live(project.team_id,f.folder_id)
 AND NOT workspace_team_file_purge_private.blocked(project.team_id,'file',f.id))
$$;
CREATE FUNCTION public.workspace_team_file_browser_planning_json(item public.workspace_team_browser_planning_items,project public.workspace_team_browser_projects) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT item.fields||jsonb_build_object('id',item.id,'revision',item.revision)
 ||CASE WHEN item.kind='event' THEN '{}'::jsonb ELSE jsonb_build_object(CASE WHEN item.kind='detail' THEN 'responsibleUserId' ELSE 'assigneeUserId' END,
 CASE WHEN workspace_team_file_browser_planning_member(project,item.assigned_user_id) THEN item.assigned_user_id END) END
 ||CASE WHEN item.kind='detail' THEN '{}'::jsonb ELSE jsonb_build_object('referenceIds',coalesce((SELECT jsonb_agg(l.reference_id ORDER BY l.reference_id)
 FROM workspace_team_browser_planning_references l JOIN workspace_team_browser_collaboration_references r ON r.id=l.reference_id AND r.project_id=item.project_id WHERE l.item_id=item.id),'[]'::jsonb)) END
 ||CASE WHEN item.kind<>'task' THEN '{}'::jsonb ELSE jsonb_build_object('fileIds',coalesce((SELECT jsonb_agg(l.file_id ORDER BY l.file_id)
 FROM workspace_team_browser_planning_files l WHERE l.item_id=item.id AND workspace_team_file_browser_planning_file(project,l.file_id)),'[]'::jsonb)) END
$$;

CREATE FUNCTION public.workspace_team_file_browser_planning_v1(p_actor text,p_session_hash text,p_project uuid,p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp SET lock_timeout='2s' AS $$
#variable_conflict use_variable
DECLARE project workspace_team_browser_projects;rights jsonb;kind text;item workspace_team_browser_planning_items;
 prior workspace_team_browser_collaboration_operations;receipt workspace_team_browser_planning_receipts;fp bytea;key text;id uuid;target text;input jsonb;rows jsonb;result jsonb;exists_item boolean;
BEGIN
 IF p_actor IS NULL OR p_actor!~'^user_[A-Za-z0-9]{1,128}$' OR p_session_hash IS NULL OR p_session_hash!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='planning_account';END IF;
 -- Match membership/file writers' team lock before the project lock.
 SELECT * INTO project FROM workspace_team_browser_projects WHERE workspace_team_browser_projects.id=p_project;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='planning_project';END IF;
 PERFORM 1 FROM workspace_teams WHERE workspace_teams.id=project.team_id AND archived_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='planning_project';END IF;
 rights:=workspace_team_file_browser_collaboration_references(p_actor,p_session_hash,p_project,'project','{}');
 result:=jsonb_set(rights,'{project,canEdit}',rights->'canEdit')||jsonb_build_object('format','cinegenius.workspace-planning');
 IF p_action NOT IN('list','participants','save_detail','save_task','save_event','remove_detail','remove_task','remove_event') OR jsonb_typeof(p) IS DISTINCT FROM 'object'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='planning_action';END IF;
 IF p_action='participants' THEN
  IF p<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='planning_input';END IF;
  SELECT coalesce(jsonb_agg(m.user_id ORDER BY m.user_id),'[]'::jsonb) INTO rows FROM workspace_team_members m
   WHERE m.team_id=project.team_id AND workspace_team_file_browser_planning_member(project,m.user_id);
  IF jsonb_array_length(rows)>100 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='planning_participants';END IF;
  RETURN result||jsonb_build_object('participants',rows);
 END IF;
 kind:=CASE WHEN p_action='list' THEN p->>'kind' ELSE split_part(p_action,'_',2) END;
 IF kind IS NULL OR kind NOT IN('detail','task','event') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='planning_kind';END IF;
 IF p_action='list' THEN
  IF workspace_team_file_browser_planning_keys(p,ARRAY['kind','cursor']) IS DISTINCT FROM true OR NOT(p->'cursor'='null'::jsonb OR jsonb_typeof(p->'cursor')='string') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='planning_cursor';END IF;
  SELECT coalesce(jsonb_agg(v ORDER BY q.id),'[]'::jsonb) INTO rows FROM (
   SELECT i.id,workspace_team_file_browser_planning_json(i,project) v FROM workspace_team_browser_planning_items i
   WHERE i.project_id=p_project AND i.kind=kind AND (p->>'cursor' IS NULL OR i.id>(p->>'cursor')::uuid) ORDER BY i.id LIMIT 51
  ) q;
  RETURN result||jsonb_build_object('kind',kind,'items',CASE WHEN jsonb_array_length(rows)>50 THEN rows-50 ELSE rows END,'nextCursor',CASE WHEN jsonb_array_length(rows)>50 THEN rows->49->>'id' END);
 END IF;
 IF rights->'canEdit' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='planning_readonly';END IF;
 IF workspace_team_file_browser_planning_keys(p,CASE WHEN p_action LIKE 'save_%' THEN ARRAY['key','id','revision','input'] ELSE ARRAY['key','id','revision'] END) IS DISTINCT FROM true
  OR jsonb_typeof(p->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(p->'key') IS DISTINCT FROM 'string'
  OR jsonb_typeof(p->'revision') IS DISTINCT FROM 'number' OR p->>'revision'!~'^[0-9]{1,10}$' OR (p->>'revision')::numeric>2147483647
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='planning_input';END IF;
 id:=(p->>'id')::uuid;key:=p->>'key';IF key!~'^[A-Za-z0-9_-]{8,128}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='planning_key';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('project-operation:'||p_actor||':'||key,0));
 fp:=sha256(convert_to(jsonb_build_object('action','planning_'||p_action,'project',p_project,'p',p)::text,'UTF8'));
 SELECT * INTO prior FROM workspace_team_browser_collaboration_operations o WHERE o.actor=p_actor AND o.request_key=key;
 IF FOUND AND (prior.fingerprint<>fp OR prior.project_id<>p_project) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='planning_key_reused';END IF;
 SELECT * INTO item FROM workspace_team_browser_planning_items i WHERE i.id=id;
 exists_item:=FOUND;
 IF exists_item AND (item.project_id<>p_project OR item.kind<>kind) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='planning_item';END IF;
 IF prior.actor IS NOT NULL THEN
  SELECT * INTO receipt FROM workspace_team_browser_planning_receipts r WHERE r.actor=p_actor AND r.request_key=key;
  IF NOT FOUND OR receipt.item_id<>id OR receipt.project_id<>p_project OR (receipt.revision IS NULL AND exists_item) OR (receipt.revision IS NOT NULL AND (NOT exists_item OR receipt.revision<>item.revision))
  THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='planning_changed';END IF;
  IF receipt.revision IS NULL THEN RETURN result||jsonb_build_object('removed',true);END IF;
  RETURN result||jsonb_build_object('kind',kind,'item',workspace_team_file_browser_planning_json(item,project));
 END IF;
 IF (exists_item AND item.revision<>(p->>'revision')::integer) OR (NOT exists_item AND (p->>'revision')::integer<>0)
 THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='planning_changed';END IF;
 IF p_action LIKE 'remove_%' THEN
  IF NOT exists_item THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='planning_item';END IF;
  DELETE FROM workspace_team_browser_planning_items i WHERE i.id=id;
  item.revision:=NULL;
 ELSE
  input:=p->'input';IF workspace_team_file_browser_planning_valid(kind,input) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='planning_fields';END IF;
  IF kind='detail' AND NOT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_references r WHERE r.id=id AND r.project_id=p_project) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='planning_reference';END IF;
  target:=CASE WHEN kind='detail' THEN input->>'responsibleUserId' WHEN kind='task' THEN input->>'assigneeUserId' END;
  IF target IS NOT NULL AND (NOT pg_try_advisory_xact_lock_shared(hashtextextended('account-erasure:'||target,0)) OR NOT workspace_team_file_browser_planning_member(project,target)) THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='planning_assignee';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(coalesce(input->'referenceIds','[]')) x WHERE NOT EXISTS(SELECT 1 FROM workspace_team_browser_collaboration_references r WHERE r.id=x::uuid AND r.project_id=p_project))
   OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(coalesce(input->'fileIds','[]')) x WHERE NOT workspace_team_file_browser_planning_file(project,x::uuid))
  THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='planning_link';END IF;
  IF NOT exists_item AND (SELECT count(*) FROM workspace_team_browser_planning_items i WHERE i.project_id=p_project AND i.kind=kind)>=1000 THEN RAISE EXCEPTION USING ERRCODE='PT413',MESSAGE='planning_quota';END IF;
  DELETE FROM workspace_team_browser_planning_references l WHERE l.item_id=id;
  DELETE FROM workspace_team_browser_planning_files l WHERE l.item_id=id;
  INSERT INTO workspace_team_browser_planning_items AS i(id,project_id,team_id,kind,reference_id,revision,fields,assigned_user_id)
  VALUES(id,p_project,project.team_id,kind,CASE WHEN kind='detail' THEN id END,nextval('workspace_team_browser_planning_revision'),input-ARRAY['responsibleUserId','assigneeUserId','referenceIds','fileIds'],target)
  ON CONFLICT ON CONSTRAINT workspace_team_browser_planning_items_pkey DO UPDATE SET revision=EXCLUDED.revision,fields=EXCLUDED.fields,assigned_user_id=EXCLUDED.assigned_user_id RETURNING * INTO item;
  INSERT INTO workspace_team_browser_planning_references SELECT id,x::uuid FROM jsonb_array_elements_text(coalesce(input->'referenceIds','[]')) x;
  INSERT INTO workspace_team_browser_planning_files SELECT id,x::uuid FROM jsonb_array_elements_text(coalesce(input->'fileIds','[]')) x;
 END IF;
 INSERT INTO workspace_team_browser_collaboration_operations VALUES(p_actor,key,fp,p_project);
 INSERT INTO workspace_team_browser_planning_receipts VALUES(p_actor,key,p_project,id,item.revision);
 UPDATE workspace_team_file_spaces SET revision=revision+1 WHERE team_id=project.team_id;
 IF p_action LIKE 'remove_%' THEN RETURN result||jsonb_build_object('removed',true);END IF;
 RETURN result||jsonb_build_object('kind',kind,'item',workspace_team_file_browser_planning_json(item,project));
END $$;

-- System cleanup is also a revision change: an old editor cannot put back links
-- removed by a canonical source/file deletion, or overwrite an identity scrub.
CREATE FUNCTION public.workspace_team_file_browser_planning_identity_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.assigned_user_id IS DISTINCT FROM OLD.assigned_user_id AND NEW.revision=OLD.revision THEN
  NEW.revision:=nextval('workspace_team_browser_planning_revision');
 END IF;RETURN NEW;
END $$;
CREATE TRIGGER workspace_browser_planning_identity_revision BEFORE UPDATE OF assigned_user_id ON public.workspace_team_browser_planning_items
 FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_planning_identity_revision();
CREATE FUNCTION public.workspace_team_file_browser_planning_link_removed() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE workspace_team_browser_planning_items SET revision=nextval('workspace_team_browser_planning_revision'),
  assigned_user_id=CASE WHEN workspace_team_file_actor_blocked(assigned_user_id) THEN NULL ELSE assigned_user_id END
 WHERE id=OLD.item_id;
 RETURN OLD;
END $$;
CREATE TRIGGER workspace_browser_planning_reference_removed AFTER DELETE ON public.workspace_team_browser_planning_references
 FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_planning_link_removed();
CREATE TRIGGER workspace_browser_planning_file_removed AFTER DELETE ON public.workspace_team_browser_planning_files
 FOR EACH ROW EXECUTE FUNCTION public.workspace_team_file_browser_planning_link_removed();

INSERT INTO account_erasure_private.guarded_tables VALUES('public','workspace_team_browser_planning_items',ARRAY['assigned_user_id']);
CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON public.workspace_team_browser_planning_items FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard('assigned_user_id');
-- Existing browser fingerprint automatically includes these prefixed objects.
-- Existing account cleanup removes operations/members; receipts cascade and
-- assigned identities become NULL. Project removal cascades all planning data.
DO $$ DECLARE f record;BEGIN
 FOR f IN SELECT oid::regprocedure p FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE 'workspace_team_file_browser_planning_%' LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.p);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.p);
 END LOOP;
END $$;
COMMIT;

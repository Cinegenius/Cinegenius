/** Offline compiler only. No network, database client, deploy or pin-file IO. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {snapshotSQL,dataScope,controls,quote,relation} from './snapshot.mjs';
export const migrationSHA='62983a36b549484bff8bf8da4a05fe1b2d73a2725113135e442c4e09422e6d58';
const trusted={'contract.safe.json':'d81271f7b161fb0d1b0f2401b4e354e08ff357d77c26448135d60477c322fba2','expected-definitions.private.json':'457583773b67ec19d84a666ccb8c8a768ac5010f71c44b0e40f19c012fee1ab6','expected-semantic-additions.safe.json':'128482380ed1b06d9d5022243f19e3c6777c6f5a2e3fc81ae42ad34b16bb74e8'};
export const sha=value=>createHash('sha256').update(value).digest('hex');
const fail=message=>{throw Error(message);};
const requireThat=(value,message)=>{if(!value)fail(message);};
export function isoTime(value){
 requireThat(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value),'timestamp must be timezone-aware ISO');
 const time=Date.parse(value);requireThat(Number.isFinite(time),'invalid ISO timestamp');return time;
}
const keys=(v,expected,label)=>requireThat(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===[...expected].sort().join('|'),'invalid '+label+' fields');
export function stable(value){return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);}
export function normalizedGroups(groups){return Object.fromEntries(Object.entries(groups).filter(([k])=>k!=='exportedAt').map(([k,v])=>[k,(v??[]).map(x=>JSON.parse(stable(x))).sort((a,b)=>stable(a)<stable(b)?-1:stable(a)>stable(b)?1:0)]));}
export const semanticSHA=catalog=>sha(stable(normalizedGroups(catalog)));
/** Raw baselines stay intact; only embedded expectations replace function text with its UTF-8 digest. */
export function compactFunctionBodies(catalog){
 requireThat(catalog&&Array.isArray(catalog.functions),'missing raw catalog functions');
 return {...catalog,functions:catalog.functions.map(fn=>{
  requireThat(typeof fn.definition==='string'&&!Object.hasOwn(fn,'definitionSHA256'),'raw function definition required; already compact input rejected');
  const {definition,...metadata}=fn;return {...metadata,definitionSHA256:sha(definition)};
 })};
}
const providerLockEvidenceSHA256='f480be5b64edb4a83c04797f59b7f2b7b12572d889fed6da6f443c44a1c9c62e';
const vectorACL=['supabase_storage_admin=arwdDxtm/supabase_storage_admin','service_role=r/supabase_storage_admin','anon=r/supabase_storage_admin','authenticated=r/supabase_storage_admin'];
const providerReadReferences=new Map([['storage.buckets_vectors',vectorACL],['storage.migrations',null],['storage.vector_indexes',vectorACL]]);
export function tableLockPlan(catalog,tables){
 requireThat(new Set(tables).size===tables.length,'duplicate lock relation');
 return [...tables].sort().map(table=>{
  if(!providerReadReferences.has(table))return{table,mode:'SHARE ROW EXCLUSIVE'};
  const rows=catalog.relations.filter(r=>r.schema+'.'+r.name===table),r=rows[0],acl=providerReadReferences.get(table);
  requireThat(rows.length===1&&r.owner==='supabase_storage_admin'&&r.kind==='r'&&r.rls===true&&r.forceRls===false,'unreviewed provider relation/owner: '+table);
  requireThat(stable(r.acl===null?null:[...r.acl].sort())===stable(acl===null?null:[...acl].sort()),'unreviewed provider ACL: '+table);
  return{table,mode:'ACCESS SHARE'};
 });
}
const verifiedBundles=new WeakSet();
function freeze(value){if(value&&typeof value==='object'){for(const v of Object.values(value))freeze(v);Object.freeze(value);}return value;}
export function loadBundle(path){const bundle=freeze(Object.fromEntries(Object.entries(trusted).map(([name,hash])=>{const raw=readFileSync(resolve(path,name));requireThat(sha(raw)===hash,'trusted candidate artifact changed: '+name);return[name,JSON.parse(raw)];})));verifiedBundles.add(bundle);return bundle;}
const catalogKeys=['schemas','functions','relations','columns','constraints','indexes','policies','enums','domains','defaultAcls','roleFlags','triggers','roleMemberships','rules'];
const identityDeltas={functions:11,relations:14,constraints:36,indexes:10,triggers:37,schemas:0,types:8,policies:0,roles:0,defaultACLs:0,rules:0,roleMemberships:0};
/** PostgreSQL 17 keeps NOT NULL in pg_attribute; 18 additionally has pg_constraint rows. */
export function postgresAdditions(version,bundle){
 const match=typeof version==='string'&&version.match(/^PostgreSQL (17|18)\.\d+(?: \(PGlite \d+\.\d+\.\d+\))? on .+$/);
 requireThat(match,'unsupported PostgreSQL catalog version');
 const major=Number(match[1]),additions=structuredClone(bundle['expected-semantic-additions.safe.json'].additions);
 const notNull=additions.constraints.filter(c=>/^NOT NULL /.test(c.definition));
 requireThat(notNull.length===16&&additions.constraints.length===36,'unexpected sealed NOT NULL representation');
 const bound=new Set();
 for(const constraint of notNull){
  const name=constraint.definition.slice('NOT NULL '.length),key=constraint.schema+'.'+constraint.table+'.'+name;
  const columns=additions.columns.filter(c=>c.schema===constraint.schema&&c.table===constraint.table&&c.name===name);
  requireThat(columns.length===1&&columns[0].notNull===true&&!bound.has(key),'NOT NULL representation lacks its required column');bound.add(key);
 }
 requireThat(additions.columns.filter(c=>c.notNull).length===bound.size,'unbound required candidate column');
 if(major===17)additions.constraints=additions.constraints.filter(c=>!notNull.includes(c));
 return {major,additions,identityDeltas:{...identityDeltas,constraints:major===17?20:36}};
}
const migrationVersion='20261210142248',migrationName='workspace_project_collaboration_context';
export function hasHistory(catalog){return catalog.relations.some(r=>r.schema==='supabase_migrations'&&r.name==='schema_migrations');}
function validateHistory(catalog,history){
 keys(history,['present','rows'],'migration history');requireThat(typeof history.present==='boolean'&&history.present===hasHistory(catalog),'unbound registry presence');
 if(!history.present){requireThat(history.rows===null,'absent registry must not invent rows');return;}
 const columns=catalog.columns.filter(c=>c.schema==='supabase_migrations'&&c.table==='schema_migrations');
 requireThat(columns.length===3&&columns.every(c=>({version:'text',statements:'text[]',name:'text'})[c.name]===c.type&&!c.identity&&!c.generated),'unsupported migration history schema');
 requireThat(catalog.relations.find(r=>r.schema==='supabase_migrations'&&r.name==='schema_migrations').kind==='r','unsupported partitioned registry');
 const constraints=catalog.constraints.filter(c=>c.schema==='supabase_migrations'&&c.table==='schema_migrations');requireThat(constraints.some(c=>c.definition==='PRIMARY KEY (version)')&&constraints.every(c=>c.definition==='PRIMARY KEY (version)'||/^NOT NULL (version|statements|name)$/.test(c.definition)),'unsupported registry constraints');
 requireThat(!catalog.triggers.some(t=>t.schema==='supabase_migrations'&&t.table==='schema_migrations')&&!catalog.rules.some(t=>t.schema==='supabase_migrations'&&t.table==='schema_migrations'),'unsupported registry triggers/rules');
 requireThat(Array.isArray(history.rows),'registry rows not freshly bound');const versions=new Set();
 for(const row of history.rows){keys(row,['version','sha256'],'registry row');requireThat(typeof row.version==='string'&&row.version.length>0&&!versions.has(row.version)&&/^[a-f0-9]{64}$/.test(row.sha256),'invalid registry row binding');requireThat(row.version!==migrationVersion,'migration already registered');versions.add(row.version);}
}
function aclAfter(defaults,kind){
 requireThat(Array.isArray(defaults)&&defaults.length>0,'missing creation default ACL');const rights=new Map();
 for(const value of defaults){const m=typeof value==='string'&&value.match(/^([^=]*)=([arwdDxtmX]*)\/postgres$/);requireThat(m&&['','postgres','service_role','anon','authenticated'].includes(m[1]),'unsupported default ACL needs independent review');if(['','anon','authenticated'].includes(m[1]))continue;const set=rights.get(m[1])??new Set();for(const char of m[2])set.add(char);rights.set(m[1],set);}
 const wanted=kind==='r'?'arwd':'X',service=rights.get('service_role')??new Set();for(const char of wanted)service.add(char);rights.set('service_role',service);
 requireThat(rights.get('postgres')?.size>0,'owner default ACL missing');
 return ['postgres','service_role'].map(role=>role+'='+[...(kind==='r'?'arwdDxtm':'X')].filter(c=>rights.get(role)?.has(c)).join('')+'/postgres');
}
function validateBaseline(b,review,now,bundle){
 keys(b,['format','environment','projectRef','capturedAt','context','catalog','identities','controls','fingerprints','readiness','data','history'],'baseline');
 requireThat(b.format==='cg-project-release-baseline-v1'&&['synthetic','production'].includes(b.environment),'baseline format/environment');
 requireThat(b.projectRef===(b.environment==='production'?'wfxnoysluvnwarwuyfhn':'synthetic-local-only'),'project identity');
 keys(b.context,['database','user','version','creationDefaults'],'context');requireThat(b.context.user==='postgres'&&b.context.database&&b.context.version,'approved postgres operator required');
 keys(b.context.creationDefaults,['r','f'],'creation defaults');
 keys(review,['format','environment','projectRef','sourceCommit','baselineSHA256','baselineCatalogStableJSONSHA256','migrationSHA256','reviewedAt','expiresAt','reviewer','checks'],'review');
 requireThat(review.format==='cg-project-release-review-v1'&&review.environment===b.environment&&review.projectRef===b.projectRef&&review.migrationSHA256===migrationSHA&&/^[0-9a-f]{40}$/.test(review.sourceCommit),'review contract');
 const captured=isoTime(b.capturedAt),reviewed=isoTime(review.reviewedAt),expires=isoTime(review.expiresAt);
 requireThat(Number.isFinite(captured)&&Number.isFinite(reviewed)&&Number.isFinite(expires)&&captured<=reviewed&&reviewed<=now+1000&&now-captured<=3600000&&expires>now&&expires<=captured+3600000,'stale or invalid independent review');
 requireThat(typeof review.reviewer==='string'&&review.reviewer.trim().length>=3,'independent reviewer required');
 keys(review.checks,['oldCatalog','identities','controls','dataScope','defaultACL','candidateDelta','migrationHistory'],'review checks');requireThat(Object.values(review.checks).every(v=>v===true),'incomplete independent review');
 keys(b.catalog,[...catalogKeys,'exportedAt'],'catalog');for(const k of catalogKeys)requireThat(b.catalog[k]===null||Array.isArray(b.catalog[k]),'invalid catalog group '+k);
 requireThat(review.baselineCatalogStableJSONSHA256===semanticSHA(b.catalog),'reviewed semantic catalog mismatch');
 keys(b.identities,Object.keys(identityDeltas),'identities');for(const [k,rows]of Object.entries(b.identities)){requireThat(Array.isArray(rows),'missing identity group '+k);const ids=new Set();for(const x of rows){requireThat(Number.isSafeInteger(x.oid)&&x.oid>0&&!ids.has(x.oid),'unbound/duplicate old OID: '+k+':'+typeof x.oid);ids.add(x.oid);if('owner'in x)requireThat(Number.isSafeInteger(x.owner)&&x.owner>0,'unbound owner OID');}}
 const fnIds=b.identities.functions;requireThat(fnIds.length===b.catalog.functions.length&&b.catalog.functions.every(fn=>fnIds.filter(x=>x.schema===fn.schema&&x.name===fn.name&&x.arguments===fn.identityArguments).length===1),'function identities incomplete');
 for(const fn of bundle['contract.safe.json'].targets){const found=b.catalog.functions.filter(x=>x.schema===fn.schema&&x.name===fn.name&&x.identityArguments===fn.identityArguments);requireThat(found.length===1&&sha(found[0].definition)===fn.oldDefinitionSHA256,'thirteen-body baseline changed: '+fn.name);for(const [k,v]of [['owner',fn.oldOwner],['acl',fn.oldACL],['securityDefiner',fn.oldSecurityDefiner],['config',fn.oldConfig]])requireThat(stable(found[0][k])===stable(v),'old authority changed: '+fn.name+':'+k);}
 requireThat(!b.catalog.relations.some(x=>x.name.startsWith('workspace_team_browser_collaboration_'))&&!b.catalog.functions.some(x=>x.name.startsWith('workspace_team_file_browser_collaboration_')),'migration already present');
 keys(b.controls,Object.keys(controls),'controls');for(const v of Object.values(b.controls))requireThat(Array.isArray(v),'missing control rows');
 for(const k of ['policy','activeRuntime','teamRuntime','workingRuntime','purgeRuntime','shotConfig'])requireThat(b.controls[k].length===1,'runtime singleton missing: '+k);
 const c=b.controls,p=c.policy[0];requireThat(p.enabled===false&&['backup_days','provider_days','receipt_days'].every(k=>p[k]===null),'closure policy must remain disabled with unknown periods');
 requireThat(c.activeRuntime[0].enabled===true&&isoTime(c.activeRuntime[0].valid_until)>expires&&c.workingRuntime[0].enabled===true&&c.purgeRuntime[0].enabled===true&&c.purgeRuntime[0].team_delete_enabled===true,'runtime gates/expiry not approved');
 keys(b.fingerprints,['database','team','shot','browser','working','purge','restore'],'fingerprints');requireThat(Object.values(b.fingerprints).every(x=>typeof x==='string'&&/^[0-9a-f]{32}(?:[0-9a-f]{32})?$/.test(x)),'missing private fingerprints');
 keys(b.readiness,['active','closure'],'readiness');requireThat(b.readiness.active===true&&b.readiness.closure===false,'runtime not ready');
 validateHistory(b.catalog,b.history);
 for(const [k,fp]of [['schemaReview','database'],['teamReview','team'],['shotReview','shot']])requireThat(c[k].some(x=>x.fingerprint===b.fingerprints[fp]),'missing current review pin');
 requireThat(c.purgeRuntime[0].reviewed_fingerprint===b.fingerprints.purge,'purge pin mismatch');
 const scope=dataScope(b.catalog);keys(b.data,scope,'data scope');for(const row of Object.values(b.data)){keys(row,['count','sha256'],'data digest');requireThat(Number.isSafeInteger(row.count)&&row.count>=0&&/^[a-f0-9]{64}$/.test(row.sha256),'invalid data digest');}
 return scope;
}
export function generate({baselineRaw,reviewRaw,reviewSHA256,bundle,migration,now=Date.now()}){
 requireThat(verifiedBundles.has(bundle),'unverified candidate bundle');
 requireThat(/^[a-f0-9]{64}$/.test(reviewSHA256??'')&&sha(reviewRaw)===reviewSHA256,'independent review digest missing or mismatched');
 const b=JSON.parse(baselineRaw),review=JSON.parse(reviewRaw);requireThat(sha(baselineRaw)===review.baselineSHA256,'baseline digest mismatch');requireThat(sha(migration)===migrationSHA,'migration source mismatch');
 const scope=validateBaseline(b,review,now,bundle),expected=structuredClone(b.catalog),defs=bundle['expected-definitions.private.json'],variant=postgresAdditions(b.context.version,bundle),additions=variant.additions;
 for(const target of bundle['contract.safe.json'].targets){const def=defs.find(d=>d.schema===target.schema&&d.name===target.name);requireThat(def&&sha(def.definition)===target.expectedDefinitionSHA256,'expected target body mismatch');expected.functions.find(f=>f.schema===target.schema&&f.name===target.name&&f.identityArguments===target.identityArguments).definition=def.definition;}
 const fnACL=aclAfter(b.context.creationDefaults.f,'f'),tableACL=aclAfter(b.context.creationDefaults.r,'r');
 for(const f of additions.functions){const target=bundle['contract.safe.json'].newFunctions.find(t=>t.name===f.name&&t.identityArguments===f.identityArguments);requireThat(target&&sha(f.definition)===target.expectedDefinitionSHA256,'new body mismatch');f.owner='postgres';f.acl=fnACL;}
 for(const r of additions.relations){r.owner='postgres';r.acl=tableACL;}
 for(const k of catalogKeys)expected[k]=[...(expected[k]??[]),...(additions[k]??[])];delete expected.exportedAt;
 const functionChanges=bundle['contract.safe.json'].targets.map(target=>{
  const fn=expected.functions.find(f=>f.schema===target.schema&&f.name===target.name&&f.identityArguments===target.identityArguments);
  return {schema:fn.schema,name:fn.name,identityArguments:fn.identityArguments,definitionSHA256:sha(fn.definition)};
 });
 const expectationDelta={functions:functionChanges,additions:compactFunctionBodies(additions)};
 const preControls=structuredClone(b.controls);preControls.guardedTables.push({schema_name:'public',table_name:'workspace_team_browser_collaboration_members',fields:['user_id']},{schema_name:'public',table_name:'workspace_team_browser_collaboration_operations',fields:['actor']});
 const json=v=>quote(JSON.stringify(v))+'::jsonb';
 const snapshot=snapshotSQL(scope,{...b,historyPresent:b.history.present}),lockTables=[...new Set([...scope,...Object.values(controls),...(b.history.present?['supabase_migrations.schema_migrations']:[])])].sort();
 const locks=tableLockPlan(b.catalog,lockTables),lockGroups=[];
 for(const lock of locks){const last=lockGroups.at(-1);if(last?.mode===lock.mode)last.tables.push(lock.table);else lockGroups.push({mode:lock.mode,tables:[lock.table]});}
 const lockSQL=lockGroups.map(group=>'LOCK TABLE '+group.tables.map(relation).join(',')+' IN '+group.mode+' MODE;').join('\n ');
 const inner=migration.replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');requireThat((migration.match(/^BEGIN;$/gm)||[]).length===1&&(migration.match(/^COMMIT;$/gm)||[]).length===1,'unexpected migration transaction structure');
 const historyRow={version:migrationVersion,statements:[migration],name:migrationName};
 const check=(condition,message)=>`PERFORM pg_temp.cg_assert(${condition},${quote(message)});`;
 const countGuards=Object.entries(variant.identityDeltas).map(([k,n])=>check(`jsonb_array_length(a->'identities'->${quote(k)})=jsonb_array_length(b->'identities'->${quote(k)})+${n}`,'identity delta '+k)).join('\n');
 const commonChecks=(name,controlExpression,pinned=false)=>`DO $cg$ DECLARE a jsonb;b jsonb;e jsonb; BEGIN
 SELECT value INTO a FROM ${name};SELECT value INTO b FROM cg_expected_baseline;SELECT value INTO e FROM cg_expected_catalog;
 ${check("pg_temp.cg_norm(pg_temp.cg_function_bodies(a->'catalog'))=pg_temp.cg_norm(e)",'complete semantic catalog mismatch')}
 ${check("a->'context'=b->'context'",'operator/default ACL context drift')}
 ${check("a->'data'=b->'data'",'existing customer/system data changed')}
 ${check("a->'history'=(SELECT value FROM cg_expected_history)",'migration registry invariant changed')}
 ${check("(SELECT bool_and((b->'identities'->k)<@v) FROM jsonb_each(a->'identities') x(k,v))",'old OID/owner identity changed')}
 ${countGuards}
 ${check(`pg_temp.cg_norm(a->'controls')=pg_temp.cg_norm(${controlExpression})`,'policy/runtime/review/guard/delete invariant changed')}
 ${check("a->'fingerprints'->>'shot'=b->'fingerprints'->>'shot'",'shot fingerprint changed')}
 ${check("a->'readiness'->'closure'='false'::jsonb",'closure unexpectedly ready')}
 ${pinned?check("a->'readiness'->'active'='true'::jsonb",'active readiness not preserved'):''}
 ${check(`clock_timestamp()<${quote(review.expiresAt)}::timestamptz`,'review expired during transaction')}
 END $cg$;`;
 const body=`-- GENERATED OFFLINE. ${b.environment.toUpperCase()}; NOT AN EXECUTION AUTHORIZATION.
 -- Source ${review.sourceCommit}; baseline ${review.baselineSHA256}; review ${reviewSHA256}.
 BEGIN ISOLATION LEVEL REPEATABLE READ;
 SET LOCAL standard_conforming_strings=on;
 SET LOCAL search_path=public,pg_catalog,pg_temp;
 SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s'; SET LOCAL idle_in_transaction_session_timeout='60s';
 ${lockSQL}
 CREATE FUNCTION pg_temp.cg_assert(ok boolean,message text) RETURNS void LANGUAGE plpgsql AS $cg$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%',message;END IF;END $cg$;
 CREATE FUNCTION pg_temp.cg_norm(v jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $cg$ SELECT jsonb_object_agg(k,(SELECT coalesce(jsonb_agg(x ORDER BY x::text COLLATE "C"),'[]') FROM jsonb_array_elements(CASE WHEN jsonb_typeof(value)='array' THEN value ELSE '[]'::jsonb END) x)) FROM jsonb_each(v-'exportedAt') q(k,value) $cg$;
 CREATE FUNCTION pg_temp.cg_function_bodies(v jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $cg$
 DECLARE f jsonb;rows jsonb:='[]'::jsonb; BEGIN
 IF jsonb_typeof(v->'functions') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'missing raw catalog functions';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(v->'functions') LOOP
 IF jsonb_typeof(f->'definition') IS DISTINCT FROM 'string' OR f ? 'definitionSHA256' THEN RAISE EXCEPTION 'raw function definition required; already compact input rejected';END IF;
 rows:=rows||jsonb_build_array((f-'definition')||jsonb_build_object('definitionSHA256',encode(sha256(convert_to(f->>'definition','UTF8')),'hex')));
 END LOOP;RETURN jsonb_set(v,'{functions}',rows);END $cg$;
 DO $cg$ BEGIN ${check("pg_try_advisory_xact_lock(hashtextextended('cinegenius:project-collaboration-release',0))",'another project release is running')} END $cg$;
 CREATE TEMP TABLE cg_expected_baseline(value jsonb) ON COMMIT DROP; INSERT INTO cg_expected_baseline VALUES(${json({...b,catalog:compactFunctionBodies(b.catalog)})});
 -- Reconstruct solely from bound constants, never from a live after-migration snapshot.
 CREATE TEMP TABLE cg_expected_catalog ON COMMIT DROP AS
 WITH delta AS (SELECT ${json(expectationDelta)} value)
 SELECT jsonb_object_agg(k,
  (CASE WHEN k='functions' THEN
   (SELECT jsonb_agg(CASE WHEN change.value IS NULL THEN f.value ELSE jsonb_set(f.value,'{definitionSHA256}',change.value->'definitionSHA256') END ORDER BY f.ordinality)
    FROM jsonb_array_elements(v) WITH ORDINALITY f(value,ordinality)
    LEFT JOIN LATERAL (SELECT x.value FROM jsonb_array_elements(delta.value->'functions') x
     WHERE x.value->'schema'=f.value->'schema' AND x.value->'name'=f.value->'name' AND x.value->'identityArguments'=f.value->'identityArguments') change ON true)
   WHEN jsonb_typeof(v)='array' THEN v ELSE '[]'::jsonb END)
  ||coalesce(delta.value->'additions'->k,'[]'::jsonb)) value
 FROM delta,jsonb_each((SELECT value->'catalog' FROM cg_expected_baseline)-'exportedAt') g(k,v);
 CREATE TEMP TABLE cg_expected_controls(value jsonb) ON COMMIT DROP; INSERT INTO cg_expected_controls VALUES(${json(preControls)});
 CREATE TEMP TABLE cg_expected_history(value jsonb) ON COMMIT DROP; INSERT INTO cg_expected_history VALUES(${json(b.history)});
 CREATE TEMP TABLE cg_before ON COMMIT DROP AS SELECT baseline value FROM (${snapshot}) s;
 DO $cg$ DECLARE a jsonb;b jsonb; BEGIN SELECT value INTO a FROM cg_before;SELECT value INTO b FROM cg_expected_baseline;
 ${check("pg_temp.cg_norm(pg_temp.cg_function_bodies(a->'catalog'))=pg_temp.cg_norm(b->'catalog')",'baseline semantic drift')}
 ${check("pg_temp.cg_norm(a->'identities')=pg_temp.cg_norm(b->'identities')",'baseline old OID/owner drift')}
 ${check("pg_temp.cg_norm(a->'controls')=pg_temp.cg_norm(b->'controls')",'baseline controls drift')}
 ${check("a->'data'=b->'data'",'baseline data drift')}
 ${check("a->'history'=b->'history'",'baseline registry drift')}
 ${check("a->'context'=b->'context' AND a->'fingerprints'=b->'fingerprints' AND a->'readiness'=b->'readiness'",'baseline private fingerprint/runtime/operator drift')}
 ${check(`clock_timestamp()<${quote(review.expiresAt)}::timestamptz`,'independent review expired')}
 END $cg$;
 -- BEGIN IMMUTABLE MIGRATION ${migrationSHA}
 ${inner}
 -- END IMMUTABLE MIGRATION
 CREATE TEMP TABLE cg_after ON COMMIT DROP AS SELECT baseline value FROM (${snapshot}) s;
 ${commonChecks('cg_after','(SELECT value FROM cg_expected_controls)')}
 DO $cg$ BEGIN
 ${additions.relations.map(r=>check(`NOT EXISTS(SELECT 1 FROM ${relation(r.schema+'.'+r.name)})`,'new project table must remain empty')).join('\n')}
 ${additions.functions.map(f=>check(`NOT has_function_privilege('anon',${quote('public.'+f.name+'('+f.identityArguments.split(',').map(a=>a.trim().split(' ').slice(1).join(' ')).join(',')+')')},'EXECUTE') AND NOT has_function_privilege('authenticated',${quote('public.'+f.name+'('+f.identityArguments.split(',').map(a=>a.trim().split(' ').slice(1).join(' ')).join(',')+')')},'EXECUTE')`,'new RPC unexpectedly public')).join('\n')}
 END $cg$;
 -- Pins only after EVERY semantic, OID, control and data assertion succeeded.
 DO $cg$ DECLARE a jsonb;b jsonb;c jsonb;n integer;fp jsonb; BEGIN
 SELECT value INTO a FROM cg_after;SELECT value INTO b FROM cg_expected_baseline;SELECT value INTO c FROM cg_expected_controls;fp:=a->'fingerprints';
 INSERT INTO account_erasure_private.schema_review(fingerprint) VALUES(fp->>'database') ON CONFLICT DO NOTHING;
 INSERT INTO account_erasure_private.team_review(fingerprint) VALUES(fp->>'team') ON CONFLICT DO NOTHING;
 UPDATE workspace_team_file_purge_private.runtime r SET reviewed_fingerprint=fp->>'purge' WHERE r.singleton AND to_jsonb(r)=b->'controls'->'purgeRuntime'->0;
 GET DIAGNOSTICS n=ROW_COUNT;${check('n=1','purge pin compare-and-swap failed')}
 IF NOT c->'schemaReview' @> jsonb_build_array(jsonb_build_object('fingerprint',fp->>'database')) THEN c:=jsonb_set(c,'{schemaReview}',c->'schemaReview'||jsonb_build_array(jsonb_build_object('fingerprint',fp->>'database')));END IF;
 IF NOT c->'teamReview' @> jsonb_build_array(jsonb_build_object('fingerprint',fp->>'team')) THEN c:=jsonb_set(c,'{teamReview}',c->'teamReview'||jsonb_build_array(jsonb_build_object('fingerprint',fp->>'team')));END IF;
 c:=jsonb_set(c,'{purgeRuntime,0,reviewed_fingerprint}',to_jsonb(fp->>'purge'));UPDATE cg_expected_controls SET value=c;
 END $cg$;
 ${b.history.present?`DO $cg$ DECLARE n integer;h jsonb;expected_row jsonb:=${json(historyRow)}; BEGIN
 INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES(${quote(migrationVersion)},ARRAY[${quote(migration)}],${quote(migrationName)});
 GET DIAGNOSTICS n=ROW_COUNT;${check('n=1','exact migration registration failed')}
 ${check(`(SELECT to_jsonb(r) FROM supabase_migrations.schema_migrations r WHERE version=${quote(migrationVersion)})=expected_row`,'registered migration content mismatch')}
 SELECT value INTO h FROM cg_expected_history;h:=jsonb_set(h,'{rows}',(SELECT jsonb_agg(x ORDER BY x->>'version' COLLATE "C") FROM jsonb_array_elements(h->'rows'||jsonb_build_array(jsonb_build_object('version',${quote(migrationVersion)},'sha256',encode(sha256(convert_to(expected_row::text,'UTF8')),'hex')))) x));UPDATE cg_expected_history SET value=h;
 END $cg$;`:'-- Freshly proven absent migration registry is preserved; no history table is created.'}
 CREATE TEMP TABLE cg_final ON COMMIT DROP AS SELECT baseline value FROM (${snapshot}) s;
 ${commonChecks('cg_final','(SELECT value FROM cg_expected_controls)',true)}
 DO $cg$ DECLARE a jsonb;b jsonb; BEGIN SELECT value INTO a FROM cg_final;SELECT value INTO b FROM cg_after;
 ${check("a->'fingerprints'=b->'fingerprints'",'fingerprints changed while binding pins')}
 END $cg$;
 SELECT jsonb_build_object('format','cg-project-release-receipt-v1','sourceCommit',${quote(review.sourceCommit)},'migrationSHA256',${quote(migrationSHA)},'baselineSHA256',${quote(review.baselineSHA256)},'reviewSHA256',${quote(reviewSHA256)},'environment',${quote(b.environment)},'projectRef',${quote(b.projectRef)},'semanticChecksPassed',true,'oldIdentitiesPreserved',true,'dataPreserved',true,'migrationRegistry',${quote(b.history.present?'existing-registry-exact-version':'preserved-absent')},'active',(value->'readiness'->'active'),'closure',(value->'readiness'->'closure'),'fingerprints',value->'fingerprints','baselineCatalogStableJSONSHA256',${quote(review.baselineCatalogStableJSONSHA256)},'finalCatalogPostgresJSONBSHA256',encode(sha256(convert_to(pg_temp.cg_norm(value->'catalog')::text,'UTF8')),'hex')) receipt FROM cg_final;
 `;
 return {rehearsal:body+'ROLLBACK;\n',apply:body+'COMMIT;\n',manifest:{sourceCommit:review.sourceCommit,baselineSHA256:review.baselineSHA256,reviewSHA256,migrationSHA256:migrationSHA,environment:b.environment,projectRef:b.projectRef,dataTables:scope.length,lockedTables:lockTables.length,providerReadOnlyReferences:locks.filter(x=>x.mode==='ACCESS SHARE').map(x=>x.table),providerLockEvidenceSHA256,postgresMajor:variant.major,expectedIdentityDeltas:variant.identityDeltas,migrationRegistry:b.history.present?'existing-registry-exact-version':'preserved-absent',expiresAt:review.expiresAt,executionAuthorized:false}};
}

function cli(args){
 const command=args.shift(),options={};while(args.length){const key=args.shift();requireThat(key?.startsWith('--')&&args.length&&!Object.hasOwn(options,key),'invalid arguments');options[key]=args.shift();}
 if(command==='capture'){
  keys(options,['--catalog','--catalog-sha256','--environment','--project-ref','--out'],'capture arguments');const raw=readFileSync(options['--catalog']);requireThat(sha(raw)===options['--catalog-sha256'],'catalog input digest mismatch');const parsed=JSON.parse(raw),catalog=parsed.rows?.[0]?.catalog??parsed;
  const envelope={environment:options['--environment'],projectRef:options['--project-ref']};requireThat(['production','synthetic'].includes(envelope.environment)&&envelope.projectRef===(envelope.environment==='production'?'wfxnoysluvnwarwuyfhn':'synthetic-local-only'),'capture target');
  writeFileSync(options['--out'],"-- PREPARED ONLY; later authorized read, no hosted invocation here.\nBEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\nSET LOCAL search_path=public,pg_catalog,pg_temp;\nSET LOCAL statement_timeout='60s';\n"+snapshotSQL(dataScope(catalog),{...envelope,historyPresent:hasHistory(catalog)})+';\nROLLBACK;\n',{mode:0o600,flag:'wx'});return;
 }
 requireThat(command==='generate','use capture or generate');keys(options,['--baseline','--review','--review-sha256','--bundle','--repo','--out-dir'],'generator arguments');
 const output=generate({baselineRaw:readFileSync(options['--baseline'],'utf8'),reviewRaw:readFileSync(options['--review'],'utf8'),reviewSHA256:options['--review-sha256'],bundle:loadBundle(options['--bundle']),migration:readFileSync(resolve(options['--repo'],'supabase/migrations/20261210142248_workspace_project_collaboration_context.sql'),'utf8')});
 mkdirSync(options['--out-dir'],{recursive:false,mode:0o700});for(const name of ['rehearsal','apply'])writeFileSync(resolve(options['--out-dir'],name+'.sql'),output[name],{mode:0o600,flag:'wx'});
 writeFileSync(resolve(options['--out-dir'],'manifest.safe.json'),JSON.stringify({...output.manifest,rehearsalSHA256:sha(output.rehearsal),applySHA256:sha(output.apply)},null,2)+'\n',{mode:0o600,flag:'wx'});console.log(JSON.stringify({prepared:true,executed:false,outputDirectory:options['--out-dir']}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{cli(process.argv.slice(2));}catch(error){console.error('Operator generation stopped: '+error.message);process.exitCode=1;}}

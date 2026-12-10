/** Synthetic fresh OIDs/fingerprints. No network or hosted execution. */
import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createWorkspaceBrowserFixture} from '../../lib/test-support/workspace-browser-fixture.mjs';
import {generate,loadBundle,sha,semanticSHA,migrationSHA,normalizedGroups,compactFunctionBodies,tableLockPlan,postgresAdditions} from './operator.mjs';
import {snapshotSQL,dataScope,quote,controls,relation} from './snapshot.mjs';
const out=process.env.CG_OPERATOR_EVIDENCE_DIR,bundleDir=process.env.CG_OPERATOR_BUNDLE;
let f,bundle,baseline,baselineRaw,review,reviewRaw,generated,query,migration;
function reviewFor(value){const now=Date.now();return{format:'cg-project-release-review-v1',environment:'synthetic',projectRef:'synthetic-local-only',sourceCommit:'a'.repeat(40),baselineSHA256:sha(JSON.stringify(value)),baselineCatalogStableJSONSHA256:semanticSHA(value.catalog),migrationSHA256:migrationSHA,reviewedAt:new Date(now).toISOString(),expiresAt:new Date(now+30*60000).toISOString(),reviewer:'SYNTHETIC separate fixture reviewer',checks:{oldCatalog:true,identities:true,controls:true,dataScope:true,defaultACL:true,candidateDelta:true,migrationHistory:true}};}
function compile(value=baseline,proof=review){return generate({baselineRaw:JSON.stringify(value),reviewRaw:JSON.stringify(proof),reviewSHA256:sha(JSON.stringify(proof)),bundle,migration});}
const read=async()=> (await f.h.rows(query))[0].baseline;
function comparable(b){return{...b,capturedAt:null,catalog:normalizedGroups(b.catalog),controls:normalizedGroups(b.controls),identities:normalizedGroups(b.identities)};}
before(async()=>{
 assert.ok(bundleDir,'CG_OPERATOR_BUNDLE must select the immutable local candidate bundle');bundle=loadBundle(bundleDir);migration=readFileSync('supabase/migrations/20261210142248_workspace_project_collaboration_context.sql','utf8');
 f=await createWorkspaceBrowserFixture({library:true,collaboration:false});const old=JSON.parse(readFileSync(resolve(bundleDir,'../catalog.private.json'),'utf8')).rows[0].catalog;
 await f.h.pg.exec(`CREATE ROLE supabase_storage_admin;CREATE ROLE synthetic_provider_reader;
 GRANT pg_read_all_data TO synthetic_provider_reader;GRANT USAGE,CREATE ON SCHEMA storage TO supabase_storage_admin;
 SET ROLE supabase_storage_admin;
 CREATE TABLE storage.buckets_vectors(id integer);CREATE TABLE storage.vector_indexes(id integer);CREATE TABLE storage.migrations(id integer,value text);
 INSERT INTO storage.migrations VALUES(1,'SYNTHETIC provider row');
 ALTER TABLE storage.buckets_vectors ENABLE ROW LEVEL SECURITY;ALTER TABLE storage.vector_indexes ENABLE ROW LEVEL SECURITY;ALTER TABLE storage.migrations ENABLE ROW LEVEL SECURITY;
 GRANT SELECT ON storage.buckets_vectors,storage.vector_indexes TO service_role,anon,authenticated;RESET ROLE;`);
 for(const target of bundle['contract.safe.json'].targets)await f.h.pg.exec(old.functions.find(x=>x.schema===target.schema&&x.name===target.name).definition);
 await f.h.pg.exec("UPDATE account_erasure_private.policy SET enabled=false,backup_days=NULL,provider_days=NULL,receipt_days=NULL;");await f.h.approve();
 await f.h.pg.exec("UPDATE account_erasure_private.policy SET enabled=false,backup_days=NULL,provider_days=NULL,receipt_days=NULL;UPDATE workspace_team_file_purge_private.runtime SET reviewed_fingerprint=workspace_team_file_purge_private.fingerprint();");
 const catalog=(await f.h.rows(readFileSync(new URL('./catalog.sql',import.meta.url),'utf8')))[0].catalog;
 query=snapshotSQL(dataScope(catalog),{environment:'synthetic',projectRef:'synthetic-local-only'});baseline=await read();baselineRaw=JSON.stringify(baseline);review=reviewFor(baseline);reviewRaw=JSON.stringify(review);generated=compile();
 if(out){mkdirSync(out,{recursive:true});for(const [name,value]of [['baseline.synthetic.json',baselineRaw],['review.synthetic.json',reviewRaw],['rehearsal.sql',generated.rehearsal],['apply.sql',generated.apply]])writeFileSync(resolve(out,name),value,{mode:0o600});}
});
after(async()=>{await f?.close();});
test('complete snapshot covers global defaults, role memberships, rules, old identities and every table digest',()=>{assert.ok(baseline.catalog.roleFlags.length>4);for(const group of ['roleMemberships','rules'])assert.ok(Array.isArray(baseline.catalog[group]));assert.ok(baseline.identities.functions.every(x=>Number.isSafeInteger(x.oid)));assert.deepEqual(Object.keys(baseline.data).sort(),dataScope(baseline.catalog));assert.ok(Object.keys(baseline.data).length>40);});
test('missing separate review digest, partial review and unbound baseline all fail before SQL emission',()=>{
 assert.throws(()=>generate({baselineRaw,reviewRaw,bundle,migration}),/review digest/);
 const r=structuredClone(review);r.checks.oldCatalog=false;assert.throws(()=>compile(baseline,r),/incomplete independent review/);
 const b=structuredClone(baseline);b.context.database='INJECTED';assert.throws(()=>compile(b,review),/baseline digest mismatch/);
 assert.throws(()=>generate({baselineRaw,reviewRaw,reviewSHA256:sha(reviewRaw),bundle:structuredClone(bundle),migration}),/unverified candidate bundle/);
});
test('SQL literal encoding preserves quotes and backslashes independently of string mode',async()=>{const value="SYNTHETIC \\'; SELECT false; --\n'";for(const mode of ['on','off']){await f.h.pg.exec('SET standard_conforming_strings='+mode);assert.equal(await f.h.value('SELECT '+quote(value)+' v'),value);}await f.h.pg.exec('SET standard_conforming_strings=on');});
test('duplicate/omitted non-target identity at unchanged count is rejected',()=>{const b=structuredClone(baseline);b.identities.functions[1]=structuredClone(b.identities.functions[0]);assert.throws(()=>compile(b,reviewFor(b)),/duplicate old OID/);});
test('missing fingerprint, partial data and forbidden closure policy never become expectations',()=>{
 for(const mutate of [b=>{b.fingerprints.restore=null;},b=>{delete b.data[Object.keys(b.data)[0]];},b=>{b.controls.policy[0].enabled=true;}]){const b=structuredClone(baseline);mutate(b);assert.throws(()=>compile(b,reviewFor(b)));}
});
test('source mutation and stale independent review fail closed',()=>{
 assert.throws(()=>generate({baselineRaw,reviewRaw,reviewSHA256:sha(reviewRaw),bundle,migration:migration+'\n'}),/migration source mismatch/);
 const r=structuredClone(review);r.expiresAt=new Date(Date.now()-1).toISOString();assert.throws(()=>compile(baseline,r),/stale or invalid/);
});
test('rehearsal and apply are byte-identical except final transaction disposition',()=>{assert.equal(generated.rehearsal.slice(0,-'ROLLBACK;\n'.length),generated.apply.slice(0,-'COMMIT;\n'.length));assert.ok(generated.apply.indexOf('complete semantic catalog mismatch')<generated.apply.indexOf('INSERT INTO account_erasure_private.schema_review'));});
test('compact expectations hash every raw function body once and preserve all other metadata without mutating originals',()=>{
 const before=JSON.stringify(baseline.catalog),compact=compactFunctionBodies(baseline.catalog);
 assert.equal(JSON.stringify(baseline.catalog),before);assert.equal(compact.functions.length,baseline.catalog.functions.length);
 for(let i=0;i<compact.functions.length;i++){const {definition,...metadata}=baseline.catalog.functions[i];assert.deepEqual(compact.functions[i],{...metadata,definitionSHA256:sha(definition)});}
 for(const key of Object.keys(baseline.catalog).filter(k=>k!=='functions'))assert.deepEqual(compact[key],baseline.catalog[key]);
 for(const definition of [null,123,undefined])assert.throws(()=>compactFunctionBodies({functions:[{definition}]}),/raw function definition/);
 assert.throws(()=>compactFunctionBodies(compact),/already compact/);
});
test('Postgres and JavaScript bind identical UTF-8 function bytes including Unicode, quotes, escapes and CRLF',async()=>{
 const functions=["CREATE FUNCTION synth() RETURNS text AS $$ Grüße 東京 🎬 e\u0301 ' \\\n$$ LANGUAGE sql;","line1\r\nline2\n",'a'.repeat(100000)].map((definition,i)=>({schema:'public',name:'synthetic_'+i,definition,acl:['postgres=X/postgres'],config:null}));
 const catalog={functions,other:[{retain:'all metadata'}]};
 try{await f.h.pg.exec(generated.rehearsal.slice(0,generated.rehearsal.indexOf('-- BEGIN IMMUTABLE MIGRATION')));const result=await f.h.value('SELECT pg_temp.cg_function_bodies('+quote(JSON.stringify(catalog))+'::jsonb) v');assert.deepEqual(result,compactFunctionBodies(catalog));}
 finally{await f.h.pg.exec('ROLLBACK');}
 assert.deepEqual(comparable(await read()),comparable(baseline));
});
test('Postgres refuses already compact function expectations instead of silently double hashing',async()=>{
 const catalog=compactFunctionBodies({functions:[{definition:'SYNTHETIC raw definition'}]});
 try{await f.h.pg.exec(generated.rehearsal.slice(0,generated.rehearsal.indexOf('-- BEGIN IMMUTABLE MIGRATION')));await assert.rejects(()=>f.h.rows('SELECT pg_temp.cg_function_bodies('+quote(JSON.stringify(catalog))+'::jsonb)'),/already compact/);}
 finally{await f.h.pg.exec('ROLLBACK');}
 assert.deepEqual(comparable(await read()),comparable(baseline));
});
async function originalModelSQL(){
 const originalBundle=resolve(bundleDir,'../release-plan');
 const predecessor=await import(pathToFileURL(resolve(originalBundle,'operator/frozen-cf1db5d7/sources/scripts/project-collaboration-release/operator.mjs')));
 const originalReviewRaw=JSON.stringify({...review,migrationSHA256:predecessor.migrationSHA});
 const originalMigration=readFileSync(resolve(originalBundle,'operator/frozen-e557d985/bundle/migration.sql'),'utf8');
 return predecessor.generate({baselineRaw,reviewRaw:originalReviewRaw,reviewSHA256:sha(originalReviewRaw),bundle:predecessor.loadBundle(originalBundle),migration:originalMigration,now:Date.parse(review.reviewedAt)}).rehearsal;
}
test('reconstructed complete expectation preserves the frozen predecessor model except the six exact reviewed boundaries and PG17 representation',async()=>{
 const original=await originalModelSQL();
 const startMarker='CREATE TEMP TABLE cg_expected_catalog(value jsonb) ON COMMIT DROP; INSERT INTO cg_expected_catalog VALUES(',endMarker=');\n CREATE TEMP TABLE cg_expected_controls';
 const start=original.indexOf(startMarker)+startMarker.length,end=original.indexOf(endMarker,start);assert.ok(start>=startMarker.length&&end>start);
 const expectedLiteral=original.slice(start,end);assert.ok(expectedLiteral.startsWith("E'")&&expectedLiteral.endsWith('::jsonb'));
 try{await f.h.pg.exec(generated.rehearsal.slice(0,generated.rehearsal.indexOf('-- BEGIN IMMUTABLE MIGRATION')));
  const originalExpected=await f.h.value('SELECT pg_temp.cg_function_bodies('+expectedLiteral+') v'),reconstructed=await f.h.value('SELECT value v FROM cg_expected_catalog');
  if(baseline.context.version.startsWith('PostgreSQL 17.')){
   // Independent predecessor model: remove only its 16 new redundant constraint rows.
   const names=new Set(bundle['expected-semantic-additions.safe.json'].additions.constraints.filter(c=>c.definition.startsWith('NOT NULL ')).map(c=>c.schema+'.'+c.table+'.'+c.name));
   const originalCount=originalExpected.constraints.length;
   originalExpected.constraints=originalExpected.constraints.filter(c=>!names.has(c.schema+'.'+c.table+'.'+c.name));
   assert.equal(originalCount-originalExpected.constraints.length,16);
  }
  const updated=bundle['expected-semantic-additions.safe.json'].additions.functions.filter(f=>['v1','library','working','purges','restore','references'].some(suffix=>f.name==='workspace_team_file_browser_collaboration_'+suffix));
  assert.equal(updated.length,6);
  for(const current of updated){const previous=originalExpected.functions.find(f=>f.schema===current.schema&&f.name===current.name&&f.identityArguments===current.identityArguments);assert.ok(previous);assert.ok(previous.config.includes('cg.workspace_project='));assert.deepEqual(previous.config.filter(v=>v!=='cg.workspace_project='),current.config);previous.config=current.config;previous.definitionSHA256=sha(current.definition);}
  assert.deepEqual(reconstructed,originalExpected);
 }finally{await f.h.pg.exec('ROLLBACK');}
 assert.deepEqual(comparable(await read()),comparable(baseline));
});
test('version-bound additions preserve all 16 required columns and every non-NOT-NULL constraint; unknown versions fail closed',()=>{
 const raw=JSON.stringify(bundle),a17=postgresAdditions('PostgreSQL 17.6 on SYNTHETIC',bundle),a18=postgresAdditions('PostgreSQL 18.6 on SYNTHETIC',bundle);
 assert.equal(a17.identityDeltas.constraints,20);assert.equal(a18.identityDeltas.constraints,36);assert.deepEqual(postgresAdditions('PostgreSQL 18.6 (PGlite 0.5.11) on SYNTHETIC',bundle),a18);
 assert.equal(a17.additions.columns.filter(c=>c.notNull).length,16);assert.deepEqual(a17.additions.columns,a18.additions.columns);
 for(const key of Object.keys(a18.additions))if(key!=='constraints')assert.deepEqual(a17.additions[key],a18.additions[key]);
 assert.deepEqual(a17.additions.constraints,a18.additions.constraints.filter(c=>!c.definition.startsWith('NOT NULL ')));assert.equal(JSON.stringify(bundle),raw);
 for(const version of ['PostgreSQL 16.9 on x','PostgreSQL 19.0 on x','PostgreSQL 17beta1 on x','17.6',null]){const b=structuredClone(baseline);b.context.version=version;assert.throws(()=>compile(b,reviewFor(b)));}
 const changed=structuredClone(bundle);changed['expected-semantic-additions.safe.json'].additions.columns.find(c=>c.notNull).notNull=false;
 assert.throws(()=>postgresAdditions('PostgreSQL 17.6 on SYNTHETIC',changed),/required column/);
});
test('the original PG18-only model actually fails and rolls back on a real PG17 engine',async t=>{
 if(!baseline.context.version.startsWith('PostgreSQL 17.'))return t.skip('PG17-specific counterexample; PG18 full model verified separately');
 const original=await originalModelSQL();
 await rejectedSQL(original,/complete semantic catalog mismatch/);
});
test('dropping a required non-key column rule is rejected even without PG18 constraint rows',async()=>{
 await rejectedSQL(generated.rehearsal.replace('-- END IMMUTABLE MIGRATION','ALTER TABLE public.workspace_team_browser_collaboration_references ALTER COLUMN note DROP NOT NULL;\n-- END IMMUTABLE MIGRATION'),/complete semantic catalog mismatch/);
});
test('dropping a new ordinary CHECK constraint still aborts before pins',async()=>{
 const constraint=bundle['expected-semantic-additions.safe.json'].additions.constraints.find(c=>c.definition.startsWith('CHECK '));assert.ok(constraint);
 await rejectedSQL(generated.rehearsal.replace('-- END IMMUTABLE MIGRATION','ALTER TABLE '+relation(constraint.schema+'.'+constraint.table)+' DROP CONSTRAINT "'+constraint.name+'";\n-- END IMMUTABLE MIGRATION'),/complete semantic catalog mismatch/);
});
test('full generated rehearsal passes, then the whole catalog/control/data state is actually restored',async()=>{
 const results=await f.h.pg.exec(generated.rehearsal),receipt=results.flatMap(r=>r.rows??[]).find(r=>r.receipt)?.receipt;assert.equal(receipt?.semanticChecksPassed,true);assert.equal(receipt.active,true);assert.equal(receipt.closure,false);assert.deepEqual(comparable(await read()),comparable(baseline));
 if(out)writeFileSync(resolve(out,'rehearsal-receipt.synthetic.json'),JSON.stringify(receipt,null,2));
});
async function rejectedSQL(sql,pattern){try{await assert.rejects(()=>f.h.pg.exec(sql),e=>{assert.match(e.message,pattern);return true;});}finally{await f.h.pg.exec('ROLLBACK');}assert.deepEqual(comparable(await read()),comparable(baseline));}
test('lock plan retains every relation exactly once; only the three pinned provider references use ACCESS SHARE',()=>{
 const tables=[...new Set([...dataScope(baseline.catalog),...Object.values(controls)])],plan=tableLockPlan(baseline.catalog,tables);
 assert.deepEqual(plan.map(x=>x.table),tables.sort());assert.deepEqual(plan.filter(x=>x.mode==='ACCESS SHARE').map(x=>x.table),['storage.buckets_vectors','storage.migrations','storage.vector_indexes']);
 assert.ok(plan.filter(x=>x.mode!=='ACCESS SHARE').every(x=>x.mode==='SHARE ROW EXCLUSIVE'));assert.throws(()=>tableLockPlan(baseline.catalog,[tables[0],tables[0]]),/duplicate lock relation/);
 for(const mutate of [r=>{r.owner='postgres';},r=>{r.acl=['postgres=r/postgres'];},r=>{r.rls=false;}]){const catalog=structuredClone(baseline.catalog);mutate(catalog.relations.find(r=>r.schema==='storage'&&r.name==='buckets_vectors'));assert.throws(()=>tableLockPlan(catalog,tables),/unreviewed provider/);}
 assert.deepEqual(tableLockPlan({relations:[]},['storage.unexpected_provider']),[{table:'storage.unexpected_provider',mode:'SHARE ROW EXCLUSIVE'}]);
});
test('actual select-only actor cannot take the old provider lock but can take exactly the new read-reference locks',async()=>{
 await rejectedSQL('BEGIN;SET LOCAL ROLE synthetic_provider_reader;LOCK TABLE storage.buckets_vectors IN SHARE ROW EXCLUSIVE MODE;',/permission denied/);
 const locks=tableLockPlan(baseline.catalog,['storage.buckets_vectors','storage.migrations','storage.vector_indexes']);
 await f.h.pg.exec('BEGIN;SET LOCAL ROLE synthetic_provider_reader;'+locks.map(x=>'LOCK TABLE '+relation(x.table)+' IN '+x.mode+' MODE;').join('')+'ROLLBACK;');
 assert.deepEqual(comparable(await read()),comparable(baseline));
});
test('an unreviewed select-only provider relation is never silently assigned the weaker lock',async()=>{
 const plan=tableLockPlan({relations:[]},['storage.unexpected_provider']);
 await rejectedSQL('BEGIN;CREATE TABLE storage.unexpected_provider(id integer);ALTER TABLE storage.unexpected_provider OWNER TO supabase_storage_admin;SET LOCAL ROLE synthetic_provider_reader;LOCK TABLE '+relation(plan[0].table)+' IN '+plan[0].mode+' MODE;',/permission denied/);
});
test('own provider data mutation is still caught by the unchanged full transaction digest and rolled back',async()=>{
 await rejectedSQL(generated.rehearsal.replace('-- END IMMUTABLE MIGRATION',"UPDATE storage.migrations SET value='SYNTHETIC unexpected mutation';\n-- END IMMUTABLE MIGRATION"),/existing customer\/system data changed/);
});
test('forged reviewed non-target function body is rejected against the actual raw catalog before migration',async()=>{
 const b=structuredClone(baseline),fn=b.catalog.functions.find(x=>x.name==='workspace_team_file_browser_json'&&x.schema==='public');assert.ok(fn);fn.definition+='\n-- SYNTHETIC body drift';
 await rejectedSQL(compile(b,reviewFor(b)).rehearsal,/baseline semantic drift/);
});
test('actual non-target function body change with the same signature, owner, ACL and OID aborts after migration',async()=>{
 const fn=baseline.catalog.functions.find(x=>x.name==='workspace_team_file_browser_json'&&x.schema==='public');assert.ok(fn.definition.includes('AS $function$'));
 const changed=fn.definition.replace('AS $function$','AS $function$\n-- SYNTHETIC non-target body drift é');
 await rejectedSQL(generated.rehearsal.replace('-- END IMMUTABLE MIGRATION',changed+';\n-- END IMMUTABLE MIGRATION'),/complete semantic catalog mismatch/);
});
test('a rehashed forged baseline still cannot omit a non-target identity or replace an OID under the lock',async()=>{const b=structuredClone(baseline);b.identities.functions[0].oid+=10000000;const candidate=compile(b,reviewFor(b));await rejectedSQL(candidate.rehearsal,/baseline old OID/);});
test('actual unexpected old ACL mutation is caught before any approval pins',async()=>{const injected=generated.rehearsal.replace('-- BEGIN IMMUTABLE MIGRATION',"GRANT EXECUTE ON FUNCTION public.workspace_team_files_v1(text,text,text,jsonb) TO authenticated;\n-- BEGIN IMMUTABLE MIGRATION");await rejectedSQL(injected,/complete semantic catalog mismatch/);});
test('unexpected global default ACL mutation is caught by full metadata comparison',async()=>{const injected=generated.rehearsal.replace('-- BEGIN IMMUTABLE MIGRATION',"ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO authenticated;\n-- BEGIN IMMUTABLE MIGRATION");await rejectedSQL(injected,/complete semantic catalog mismatch/);});
test('unexpected role membership is caught by full metadata comparison',async()=>{const injected=generated.rehearsal.replace('-- BEGIN IMMUTABLE MIGRATION',"GRANT service_role TO authenticated;\n-- BEGIN IMMUTABLE MIGRATION");await rejectedSQL(injected,/complete semantic catalog mismatch/);});
test('unexpected rewrite rule is caught by full semantic comparison',async()=>{const injected=generated.rehearsal.replace('-- BEGIN IMMUTABLE MIGRATION',"CREATE RULE synthetic_release_rule AS ON INSERT TO public.profiles DO INSTEAD NOTHING;\n-- BEGIN IMMUTABLE MIGRATION");await rejectedSQL(injected,/complete semantic catalog mismatch/);});
test('actual old owner and function config drift abort before approval pins',async()=>{for(const sql of ['ALTER FUNCTION public.workspace_team_files_v1(text,text,text,jsonb) OWNER TO authenticated','ALTER FUNCTION public.workspace_team_files_v1(text,text,text,jsonb) SET lock_timeout TO \'3s\''])await rejectedSQL(generated.rehearsal.replace('-- BEGIN IMMUTABLE MIGRATION',sql+';\n-- BEGIN IMMUTABLE MIGRATION'),/complete semantic catalog mismatch/);});
test('drop/recreate with identical old body and ACL still fails the old OID guard',async()=>{const fn=baseline.catalog.functions.find(x=>x.name==='workspace_team_file_browser_json'&&x.schema==='public');const injected=generated.rehearsal.replace('-- END IMMUTABLE MIGRATION',`DROP FUNCTION public.workspace_team_file_browser_json(public.workspace_team_browser_projects);\n${fn.definition};\nREVOKE ALL ON FUNCTION public.workspace_team_file_browser_json(public.workspace_team_browser_projects) FROM PUBLIC,anon,authenticated;\nGRANT EXECUTE ON FUNCTION public.workspace_team_file_browser_json(public.workspace_team_browser_projects) TO service_role;\n-- END IMMUTABLE MIGRATION`);await rejectedSQL(injected,/old OID\/owner identity changed/);});
test('unexpected user data, runtime flag and delete-rule changes abort the entire transaction',async()=>{
 for(const [sql,pattern]of [["INSERT INTO profiles(user_id,display_name) VALUES('user_Unexpected','SYNTHETIC')",/existing customer\/system data changed/],["UPDATE workspace_team_file_working_runtime SET enabled=false",/policy\/runtime\/review\/guard\/delete invariant changed/],["DELETE FROM account_erasure_private.delete_rules WHERE position=(SELECT min(position) FROM account_erasure_private.delete_rules)",/policy\/runtime\/review\/guard\/delete invariant changed/]])await rejectedSQL(generated.rehearsal.replace('-- BEGIN IMMUTABLE MIGRATION',sql+';\n-- BEGIN IMMUTABLE MIGRATION'),pattern);
});
test('failure after pin writes rolls the pins and complete schema back together',async()=>{const injected=generated.rehearsal.replace('CREATE TEMP TABLE cg_final',"UPDATE account_erasure_private.active_runtime SET enabled=false;\nCREATE TEMP TABLE cg_final");await rejectedSQL(injected,/policy\/runtime\/review\/guard\/delete invariant changed/);});
test('full apply commits only the reviewed schema and atomic pins while retaining policy, data and old identities',async()=>{
 const results=await f.h.pg.exec(generated.apply),receipt=results.flatMap(r=>r.rows??[]).find(r=>r.receipt)?.receipt;assert.equal(receipt?.active,true);assert.equal(receipt.closure,false);
 const post=await read();assert.equal(receipt.migrationRegistry,'preserved-absent');assert.deepEqual(post.history,{present:false,rows:null});assert.deepEqual(post.data,baseline.data);for(const key of ['policy','activeRuntime','teamRuntime','workingRuntime','shotConfig','shotReview','deleteRules'])assert.deepEqual(post.controls[key],baseline.controls[key]);
 for(const [kind,old]of Object.entries(baseline.identities))for(const item of old)assert.ok(post.identities[kind].some(x=>JSON.stringify(x)===JSON.stringify(item)),kind+':'+item.oid);
 assert.equal(post.controls.purgeRuntime[0].reviewed_fingerprint,post.fingerprints.purge);assert.equal(post.fingerprints.shot,baseline.fingerprints.shot);
 if(out)writeFileSync(resolve(out,'apply-receipt.synthetic.json'),JSON.stringify(receipt,null,2));
});

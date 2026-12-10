import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {createWorkspaceBrowserFixture} from '../../lib/test-support/workspace-browser-fixture.mjs';
import {generate,loadBundle,sha,semanticSHA,migrationSHA,normalizedGroups} from './operator.mjs';
import {snapshotSQL,dataScope} from './snapshot.mjs';
let f,bundle,b,proof,output,query,migration;const dir=process.env.CG_OPERATOR_BUNDLE,evidence=process.env.CG_OPERATOR_EVIDENCE_DIR;
const comparable=v=>({...v,capturedAt:null,catalog:normalizedGroups(v.catalog),controls:normalizedGroups(v.controls),identities:normalizedGroups(v.identities)});
const read=async()=> (await f.h.rows(query))[0].baseline;
function review(value){const now=Date.now();return{format:'cg-project-release-review-v1',environment:'synthetic',projectRef:'synthetic-local-only',sourceCommit:'b'.repeat(40),baselineSHA256:sha(JSON.stringify(value)),baselineCatalogStableJSONSHA256:semanticSHA(value.catalog),migrationSHA256:migrationSHA,reviewedAt:new Date(now).toISOString(),expiresAt:new Date(now+30*60000).toISOString(),reviewer:'SYNTHETIC independent registry reviewer',checks:{oldCatalog:true,identities:true,controls:true,dataScope:true,defaultACL:true,candidateDelta:true,migrationHistory:true}};}
function compile(value,reviewed=review(value)){return generate({baselineRaw:JSON.stringify(value),reviewRaw:JSON.stringify(reviewed),reviewSHA256:sha(JSON.stringify(reviewed)),bundle,migration});}
before(async()=>{
 bundle=loadBundle(dir);migration=readFileSync('supabase/migrations/20261210142248_workspace_project_collaboration_context.sql','utf8');f=await createWorkspaceBrowserFixture({library:true,collaboration:false});
 const old=JSON.parse(readFileSync(resolve(dir,'../catalog.private.json'),'utf8')).rows[0].catalog;for(const target of bundle['contract.safe.json'].targets)await f.h.pg.exec(old.functions.find(x=>x.schema===target.schema&&x.name===target.name).definition);
 await f.h.pg.exec("CREATE SCHEMA supabase_migrations;CREATE TABLE supabase_migrations.schema_migrations(version text PRIMARY KEY,statements text[],name text);INSERT INTO supabase_migrations.schema_migrations VALUES('20260101000000',ARRAY['SYNTHETIC old SQL'],'SYNTHETIC old name');");await f.h.approve();
 await f.h.pg.exec("UPDATE account_erasure_private.policy SET enabled=false,backup_days=NULL,provider_days=NULL,receipt_days=NULL;UPDATE workspace_team_file_purge_private.runtime SET reviewed_fingerprint=workspace_team_file_purge_private.fingerprint();");
 const cat=(await f.h.rows(readFileSync(new URL('./catalog.sql',import.meta.url),'utf8')))[0].catalog;query=snapshotSQL(dataScope(cat),{environment:'synthetic',projectRef:'synthetic-local-only',historyPresent:true});b=await read();proof=review(b);output=compile(b,proof);
 if(evidence){mkdirSync(resolve(evidence,'registry'),{recursive:true});for(const [name,value]of [['baseline.synthetic.json',b],['review.synthetic.json',proof]])writeFileSync(resolve(evidence,'registry',name),JSON.stringify(value),{mode:0o600});for(const mode of ['rehearsal','apply'])writeFileSync(resolve(evidence,'registry',mode+'.sql'),output[mode],{mode:0o600});}
});
after(async()=>f?.close());
test('unknown registry schema, partial binding and already-registered version fail before generation',()=>{
 for(const mutate of [x=>{x.catalog.columns.push({...x.catalog.columns.find(c=>c.schema==='supabase_migrations'),name:'unknown_extra'});},x=>{x.history.rows=null;},x=>{x.history.rows.push({version:'20261210142248',sha256:'a'.repeat(64)});}]){const value=structuredClone(b);mutate(value);assert.throws(()=>compile(value));}
});
test('actual CLI emits read-only capture and exact rehearsal/apply without executing either',()=>{
 const temp=mkdtempSync(join(tmpdir(),'cg-project-operator-'));try{
  const file=(name,value)=>{const path=join(temp,name);writeFileSync(path,typeof value==='string'?value:JSON.stringify(value),{mode:0o600});return path;};
  const cat=file('catalog.json',b.catalog),baseline=file('baseline.json',b),r=file('review.json',proof),cli=resolve('scripts/project-collaboration-release/operator.mjs'),out=join(temp,'generated');
  execFileSync(process.execPath,[cli,'capture','--catalog',cat,'--catalog-sha256',sha(readFileSync(cat)),'--environment','synthetic','--project-ref','synthetic-local-only','--out',join(temp,'read.sql')]);
  const readSQL=readFileSync(join(temp,'read.sql'),'utf8');assert.match(readSQL,/BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY/);assert.ok(readSQL.endsWith('ROLLBACK;\n'));
  execFileSync(process.execPath,[cli,'generate','--baseline',baseline,'--review',r,'--review-sha256',sha(readFileSync(r)),'--bundle',dir,'--repo',process.cwd(),'--out-dir',out]);
  assert.equal(readFileSync(join(out,'apply.sql'),'utf8'),output.apply);assert.equal(readFileSync(join(out,'rehearsal.sql'),'utf8'),output.rehearsal);assert.equal(JSON.parse(readFileSync(join(out,'manifest.safe.json'),'utf8')).executionAuthorized,false);
 }finally{rmSync(temp,{recursive:true,force:true});}
});
test('existing registry is rehearsed atomically and rolls back to every original row hash',async()=>{const result=await f.h.pg.exec(output.rehearsal);const receipt=result.flatMap(x=>x.rows??[]).find(x=>x.receipt)?.receipt;assert.equal(receipt.migrationRegistry,'existing-registry-exact-version');assert.deepEqual(comparable(await read()),comparable(b));});
test('registry row change after baseline is caught before migration or pins',async()=>{
 await f.h.pg.exec("UPDATE supabase_migrations.schema_migrations SET name='SYNTHETIC changed' WHERE version='20260101000000'");try{await assert.rejects(()=>f.h.pg.exec(output.rehearsal),e=>{assert.match(e.message,/baseline registry drift/);return true;});}finally{await f.h.pg.exec('ROLLBACK');await f.h.pg.exec("UPDATE supabase_migrations.schema_migrations SET name='SYNTHETIC old name' WHERE version='20260101000000'");}assert.deepEqual(comparable(await read()),comparable(b));
});
test('failure after registration rolls back migration record, schema and approval pins together',async()=>{const sql=output.rehearsal.replace('CREATE TEMP TABLE cg_final',"UPDATE account_erasure_private.active_runtime SET enabled=false;\nCREATE TEMP TABLE cg_final");try{await assert.rejects(()=>f.h.pg.exec(sql),e=>{assert.match(e.message,/policy\/runtime\/review\/guard\/delete invariant changed/);return true;});}finally{await f.h.pg.exec('ROLLBACK');}assert.deepEqual(comparable(await read()),comparable(b));});
test('apply adds exactly the bound version and SQL to the existing registry, retaining every old row',async()=>{
 const result=await f.h.pg.exec(output.apply),receipt=result.flatMap(x=>x.rows??[]).find(x=>x.receipt)?.receipt,after=await read();assert.equal(receipt.active,true);assert.equal(receipt.closure,false);assert.equal(after.history.rows.length,b.history.rows.length+1);assert.ok(after.history.rows.some(x=>x.version===b.history.rows[0].version&&x.sha256===b.history.rows[0].sha256));
 const row=(await f.h.rows("SELECT * FROM supabase_migrations.schema_migrations WHERE version='20261210142248'"))[0];assert.deepEqual(row,{version:'20261210142248',name:'workspace_project_collaboration_context',statements:[migration]});assert.deepEqual(after.data,b.data);assert.equal(receipt.baselineCatalogStableJSONSHA256,proof.baselineCatalogStableJSONSHA256);assert.match(receipt.finalCatalogPostgresJSONBSHA256,/^[a-f0-9]{64}$/);
 if(evidence)writeFileSync(resolve(evidence,'registry/apply-receipt.synthetic.json'),JSON.stringify(receipt,null,2),{mode:0o600});
});

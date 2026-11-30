import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {createTeamErasureDb} from './team-file-erasure-base-fixture.mjs';

// Synthetic local database and Storage catalogue only; no hosted clients.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const shotsRoot=process.env.CG_SHOTS_SOURCE_ROOT??root;
const migration=name=>readFileSync(resolve(root,'supabase/migrations',name),'utf8');
let h;
before(async()=>{
 h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:resolve(root,'supabase/migrations/20261125165142_account_erasure_requests.sql'),teamFilesMigrationPath:resolve(root,'supabase/migrations/20261126084543_workspace_team_files.sql'),expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 await h.pg.exec(migration('20261126130731_workspace_team_file_erasure_addon.sql'));
 await h.pg.exec(migration('20261127113835_workspace_team_file_permanent_delete.sql'));
 await h.pg.exec(`ALTER TABLE friendships ADD COLUMN sender_favorite boolean DEFAULT false,ADD COLUMN receiver_favorite boolean DEFAULT false;
 CREATE TABLE reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),reporter_id text,target_type text CONSTRAINT reports_target_type_check CHECK(target_type IN('user','listing','review')),target_id text,reason text,status text DEFAULT 'pending',UNIQUE(reporter_id,target_type,target_id));
 CREATE TABLE admin_audit_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_user_id text,entity_type text,entity_id text,action text,outcome text);`);
 await h.pg.exec(migration('projects.sql'));
 await h.pg.exec(`CREATE TABLE project_credit_responses(credit_id uuid REFERENCES project_credits(id) ON DELETE CASCADE,user_id text,response text,PRIMARY KEY(credit_id,user_id));`);
 await h.pg.exec(migration('20261118231930_shots_ephemeral_v1.sql'));
 const v2=readFileSync(resolve(shotsRoot,'supabase/migrations/20261130195935_shots_private_archive_v2.sql'),'utf8');
 assert.equal(createHash('sha256').update(v2).digest('hex'),'bedcfdb9c7483d6a1c7b1c40d7d8237bec1eb0c8d9aa0cd1eb330c262e83e094','reviewed Shots owner source required');
 await h.pg.exec(v2);
 await h.pg.exec(migration('20261130203354_account_erasure_shots_bridge.sql'));
 await h.pg.exec(migration('20261130205757_workspace_team_file_reconcile_v2.sql'));
 // Minimal synthetic equivalents of already-published project metadata/series columns.
 await h.pg.exec(`ALTER TABLE projects ADD COLUMN metadata jsonb DEFAULT '{}',
 ADD COLUMN series_parent_id uuid REFERENCES projects(id),ADD COLUMN season_number integer,ADD COLUMN episode_title text;`);
 await h.pg.exec(migration('20261130190416_app_project_browse_pages.sql'));
});
after(async()=>h?.close());
const tx=async(fn)=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
const denied=async(fn,code='PT409')=>{await h.pg.exec('SAVEPOINT denied');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denied');}};
const shots=(action,actor=null,p={})=>h.value('SELECT shots_v1($1,$2,$3::jsonb) v',[action,actor,JSON.stringify(p)]);
const domain=claim=>h.account('fixture_worker','shots_status',claim.id,{token:claim.token});
test('all nine migrations preserve foreign Team versions during central erasure with v2 fences installed',()=>tx(async()=>{
 await approve();
 const team=(await h.teams('actor','create_team',{name:'SYNTHETIC mixed ownership'})).teamId;
 const change=async(actor,action,p)=>{const t=(await h.teams(actor,'list')).teams.find(t=>t.id===team);return h.teams(actor,action,{teamId:team,revision:t.revision,...p});};
 await change('actor','invite',{userId:'peer'});await change('peer','accept',{});
 const folder=(await h.files('peer','list',{teamId:team})).folders.find(f=>f.systemKey==='plans');
 async function add(actor,previous=null){
  const listing=await h.files(actor,'list',{teamId:team}),hash=(actor==='peer'?'b':'c').repeat(64);
  const r=await h.files(actor,'reserve',{teamId:team,teamRevision:listing.teamRevision,folderId:folder.id,folderRevision:folder.revision,fileId:previous?.id??null,fileRevision:previous?.revision??0,name:'SYNTHETIC.pdf',mime:'application/pdf',size:32,sha256:hash});
  const u=await h.files(actor,'inspect_upload',{teamId:team,uploadId:r.uploadId});
  await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('workspace-team-files',$1)",[u.path]);
  return h.files(actor,'commit_upload',{teamId:team,uploadId:u.uploadId,verifiedSha256:hash,verifiedSize:32,verifiedMime:'application/pdf',bucket:'workspace-team-files',path:u.path});
 }
 const a=await add('peer'),b=await add('actor',a.file);
 const foreign=await h.rows("SELECT * FROM workspace_team_file_versions WHERE uploaded_by='actor'");
 // Synthetic elapsed provider deadlines; production immutable-receipt trigger restored first.
 await h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');
 await h.pg.exec("UPDATE workspace_team_file_uploads SET storage_until=clock_timestamp()-interval '3 hours' WHERE owner_user_id='peer'");
 await h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');
 const {claim}=await h.requestAndClaim('peer');assert.equal((await domain(claim)).state,'done');
 const erase=(action,p={})=>h.value('SELECT workspace_team_file_erasure($1,$2,$3,$4::jsonb) v',[claim.id,claim.token,action,JSON.stringify(p)]);
 for(let i=0;i<20;i++){const r=await erase('prepare',{limit:2});if(r.state==='ready')break;assert.equal(r.state,'preparing');}
 let finished=false;
 for(let i=0;i<20;i++){
  const r=await erase('next',{limit:2});if(r.state==='ready'){assert.equal((await erase('finish')).state,'done');finished=true;break;}
  assert.equal(r.state,'targets');for(const t of r.targets)await h.pg.query('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=$2',[t.bucket,t.path]);await erase('confirm',{targets:r.targets});
 }
 assert.equal(finished,true);assert.deepEqual(await h.rows("SELECT * FROM workspace_team_file_versions WHERE uploaded_by='actor'"),foreign);
 assert.equal((await h.files('actor','list',{teamId:team})).files[0].versionId,b.committedVersionId);
 assert.equal(await h.value("SELECT count(*)::int v FROM workspace_team_file_uploads WHERE owner_user_id='peer'"),0);
}));
async function approve(){
 await h.approveFixtureSchema('SYNTHETIC local bridge fixture, never provider or retention approval');
 await h.pg.exec(`INSERT INTO account_erasure_private.team_review VALUES(account_erasure_private.team_fingerprint());
 INSERT INTO account_erasure_private.shot_review VALUES(account_erasure_private.shot_fingerprint());
 UPDATE account_erasure_private.team_runtime SET writer_since=clock_timestamp()-interval '1 day',ticket_finish_grace_seconds=0,evidence='SYNTHETIC local fixture only';
 UPDATE shots_private.config SET enabled=true,cleanup_ready=true,worker_seen_at=clock_timestamp();`);
 await h.enableFixturePolicy();
}
async function seed(owner){
 const id=randomUUID(),scope=createHash('sha256').update(id).digest('hex');
 await h.pg.query(`INSERT INTO shots_private.shots(id,request_id,owner_id,request_scope,payload_hash,state,audience,format,look,grain,width,height,published_at,expires_at)
 VALUES($1,$2,$3,$4,$4,'published','community','portrait','original',0,100,100,statement_timestamp(),statement_timestamp()+interval '24 hours')`,[id,randomUUID(),owner,scope]);
 // Use one timestamp for the database's exact 24-hour invariant.
 const paths=['full','thumbnail'].map(variant=>id+'/'+variant+'.webp');
 for(const [index,path] of paths.entries()){
  await h.pg.query('INSERT INTO shots_private.assets VALUES($1,$2,$3,32,$4,true)',[id,index?'thumbnail':'full',path,'a'.repeat(64)]);
  await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('shots-ephemeral-v1',$1)",[path]);
 }
 return {id,paths};
}
async function clean(item){
 const claim=await shots('cleanup_claim');const job=claim.jobs.find(j=>j.id===item.id);assert.ok(job);
 for(const path of item.paths)await h.pg.query("DELETE FROM storage.objects WHERE bucket_id='shots-ephemeral-v1' AND name=$1",[path]);
 assert.equal((await shots('cleanup_finish',null,{id:item.id,token:job.token,removed:item.paths})).status,'done');
}
async function repair(item){
 // Advance only the synthetic due date. Existing production delays stay intact.
 await h.pg.query("UPDATE shots_private.purge_rechecks SET due_at=clock_timestamp()-interval '1 second' WHERE shot_id=$1",[item.id]);
 const claim=await shots('repair_claim');const job=claim.jobs.find(j=>j.id===item.id);assert.ok(job);
 assert.equal((await shots('repair_finish',null,{id:item.id,token:job.token,removed:item.paths})).status,'done');
}
test('bridge is unapproved by default and private helpers remain inaccessible',()=>tx(async()=>{
 assert.equal((await h.account('fixture_worker','policy_read')).enabled,false);
 assert.equal(await h.value('SELECT count(*)::int v FROM account_erasure_private.shot_review'),0);
 for(const role of ['anon','authenticated','service_role']){
  await h.pg.exec('SET ROLE '+role);
  await denied(()=>h.pg.query('SELECT * FROM account_erasure_private.shot_pending_owners'),'42501');
  await denied(()=>h.value("SELECT account_erasure_private.account_erasure_team_v1('owner','request',null,'{}') v"),'42501');
  await h.pg.exec('RESET ROLE');
 }
}));
test('request atomically binds only own Shots, hides them, removes own actions and rejects changed content',()=>tx(async()=>{
 await approve();const own=await seed('fresh-owner'),foreign=await seed('other-owner');
 await h.pg.query("INSERT INTO shots_private.member_actions VALUES('fresh-owner',$1,'block')",[foreign.id]);
 const {request,claim}=await h.requestAndClaim('fresh-owner');
 assert.equal((await h.account('fresh-owner','request')).id,request.id);
 assert.deepEqual(await h.rows('SELECT shot_id FROM account_erasure_private.shot_targets WHERE request_id=$1',[request.id]),[{shot_id:own.id}]);
 assert.equal(await h.value('SELECT state v FROM shots_private.shots WHERE id=$1',[own.id]),'deleted');
 assert.equal(await h.value('SELECT state v FROM shots_private.shots WHERE id=$1',[foreign.id]),'published');
 assert.equal(await h.value("SELECT count(*)::int v FROM shots_private.member_actions WHERE actor_id='fresh-owner'"),0);
 assert.equal((await domain(claim)).state,'pending');
 await denied(()=>h.pg.query('UPDATE shots_private.shots SET width=101 WHERE id=$1',[own.id]));
 await denied(()=>h.pg.query("UPDATE shots_private.shots SET state='published' WHERE id=$1",[own.id]));
 await denied(()=>seed('fresh-owner'));
 await denied(()=>h.account('fixture_worker','identity_prepare',claim.id,{token:claim.token,email:'synthetic@example.invalid',locale:'en'}));
 assert.equal(await h.value("SELECT count(*)::int v FROM storage.objects WHERE bucket_id='shots-ephemeral-v1'"),4);
}));
test('physical cleanup alone stays pending until all three existing repair checks finish',()=>tx(async()=>{
 await approve();const own=await seed('fresh-owner'),foreign=await seed('other-owner');const {claim}=await h.requestAndClaim('fresh-owner');
 await clean(own);assert.equal((await domain(claim)).state,'pending');
 assert.equal(await h.value('SELECT actor_digest v FROM account_erasure_private.shot_pending_owners WHERE shot_id=$1',[own.id]),createHash('md5').update('fresh-owner').digest('hex'));
 await denied(()=>h.pg.query('DELETE FROM shots_private.purge_rechecks WHERE shot_id=$1',[own.id]));
 for(let index=0;index<3;index++){await repair(own);assert.equal((await domain(claim)).state,index===2?'done':'pending');}
 assert.equal(await h.value('SELECT count(*)::int v FROM account_erasure_private.shot_pending_owners'),0);
 assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=ANY($1::text[])',[foreign.paths]),2);
 assert.deepEqual(await h.value("SELECT account_erasure_private.inventory('fresh-owner') v"),[]);
}));
test('a manually deleted Shot still undergoing repair is bound on later account deletion',()=>tx(async()=>{
 await approve();const own=await seed('fresh-owner');
 assert.equal((await shots('delete','fresh-owner',{id:own.id})).status,'deleted');
 await clean(own);const {claim}=await h.requestAndClaim('fresh-owner');
 assert.deepEqual(await h.rows('SELECT shot_id FROM account_erasure_private.shot_targets WHERE request_id=$1',[claim.id]),[{shot_id:own.id}]);
 assert.equal((await domain(claim)).state,'pending');
 for(let index=0;index<3;index++)await repair(own);
 assert.equal((await domain(claim)).state,'done');
}));
for(const [interval,eligible] of [['30 seconds',false],['-1 minute',false],['-3 minutes',true]])test('preparing upload lease '+interval+' keeps the existing two-minute completion grace',()=>tx(async()=>{
 await approve();const own=await seed('fresh-owner');
 await h.pg.query("UPDATE shots_private.shots SET state='preparing',published_at=NULL,expires_at=NULL,upload_token=gen_random_uuid(),upload_until=clock_timestamp()+$2::interval WHERE id=$1",[own.id,interval]);
 const before=await h.value('SELECT upload_until::text v FROM shots_private.shots WHERE id=$1',[own.id]);
 const {claim}=await h.requestAndClaim('fresh-owner');
 assert.equal(await h.value('SELECT upload_until::text v FROM shots_private.shots WHERE id=$1',[own.id]),before);
 assert.equal((await domain(claim)).state,'pending');
 if(!eligible){
  assert.equal((await shots('cleanup_claim')).jobs.length,0);
  await denied(()=>h.pg.query('UPDATE shots_private.shots SET upload_until=NULL WHERE id=$1',[own.id]));
  assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=ANY($1::text[])',[own.paths]),2);
 }else{
  await clean(own);assert.equal((await domain(claim)).state,'pending');
  for(let index=0;index<3;index++)await repair(own);
  assert.equal((await domain(claim)).state,'done');
 }
}));
test('unassignable historical repair and disabled guard never become domain done',()=>tx(async()=>{
 await approve();const id=randomUUID();
 await h.pg.query("INSERT INTO shots_private.closed_requests(request_scope,shot_id,status) VALUES($1,$2,'deleted')",['b'.repeat(64),id]);
 await h.pg.query("INSERT INTO shots_private.purge_rechecks(shot_id,paths) VALUES($1,'[]')",[id]);
 const {claim}=await h.requestAndClaim('fresh-owner');assert.equal((await domain(claim)).state,'review');
 assert.ok((await h.value("SELECT account_erasure_private.inventory('fresh-owner') v")).some(x=>x.table==='account_erasure_pending'));
 await h.pg.exec('ALTER TABLE shots_private.shots DISABLE TRIGGER shot_pending_owner');
 await denied(()=>domain(claim));
}));
test('central erasure invalidates project pages while preserving the shared catalogue and foreign credits',()=>tx(async()=>{
 await approve();const project=randomUUID(),own=randomUUID(),foreign=randomUUID();
 await h.pg.exec("INSERT INTO profiles(user_id,display_name) VALUES('fresh-owner','Synthetic owner'),('other-owner','Synthetic peer')");
 await h.pg.query("INSERT INTO projects(id,title,created_by) VALUES($1,'Synthetic shared production','other-owner')",[project]);
 await h.pg.query("INSERT INTO project_credits(id,project_id,user_id,role) VALUES($1,$3,'fresh-owner','camera'),($2,$3,'other-owner','sound')",[own,foreign,project]);
 await h.pg.query("INSERT INTO project_credit_responses VALUES($1,'fresh-owner','accepted'),($2,'other-owner','accepted')",[own,foreign]);
 const revision=()=>h.value('SELECT revision::text v FROM project_browse_revision');
 const page=rev=>h.value('SELECT project_browse_page_v1($1,$2::jsonb) v',[rev,JSON.stringify([{id:project,rank:0,geo:0}])]);
 const initialRevision=await revision();
 assert.equal((await page(initialRevision)).items[0].crew_count,2);
 const {claim}=await h.requestAndClaim('fresh-owner');
 for(const action of ['prepare','next','finish'])await h.value('SELECT workspace_team_file_erasure($1,$2,$3,\'{}\') v',[claim.id,claim.token,action]);
 assert.equal((await h.account('fixture_worker','cleanup',claim.id,{token:claim.token,rateDigests:[]})).ready,true);
 assert.deepEqual(await h.rows('SELECT id FROM projects'),[{id:project}]);
 assert.deepEqual(await h.rows('SELECT id FROM project_credits'),[{id:foreign}]);
 assert.deepEqual(await h.rows('SELECT user_id FROM project_credit_responses'),[{user_id:'other-owner'}]);
 assert.notEqual(await revision(),initialRevision);
 await denied(()=>page(initialRevision));
 assert.deepEqual((await page(await revision())).items,[{id:project,crew_count:1}]);
 await denied(()=>h.pg.query("INSERT INTO project_credits(project_id,user_id,role) VALUES($1,'fresh-owner','late')",[project]));
}));

import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createRestoreOperatorIO} from './app-restore-operator.ts';
import {currentFixture,bridgeSQL} from './test-support/account-shots-active-fixture.mjs';
let h,baseline,catalogBefore,catalogAfter,policyBefore,policyAfter,oldPins,newPins,historical;
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
const catalog=()=>h.rows("SELECT p.oid::text id,p.oid::regprocedure::text name,p.proowner::text owner,p.proacl::text acl,pg_get_functiondef(p.oid) body FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('account_erasure_private','public','workspace_team_file_purge_private') ORDER BY p.oid");
before(async()=>{
 h=await currentFixture();
 await h.pg.exec('BEGIN');
 try{
  await h.approve();const w=h.workers();w.addIdentity('actor');const request=await h.request('actor');
  await assert.rejects(w.account.runAccountErasure(request.id));baseline=w.calls;
 }finally{await h.pg.exec('ROLLBACK');}
 const shot=await h.seedShot('legacy-a');historical={shot,request:await h.request('legacy-a')};
 oldPins=await pins();
 catalogBefore=await catalog();policyBefore=await h.rows('SELECT to_jsonb(p) v FROM account_erasure_private.policy p UNION ALL SELECT to_jsonb(p) FROM account_erasure_private.active_runtime p');
 await h.pg.exec(bridgeSQL());newPins=await pins();catalogAfter=await catalog();policyAfter=await h.rows('SELECT to_jsonb(p) v FROM account_erasure_private.policy p UNION ALL SELECT to_jsonb(p) FROM account_erasure_private.active_runtime p');
});
after(async()=>h?.close());
const pins=()=>h.value("SELECT jsonb_build_object('database',account_erasure_private.fingerprint(),'team',account_erasure_private.team_fingerprint(),'restore',public.workspace_team_file_restore_fingerprint()) v");
async function deny(fn,code='PT409'){await h.pg.exec('SAVEPOINT expected');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT expected');}}
async function claim(owner='actor'){const request=await h.request(owner);return h.account('worker_fixture','claim',request.id);}
const status=c=>h.account('worker_fixture','shots_status',c.id,{token:c.token});
const count=(table,predicate='true',args=[])=>h.value(`SELECT count(*)::int v FROM ${table} WHERE ${predicate}`,args);

test('before: the actual current Account worker reaches PT400 invalid_action at shots_status (no constant success mock)',()=>{assert.ok(baseline.some(x=>x.action==='shots_status'),JSON.stringify(baseline));assert.ok(baseline.some(x=>x.error==='PT400'&&x.message==='invalid_action'),JSON.stringify(baseline));});
test('migration preserves every unrelated body, all existing function OIDs/ACLs/owners and current policy/runtime rows',()=>{
 const changed=[];for(const old of catalogBefore){const next=catalogAfter.find(x=>x.id===old.id);assert.ok(next,old.name);assert.equal(next.name,old.name);assert.equal(next.owner,old.owner);assert.equal(next.acl,old.acl);if(next.body!==old.body)changed.push(old.name);}
 assert.deepEqual(changed.sort(),['account_erasure_private.active_ready()','account_erasure_private.inventory(text)','account_erasure_private.write_guard()','account_erasure(text,text,uuid,jsonb)'].sort());assert.deepEqual(policyAfter,policyBefore);
 const old=catalogBefore.find(x=>x.name==='account_erasure_private.write_guard()'),next=catalogAfter.find(x=>x.id===old.id);assert.equal(next.body.replace(bridgeSQL().split('$insertion$')[1],''),old.body);
});
test('migration does not approve runtime and all new private functions/tables deny client and service access',tx(async()=>{
 assert.equal(await h.value('SELECT account_erasure_private.active_ready() v'),false);
 for(const role of ['anon','authenticated','service_role']){await h.pg.exec('SET LOCAL ROLE '+role);await deny(()=>h.pg.query('SELECT * FROM account_erasure_private.shot_domains'),'42501');await deny(()=>h.pg.query("SELECT account_erasure_private.shot_bind_request(gen_random_uuid())"),'42501');await h.pg.exec('RESET ROLE');}
}));
test('actual Account and Team workers finish an account without Shots; unknown closure cannot send a completion notice',tx(async()=>{
 await h.approve();const w=h.workers();w.addIdentity('actor');const request=await h.request('actor');
 const results=[];for(let i=0;i<8;i++){const r=await w.account.runAccountErasure(request.id);results.push(r.status);if(r.status!=='pending')break;}
 assert.equal(results.at(-1),'waiting',JSON.stringify({results,calls:w.calls}));assert.deepEqual(w.identities,['actor']);assert.deepEqual(w.notices,[]);
 assert.equal((await w.account.runAccountErasure(request.id)).status,'needs_review');assert.deepEqual(w.notices,[]);
 assert.equal(await h.value('SELECT completed_at IS NULL v FROM account_erasure_private.requests WHERE id=$1',[request.id]),true);
}));
test('new request hides/binds only its own Shots; actual cleanup and three delayed repairs gate identity deletion',tx(async()=>{
 await h.approve();const own=await h.seedShot('actor'),foreign=await h.seedShot('peer'),w=h.workers();w.addIdentity('actor');
 const peer=await h.rows('SELECT * FROM shots_private.shots WHERE id=$1',[foreign.id]);const request=await h.request('actor');
 assert.equal(await h.value('SELECT state v FROM shots_private.shots WHERE id=$1',[own.id]),'deleted');assert.deepEqual(await h.rows('SELECT * FROM shots_private.shots WHERE id=$1',[foreign.id]),peer);
 assert.equal((await w.account.runAccountErasure(request.id)).status,'pending');assert.deepEqual(w.identities,[]);
 const cleaned=await w.shots.runShotsCleanup();assert.equal(cleaned.purged,1,JSON.stringify({cleaned,calls:w.calls}));
 for(let i=0;i<3;i++){
  assert.equal((await w.account.runAccountErasure(request.id)).status,'pending');assert.deepEqual(w.identities,[]);
  // Explicit SYNTHETIC elapsed time; production deadlines are unchanged.
  await h.pg.query("UPDATE shots_private.purge_rechecks SET due_at=clock_timestamp()-interval '1 second' WHERE shot_id=$1",[own.id]);
  assert.equal((await w.shots.runShotsCleanup()).repaired,1);
 }
 assert.equal(await count('shots_private.purge_rechecks'),0);assert.equal(await count('account_erasure_private.shot_pending_owners'),0);
 const results=[];for(let i=0;i<8;i++){const r=await w.account.runAccountErasure(request.id);results.push(r.status);if(r.status!=='pending')break;}
 assert.equal(results.at(-1),'waiting',JSON.stringify({results,calls:w.calls}));assert.deepEqual(w.identities,['actor']);assert.equal(await count('storage.objects',"bucket_id='shots-ephemeral-v1' AND name=ANY($1::text[])",[foreign.paths]),2);
}));

test('already accepted request binds idempotently under the current lease without duplicating or widening its targets',tx(async()=>{
 await h.approve();assert.equal(await count('account_erasure_private.shot_domains','request_id=$1',[historical.request.id]),0);
 const c=await h.account('worker_fixture','claim',historical.request.id);assert.equal((await status(c)).state,'pending');
 const targets=await h.rows('SELECT * FROM account_erasure_private.shot_targets WHERE request_id=$1',[c.id]);assert.deepEqual(targets,[{request_id:c.id,shot_id:historical.shot.id}]);
 assert.equal((await status(c)).state,'pending');assert.deepEqual(await h.rows('SELECT * FROM account_erasure_private.shot_targets WHERE request_id=$1',[c.id]),targets);
 assert.equal(await h.value('SELECT state v FROM shots_private.shots WHERE id=$1',[historical.shot.id]),'deleted');
}));
test('wrong, expired, released and cross-request tokens cannot bind existing requests',tx(async()=>{
 await h.approve();const c=await h.account('worker_fixture','claim',historical.request.id),other=await claim('other');
 await deny(()=>status({...c,token:other.token}));await deny(()=>status({...c,token:null}));
 await h.pg.query("UPDATE account_erasure_private.requests SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1",[c.id]);await deny(()=>status(c));
 assert.equal(await count('account_erasure_private.shot_domains','request_id=$1',[c.id]),0);
 await h.account('worker_fixture','continue',other.id,{token:other.token});await deny(()=>status(other));
}));
test('late updates cannot resurrect a requested Shot or change content, audience, owner or upload grace',tx(async()=>{
 await h.approve();const shot=await h.seedShot('actor',{upload:true});await h.request('actor');
 for(const update of ["state='published'","audience='friends'","owner_id='peer'","width=200","upload_until=clock_timestamp()+interval '2 hours'","upload_until=null"]){await deny(()=>h.pg.query('UPDATE shots_private.shots SET '+update+' WHERE id=$1',[shot.id]));}
 await deny(()=>h.seedShot('actor'));
 assert.equal(await count('shots_private.shots','owner_id=$1',['actor']),1);
}));
test('upload grace blocks the actual cleanup worker and failed Storage removal keeps identity and manifests',tx(async()=>{
 await h.approve();const shot=await h.seedShot('actor',{upload:true}),w=h.workers();w.addIdentity('actor');const request=await h.request('actor');
 assert.equal((await w.account.runAccountErasure(request.id)).status,'pending');assert.equal((await w.shots.runShotsCleanup()).purged,0);assert.equal(await count('storage.objects','name=ANY($1::text[])',[shot.paths]),2);
 // Synthetic expiry is advanced using the local fixture owner only. Restore the
 // exact guard before executing any product operation or re-review.
 await h.pg.exec('ALTER TABLE shots_private.shots DISABLE TRIGGER account_erasure_activity');
 await h.pg.query("UPDATE shots_private.shots SET upload_until=clock_timestamp()-interval '3 minutes' WHERE id=$1",[shot.id]);
 await h.pg.exec('ALTER TABLE shots_private.shots ENABLE TRIGGER account_erasure_activity');
 await h.pg.query("UPDATE shots_private.cleanup SET due_at=clock_timestamp()-interval '1 second' WHERE shot_id=$1",[shot.id]);
 w.fail.remove=true;const failed=await w.shots.runShotsCleanup();assert.equal(failed.retry,1);assert.equal(await count('shots_private.shots','id=$1',[shot.id]),1);assert.deepEqual(w.identities,[]);
 w.fail.remove=false;await h.pg.query("UPDATE shots_private.cleanup SET due_at=clock_timestamp()-interval '1 second' WHERE shot_id=$1",[shot.id]);assert.equal((await w.shots.runShotsCleanup()).purged,1);assert.deepEqual(w.identities,[]);
}));
test('an older unassignable repair is review, never invented ownership or done',tx(async()=>{
 await h.approve();const id='a0000000-0000-4000-8000-000000000001';
 await h.pg.query("INSERT INTO shots_private.closed_requests(request_scope,shot_id,status) VALUES($1,$2,'deleted')",['f'.repeat(64),id]);
 await h.pg.query("INSERT INTO shots_private.purge_rechecks(shot_id,paths,due_at) VALUES($1,$2,clock_timestamp())",[id,JSON.stringify([id+'/full.webp',id+'/thumbnail.webp'])]);
 const c=await claim();assert.equal((await status(c)).state,'review');assert.equal(await count('account_erasure_private.shot_pending_owners'),0);
}));
for(const [label,drift] of [
 ['disabled guard','ALTER TABLE shots_private.shots DISABLE TRIGGER shot_pending_owner'],
 ['table grant','GRANT SELECT ON account_erasure_private.shot_targets TO authenticated'],
 ['function grant','GRANT EXECUTE ON FUNCTION account_erasure_private.shot_bind_request(uuid) TO service_role'],
 ['RLS disabled','ALTER TABLE account_erasure_private.shot_domains DISABLE ROW LEVEL SECURITY'],
 ['new policy',"CREATE POLICY bad_read ON account_erasure_private.shot_domains FOR SELECT TO authenticated USING(true)"],
 ['changed column','ALTER TABLE account_erasure_private.shot_targets ADD COLUMN unreviewed text'],
])test('structural drift fails closed: '+label,tx(async()=>{
 await h.approve();const before=await h.value('SELECT account_erasure_private.shot_fingerprint() v');await h.pg.exec(drift);
 assert.notEqual(await h.value('SELECT account_erasure_private.shot_fingerprint() v'),before);assert.equal(await h.value('SELECT account_erasure_private.active_ready() v'),false);assert.deepEqual(await h.account('worker_fixture','claim'),{disabled:true});
}));
test('inventory retains the Shots sentinel until all work is done, even if no author row remains',tx(async()=>{
 await h.approve();const shot=await h.seedShot('actor'),w=h.workers();const c=await claim();await w.shots.runShotsCleanup();
 assert.equal(await count('shots_private.shots','id=$1',[shot.id]),0);
 const inventory=await h.value('SELECT account_erasure_private.inventory($1) v',['actor']);assert.ok(inventory.some(x=>x.table==='account_erasure_pending'));
 // Actual final entry points cannot acknowledge an identity while repair remains.
 for(const action of ['prepare','cleanup','identity_prepare','identity_deleted'])await deny(()=>h.account('worker_fixture',action,c.id,{token:c.token,email:'synthetic@example.test',locale:'de'}));
}));
test('new restore configuration requires freshly derived pins; original operator rejects the previous database binding',tx(async()=>{
 assert.notEqual(newPins.database,oldPins.database);
 const cfg=p=>({projectRef:'a'.repeat(20),supabaseURL:'https://'+'a'.repeat(20)+'.supabase.co',managementToken:'SYNTHETIC',serviceKey:'SYNTHETIC',ledgerID:'11111111-1111-4111-8111-111111111111',expectedFingerprints:p});
 const calls=[],json=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers});
 const fetcher=async(url,init)=>{calls.push({url,method:init.method});
  if(url.includes('cinegenius.co/'))return json({code:'restore_maintenance'},503,{'x-cinegenius-restore-maintenance':'v1','cache-control':'no-store'});
  if(url.endsWith('/postgrest'))return json({db_schema:'cg_restore_closed'});
  if(url.includes('/rest/v1/'))return json({code:'PGRST106'},406);
  assert.ok(JSON.parse(init.body).query.includes("jsonb_build_object('database'"));return json([{v:{...await pins(),closed:true}}],201);
 };
 await assert.rejects(createRestoreOperatorIO(cfg(oldPins),fetcher).assertMaintenance(),/restore_operator_unverified/);
 await createRestoreOperatorIO(cfg(newPins),fetcher).assertMaintenance();assert.equal(calls.length,10);assert.ok(calls.every(x=>!['DELETE','PUT','PATCH'].includes(x.method)));
}));

test('actual central/Team workers remove departed member bytes, preserve foreign versions and still report unrelated inventory' ,tx(async()=>{
 await h.approve();const team=(await h.teams('actor','create_team',{name:'SYNTHETIC mixed team'})).teamId;
 const change=async(actor,action,p)=>{const t=(await h.teams(actor,'list')).teams.find(t=>t.id===team);return h.teams(actor,action,{teamId:team,revision:t.revision,...p});};
 await change('actor','invite',{userId:'peer'});await change('peer','accept',{});
 const folder=(await h.files('peer','list',{teamId:team})).folders.find(f=>f.systemKey==='plans');
 async function add(actor,previous=null){const listing=await h.files(actor,'list',{teamId:team}),hash=(actor==='peer'?'b':'c').repeat(64);
  const r=await h.files(actor,'reserve',{teamId:team,teamRevision:listing.teamRevision,folderId:folder.id,folderRevision:folder.revision,fileId:previous?.id??null,fileRevision:previous?.revision??0,name:'SYNTHETIC.pdf',mime:'application/pdf',size:32,sha256:hash});
  const u=await h.files(actor,'inspect_upload',{teamId:team,uploadId:r.uploadId});await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('workspace-team-files',$1)",[u.path]);
  return h.files(actor,'commit_upload',{teamId:team,uploadId:u.uploadId,verifiedSha256:hash,verifiedSize:32,verifiedMime:'application/pdf',bucket:'workspace-team-files',path:u.path});
 }
 const a=await add('peer'),b=await add('actor',a.file),foreign=await h.rows("SELECT * FROM workspace_team_file_versions WHERE uploaded_by='actor'");
 // Only local provider time is advanced, with the exact trigger restored before work.
 await h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');
 await h.pg.exec("UPDATE workspace_team_file_uploads SET storage_until=clock_timestamp()-interval '3 hours' WHERE owner_user_id='peer'");
 await h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');
 const w=h.workers();w.addIdentity('peer');const request=await h.request('peer'),results=[];
 for(let i=0;i<12;i++){const r=await w.account.runAccountErasure(request.id);results.push(r.status);if(r.status!=='pending')break;}
 assert.equal(results.at(-1),'needs_review',JSON.stringify({results,calls:w.calls}));assert.deepEqual(w.identities,[]);assert.equal(await h.value('SELECT account_erasure_private.team_done($1) v',[request.id]),true);assert.ok(w.removed.some(x=>x.bucket==='workspace-team-files'));
 assert.ok((await h.value('SELECT account_erasure_private.inventory($1) v',['peer'])).length>0,'remaining chat attribution is separately owned erasure work');
 assert.deepEqual(await h.rows("SELECT * FROM workspace_team_file_versions WHERE uploaded_by='actor'"),foreign);
 assert.equal((await h.files('actor','list',{teamId:team})).files[0].versionId,b.committedVersionId);
 assert.equal(await count('workspace_team_file_uploads',"owner_user_id='peer'"),0);
}));
test('remaining personal relationships are still inventory blockers; bridge never skips the broader erasure work',tx(async()=>{
 await h.approve();await h.pg.exec("INSERT INTO friendships(sender_id,receiver_id,status) VALUES('actor','peer','accepted')");
 const w=h.workers();w.addIdentity('actor');const request=await h.request('actor');let r;
 for(let i=0;i<8;i++){r=await w.account.runAccountErasure(request.id);if(r.status!=='pending')break;}
 assert.equal(r.status,'needs_review',JSON.stringify(w.calls));assert.deepEqual(w.identities,[]);
 const inventory=await h.value('SELECT account_erasure_private.inventory($1) v',['actor']);assert.ok(inventory.some(x=>x.table==='friendships'));
 assert.equal(await count('friendships',"sender_id='actor' AND receiver_id='peer'"),1);
}));
test('waiting requests cannot acknowledge either notice while unassignable Shots repair remains, even with a synthetic closure policy',tx(async()=>{
 await h.approve();const w=h.workers();w.addIdentity('actor');const request=await h.request('actor');let r;
 for(let i=0;i<8;i++){r=await w.account.runAccountErasure(request.id);if(r.status!=='pending')break;}assert.equal(r.status,'waiting');
 await h.enableFixturePolicy();const id='b0000000-0000-4000-8000-000000000001';
 await h.pg.query("INSERT INTO shots_private.closed_requests(request_scope,shot_id,status) VALUES($1,$2,'deleted')",['e'.repeat(64),id]);
 await h.pg.query("INSERT INTO shots_private.purge_rechecks(shot_id,paths,due_at) VALUES($1,$2,clock_timestamp())",[id,JSON.stringify([id+'/full.webp',id+'/thumbnail.webp'])]);
 const c=await h.account('worker_fixture','claim',request.id);assert.equal(c.state,'waiting');
 for(const [action,kind]of [['notice','active'],['notice_sent','active'],['notice_sent','complete']])await deny(()=>h.account('worker_fixture',action,c.id,{token:c.token,kind}));
 assert.equal(await h.value('SELECT completed_at IS NULL AND active_notice_at IS NULL v FROM account_erasure_private.requests WHERE id=$1',[request.id]),true);assert.deepEqual(w.notices,[]);
}));

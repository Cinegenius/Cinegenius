import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
import {createWorkspaceBrowserClient} from './workspace-browser-client.ts';
// Synthetic provider bytes and accounts only; real client, routes, RestoreFence and SQL.
let f;before(async()=>{f=await createWorkspaceBrowserFixture();});after(async()=>f?.close());
const source=()=>new Uint8Array(readFileSync(new URL('./fixtures/team-documents/floor-simple.cgplan',import.meta.url)));
function client(actor='user_Alpha'){
 f.state.actor=actor;return createWorkspaceBrowserClient({accountId:actor,origin:f.origin,storageOrigin:f.storageOrigin,fetch:f.fetch,signal:new AbortController().signal,assertCurrent(){assert.equal(f.state.actor,actor);}});
}
async function setup(c,withFile=true){const p=await c.createProject({scope:'mine',title:'SYNTHETIC private project'}),l=await c.listFiles(p);return{p,opened:withFile?await c.create(p,l.folders.find(v=>v.tool==='plans'),source()):null};}
const count=()=>f.h.value('SELECT count(*)::int v FROM workspace_team_file_purge_private.requests');
async function drain(id){
 const worker=(action,token=null,p={})=>f.h.value('SELECT workspace_team_file_purge_worker($1,$2,$3,$4::jsonb) v',[action,id,token,JSON.stringify(p)]);
 const claim=await worker('claim');assert.equal(claim.state,'claimed');
 for(let i=0;i<12;i++){
  const next=await worker('next',claim.token,{limit:2});
  if(next.state==='ready'){const result=await worker('finish',claim.token);if(result.state==='waiting')continue;return result;}
  assert.equal(next.state,'targets',JSON.stringify(next));
  for(const t of next.targets){f.objects.delete(t.bucket+'/'+t.path);await f.h.pg.query('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=$2',[t.bucket,t.path]);assert.equal((await worker('confirm',claim.token,{targetId:t.id,bucket:t.bucket,path:t.path})).confirmed,true);}
 }
 throw Error('Synthetic worker did not converge');
}
test('file preview is non-destructive; explicit confirmation uses RestoreFence and reports pending until worker completion',async()=>{
 const c=client(),{p,opened}=await setup(c),before=await count(),intents=f.restoreIntents.length;
 assert.equal(opened.file.canDelete,true);const preview=await c.previewDelete(p,opened.file);
 assert.equal(preview.kind,'file');assert.equal(preview.name,opened.file.title);assert.equal(preview.files,1);assert.ok(preview.versions>=1);assert.ok(preview.bytes>0);assert.equal(await count(),before);assert.equal(f.restoreIntents.length,intents);
 const accepted=await c.confirmDelete(preview);assert.equal(accepted.state,'pending');assert.ok(f.restoreIntents.length>intents);assert.equal(await count(),before+1);
 const recovery={confirmation:preview.confirmation,purgeId:accepted.id};assert.equal((await c.deleteStatus(recovery)).state,'pending');assert.deepEqual((await c.listFiles(p)).files,[]);
 const native=await f.h.value("SELECT workspace_team_file_working_v1($1,$2,'list',$3::jsonb) v",['user_Alpha','a'.repeat(64),JSON.stringify({teamId:preview.confirmation.teamId})]);assert.deepEqual(native.files,[]);
 // Synthetic provider-clock advancement only; the actual unchanged guard is restored
 // before invoking the real worker. No production deadline is shortened.
 await f.h.pg.exec('BEGIN');try{
  await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');
  await f.h.pg.query("UPDATE workspace_team_file_uploads SET storage_until=clock_timestamp()-interval '3 hours' WHERE team_id=$1",[preview.confirmation.teamId]);
  await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');
  await f.h.pg.query("UPDATE workspace_team_file_purge_private.targets SET ticket_until=clock_timestamp()-interval '3 hours' WHERE request_id=$1",[accepted.id]);
  assert.equal((await drain(accepted.id)).state,'completed');assert.equal((await c.deleteStatus(recovery)).state,'completed');
  assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_files WHERE id=$1',[opened.file.id]),0);
 }finally{await f.h.pg.exec('ROLLBACK');}c.dispose();
});
test('private project deletion frees its mapping only after actual completion; other projects survive',async()=>{
 const c=client(),{p}=await setup(c,false),{p:keep}=await setup(c,false),preview=await c.previewDelete(p);
 assert.equal(preview.kind,'project');assert.equal(preview.name,p.title);assert.equal(preview.confirmation.action,'purge_team');
 const accepted=await c.confirmDelete(preview);assert.equal(accepted.state,'pending');
 assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[p.id]),1);
 assert.equal((await drain(accepted.id)).state,'completed');assert.equal((await c.deleteStatus({confirmation:preview.confirmation,purgeId:accepted.id})).state,'completed');
 assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[p.id]),0);assert.ok((await c.listProjects('mine')).some(v=>v.id===keep.id));c.dispose();
});
test('shared project deletion cannot purge the Team; non-owner member cannot delete another author file',async()=>{
 const a=client(),team=(await f.h.teams('user_Alpha','create_team',{name:'SYNTHETIC real Team'})).teamId;
 await f.h.pg.query("INSERT INTO workspace_team_members VALUES($1,'user_Beta','member','active','user_Alpha',clock_timestamp(),NULL)",[team]);
 const p=await a.createProject({scope:'team',teamId:team,title:'SYNTHETIC shared group'}),l=await a.listFiles(p),one=await a.create(p,l.folders.find(v=>v.tool==='plans'),source()),before=await count();
 await assert.rejects(()=>a.previewDelete(p),e=>e.status===403);
 const b=client('user_Beta'),peer=(await b.listFiles(p)).files[0];assert.equal(peer.canDelete,false);await assert.rejects(()=>b.previewDelete(p,peer),e=>e.status===403);assert.equal(await count(),before);
 f.state.actor='user_Alpha';assert.equal((await a.previewDelete(p,one.file)).kind,'file');a.dispose();b.dispose();
});
test('stale version and copied or disposed preview cannot authorize deletion',async()=>{
 const c=client(),{p,opened}=await setup(c),preview=await c.previewDelete(p,opened.file),before=await count();
 await assert.rejects(()=>c.confirmDelete(structuredClone(preview)),e=>e.status===409);
 const doc=JSON.parse(new TextDecoder().decode(source()));doc.document.name='SYNTHETIC newer version';await c.save(opened.receipt,new TextEncoder().encode(JSON.stringify(doc)));
 await assert.rejects(()=>c.confirmDelete(preview),e=>e.status===409);assert.equal(await count(),before);c.dispose();await assert.rejects(()=>c.confirmDelete(preview),e=>e.status===401);
});
test('external restore ledger failure leaves deletion unaccepted and allows a deliberate retry',async()=>{
 const c=client(),{p}=await setup(c,false),preview=await c.previewDelete(p),before=await count();f.state.failRestore=true;
 try{await assert.rejects(()=>c.confirmDelete(preview),e=>e.status===503);assert.equal(await count(),before);assert.ok((await c.listProjects('mine')).some(v=>v.id===p.id));}
 finally{f.state.failRestore=false;}
 assert.equal((await c.confirmDelete(preview)).state,'pending');c.dispose();
});
test('lost acceptance response is recovered read-only after reload/new session; another account is rejected',async()=>{
 const c=client(),{p}=await setup(c,false),preview=await c.previewDelete(p),recovery={confirmation:preview.confirmation,purgeId:null};f.state.losePurgeReply=true;
 await assert.rejects(()=>c.confirmDelete(preview));c.dispose();const before=await count(),start=f.calls.length,old=f.state.session;f.state.session='SYNTHETIC new authenticated session';
 try{
  const reloaded=client(),status=await reloaded.deleteStatus(recovery);assert.equal(status.state,'pending');assert.equal(await count(),before);
  assert.equal(f.calls.slice(start).filter(v=>v.http==='POST').length,0);reloaded.dispose();
  const foreign=client('user_Beta');await assert.rejects(()=>foreign.deleteStatus(recovery));foreign.dispose();
 }finally{f.state.session=old;}
});

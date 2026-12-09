import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
import {createWorkspaceBrowserClient,WorkspaceBrowserError} from './workspace-browser-client.ts';
import {workspaceReadManifest,workspaceCheckSource,workspaceMakeManifest,workspaceSHA256} from './workspace-browser-document.ts';
let f;before(async()=>{f=await createWorkspaceBrowserFixture();});after(async()=>f?.close());
const source=()=>new Uint8Array(readFileSync(new URL('./fixtures/team-documents/floor-simple.cgplan',import.meta.url)));
function client(actor='user_Alpha'){const abort=new AbortController();f.state.actor=actor;const c=createWorkspaceBrowserClient({accountId:actor,origin:f.origin,storageOrigin:f.storageOrigin,fetch:f.fetch,signal:abort.signal,assertCurrent(){assert.equal(f.state.actor,actor);}});return{c,abort};}
async function setup(c){const p=await c.createProject({scope:'mine',title:'SYNTHETIC portable'}),l=await c.listFiles(p);return{p,folder:l.folders.find(f=>f.tool==='plans')};}
test('actual browser facade -> HTTP routes -> SQL -> provider: create, reopen, edit, CAS and byte preservation',async()=>{
 const {c}=client();await c.access();const {p,folder}=await setup(c),original=source(),opened=await c.create(p,folder,original);
 assert.deepEqual(opened.bytes,original);assert.equal(opened.file.revision,1);const listing=await c.listFiles(p);assert.equal(listing.files.length,1);
 const reopened=await c.open(p,listing.files[0]);assert.deepEqual(reopened.bytes,original);await c.assertReceiptCurrent(reopened.receipt);
 const edit=JSON.parse(new TextDecoder().decode(original));edit.document.name='SYNTHETIC edited';const bytes=new TextEncoder().encode(JSON.stringify(edit)),saved=await c.save(reopened.receipt,bytes);
 assert.equal(saved.file.revision,2);assert.deepEqual((await c.open(p,saved.file)).bytes,bytes);await assert.rejects(()=>c.save(opened.receipt,original),e=>e.status===409);
 assert.equal((await c.listFiles(p)).files.length,1);c.dispose();
});
test('lost signed-upload acknowledgement resumes same immutable bytes with no duplicate file',async()=>{
 const {c}=client(),{p,folder}=await setup(c);f.state.loseProviderReply=true;const opened=await c.create(p,folder,source());assert.equal(opened.file.revision,1);assert.equal((await c.listFiles(p)).files.length,1);c.dispose();
});
test('lost final commit response can retry exact new document and edit intent without duplicates',async()=>{
 const {c}=client(),{p,folder}=await setup(c),original=source();f.state.loseCommitReply=true;await assert.rejects(()=>c.create(p,folder,original));const one=await c.create(p,folder,original);assert.equal(one.file.revision,1);
 const edit=JSON.parse(new TextDecoder().decode(original));edit.document.name='SYNTHETIC lost edit';const bytes=new TextEncoder().encode(JSON.stringify(edit));f.state.loseCommitReply=true;await assert.rejects(()=>c.save(one.receipt,bytes));const saved=await c.save(one.receipt,bytes);assert.equal(saved.file.revision,2);assert.equal((await c.listFiles(p)).files.length,1);c.dispose();
});
test('original/manifest identity, title, content hash and deterministic source asset are jointly required',async()=>{
 const bytes=source(),m=(await workspaceMakeManifest(bytes)).manifest;await workspaceCheckSource(workspaceReadManifest(new TextEncoder().encode(JSON.stringify(m))),bytes);
 for(const mutate of [v=>v.sourceID='11111111-1111-4111-8111-111111111111',v=>v.title='wrong',v=>v.assets[0].sha256='0'.repeat(64),v=>v.assets[0].size++,v=>v.assets[0].id='11111111-1111-4111-8111-111111111111']){const copy=structuredClone(m);mutate(copy);await assert.rejects(()=>workspaceCheckSource(copy,bytes));}
});
test('account switch and disposal reject opaque receipts, another account cannot read private projects',async()=>{
 const first=client(),{p,folder}=await setup(first.c),opened=await first.c.create(p,folder,source());first.c.dispose();await assert.rejects(()=>first.c.save(opened.receipt,source()),e=>e.status===401);
 const other=client('user_Beta');assert.deepEqual(await other.c.listProjects('mine'),[]);await assert.rejects(()=>other.c.listFiles(p),e=>e.status===404);await assert.rejects(()=>other.c.save(opened.receipt,source()),e=>e.status===401);other.c.dispose();
});
test('large originals use only signed direct upload and streamed verified download, preserving all bytes',async()=>{
 const {c}=client(),{p,folder}=await setup(c),v=JSON.parse(new TextDecoder().decode(source()));v.document.plan.source='sensor';v.document.capturedRoomData=Buffer.from(JSON.stringify({syntheticOnly:'x'.repeat(4*1024*1024)})).toString('base64');
 const bytes=new TextEncoder().encode(JSON.stringify(v));assert.ok(bytes.length>4.5*1024*1024);const start=f.calls.length,opened=await c.create(p,folder,bytes),reopened=await c.open(p,opened.file);assert.deepEqual(reopened.bytes,bytes);
 assert.equal(f.calls.slice(start).some(v=>v.path==='/api/work/browser/validate'),false);c.dispose();
});
test('existing Team root exposes legacy files without project links; two readers cannot overwrite each other',async()=>{
 const first=client(),team=(await f.h.teams('user_Alpha','create_team',{name:'SYNTHETIC native Team'})).teamId;
 await f.h.pg.query("INSERT INTO workspace_team_members VALUES($1,'user_Beta','member','active','user_Alpha',clock_timestamp(),NULL)",[team]);
 const root=(await first.c.listProjects('team')).find(p=>p.id===team),l=await first.c.listFiles(root),folder=l.folders.find(v=>v.tool==='plans'),opened=await first.c.create(root,folder,source());
 assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_links WHERE file_id=$1',[opened.file.id]),0);
 const second=client('user_Beta'),peerRoot=(await second.c.listProjects('team')).find(p=>p.id===team),peerFile=(await second.c.listFiles(peerRoot)).files[0],peerOpen=await second.c.open(peerRoot,peerFile);
 f.state.actor='user_Alpha';const edit=JSON.parse(new TextDecoder().decode(source()));edit.document.name='SYNTHETIC concurrent first';await first.c.save(opened.receipt,new TextEncoder().encode(JSON.stringify(edit)));
 f.state.actor='user_Beta';await assert.rejects(()=>second.c.save(peerOpen.receipt,source()),e=>e.status===409);await assert.rejects(()=>second.c.assertReceiptCurrent(peerOpen.receipt),e=>e.status===409);
 await f.h.pg.query("UPDATE workspace_team_members SET status='removed' WHERE team_id=$1 AND user_id='user_Beta'",[team]);await assert.rejects(()=>second.c.assertReceiptCurrent(peerOpen.receipt),e=>e.status===404);await assert.rejects(()=>second.c.open(peerRoot,peerFile),e=>e.status===404);first.c.dispose();second.c.dispose();
});
test('same original may be explicitly imported into two shared projects without moving or overwriting either',async()=>{
 const {c}=client(),team=(await f.h.teams('user_Alpha','create_team',{name:'SYNTHETIC groups'})).teamId;
 const a=await c.createProject({scope:'team',teamId:team,title:'SYNTHETIC A'}),b=await c.createProject({scope:'team',teamId:team,title:'SYNTHETIC B'}),folder=(await c.listFiles(a)).folders.find(f=>f.tool==='plans');
 const x=await c.create(a,folder,source()),y=await c.create(b,folder,source());assert.notEqual(x.file.id,y.file.id);assert.deepEqual((await c.listFiles(a)).files.map(f=>f.id),[x.file.id]);assert.deepEqual((await c.listFiles(b)).files.map(f=>f.id),[y.file.id]);c.dispose();
});
test('malformed/unsupported originals cannot publish a partial project file',async()=>{
 const {c}=client(),{p,folder}=await setup(c),bad=JSON.parse(new TextDecoder().decode(source()));bad.document.ownerID='user_Beta';
 await assert.rejects(()=>c.create(p,folder,new TextEncoder().encode(JSON.stringify(bad))),e=>e.status===400);assert.deepEqual((await c.listFiles(p)).files,[]);c.dispose();
});
test('native complex floor and multicamera shot archives retain every template, camera, light and base byte',async()=>{
 const {c}=client(),p=await c.createProject({scope:'mine',title:'SYNTHETIC native originals'}),l=await c.listFiles(p);
 for(const [name,tool] of [['floor-complex.cgplan','plans'],['shotmaker-multicamera.cgshot','shotmaker']]){const bytes=new Uint8Array(readFileSync(new URL('./fixtures/team-documents/'+name,import.meta.url))),opened=await c.create(p,l.folders.find(f=>f.tool===tool),bytes),again=await c.open(p,opened.file);assert.deepEqual(again.bytes,bytes);}
 c.dispose();
});
test('private uploaded originals go through the actual account byte-cleanup worker before private metadata/identity deletion',async()=>{
 const {c}=client('user_Gamma'),{p,folder}=await setup(c),opened=await c.create(p,folder,source());c.dispose();await f.h.pg.exec('BEGIN');try{
 // SYNTHETIC provider-clock advancement only. Restore the unchanged receipt guard
 // before invoking any actual worker; production token deadlines are never shortened.
 await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');
 await f.h.pg.exec("UPDATE workspace_team_file_uploads SET storage_until=clock_timestamp()-interval '3 hours' WHERE owner_user_id='user_Gamma'");
 await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');
 await f.h.approve();const w=f.h.workers();w.addIdentity('user_Gamma');const request=await f.h.request('user_Gamma');let result;
 for(let i=0;i<12;i++){result=await w.account.runAccountErasure(request.id);if(result.status!=='pending')break;}
 assert.equal(result.status,'waiting',JSON.stringify(w.calls));assert.deepEqual(w.identities,['user_Gamma']);assert.ok(w.removed.some(v=>v.bucket==='workspace-team-files'));
 assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_files WHERE id=$1',[opened.file.id]),0);assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[p.id]),0);
 }finally{await f.h.pg.exec('ROLLBACK');}
});

test('reload after a lost reservation or final acknowledgement resolves the existing server journal',async()=>{
 for(const failure of ['loseBeginReply','loseCommitReply']){
  const first=client(),{p,folder}=await setup(first.c);f.state[failure]=true;await assert.rejects(()=>first.c.create(p,folder,source()));first.c.dispose();
  const second=client(),opened=await second.c.create(p,folder,source());assert.equal(opened.file.revision,1);assert.equal((await second.c.listFiles(p)).files.length,1);
  assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_links WHERE project_id=$1',[p.id]),1);second.c.dispose();
 }
});
test('reload under a new session needs explicit resume; another account can never take the pending intent',async()=>{
 const first=client(),{p,folder}=await setup(first.c);f.state.loseBeginReply=true;await assert.rejects(()=>first.c.create(p,folder,source()));first.c.dispose();
 const old=f.state.session;f.state.session='SYNTHETIC freshly authenticated';
 try{
  const second=client();await assert.rejects(()=>second.c.create(p,folder,source()),e=>e.code==='resumeRequired');assert.deepEqual((await second.c.listFiles(p)).files,[]);
  const foreign=client('user_Beta');await assert.rejects(()=>foreign.c.create(p,folder,source()),e=>e.status===404);foreign.c.dispose();f.state.actor='user_Alpha';
  const done=await second.c.create(p,folder,source(),{resume:true});assert.equal(done.file.revision,1);assert.equal((await second.c.listFiles(p)).files.length,1);second.c.dispose();
 }finally{f.state.session=old;}
});

test('actual manifest commit rejects a source-title mismatch despite matching reserved hashes',async()=>{
 const {c}=client(),{p,folder}=await setup(c),bytes=source(),made=await workspaceMakeManifest(bytes),m=structuredClone(made.manifest);m.title='SYNTHETIC forged relation';const manifest=new TextEncoder().encode(JSON.stringify(m));
 const endpoint=f.origin+'/api/work/browser/projects/'+p.id+'/working';
 const send=async(action,payload)=>{const r=await f.fetch(endpoint,{method:'POST',headers:{'X-Team-Account':'user_Alpha','Content-Type':'application/json'},body:JSON.stringify({version:1,accountId:'user_Alpha',action,p:payload})});return{status:r.status,value:await r.json()};};
 const l=await (await f.fetch(endpoint,{headers:{'X-Team-Account':'user_Alpha'}})).json();
 const begin=await send('begin',{teamId:l.listing.teamId,teamRevision:l.listing.teamRevision,folderId:folder.id,folderRevision:folder.revision,fileId:null,fileRevision:0,versionId:null,key:crypto.randomUUID(),name:'Synthetic-relation.cgwork',tool:'plans',size:manifest.length,sha256:await workspaceSHA256(manifest),assets:m.assets});assert.equal(begin.status,200);
 for(const [id,data]of [[m.assets[0].id.toLowerCase(),bytes],[null,manifest]]){
  const args={bundleId:begin.value.bundleId,assetId:id},ticket=await send('ticket',args);assert.equal(ticket.status,200);const t=ticket.value;
  const uploaded=await f.fetch(t.upload.signedUrl,{method:'PUT',headers:{'Content-Type':t.mime,'x-upsert':'false'},body:data});assert.equal(uploaded.status,200);
  const committed=await send('commit',args);assert.equal(committed.status,id?200:400);
 }
 assert.deepEqual((await c.listFiles(p)).files,[]);c.dispose();
});

test('expired pending transfer in the same session needs and accepts explicit resume',async()=>{
 const first=client(),{p,folder}=await setup(first.c);f.state.loseBeginReply=true;await assert.rejects(()=>first.c.create(p,folder,source()));first.c.dispose();
 // Local clock fixture: no provider token was issued before this lost begin reply.
 await f.h.pg.query("UPDATE workspace_team_file_working_uploads SET commit_until=clock_timestamp()-interval '1 minute' WHERE file_id IN(SELECT file_id FROM workspace_team_browser_links WHERE project_id=$1)",[p.id]);
 const second=client();await assert.rejects(()=>second.c.create(p,folder,source()),e=>e.code==='resumeRequired');const done=await second.c.create(p,folder,source(),{resume:true});assert.equal(done.file.revision,1);assert.equal((await second.c.listFiles(p)).files.length,1);second.c.dispose();
});
test('identical import explicitly reports opening the current existing version, including after edits',async()=>{
 const {c}=client(),{p,folder}=await setup(c),original=source(),one=await c.create(p,folder,original);assert.equal(one.reused,undefined);
 const two=await c.create(p,folder,original);assert.equal(two.reused,true);assert.equal(two.file.id,one.file.id);
 const v=JSON.parse(new TextDecoder().decode(original));v.document.name='SYNTHETIC current modified version';const modified=new TextEncoder().encode(JSON.stringify(v));await c.save(two.receipt,modified);
 const three=await c.create(p,folder,original);assert.equal(three.reused,true);assert.equal(three.file.id,one.file.id);assert.equal(three.file.revision,2);assert.deepEqual(three.bytes,modified);assert.equal((await c.listFiles(p)).files.length,1);c.dispose();
});

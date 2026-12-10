import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
let f,serial=0;const owner='user_Alpha',peer='user_Beta',session='a'.repeat(64);
before(async()=>{f=await createWorkspaceBrowserFixture({library:true});await f.h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC owner'),($2,'SYNTHETIC peer')",[owner,peer]);});after(async()=>f?.close());
function client(actor=owner){f.state.actor=actor;const controller=new AbortController(),o={accountId:actor,signal:controller.signal,assertCurrent(){assert.equal(f.state.actor,actor)},origin:f.origin,storageOrigin:f.storageOrigin,fetch:f.fetch};return{controller,native:f.load('lib/workspace-browser-client.ts').createWorkspaceBrowserClient(o),library:f.load('lib/workspace-browser-library-client.ts').createWorkspaceBrowserLibraryClient(o)};}
const rpc=(actor,action,p)=>f.h.value('SELECT workspace_team_file_browser_collaboration_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify(p)]);
async function setup(){const c=client(),p=await c.native.createProject({scope:'project',title:'SYNTHETIC project '+(++serial)}),folder=await c.library.createFolder(p,{parentId:null,name:'SYNTHETIC Material'});return{c,p,folder};}
const fresh=async p=>(await rpc(owner,'project',{projectId:p.id})).project;
async function member(p,action,fields={},actor=owner){return rpc(actor,action,{projectId:p.id,revision:p.revision,key:randomUUID(),...fields});}
async function join(p,role='editor'){let v=await fresh(p);v=(await member(v,'invite',{userId:peer,role,targetAllowed:true})).project;return(await member(v,'accept',{},peer)).project;}
const board=()=>f.load('lib/browser-workspace-moodboard.ts').createWorkspaceMoodboard('SYNTHETIC shared board');
const imageFile=async()=>new File([await sharp({create:{width:4,height:4,channels:3,background:'#bbcc55'}}).png().toBuffer()],'SYNTHETIC.png',{type:'image/png'});

test('manager creates actual board, editor reads/edits with CAS, original stale writer is rejected',async()=>{
 const{c,p,folder}=await setup(),made=await c.library.createMoodboard(p,folder,board());const shared=await join(p),editor=client(peer),opened=await editor.library.openMoodboard(shared,made.file),saved=await editor.library.saveMoodboard(opened.receipt,{...opened.document,title:'SYNTHETIC editor changed'});
 assert.equal(saved.file.revision,2);editor.controller.abort();f.state.actor=owner;await assert.rejects(()=>c.library.saveMoodboard(made.receipt,made.document),e=>e.status===409);assert.equal((await c.library.list(p)).files[0].title,'SYNTHETIC editor changed');c.controller.abort();
});
test('viewer receives current read-only file capabilities and cannot use earlier writer receipt after downgrade',async()=>{
 const{c,p,folder}=await setup(),made=await c.library.createMoodboard(p,folder,board()),shared=await join(p),editor=client(peer),opened=await editor.library.openMoodboard(shared,made.file);
 await member(await fresh(p),'set_role',{userId:peer,role:'viewer'});const list=await editor.library.list(shared);assert.equal(list.project.canEdit,false);assert.equal(list.files[0].canEdit,false);assert.equal(list.files[0].canDelete,false);
 await assert.rejects(()=>editor.library.saveMoodboard(opened.receipt,{...opened.document,title:'Denied'}),e=>e.status===403);assert.equal((await editor.library.openMoodboard(shared,made.file)).document.title,made.document.title);editor.controller.abort();c.controller.abort();
});
test('delayed image read after revocation returns no bytes and no public fallback',async()=>{
 const{c,p,folder}=await setup(),image=await c.library.uploadImage(p,folder,await imageFile()),shared=await join(p,'viewer'),viewer=client(peer);
 f.state.afterDownload=async()=>{await member(await fresh(p),'remove',{userId:peer});};
 const r=await f.fetch(new URL(viewer.library.imageSource(shared,image.id),f.origin));assert.equal(r.status,404);assert.match(r.headers.get('cache-control'),/no-store/);assert.match(r.headers.get('content-type'),/json/);assert.ok((await r.arrayBuffer()).byteLength<1000);viewer.controller.abort();c.controller.abort();
});
test('a file UUID from another actual project never becomes readable by shared membership',async()=>{
 const a=await setup(),saved=await a.c.library.uploadFile(a.p,a.folder,new File(['%PDF-1.7\nSYNTHETIC private'],'other.pdf',{type:'application/pdf'})),b=await setup(),shared=await join(b.p),peerClient=client(peer);
 await assert.rejects(()=>peerClient.library.downloadFile(shared,saved),e=>e.status===404);peerClient.controller.abort();a.c.controller.abort();b.c.controller.abort();
});
test('revoked writer cannot finish an already issued upload or expose source bytes',async()=>{
 const{c,p,folder}=await setup(),shared=await join(p),editor=client(peer),file=new File(['%PDF-1.7\nSYNTHETIC staged'],'staged.pdf',{type:'application/pdf'});
 f.state.failBeforeCommitReply=true;await assert.rejects(()=>editor.library.uploadFile(shared,folder,file),e=>e.status===503);
 assert.ok(await f.h.value('SELECT count(*)::int v FROM workspace_team_file_uploads WHERE owner_user_id=$1',[peer]));await member(await fresh(p),'remove',{userId:peer});
 await assert.rejects(()=>editor.library.uploadFile(shared,folder,file,{resume:true}),e=>e.status===404);editor.controller.abort();f.state.actor=owner;assert.equal((await c.library.list(p)).files.length,0);c.controller.abort();
});

async function drain(id){const worker=(action,token=null,p={})=>f.h.value('SELECT workspace_team_file_purge_worker($1,$2,$3,$4::jsonb) v',[action,id,token,JSON.stringify(p)]),claim=await worker('claim');assert.equal(claim.state,'claimed');for(let i=0;i<40;i++){const next=await worker('next',claim.token,{limit:5});if(next.state==='ready'){const result=await worker('finish',claim.token);if(result.state==='waiting')continue;return result;}assert.equal(next.state,'targets',JSON.stringify(next));for(const t of next.targets){f.objects.delete(t.bucket+'/'+t.path);await f.h.pg.query('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=$2',[t.bucket,t.path]);assert.equal((await worker('confirm',claim.token,{targetId:t.id,bucket:t.bucket,path:t.path})).confirmed,true);}}throw Error('SYNTHETIC worker limit');}
async function advance(team,purge){await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');await f.h.pg.query("UPDATE workspace_team_file_uploads SET storage_until=clock_timestamp()-interval '3 hours' WHERE team_id=$1",[team]);await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');if(purge)await f.h.pg.query("UPDATE workspace_team_file_purge_private.targets SET ticket_until=clock_timestamp()-interval '3 hours' WHERE request_id=$1",[purge]);}
test('manager project purge uses actual restore fence and worker, preserves canonical referenced profile',async()=>{
 const{c,p,folder}=await setup(),image=await c.library.uploadImage(p,folder,await imageFile()),doc=board();doc.cards.push({id:randomUUID(),kind:'image',span:1,assetId:image.id,alt:'SYNTHETIC',caption:''});await c.library.createMoodboard(p,folder,doc);await join(p);
 await f.h.value('SELECT workspace_team_file_browser_collaboration_references($1,$2,$3,$4,$5::jsonb) v',[owner,session,p.id,'add',JSON.stringify({kind:'crew',sourceId:peer,role:'Camera',note:'SYNTHETIC private note',sourceAllowed:true,key:randomUUID()})]);
 f.state.actor=owner;const preview=await c.native.previewDelete(await fresh(p)),accepted=await c.native.confirmDelete(preview);assert.ok(f.restoreIntents.length);assert.equal((await f.fetch(new URL(c.library.imageSource(p,image.id),f.origin))).status,404);
 await f.h.pg.exec('BEGIN');try{await advance(preview.confirmation.teamId,accepted.id);assert.equal((await drain(accepted.id)).state,'completed');
  for(const table of ['workspace_team_browser_collaboration_projects','workspace_team_browser_collaboration_members','workspace_team_browser_collaboration_operations','workspace_team_browser_collaboration_references'])assert.equal(await f.h.value('SELECT count(*)::int v FROM '+table+' WHERE project_id=$1',[p.id]),0);
  assert.equal(await f.h.value('SELECT count(*)::int v FROM profiles WHERE user_id=$1',[peer]),1);assert.equal(await f.h.value('SELECT count(*)::int v FROM media_assets WHERE source_id=$1',[image.versionId]),0);
  assert.equal((await c.native.deleteStatus({confirmation:preview.confirmation,purgeId:accepted.id})).state,'completed');
 }finally{await f.h.pg.exec('ROLLBACK');}c.controller.abort();
});
test('actual leased account worker removes new project data when no accepted collaborator remains',async()=>{
 const actor='user_Gamma',c=client(actor),p=await c.native.createProject({scope:'project',title:'SYNTHETIC erasure'}),folder=await c.library.createFolder(p,{parentId:null,name:'SYNTHETIC'}),image=await c.library.uploadImage(p,folder,await imageFile()),saved=await c.library.createMoodboard(p,folder,board());c.controller.abort();
 await f.h.pg.exec('BEGIN');try{const team=await f.h.value('SELECT team_id::text v FROM workspace_team_browser_projects WHERE id=$1',[p.id]);await advance(team);await f.h.approve();const w=f.h.workers();w.addIdentity(actor);const request=await f.h.request(actor);let r;for(let i=0;i<15;i++){r=await w.account.runAccountErasure(request.id);if(r.status!=='pending')break;}assert.equal(r.status,'waiting',JSON.stringify({calls:w.calls,request:await f.h.rows('SELECT * FROM account_erasure_private.requests WHERE id=$1',[request.id]),inventory:await f.h.rows('SELECT * FROM workspace_team_members WHERE user_id=$1',[actor])}));assert.deepEqual(w.identities,[actor]);
 for(const t of ['workspace_team_browser_collaboration_projects','workspace_team_browser_collaboration_members','workspace_team_browser_collaboration_references','workspace_team_browser_collaboration_operations'])assert.equal(await f.h.value('SELECT count(*)::int v FROM '+t+' WHERE project_id=$1',[p.id]),0,t);
 assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_documents WHERE file_id=$1',[saved.file.id]),0);assert.equal(await f.h.value('SELECT count(*)::int v FROM media_assets WHERE source_id=$1',[image.versionId]),0);
 }finally{await f.h.pg.exec('ROLLBACK');}
});
test('shared account erasure keeps review boundary, other manager work and canonical roles intact',async()=>{
 const actor='user_Gamma',c=client(actor),p=await c.native.createProject({scope:'project',title:'SYNTHETIC shared erasure'});
 await f.h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC erasing member') ON CONFLICT DO NOTHING",[actor]);
 let v=(await rpc(actor,'project',{projectId:p.id})).project;v=(await member(v,'invite',{userId:peer,role:'manager',targetAllowed:true},actor)).project;
 const accepted=(await member(v,'accept',{},peer)).project,pc=client(peer),folder=await pc.library.createFolder(accepted,{parentId:null,name:'SYNTHETIC retained material'}),image=await pc.library.uploadImage(accepted,folder,await imageFile()),saved=await pc.library.createMoodboard(accepted,folder,board());pc.controller.abort();c.controller.abort();
 await f.h.pg.exec('BEGIN');try{for(const row of await f.h.rows('SELECT team_id FROM workspace_team_members WHERE user_id=$1',[actor]))await advance(row.team_id);await f.h.approve();const w=f.h.workers();w.addIdentity(actor);const request=await f.h.request(actor);let result;for(let i=0;i<15;i++){result=await w.account.runAccountErasure(request.id);if(result.status!=='pending')break;}assert.equal(result.status,'needs_review',JSON.stringify({calls:w.calls,request:await f.h.rows('SELECT * FROM account_erasure_private.requests WHERE id=$1',[request.id])}));assert.equal(await f.h.value('SELECT workspace_team_file_actor_blocked($1) v',[actor]),true);assert.equal(w.identities.length,0);
 assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_collaboration_members WHERE project_id=$1',[p.id]),2);assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_file_versions WHERE id=$1',[image.versionId]),1);
 const live=client(peer);assert.equal((await live.library.openMoodboard(accepted,saved.file)).document.title,saved.document.title);assert.equal((await rpc(peer,'project',{projectId:p.id})).project.role,'manager');live.controller.abort();
 }finally{await f.h.pg.exec('ROLLBACK');}
});

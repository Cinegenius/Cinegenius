/** SYNTHETIC accounts/content/provider bytes only. Actual routes, facade, media
 * writer and SQL on PGlite; never a signed-in production or device assertion. */
import test,{before,after,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
let f,serial=0;afterEach(t=>{if(!t.passed)t.diagnostic(JSON.stringify({sql:f?.sqlErrors.slice(-8),calls:f?.calls.slice(-12)}));});
before(async()=>{f=await createWorkspaceBrowserFixture({library:true});});after(async()=>f?.close());
function client(actor='user_Alpha'){
 f.state.actor=actor;const controller=new AbortController(),options={accountId:actor,assertCurrent(){if(f.state.actor!==actor)throw Error('SYNTHETIC switched account');},signal:controller.signal,origin:f.origin,storageOrigin:f.storageOrigin,fetch:f.fetch};
 return{native:f.load('lib/workspace-browser-client.ts').createWorkspaceBrowserClient(options),library:f.load('lib/workspace-browser-library-client.ts').createWorkspaceBrowserLibraryClient(options),controller};
}
const board=()=>({format:'cinegenius.workspace.moodboard',version:1,id:randomUUID(),title:'SYNTHETIC Board '+(++serial),description:'Fixture, not a customer board',cards:[]});
const labels={brief:'SYNTHETIC Brief',moodboards:'SYNTHETIC Moodboards',references:'SYNTHETIC References',storyboards:'SYNTHETIC Storyboards',production:'SYNTHETIC Production',delivery:'SYNTHETIC Delivery'};
async function setup(c){const p=await c.native.createProject({scope:'mine',title:'SYNTHETIC library '+(++serial)}),l=await c.library.applyTemplate(p,'film',labels);return{p,l,folder:l.folders.find(x=>x.templateKey==='moodboards')};}
test('real template is additive/idempotent and preserves native root folders and files',async()=>{
 const c=client(),{p,l,folder}=await setup(c);assert.ok(folder);const native=await c.native.listFiles(p);assert.ok(native.folders.some(f=>f.tool==='plans'));assert.ok(native.folders.some(f=>f.tool==='shotmaker'));
 const again=await c.library.applyTemplate(p,'film',labels);assert.deepEqual(again.folders,l.folders);assert.deepEqual(l.counts,{files:0,moodboards:0,images:0});c.controller.abort();
});
test('moodboard saves, reloads and CAS updates a real private version',async()=>{
 const c=client(),{p,folder}=await setup(c),doc=board(),a=await c.library.createMoodboard(p,folder,doc);assert.deepEqual(a.document,doc);assert.equal(a.file.kind,'moodboard');
 const fresh=client(),b=await fresh.library.openMoodboard(p,a.file);assert.deepEqual(b.document,doc);const next={...doc,title:'SYNTHETIC Edited'},saved=await fresh.library.saveMoodboard(b.receipt,next);assert.equal(saved.file.revision,2);assert.equal(saved.file.title,next.title);assert.deepEqual(saved.document,next);
 await assert.rejects(()=>c.library.saveMoodboard(a.receipt,doc),e=>e.status===409);const l=await fresh.library.list(p);assert.equal(l.counts.moodboards,1);assert.equal(l.files[0].title,next.title);c.controller.abort();fresh.controller.abort();
});
test('regular PDF upload and exact selected download work in the same real folder',async()=>{
 const c=client(),{p,folder}=await setup(c),bytes=new TextEncoder().encode('%PDF-1.7\nSYNTHETIC'),file=new File([bytes],'SYNTHETIC Plan.pdf',{type:'application/pdf'}),saved=await c.library.uploadFile(p,folder,file),read=await c.library.downloadFile(p,saved);assert.deepEqual(read.bytes,bytes);assert.equal(read.name,file.name);assert.equal(saved.kind,'file');c.controller.abort();
});
test('image upload uses actual protected-media writer and canonical file/version parent',async()=>{
 const c=client(),{p,folder}=await setup(c),bytes=await sharp({create:{width:4,height:4,channels:3,background:'#99cc44'}}).png().toBuffer(),image=await c.library.uploadImage(p,folder,new File([bytes],'SYNTHETIC.png',{type:'image/png'}));assert.equal(image.kind,'image');
 const binding=await f.h.value('SELECT jsonb_build_object(\'type\',source_type,\'id\',source_id) v FROM media_assets WHERE source_id=$1',[image.versionId]);assert.deepEqual(binding,{type:'workspace_team_file',id:image.versionId});
 const doc=board();doc.cards.push({id:randomUUID(),kind:'image',span:1,assetId:image.id,alt:'SYNTHETIC',caption:''});const saved=await c.library.createMoodboard(p,folder,doc);assert.deepEqual(saved.document,doc);
 const response=await f.fetch(new URL(c.library.imageSource(p,image.id),f.origin));assert.equal(response.status,200,JSON.stringify(f.sqlErrors));assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);assert.match(response.headers.get('cache-control'),/no-store/);c.controller.abort();
});

async function shared(c){const team=(await f.h.teams('user_Alpha','create_team',{name:'SYNTHETIC shared '+(++serial)})).teamId;await f.h.pg.query("INSERT INTO workspace_team_members VALUES($1,'user_Beta','member','active','user_Alpha',clock_timestamp(),NULL)",[team]);const p=await c.native.createProject({scope:'team',teamId:team,title:'SYNTHETIC shared project '+serial}),l=await c.library.applyTemplate(p,'film',labels);return{team,p,l,folder:l.folders.find(x=>x.templateKey==='moodboards')};}
async function imageFile(){return new File([await sharp({create:{width:3,height:3,channels:3,background:'#aadd88'}}).png().toBuffer()],'SYNTHETIC photo.png',{type:'image/png'});}
test('another actual member reads private board and image; removed membership loses both immediately',async()=>{
 const owner=client(),{team,p,folder}=await shared(owner),image=await owner.library.uploadImage(p,folder,await imageFile()),doc=board();doc.cards.push({id:randomUUID(),kind:'image',span:1,assetId:image.id,alt:'Fixture',caption:''});const saved=await owner.library.createMoodboard(p,folder,doc);
 const peer=client('user_Beta'),listing=await peer.library.list(p);assert.equal(listing.counts.files,2);assert.equal(listing.files.find(x=>x.id===saved.file.id).canEdit,false);assert.deepEqual((await peer.library.openMoodboard(p,saved.file)).document,doc);
 let r=await f.fetch(new URL(peer.library.imageSource(p,image.id),f.origin));assert.equal(r.status,200,JSON.stringify(f.sqlErrors));await r.arrayBuffer();
 await f.h.pg.query("UPDATE workspace_team_members SET status='removed' WHERE team_id=$1 AND user_id='user_Beta'",[team]);await assert.rejects(()=>peer.library.openMoodboard(p,saved.file),e=>e.status===404);r=await f.fetch(new URL(peer.library.imageSource(p,image.id),f.origin));assert.equal(r.status,404);owner.controller.abort();peer.controller.abort();
});
test('foreign account/project asset references cannot turn an imported document into image access',async()=>{
 const c=client(),a=await setup(c),b=await setup(c),image=await c.library.uploadImage(a.p,a.folder,await imageFile()),doc=board();doc.cards.push({id:randomUUID(),kind:'image',span:1,assetId:image.id,alt:'Fixture',caption:''});await assert.rejects(()=>c.library.createMoodboard(b.p,b.folder,doc),e=>e.status===404);assert.equal((await c.library.list(b.p)).counts.moodboards,0);
 const other=client('user_Beta');await assert.rejects(()=>other.library.list(a.p),e=>e.status===404);assert.equal((await f.fetch(new URL(other.library.imageSource(a.p,image.id),f.origin))).status,404);c.controller.abort();other.controller.abort();
});
test('lost reserve, storage and final reply reloads recover the same immutable document once',async()=>{
 for(const failure of ['loseBeginReply','loseProviderReply','loseCommitReply']){
  const c=client(),{p,folder}=await setup(c),doc=board();f.state[failure]=true;try{await c.library.createMoodboard(p,folder,doc);}catch(e){assert.equal(e.status,503);}c.controller.abort();
  const next=client(),result=await next.library.createMoodboard(p,folder,doc);assert.equal(result.file.revision,1);assert.deepEqual(result.document,doc);assert.equal((await next.library.list(p)).counts.moodboards,1);next.controller.abort();
 }
});
test('new-session resume preserves old immutable receipt and supersedes its upload before publishing exactly once',async()=>{
 const c=client(),{p,folder}=await setup(c),doc=board();f.state.loseBeginReply=true;await assert.rejects(()=>c.library.createMoodboard(p,folder,doc));c.controller.abort();
 const before=await f.h.pg.query("SELECT u.* FROM workspace_team_file_uploads u JOIN workspace_team_browser_uploads b ON b.upload_id=u.id WHERE b.project_id=$1",[p.id]);assert.equal(before.rows.length,1);f.state.session='SYNTHETIC-new-session-'+(++serial);
 const fresh=client();await assert.rejects(()=>fresh.library.createMoodboard(p,folder,doc),e=>e.code==='resumeRequired');const result=await fresh.library.createMoodboard(p,folder,doc,{resume:true});assert.equal(result.file.revision,1);
 const old=(await f.h.pg.query('SELECT * FROM workspace_team_file_uploads WHERE id=$1',[before.rows[0].id])).rows[0];assert.deepEqual(old,before.rows[0]);assert.equal((await fresh.library.list(p)).counts.moodboards,1);fresh.controller.abort();
});
test('lost first moodboard acknowledgement preserves one file and recovers the exact snapshot before CAS edits',async()=>{
 const c=client(),{p,folder}=await setup(c),doc=board();f.state.loseCommitReply=true;
 await assert.rejects(()=>c.library.createMoodboard(p,folder,doc),e=>e.status===503);
 assert.equal((await c.library.list(p)).counts.moodboards,1);
 const edited={...doc,cards:[{id:randomUUID(),kind:'note',span:1,text:'SYNTHETIC edit after lost acknowledgement',tone:'plain'}]};
 await assert.rejects(()=>c.library.createMoodboard(p,folder,edited),e=>e.status===409&&e.code==='changed');
 assert.equal(f.sqlErrors.at(-1)?.message,'team_files_name_or_key_conflict');
 assert.equal((await c.library.list(p)).counts.moodboards,1);
 const row=(await f.h.pg.query('SELECT f.id,count(v.id)::int versions FROM workspace_team_files f JOIN workspace_team_file_versions v ON v.file_id=f.id WHERE f.folder_id=$1 GROUP BY f.id',[folder.id])).rows;assert.equal(row.length,1);assert.equal(row[0].versions,1);
 const reopened=await c.library.createMoodboard(p,folder,doc,{resume:true});assert.equal(reopened.file.id,row[0].id);assert.deepEqual(reopened.document,doc);assert.equal(reopened.file.revision,1);
 const saved=await c.library.saveMoodboard(reopened.receipt,edited);assert.equal(saved.file.id,reopened.file.id);assert.equal(saved.file.revision,2);assert.deepEqual(saved.document,edited);assert.equal((await c.library.list(p)).counts.moodboards,1);
 c.controller.abort();
});
test('templates preserve names across language changes, reusing an existing custom folder without overwriting',async()=>{
 const c=client(),p=await c.native.createProject({scope:'mine',title:'SYNTHETIC own folders '+(++serial)}),made=await c.library.createFolder(p,{parentId:null,name:labels.moodboards}),a=await c.library.applyTemplate(p,'film',labels),b=await c.library.applyTemplate(p,'film',Object.fromEntries(Object.keys(labels).map(k=>[k,'SYNTHETIC translated '+k])));assert.equal(a.folders.find(x=>x.templateKey==='moodboards').id,made.id);assert.deepEqual(a.folders,b.folders);c.controller.abort();
});
test('empty shared project accepts a custom folder and its own file without changing sibling project contents',async()=>{
 const c=client(),{p,team}=await shared(c),b=await c.native.createProject({scope:'team',teamId:team,title:'SYNTHETIC empty'}),folder=await c.library.createFolder(b,{parentId:null,name:'SYNTHETIC personal folder'}),pdf=new File(['%PDF-1.7\nSYNTHETIC'],'test.pdf',{type:'application/pdf'});await c.library.uploadFile(b,folder,pdf);assert.equal((await c.library.list(b)).counts.files,1);assert.equal((await c.library.list(p)).counts.files,0);c.controller.abort();
});
async function drain(id){const worker=(action,token=null,p={})=>f.h.value('SELECT workspace_team_file_purge_worker($1,$2,$3,$4::jsonb) v',[action,id,token,JSON.stringify(p)]),claim=await worker('claim');assert.equal(claim.state,'claimed');for(let i=0;i<40;i++){const next=await worker('next',claim.token,{limit:5});if(next.state==='ready'){const result=await worker('finish',claim.token);if(result.state==='waiting')continue;return result;}assert.equal(next.state,'targets',JSON.stringify(next));for(const t of next.targets){f.objects.delete(t.bucket+'/'+t.path);await f.h.pg.query('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=$2',[t.bucket,t.path]);assert.equal((await worker('confirm',claim.token,{targetId:t.id,bucket:t.bucket,path:t.path})).confirmed,true);}}throw Error('SYNTHETIC worker limit');}
async function advanceSyntheticClock(team,purge){await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');await f.h.pg.query("UPDATE workspace_team_file_uploads SET storage_until=clock_timestamp()-interval '3 hours' WHERE team_id=$1",[team]);await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');if(purge)await f.h.pg.query("UPDATE workspace_team_file_purge_private.targets SET ticket_until=clock_timestamp()-interval '3 hours' WHERE request_id=$1",[purge]);}
test('confirmed board deletion uses actual RestoreFence and purge, removes document metadata only after completion',async()=>{
 const c=client(),{p,folder}=await setup(c),doc=board(),saved=await c.library.createMoodboard(p,folder,doc),preview=await c.library.previewDelete(p,saved.file);assert.equal(preview.files,1);const accepted=await c.library.confirmDelete(preview);assert.equal(accepted.state,'pending');assert.ok(f.restoreIntents.length);assert.equal((await c.library.list(p)).counts.moodboards,0);await assert.rejects(()=>c.library.openMoodboard(p,saved.file),e=>e.status===409||e.status===404);
 await f.h.pg.exec('BEGIN');try{await advanceSyntheticClock(preview.confirmation.teamId,accepted.id);assert.equal((await drain(accepted.id)).state,'completed');assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_documents WHERE file_id=$1',[saved.file.id]),0);assert.equal((await c.library.deleteStatus({confirmation:preview.confirmation,purgeId:accepted.id})).state,'completed');}finally{await f.h.pg.exec('ROLLBACK');}c.controller.abort();
});
test('whole private project purge removes boards, protected image parent, uploads and template metadata',async()=>{
 const c=client(),{p,folder}=await setup(c),image=await c.library.uploadImage(p,folder,await imageFile()),doc=board();doc.cards.push({id:randomUUID(),kind:'image',span:1,assetId:image.id,alt:'Fixture',caption:''});await c.library.createMoodboard(p,folder,doc);
 const preview=await c.native.previewDelete(p),accepted=await c.native.confirmDelete(preview);assert.equal((await f.fetch(new URL(c.library.imageSource(p,image.id),f.origin))).status,404);
 await f.h.pg.exec('BEGIN');try{await advanceSyntheticClock(preview.confirmation.teamId,accepted.id);assert.equal((await drain(accepted.id)).state,'completed');for(const table of ['workspace_team_browser_folders','workspace_team_browser_uploads'])assert.equal(await f.h.value('SELECT count(*)::int v FROM '+table+' WHERE project_id=$1',[p.id]),0);assert.equal(await f.h.value('SELECT count(*)::int v FROM media_assets WHERE source_id=$1',[image.versionId]),0);}finally{await f.h.pg.exec('ROLLBACK');}c.controller.abort();
});
test('actual leased account worker removes library metadata only after canonical media cleanup',async()=>{
 const c=client('user_Gamma'),{p,folder}=await setup(c),image=await c.library.uploadImage(p,folder,await imageFile()),saved=await c.library.createMoodboard(p,folder,board());c.controller.abort();
 await f.h.pg.exec('BEGIN');try{const team=await f.h.value('SELECT team_id::text v FROM workspace_team_browser_projects WHERE id=$1',[p.id]);await advanceSyntheticClock(team);await f.h.approve();const w=f.h.workers();w.addIdentity('user_Gamma');const request=await f.h.request('user_Gamma');let r;for(let i=0;i<15;i++){r=await w.account.runAccountErasure(request.id);if(r.status!=='pending')break;}assert.equal(r.status,'waiting',JSON.stringify(w.calls));assert.deepEqual(w.identities,['user_Gamma']);assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_documents WHERE file_id=$1',[saved.file.id]),0);assert.equal(await f.h.value('SELECT count(*)::int v FROM media_assets WHERE source_id=$1',[image.versionId]),0);}finally{await f.h.pg.exec('ROLLBACK');}
});
test('generic native text reservation cannot overwrite browser-managed board head',async()=>{
 const c=client(),{p,folder}=await setup(c),saved=await c.library.createMoodboard(p,folder,board()),ctx=await f.h.value("SELECT workspace_team_file_browser_library($1,$2,$3,'select',$4::jsonb) v",['user_Alpha','a'.repeat(64),p.id,JSON.stringify({fileId:saved.file.id})]);
 await f.h.pg.exec('BEGIN');try{const fake=randomUUID();await assert.rejects(()=>f.h.pg.query('UPDATE workspace_team_files SET head_version=$2 WHERE id=$1',[saved.file.id,fake]),e=>e.code==='42501');}finally{await f.h.pg.exec('ROLLBACK');}assert.equal(ctx.libraryFile.revision,1);c.controller.abort();
});
test('API refuses invented verified fields, unsupported upload types and anonymous/foreign account claims',async()=>{
 const c=client(),{p,folder}=await setup(c),url=f.origin+'/api/work/browser/projects/'+p.id+'/library',send=(action,data,account='user_Alpha')=>f.fetch(url,{method:'POST',headers:{'Content-Type':'application/json','X-Team-Account':account},body:JSON.stringify({version:1,accountId:account,action,p:data})});
 assert.equal((await send('commit',{uploadId:randomUUID(),key:'synthetic-key',verifiedTitle:'Forged',verifiedAssets:[]})).status,400);assert.equal((await send('create_folder',{parentId:null,name:'X',key:'synthetic-key'},'user_Beta')).status,403);await assert.rejects(()=>c.library.uploadFile(p,folder,new File(['x'],'evil.html',{type:'text/html'})),e=>e.status===400);c.controller.abort();f.state.actor=null;assert.equal((await f.fetch(url,{headers:{'X-Team-Account':'user_Alpha'}})).status,401);
});
test('disposed/account-switched facade forgets receipts and cannot return images or new data',async()=>{
 const c=client(),{p,folder}=await setup(c),saved=await c.library.createMoodboard(p,folder,board());c.controller.abort();await assert.rejects(()=>c.library.saveMoodboard(saved.receipt,saved.document),e=>e.status===401);assert.throws(()=>c.library.imageSource(p,randomUUID()),e=>e.status===401);await assert.rejects(()=>c.library.list(p),e=>e.status===401);
});
test('portable UUID case is preserved in bytes while canonical transport identities stay normalized',async()=>{
 const c=client(),{p,folder}=await setup(c),doc=board();doc.id=doc.id.toUpperCase();const saved=await c.library.createMoodboard(p,folder,doc);assert.equal(saved.document.id,doc.id);const changed=await c.library.saveMoodboard(saved.receipt,{...doc,title:'SYNTHETIC uppercase preserved'});assert.equal(changed.document.id,doc.id);c.controller.abort();
});
test('changed image revision during download never returns stale selected bytes',async()=>{
 const c=client(),{p,folder}=await setup(c),file=await c.library.uploadImage(p,folder,await imageFile());
 const old=f.state.afterDownload;f.state.afterDownload=async()=>{await f.h.pg.query('UPDATE workspace_team_files SET revision=revision+1 WHERE id=$1',[file.id]);};
 try{await assert.rejects(()=>c.library.downloadFile(p,file),e=>e.status===409);}finally{f.state.afterDownload=old;c.controller.abort();}
});

test('shared project folder retry after committed lost acknowledgement resolves returned ID without naming heuristics',async()=>{
 const c=client(),{p}=await shared(c);f.state.loseFolderReply=true;await assert.rejects(()=>c.library.createFolder(p,{parentId:null,name:'SYNTHETIC retry folder'}),e=>e.status===503);const recovered=await c.library.createFolder(p,{parentId:null,name:'SYNTHETIC retry folder'});assert.notEqual(recovered.parentId,null);assert.equal((await c.library.list(p)).folders.filter(f=>f.name===recovered.name).length,1);c.controller.abort();
});
test('existing native moves across browser project folders fail atomically, leaving both project lists usable',async()=>{
 const c=client(),{p,team,folder}=await shared(c),other=await c.native.createProject({scope:'team',teamId:team,title:'SYNTHETIC other group'}),target=await c.library.createFolder(other,{parentId:null,name:'SYNTHETIC other folder'}),saved=await c.library.uploadFile(p,folder,new File(['%PDF-1.7\nFixture'],'move.pdf',{type:'application/pdf'}));
 const invoke=(action,data)=>f.h.value('SELECT workspace_team_files_v1($1,$2,$3,$4::jsonb) v',['user_Alpha','a'.repeat(64),action,JSON.stringify({teamId:team,...data})]),ctx=await invoke('list',{});
 await f.h.pg.exec('BEGIN');try{await assert.rejects(()=>invoke('move_file',{key:'synthetic-cross-project-file',teamRevision:ctx.teamRevision,fileId:saved.id,folderId:target.id,revision:saved.revision}),e=>e.code==='PT409');}finally{await f.h.pg.exec('ROLLBACK');}
 assert.ok((await c.library.list(p)).files.some(x=>x.id===saved.id));assert.equal((await c.library.list(other)).counts.files,0);c.controller.abort();
});

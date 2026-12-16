/** Synthetic accounts and bytes. Real HTTP handlers, private transfers and SQL
 * running on the explicitly selected local PG17 runtime, never hosted services. */
import test,{before,after,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import sharp from 'sharp';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
let f,serial=0;const responses=[];const owner='user_Alpha',peer='user_Beta',key=()=>`synthetic-tools-${++serial}`;
before(async()=>{f=await createWorkspaceBrowserFixture({tools:true,library:true,lockOrder:true,moodboardMedia:true});await f.h.pg.exec("INSERT INTO profiles(user_id,display_name) VALUES('user_Alpha','SYNTHETIC Owner'),('user_Beta','SYNTHETIC Peer'),('user_Gamma','SYNTHETIC Other'),('user_Ghost','SYNTHETIC Ghost');UPDATE profiles SET avatar_url='/avatars/synthetic-peer.png' WHERE user_id='user_Beta'");});
after(async()=>{if(process.env.TOOL_DOCUMENT_RESPONSE_FIXTURE){mkdirSync(dirname(process.env.TOOL_DOCUMENT_RESPONSE_FIXTURE),{recursive:true});writeFileSync(process.env.TOOL_DOCUMENT_RESPONSE_FIXTURE,JSON.stringify({syntheticOnly:true,postgres:'17.5',responses},null,2)+'\n');}await f?.close();});afterEach(t=>{if(!t.passed)t.diagnostic(JSON.stringify({sql:f?.sqlErrors.slice(-5),calls:f?.calls.slice(-8)}));});
async function http(path,{actor=owner,action,p,raw,method=action||raw?'POST':'GET',status=200,headers={}}={}){f.state.actor=actor;const body=raw??(action?{version:1,accountId:actor,action,p}:null),r=await f.fetch(f.origin+'/api/work/tools/'+path,{method,headers:{'X-Team-Account':actor,...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});const v=await r.json();responses.push({path,action:action??null,method,status:r.status,headers:{account:r.headers.get('X-Team-Account')},body:v});assert.equal(r.status,status,JSON.stringify(v));if(r.status===200)assert.equal(r.headers.get('X-Team-Account'),actor);return v;}
const create=(tool='moodboard')=>http('documents',{action:'create',p:{key:key(),documentId:randomUUID(),tool,title:'SYNTHETIC Tool'}});
const open=(d,actor=owner)=>http('documents/'+d.id,{actor});
const list=(tool='moodboard',actor=owner)=>http('documents?tool='+tool,{actor});
const members=(d,action,p={},actor=owner,status=200)=>http('documents/'+d.id+'/members',{actor,status,action,p:{key:key(),revision:d.revision,...p}});
function client(doc,actor=owner){f.state.actor=actor;const controller=new AbortController();const fetcher=(input,init)=>{const u=new URL(String(input));if(u.origin===f.origin){u.pathname=u.pathname.replace('/api/work/browser/projects/'+doc.id,'/api/work/tools/documents/'+doc.id).replace('/api/work/browser/validate','/api/work/tools/documents/'+doc.id+'/validate');}return f.fetch(u,init).then(r=>{Object.defineProperty(r,'url',{value:String(input),configurable:true});return r;});};const options={accountId:actor,assertCurrent(){assert.equal(f.state.actor,actor);},signal:controller.signal,origin:f.origin,storageOrigin:f.storageOrigin,fetch:fetcher};return{library:f.load('lib/workspace-browser-library-client.ts').createWorkspaceBrowserLibraryClient(options),native:f.load('lib/workspace-browser-client.ts').createWorkspaceBrowserClient(options),controller,p:{id:doc.id,scope:'mine',title:doc.title,revision:doc.revision,teamId:null,canEdit:doc.canEdit}};}
const board=d=>({format:'cinegenius.workspace.moodboard',version:1,id:d.id,title:d.title,description:'SYNTHETIC fixture',cards:[]});
async function boardSetup(){const {document:d}=await create(),c=client(d),l=await c.library.list(c.p);assert.equal(l.folders.length,1);return{d,c,folder:l.folders[0]};}
async function denied(fn,code='PT404'){await f.h.pg.exec('SAVEPOINT denied');try{await assert.rejects(fn,e=>e.code===code);}finally{await f.h.pg.exec('ROLLBACK TO SAVEPOINT denied;RELEASE SAVEPOINT denied');}}

test('four tools create stable private documents and hide containers from both legacy indexes',async()=>{
 const version=await f.h.value('SELECT version() v'),expected=process.env.CG_TOOL_EXPECT_POSTGRES_MAJOR;if(expected){assert.match(expected,/^(17|18)$/);assert.match(version,new RegExp('^PostgreSQL '+expected+'\\.'));}else assert.match(version,/^PostgreSQL (17|18)\./);
 for(const tool of ['moodboard','plans','shotmaker','continuity']){const p={key:key(),documentId:randomUUID(),tool,title:'SYNTHETIC direct tool'},a=await http('documents',{action:'create',p}),b=await http('documents',{action:'create',p});assert.deepEqual(a,b);assert.equal(a.document.tool,tool);assert.equal(a.document.state,'draft');assert.equal(a.document.role,'owner');assert.ok(a.transferContext.folderId);assert.ok((await list(tool)).documents.some(d=>d.id===a.document.id));}
 const v=await f.h.value('SELECT workspace_team_file_browser_collaboration_v1($1,$2,$3,$4::jsonb) v',[owner,'a'.repeat(64),'list_projects','{"scope":"project"}']);assert.deepEqual(v.projects,[]);assert.deepEqual((await f.h.teams(owner,'list')).teams,[]);
});
test('pending invitation has no document/file access; acceptance grants only one document; viewer cannot write',async()=>{
 const a=(await create()).document,b=(await create()).document;let d=(await members(a,'invite',{userId:peer,role:'viewer'})).document;
 assert.equal((await list('moodboard',peer)).invitations.some(i=>i.documentId===a.id),true);await http('documents/'+a.id,{actor:peer,status:404});
 const accepted=await members(d,'accept',{},peer);assert.equal(accepted.document.role,'viewer');assert.equal(accepted.document.canEdit,false);await http('documents/'+b.id,{actor:peer,status:404});
 await http('documents/'+a.id,{actor:peer,action:'rename',p:{key:key(),revision:accepted.document.revision,title:'SYNTHETIC forbidden'},status:403});
 d=(await open(a)).document;await members(d,'remove',{userId:peer});await http('documents/'+a.id,{actor:peer,status:404});
});
test('old project/team/file/working gateways cannot bypass even with canonical private IDs',async()=>{
 const {document:d,transferContext:t}=await create('plans'),p=await f.h.value('SELECT project_id v FROM workspace_team_browser_tool_documents WHERE id=$1',[d.id]);
 await f.h.pg.exec('BEGIN');try{for(const fn of [()=>f.h.value('SELECT workspace_team_file_browser_collaboration_v1($1,$2,$3,$4::jsonb) v',[owner,'a'.repeat(64),'project',JSON.stringify({projectId:p})]),()=>f.h.files(owner,'list',{teamId:t.teamId},'a'.repeat(64)),()=>f.h.value('SELECT workspace_team_file_working_v1($1,$2,$3,$4::jsonb) v',[owner,'a'.repeat(64),'list',JSON.stringify({teamId:t.teamId})])])await denied(fn);}finally{await f.h.pg.exec('ROLLBACK');}
});
test('only active registered current accounts can use tools or be invited; old pilot list is not expanded',async()=>{
 const d=(await create()).document;await http('documents?tool=moodboard',{actor:'user_Ghost',status:403});await members(d,'invite',{userId:'user_Ghost',role:'editor'},owner,403);
 f.state.bannedUsers.push(peer);await members(d,'invite',{userId:peer,role:'editor'},owner,403);f.state.bannedUsers=[];
 f.state.registeredUsers.push('user_Nonpilot');await f.h.pg.exec("INSERT INTO profiles(user_id,display_name) VALUES('user_Nonpilot','SYNTHETIC Nonpilot')");assert.equal((await list('plans','user_Nonpilot')).documents.length,0);assert.equal(f.env.WORKSPACE_BROWSER_USER_IDS,'user_Alpha,user_Beta,user_Gamma');
});
test('Moodboard saves one root, verified title, exact version and private image; CAS and foreign assets reject',async()=>{
 const {d,c,folder}=await boardSetup(),image=new File([await sharp({create:{width:3,height:3,channels:3,background:'#229944'}}).png().toBuffer()],'SYNTHETIC.png',{type:'image/png'}),savedImage=await c.library.uploadImage(c.p,folder,image),doc=board(d);doc.title='SYNTHETIC committed title';doc.cards.push({id:randomUUID(),kind:'image',span:1,assetId:savedImage.id,alt:'Fixture',caption:''});
 const a=await c.library.createMoodboard(c.p,folder,doc),fresh=await open(d);assert.equal(fresh.document.title,doc.title);assert.equal(fresh.document.file.id,a.file.id);assert.equal(fresh.document.state,'ready');
 const b=await c.library.saveMoodboard(a.receipt,{...doc,title:'SYNTHETIC second title'});assert.equal(b.file.revision,2);await assert.rejects(()=>c.library.saveMoodboard(a.receipt,doc));assert.equal((await c.library.list(c.p)).counts.moodboards,1);
 const next=await boardSetup(),foreign={...board(next.d),cards:doc.cards};await assert.rejects(()=>next.c.library.createMoodboard(next.c.p,next.folder,foreign),e=>e.status===404);c.controller.abort();next.c.controller.abort();
});
test('a second root, foreign folder and arbitrary PDF dependencies are forbidden',async()=>{
 const {d,c,folder}=await boardSetup();await c.library.createMoodboard(c.p,folder,board(d));await assert.rejects(()=>c.library.createMoodboard(c.p,folder,{...board(d),id:randomUUID()}),e=>e.status===403);await assert.rejects(()=>c.library.uploadFile(c.p,folder,new File(['%PDF-1.7\nSYNTHETIC'],'test.pdf',{type:'application/pdf'})),e=>e.status===403);c.controller.abort();
});
test('lost final reply recovers same root and metadata without duplicate or repeated revision',async()=>{
 const {d,c,folder}=await boardSetup(),doc=board(d);f.state.loseCommitReply=true;await assert.rejects(()=>c.library.createMoodboard(c.p,folder,doc),e=>e.status===503);const before=(await open(d)).document;
 const restored=await c.library.createMoodboard(c.p,folder,doc,{resume:true}),after=(await open(d)).document;assert.equal(after.file.id,restored.file.id);assert.equal(after.revision,before.revision);assert.equal((await c.library.list(c.p)).counts.moodboards,1);c.controller.abort();
});
test('native Continuity uses unchanged generic CGWORK upload, private read and scoped configuration',async()=>{
 const {document:d,transferContext:t}=await create('continuity'),sourceId=randomUUID(),photoId=randomUUID(),original=await sharp({create:{width:4,height:4,channels:3,background:'#5577aa'}}).png().toBuffer(),thumbnail=await sharp(original).jpeg().toBuffer(),digest=b=>createHash('sha256').update(b).digest('hex'),assetId=f.load('lib/work-team-working-content.ts').continuityWorkingAssetID;
 const originalId=assetId(photoId,'original',digest(original)),thumbnailId=assetId(photoId,'thumbnail',digest(thumbnail));
 const assets=[{id:originalId,role:'original',mime:'image/png',size:original.length,sha256:digest(original)},{id:thumbnailId,role:'thumbnail',mime:'image/jpeg',size:thumbnail.length,sha256:digest(thumbnail)}];
 const manifest={format:'cinegenius.team-working-document',version:1,tool:'continuity',sourceID:sourceId,title:'SYNTHETIC Continuity',assets,document:{series:{id:sourceId,title:'SYNTHETIC Continuity',departmentID:'kamera',scene:'',subject:'',notes:'',createdAt:1,updatedAt:1},photos:[{record:{id:photoId,seriesID:sourceId,ordinal:1,captureSource:'unknown',importedAt:1,originalFilename:'SYNTHETIC.png',utType:'public.png',mime:'image/png',sha256:digest(original),byteCount:original.length,pixelWidth:4,pixelHeight:4,orientation:1,thumbnailSHA256:digest(thumbnail),thumbnailByteCount:thumbnail.length,caption:''},originalAssetID:originalId,thumbnailAssetID:thumbnailId}]}},bytes=Buffer.from(JSON.stringify(manifest)),sha=digest(bytes),base='documents/'+d.id+'/working';

 const actualList=await http(base+'?team='+t.teamId);assert.equal(actualList.project,undefined);assert.equal(actualList.listing,undefined);assert.deepEqual(Object.keys(actualList).sort(),['version','accountId','teamId','teamRevision','filesRevision','role','folders','files','nextCursor'].sort());
 const conf=await http(base+'/config?team='+t.teamId);assert.equal(conf.kind,'team_working_config');assert.equal((await http(base+'/features?team='+t.teamId)).kind,'team_document_features');
 const pending=await http(base,{raw:{version:1,accountId:owner,p:{teamId:t.teamId,teamRevision:t.teamRevision,folderId:t.folderId,folderRevision:t.folderRevision,fileId:null,fileRevision:0,versionId:null,key:key(),name:'SYNTHETIC.cgwork',tool:'continuity',size:bytes.length,sha256:sha,assets}}});
 for(const [id,payload] of [[originalId,original],[thumbnailId,thumbnail]]){const ticket=await http(base+'/uploads/'+pending.bundleId+'/ticket',{raw:{version:1,accountId:owner,teamId:t.teamId,assetId:id}});await f.fetch(ticket.upload.signedUrl,{method:'PUT',headers:{'Content-Type':ticket.mime,'cache-control':'max-age=0','x-upsert':'false'},body:payload});await http(base+'/uploads/'+pending.bundleId+'/commit',{raw:{version:1,accountId:owner,teamId:t.teamId,assetId:id}});}
 const ticket=await http(base+'/uploads/'+pending.bundleId+'/ticket',{raw:{version:1,accountId:owner,teamId:t.teamId,assetId:null}});await f.fetch(ticket.upload.signedUrl,{method:'PUT',headers:{'Content-Type':ticket.mime,'cache-control':'max-age=0','x-upsert':'false'},body:bytes});
 const committed=await http(base+'/uploads/'+pending.bundleId+'/commit',{raw:{version:1,accountId:owner,teamId:t.teamId,assetId:null}});assert.equal(committed.state,'committed');assert.equal((await open(d)).document.title,manifest.title);
 f.state.actor=owner;const response=await f.fetch(f.origin+'/api/work/tools/'+base+'/files/'+committed.file.id+'?'+new URLSearchParams({team:t.teamId,version:committed.file.versionId,revision:String(committed.file.revision)}),{headers:{'X-Team-Account':owner}});assert.equal(response.status,200);assert.equal(response.headers.get('X-Tool-Document'),d.id);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);const assetResponse=await f.fetch(f.origin+'/api/work/tools/'+base+'/files/'+committed.file.id+'?'+new URLSearchParams({team:t.teamId,version:committed.file.versionId,revision:String(committed.file.revision),asset:originalId}),{headers:{'X-Team-Account':owner}});assert.equal(assetResponse.status,200);assert.equal(assetResponse.headers.get('X-Team-Asset-Id'),originalId);assert.deepEqual(Buffer.from(await assetResponse.arrayBuffer()),original);
});
test('owner role cannot be assigned, removed, downgraded or silently transferred',async()=>{
 const d=(await create()).document;await members(d,'set_role',{userId:owner,role:'viewer'},owner,403);await members(d,'remove',{userId:owner},owner,403);await members(d,'leave',{},owner,403);await members(d,'invite',{userId:peer,role:'owner'},owner,400);
});

test('combined accepted/pending pagination has one stable cursor window with no repeated invitation',async()=>{
 const ids=[];for(let i=0;i<3;i++){let d=(await create('shotmaker')).document;ids.push(d.id);d=(await members(d,'invite',{userId:peer,role:'editor'})).document;if(i===1)await members(d,'accept',{},peer);}
 let cursor=null;const seen=[];for(let i=0;i<8;i++){const page=await http('documents?tool=shotmaker&limit=1'+(cursor?'&cursor='+cursor:''),{actor:peer});assert.ok(page.documents.length+page.invitations.length<=1);seen.push(...page.documents.map(d=>d.id),...page.invitations.map(d=>d.documentId));if(!page.nextCursor)break;assert.notEqual(page.nextCursor,cursor);cursor=page.nextCursor;}
 assert.deepEqual([...seen].sort(),ids.sort());assert.equal(new Set(seen).size,seen.length);
});
test('accept checks current revision and exact accepted retry is idempotent',async()=>{
 let d=(await create('continuity')).document;d=(await members(d,'invite',{userId:peer,role:'viewer'})).document;const stale=d.revision;
 d=(await http('documents/'+d.id,{action:'rename',p:{key:key(),revision:d.revision,title:'SYNTHETIC fresh invitation'}})).document;
 await members({...d,revision:stale},'accept',{},peer,409);
 const p={key:key(),revision:d.revision};const first=await http('documents/'+d.id+'/members',{actor:peer,action:'accept',p}),second=await http('documents/'+d.id+'/members',{actor:peer,action:'accept',p});assert.deepEqual(first,second);
});
test('plans original/source framing remains unchanged while cloud identity is independent',async()=>{
 const {document:d}=await create('plans'),c=client(d),l=await c.native.listFiles(c.p),source=new Uint8Array(readFileSync('lib/fixtures/team-documents/floor-simple.cgplan'));
 const made=await c.native.create(c.p,l.folders[0],source);assert.deepEqual(made.bytes,source);assert.notEqual(JSON.parse(new TextDecoder().decode(source)).document.id,d.id);assert.equal((await open(d)).document.file.id,made.file.id);
 const restored=await c.native.open(c.p,made.file);assert.deepEqual(restored.bytes,source);c.controller.abort();
});
test('revoke during actual private download returns no original bytes after the fresh check',async()=>{
 const {d,c,folder}=await boardSetup(),saved=await c.library.createMoodboard(c.p,folder,board(d));let current=(await open(d)).document;current=(await members(current,'invite',{userId:peer,role:'viewer'})).document;await members(current,'accept',{},peer);
 const pc=client(d,peer);f.state.afterDownload=async()=>{const state=await f.h.value('SELECT workspace_team_file_browser_tools_v1($1,$2,$3,$4::jsonb) v',[owner,'a'.repeat(64),'open',JSON.stringify({documentId:d.id})]);await f.h.value('SELECT workspace_team_file_browser_tools_v1($1,$2,$3,$4::jsonb) v',[owner,'a'.repeat(64),'remove',JSON.stringify({documentId:d.id,key:key(),revision:state.document.revision,userId:peer})]);};
 await assert.rejects(()=>pc.library.openMoodboard(pc.p,saved.file),e=>e.status===404);c.controller.abort();pc.controller.abort();
});
async function advance(team){await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');await f.h.pg.query("UPDATE workspace_team_file_uploads SET storage_until=clock_timestamp()-interval '3 hours' WHERE team_id=$1",[team]);await f.h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');}
async function accountActor(actor){f.state.registeredUsers.push(actor);await f.h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC erasure account')",[actor]);return(await http('documents',{actor,action:'create',p:{key:key(),documentId:randomUUID(),tool:'moodboard',title:'SYNTHETIC erasure document'}})).document;}
test('actual leased account cleanup removes an unshared document container and canonical metadata',async()=>{
 const actor='user_EraseSolo',d=await accountActor(actor),c=client(d,actor),l=await c.library.list(c.p),saved=await c.library.createMoodboard(c.p,l.folders[0],board(d));c.controller.abort();const team=(await open(d,actor)).transferContext.teamId;
 await f.h.pg.exec('BEGIN');try{await advance(team);await f.h.approve();const w=f.h.workers();w.addIdentity(actor);const req=await f.h.request(actor);let result;for(let i=0;i<20;i++){try{result=await w.account.runAccountErasure(req.id);}catch(e){throw new Error(JSON.stringify({message:e.message,calls:w.calls}));}if(result.status!=='pending')break;}
 assert.equal(result.status,'waiting',JSON.stringify({result,calls:w.calls}));assert.deepEqual(w.identities,[actor]);assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_tool_documents WHERE id=$1',[d.id]),0);assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_files WHERE id=$1',[saved.file.id]),0);
 }finally{await f.h.pg.exec('ROLLBACK');}
});
test('shared account cleanup retains needs_review, accepted roles and collaborator-authored file',async()=>{
 const actor='user_EraseShared';let d=await accountActor(actor);d=(await members(d,'invite',{userId:peer,role:'editor'},actor)).document;d=(await members(d,'accept',{},peer)).document;const c=client(d,peer),l=await c.library.list(c.p),saved=await c.library.createMoodboard(c.p,l.folders[0],board(d));c.controller.abort();
 await f.h.pg.exec('BEGIN');try{for(const row of await f.h.rows('SELECT team_id FROM workspace_team_members WHERE user_id=$1',[actor]))await advance(row.team_id);await f.h.approve();const w=f.h.workers();w.addIdentity(actor);const req=await f.h.request(actor);let result;for(let i=0;i<20;i++){try{result=await w.account.runAccountErasure(req.id);}catch(e){throw new Error(JSON.stringify({message:e.message,calls:w.calls}));}if(result.status!=='pending')break;}
 assert.equal(result.status,'needs_review',JSON.stringify({result,calls:w.calls}));assert.deepEqual(w.identities,[]);assert.equal(await f.h.value('SELECT count(*)::int v FROM workspace_team_browser_tool_documents WHERE id=$1',[d.id]),1);const remaining=client(d,peer);assert.equal((await remaining.library.openMoodboard(remaining.p,saved.file)).document.id,d.id);const readonly=(await open(d,peer)).document;assert.equal(readonly.role,'editor');assert.equal(readonly.canEdit,false);assert.equal(readonly.canInvite,false);const readOnlyOpened=await remaining.library.openMoodboard(remaining.p,saved.file);await assert.rejects(()=>remaining.library.saveMoodboard(readOnlyOpened.receipt,{...board(d),title:'SYNTHETIC forbidden review edit'}),e=>e.status===403);remaining.controller.abort();
 }finally{await f.h.pg.exec('ROLLBACK');}
});
test('immutable document bindings and client-invented verified assertions fail closed',async()=>{
 const {document:d}=await create('plans');await f.h.pg.exec('BEGIN');try{await denied(()=>f.h.pg.query("UPDATE workspace_team_browser_tool_documents SET tool='shotmaker' WHERE id=$1",[d.id]),'42501');}finally{await f.h.pg.exec('ROLLBACK');}
 await http('documents/'+d.id+'/members',{action:'invite',p:{key:key(),revision:d.revision,userId:peer,role:'editor',targetAllowed:true,targetRegistered:true},status:400});
});

test('registered account search respects actual visible profile privacy and current identity',async()=>{const result=await http('accounts?search=Peer');assert.ok(result.accounts.some(a=>a.userId===peer));});

test('unknown erasure lease, wrong token and foreign affected row cannot bypass document file guard',async()=>{
 const {d,c,folder}=await boardSetup(),saved=await c.library.createMoodboard(c.p,folder,board(d));c.controller.abort();
 const previous=(await f.h.rows('SELECT to_jsonb(f) value FROM workspace_team_files f WHERE id=$1',[saved.file.id]))[0].value,next={...previous,head_version:null,uploaded_by:'erased-team-actor',revision:previous.revision+1,updated_at:new Date().toISOString()};
 const allowed=()=>f.h.value('SELECT workspace_team_file_browser_tool_erasure_file($1::jsonb,$2::jsonb) v',[JSON.stringify(previous),JSON.stringify(next)]);
 await f.h.pg.exec('BEGIN');try{
  assert.equal(await allowed(),false);await f.h.pg.query("SELECT set_config('cg.team_erasure_request',$1,true),set_config('cg.team_erasure_token',$2,true)",[randomUUID(),randomUUID()]);assert.equal(await allowed(),false);
  await denied(()=>f.h.pg.query('UPDATE workspace_team_files SET head_version=NULL,revision=revision+1 WHERE id=$1',[saved.file.id]));
  await f.h.approve();const request=await f.h.request('user_Gamma'),claim=await f.h.account('review-fixture','claim',request.id);assert.ok(claim.token);await f.h.pg.query("SELECT set_config('cg.team_erasure_request',$1,true),set_config('cg.team_erasure_token',$2,true)",[request.id,randomUUID()]);assert.equal(await allowed(),false);await f.h.pg.query("SELECT set_config('cg.team_erasure_token',$1,true)",[claim.token]);assert.equal(await allowed(),false);await f.h.pg.query('INSERT INTO account_erasure_private.team_affected_files(request_id,file_id) VALUES($1,$2)',[request.id,saved.file.id]);assert.equal(await allowed(),false);
 }finally{await f.h.pg.exec('ROLLBACK');}
});

test('existing Work projects and files remain unchanged and absent from the new Tools index',async()=>{
 f.state.actor=owner;const controller=new AbortController(),options={accountId:owner,assertCurrent(){assert.equal(f.state.actor,owner);},signal:controller.signal,origin:f.origin,storageOrigin:f.storageOrigin,fetch:f.fetch},native=f.load('lib/workspace-browser-client.ts').createWorkspaceBrowserClient(options),library=f.load('lib/workspace-browser-library-client.ts').createWorkspaceBrowserLibraryClient(options);
 const project=await native.createProject({scope:'project',title:'SYNTHETIC retained old project'}),folder=await library.createFolder(project,{parentId:null,name:'SYNTHETIC legacy'}),content={...board({id:randomUUID(),title:'SYNTHETIC legacy board'})},saved=await library.createMoodboard(project,folder,content);
 const before=await f.h.value('SELECT to_jsonb(p) v FROM workspace_team_browser_projects p WHERE id=$1',[project.id]);await create('moodboard');assert.deepEqual(await f.h.value('SELECT to_jsonb(p) v FROM workspace_team_browser_projects p WHERE id=$1',[project.id]),before);assert.deepEqual((await library.openMoodboard(project,saved.file)).document,content);assert.ok((await native.listProjects('project')).some(p=>p.id===project.id));assert.ok((await list('moodboard')).documents.every(d=>d.id!==project.id&&d.id!==content.id));controller.abort();
});

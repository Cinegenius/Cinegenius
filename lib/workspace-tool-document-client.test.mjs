import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const web=process.cwd();
const backend=process.env.CINEGENIUS_TOOL_BACKEND_ROOT??process.cwd();
const {createWorkspaceBrowserFixture}=await import(pathToFileURL(resolve(backend,'lib/test-support/workspace-browser-fixture.mjs')));
process.chdir(backend);
let f,source,controller,client;
const actor='user_Alpha',peer='user_Beta';
before(async()=>{f=await createWorkspaceBrowserFixture({tools:true,library:true,lockOrder:true,moodboardMedia:true});await f.h.pg.exec("INSERT INTO profiles(user_id,display_name) VALUES('user_Alpha','SYNTHETIC Owner'),('user_Beta','SYNTHETIC Peer'),('user_Gamma','SYNTHETIC Other')");source=f.load(resolve(web,'lib/workspace-tool-document-client.ts'));});
after(async()=>{controller?.abort();await f?.close();});
function make(accountId=actor,fetch=f.fetch){f.state.actor=accountId;controller=new AbortController();return source.createToolDocumentClient({accountId,assertCurrent(){assert.equal(f.state.actor,accountId);},formats:f.load('lib/work-team-document-content.ts').teamDocumentFeatureFormats(),signal:controller.signal,origin:f.origin,storageOrigin:f.storageOrigin,fetch});}
const labels={room:'SYNTHETIC room',setup:'SYNTHETIC setup'};
async function create(tool='moodboard',api=client){return api.create(tool,'SYNTHETIC document',randomUUID(),randomUUID());}
test('closed metadata and membership validators reject malformed authority',()=>{
 const d={id:randomUUID(),tool:'moodboard',title:'SYNTHETIC',revision:1,role:'owner',state:'draft',file:null,canEdit:true,canInvite:true};assert.deepEqual(source.readToolDocument(d),d);assert.equal(source.readToolDocument({...d,canEdit:false,canInvite:false}).canEdit,false);
 for(const changed of [{...d,secret:'bad'},{...d,role:'manager'},{...d,role:'viewer'},{...d,revision:true},{...d,state:'ready'}])assert.throws(()=>source.readToolDocument(changed));
 const m={document:d,members:[{userId:actor,role:'owner',status:'active',profile:{name:'SYNTHETIC',href:'/profile/synthetic',image:null}}]};assert.deepEqual(source.readToolDocumentMembers(m),m);assert.throws(()=>source.readToolDocumentMembers({...m,members:[...m.members,...m.members]}));assert.throws(()=>source.readToolDocumentMembers({...m,members:[{...m.members[0],profile:{name:'SYNTHETIC',href:'javascript:alert(1)',image:null}}]}));
});
test('direct Moodboard draft, save, exact media and index use only tools facade',async()=>{
 const paths=[];client=make(actor,async(input,init)=>{const u=new URL(String(input));if(u.origin===f.origin)paths.push(u.pathname);return f.fetch(input,init);});
 const d=await create(),opened=await client.open(d,labels);assert.equal(opened.content.kind,'moodboard');assert.equal(opened.content.value.id,d.id);
 const saved=await client.saveMoodboard(opened.handle,{...opened.content.value,title:'SYNTHETIC saved board'});assert.equal(saved.state,'ready');assert.equal(saved.title,'SYNTHETIC saved board');assert.equal((await client.list('moodboard')).documents.some(v=>v.id===saved.id),true);assert.equal((await client.check(opened.handle)).id,d.id);assert(paths.every(p=>p.startsWith('/api/work/tools/')));controller.abort();
});
test('direct floor and Shotmaker reuse real portable codecs and save without project selection',async()=>{
 for(const tool of ['plans','shotmaker']){client=make();const d=await create(tool),opened=await client.open(d,labels);assert.equal(opened.content.kind,'native');assert.equal(opened.content.initial.document.id,d.id);const bytes=f.load('lib/browser-workspace-document.ts').encodeWorkspaceDocument(null,opened.content.initial);const saved=await client.saveNative(opened.handle,bytes);assert.equal(saved.state,'ready');assert.equal(saved.file.revision,1);const again=await client.open(saved,labels);assert.equal(again.content.kind,'native');assert.equal(again.content.initial.document.id,d.id);controller.abort();}
});
test('metadata acknowledgement failure retries same verified bytes without another file revision',async()=>{
 let failMetadata=false;client=make(actor,async(input,init)=>{const u=new URL(String(input));if(failMetadata&&/\/documents\/[0-9a-f-]+$/.test(u.pathname)&&(!init?.method||init.method==='GET')){failMetadata=false;const r=new Response(JSON.stringify({error:'unavailable'}),{status:503,headers:{'Content-Type':'application/json'}});Object.defineProperty(r,'url',{value:u.href});return r;}return f.fetch(input,init);});
 const d=await create(),opened=await client.open(d,labels),value={...opened.content.value,title:'SYNTHETIC lost metadata'};failMetadata=true;await assert.rejects(()=>client.saveMoodboard(opened.handle,value),e=>e.status===503);const before=await client.read(d.id);await assert.rejects(()=>client.saveMoodboard(opened.handle,{...value,description:'changed'}),e=>e.status===409);const after=await client.saveMoodboard(opened.handle,value,true);assert.deepEqual(after.file,before.file);controller.abort();
});
test('registered accounts, pending denial, acceptance and revocation stay document scoped',async()=>{
 client=make();const a=await create(),b=await create(),opened=await client.open(a,labels);await client.saveMoodboard(opened.handle,opened.content.value);const ownerDoc=await client.read(a.id),found=await client.accounts('SYNTHETIC Peer');assert(found.accounts.some(v=>v.userId===peer));let invited=await client.changeMembers(ownerDoc,{action:'invite',userId:peer,role:'viewer'},randomUUID());controller.abort();
 const other=make(peer);const pending=await other.list('moodboard');assert(pending.invitations.some(v=>v.documentId===a.id));await assert.rejects(()=>other.read(a.id),e=>e.status===404);const accepted=await other.changeMembers({...invited,role:'viewer',canEdit:false,canInvite:false},{action:'accept'},randomUUID());assert.equal(accepted.role,'viewer');await other.open(accepted,labels);await assert.rejects(()=>other.read(b.id),e=>e.status===404);controller.abort();
 client=make();const fresh=await client.read(a.id);await client.changeMembers(fresh,{action:'remove',userId:peer},randomUUID());controller.abort();const removed=make(peer);await assert.rejects(()=>removed.read(a.id),e=>e.status===404);controller.abort();
});

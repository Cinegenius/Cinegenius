import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve,join} from 'node:path';
const base=process.env.CG_TEAM_FILES_BASE??resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url),ts=require('typescript'),sharp=require('sharp');
const {NextRequest,NextResponse}=require('next/server.js');
const {createMessagingDb}=await import(pathToFileURL(base+'/lib/messaging-db-fixture.mjs'));
let pg,n=0;const oldFlag=process.env.WORK_TEAM_FILES_ENABLED,oldURL=process.env.NEXT_PUBLIC_SUPABASE_URL;
before(async()=>{
 process.env.WORK_TEAM_FILES_ENABLED='true';process.env.NEXT_PUBLIC_SUPABASE_URL='https://private-fixture.supabase.co';
 pg=await createMessagingDb();await pg.exec('create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);create table media_assets(storage_path text primary key,reference_url text unique,owner_user_id text,mime_type text,source_type text,source_id text,content_sha256 text);');
 for(const name of ['20261113235706_private_message_attachments.sql','20261122161544_workspace_team_channels.sql'])await pg.exec(readFileSync(base+'/supabase/migrations/'+name,'utf8'));
 await pg.exec("insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('protected-media','protected-media',false,4194304,array['image/jpeg','image/png','image/webp'])");
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261126084543_workspace_team_files.sql',import.meta.url),'utf8'));
});
after(async()=>{await pg?.close();if(oldFlag===undefined)delete process.env.WORK_TEAM_FILES_ENABLED;else process.env.WORK_TEAM_FILES_ENABLED=oldFlag;if(oldURL===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldURL;});
const hash=b=>createHash('sha256').update(b).digest('hex');
const rows=async(sql,args=[])=>(await pg.query(sql,args)).rows;
const sqlValue=async(sql,args=[])=>(await rows(sql,args))[0].v;
const teams=(actor,action,p={})=>sqlValue('select workspace_teams_v1($1,$2,$3::jsonb) v',[actor,action,JSON.stringify({key:'api-team-'+(++n),...p})]);
async function changeTeam(actor,action,teamId,p={}){const revision=(await teams(actor,'list')).teams.find(t=>t.id===teamId)?.revision;return teams(actor,action,{teamId,revision,...p});}
async function tx(fn){await pg.exec('begin');try{await fn();}finally{await pg.exec('rollback');}}
function fixture() {
 let actor='peer',session='session-peer',allowed=true,afterDownload=null,afterSign=null,badTicket=false,failCleanup=false,extraPrivate=false;const objects=new Map(),calls=[];
 const database={rpc:async(name,args)=>{
  calls.push({rpc:name,action:args.p_action});await pg.exec('savepoint api_request');
  try{const data=name==='workspace_team_file_stage_cleanup'?await sqlValue('select workspace_team_file_stage_cleanup($1,$2) v',[args.p_upload,args.p_confirm]):await sqlValue('select workspace_team_files_v1($1,$2,$3,$4::jsonb) v',[args.p_actor,args.p_session_hash,args.p_action,JSON.stringify(args.p)]);if(extraPrivate&&data?.state==='pending')data.privateServerOnly='inert-private-fixture';return {data,error:null};}
  catch(error){await pg.exec('rollback to savepoint api_request');return {data:null,error:{code:error.code,message:error.message}};}
  finally{await pg.exec('release savepoint api_request');}
 },from(table){assert.equal(table,'media_assets');let deleting=false,single=false;const filters={};const q={select(){return q},delete(){deleting=true;return q},eq(k,v){filters[k]=v;return q},is(k,v){filters[k]=v;return q},maybeSingle(){single=true;return q},then(done){const query=deleting?'delete from media_assets where storage_path=$1 and owner_user_id=$2 and source_type is null returning storage_path':'select storage_path,source_type from media_assets where storage_path=$1';return pg.query(query,deleting?[filters.storage_path,filters.owner_user_id]:[filters.storage_path]).then(result=>({data:single?result.rows[0]??null:result.rows,error:null})).then(done)}};return q;},storage:{from(bucket){return {remove:async(paths)=>{calls.push({remove:true,bucket,paths});if(failCleanup)return {data:null,error:{code:'uncertain'}};for(const path of paths)objects.delete(bucket+'|'+path);return {data:[],error:null};},info:async(path)=>objects.has(bucket+'|'+path)?{data:{name:path},error:null}:{data:null,error:{name:'StorageApiError',status:400,statusCode:'404',message:'Object not found'}},createSignedUploadUrl:async(path,{upsert})=>{calls.push({sign:true,bucket,path,upsert});if(afterSign){const hook=afterSign;afterSign=null;await hook();}return {data:{path,token:'fixture-token',signedUrl:(badTicket?'https://wrong.invalid':'https://private-fixture.supabase.co')+'/storage/v1/object/upload/sign/'+bucket+'/'+path+'?token=fixture-token'},error:null};},download:async(path)=>{calls.push({download:true,bucket,path});const data=objects.get(bucket+'|'+path)??null;if(afterDownload){const hook=afterDownload;afterDownload=null;await hook();}return {data,error:data?null:{code:'missing'}};}}}}};
 const modules=new Map();
 const mocks={
  'server-only':{},'@clerk/nextjs/server':{auth:async()=>({userId:actor,sessionId:session})},
  '@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:NextResponse.json({},{status:401})},'@/lib/db':{db:database},
  '@/lib/rateLimit':{rateLimit:async()=>({allowed})},'next-intl/server':{getTranslations:async namespace=>key=>namespace+'.'+key},
  '@/lib/messaging-backend':{MESSAGING_HEADERS:{'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'},messagingAccountId:v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)},
  '@/lib/protected-media-server':{storeProtectedMedia:async(owner,path,buffer,mime)=>{const bytes=Buffer.from(buffer),sha=hash(bytes);const bucket=(await rows("select public,file_size_limit from storage.buckets where id='protected-media'"))[0];if(!bucket||bucket.public||(bucket.file_size_limit!==null&&bytes.length>bucket.file_size_limit))throw new Error('fixture-provider-cap');calls.push({protected:true,path});objects.set('protected-media|'+path,new Blob([bytes]));await pg.query('insert into media_assets(storage_path,reference_url,owner_user_id,mime_type,content_sha256) values($1,$2,$3,$4,$5) on conflict(storage_path) do nothing',[path,'/api/media/'+path,owner,mime,sha]);return '/api/media/'+path;}}
 };
 function load(relative) {
  if(modules.has(relative))return modules.get(relative);
  if(relative.endsWith('.json'))return JSON.parse(readFileSync(new URL('../'+relative,import.meta.url),'utf8'));
  const code=ts.transpileModule(readFileSync(new URL('../'+relative,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,mod={exports:{}};
  const local=name=>{if(name in mocks)return mocks[name];if(name.startsWith('@/lib/'))return load('lib/'+name.slice(6)+'.ts');if(name.startsWith('./'))return load(relative.slice(0,relative.lastIndexOf('/')+1)+name.slice(2)+(name.endsWith('.json')?'':'.ts'));return require(name);};
  new Function('require','module','exports',code)(local,mod,mod.exports);modules.set(relative,mod.exports);return mod.exports;
 }
 const meta=load('app/api/work/team-files/route.ts'),upload=load('app/api/work/team-files/uploads/route.ts'),download=load('app/api/work/team-files/[id]/route.ts');
 const get=(path,account=actor)=>new NextRequest('https://app.invalid'+path,{headers:{'X-Team-Account':account??''}});
 const post=(path,body,account=actor,origin='https://app.invalid')=>new NextRequest('https://app.invalid'+path,{method:'POST',body:JSON.stringify(body),headers:{'X-Team-Account':account??'','Origin':origin,'Content-Type':'application/json'}});
 return {meta,upload,download,objects,calls,load,get,post,set(value){if('actor'in value){actor=value.actor;session='session-'+actor;}if('session'in value)session=value.session;if('allowed'in value)allowed=value.allowed;if('afterDownload'in value)afterDownload=value.afterDownload;if('afterSign'in value)afterSign=value.afterSign;if('badTicket'in value)badTicket=value.badTicket;if('failCleanup'in value)failCleanup=value.failCleanup;if('extraPrivate'in value)extraPrivate=value.extraPrivate;}};
}
async function setup(f) {
 const team=(await teams('actor','create_team',{name:'Shared'})).teamId;await changeTeam('actor','invite',team,{userId:'peer'});await changeTeam('peer','accept',team);
 const response=await f.meta.GET(f.get('/api/work/team-files?team='+team));assert.equal(response.status,200);const state=await response.json();return {team,state,folder:state.folders.find(x=>x.systemKey==='plans')};
}
async function reserve(f,team,folder,bytes=Buffer.from('%PDF-1.7\nPrivate fixture'),name='Plan.pdf',mime='application/pdf',key='reserve-http-'+(++n)) {
 const state=await (await f.meta.GET(f.get('/api/work/team-files?team='+team))).json();
 const response=await f.meta.POST(f.post('/api/work/team-files',{accountId:'peer',action:'reserve',p:{teamId:team,teamRevision:state.teamRevision,key,folderId:folder.id,folderRevision:folder.revision,fileId:null,fileRevision:0,name,mime,size:bytes.length,sha256:hash(bytes)}}));
 assert.equal(response.status,200,JSON.stringify(await response.clone().json()));return {ticket:await response.json(),bytes};
}
async function commit(f,team,ticket,key='commit-http-'+(++n)) {return f.upload.POST(f.post('/api/work/team-files/uploads',{accountId:'peer',teamId:team,uploadId:ticket.uploadId,key,action:'commit'}));}

test('selected-version download rejects a stale selection before Storage and preserves the exact current bytes',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),{ticket,bytes}=await reserve(f,team,folder);
 f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 const file=(await (await commit(f,team,ticket)).json()).file;
 const caller={userId:'peer',sessionHash:hash(Buffer.from('session-peer'))};
 const read=f.load('lib/work-team-file-server.ts').teamFileDownload;
 const count=f.calls.filter(c=>c.download).length;
 for(const selection of [{versionId:'00000000-0000-4000-8000-000000000001',revision:file.revision},{versionId:file.versionId,revision:file.revision+1}]){
  await assert.rejects(()=>read(caller,team,file.id,selection),e=>e.status===409);
 }
 assert.equal(f.calls.filter(c=>c.download).length,count);
 await assert.rejects(()=>read(caller,team,file.id,{versionId:file.versionId,revision:0}),e=>e.status===400);
 const current=await read(caller,team,file.id,{versionId:file.versionId,revision:file.revision});
 assert.deepEqual(current.bytes,bytes);assert.equal(current.file.versionId,file.versionId);
}));
test('selected-version download rechecks a file revision changed during Storage access',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),{ticket,bytes}=await reserve(f,team,folder);
 f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 const file=(await (await commit(f,team,ticket)).json()).file;
 f.set({afterDownload:async()=>{
  const state=await (await f.meta.GET(f.get('/api/work/team-files?team='+team))).json();
  const renamed=await f.meta.POST(f.post('/api/work/team-files',{accountId:'peer',action:'rename_file',p:{teamId:team,teamRevision:state.teamRevision,key:'rename-during-original-read',fileId:file.id,revision:file.revision,name:'Updated.pdf'}}));
  assert.equal(renamed.status,200);
 }});
 const read=f.load('lib/work-team-file-server.ts').teamFileDownload;
 await assert.rejects(()=>read({userId:'peer',sessionHash:hash(Buffer.from('session-peer'))},team,file.id,{versionId:file.versionId,revision:file.revision}),e=>e.status===409);
 const current=await read({userId:'peer',sessionHash:hash(Buffer.from('session-peer'))},team,file.id);
 assert.equal(current.file.name,'Updated.pdf');assert.deepEqual(current.bytes,bytes);
}));

test('disabled feature, signed-out caller, changed account, cross-origin and rate limits fail before storage access',()=>tx(async()=>{
 const f=fixture();process.env.WORK_TEAM_FILES_ENABLED='false';const disabled=await f.meta.GET(f.get('/api/work/team-files?team=bad'));assert.equal(disabled.status,503);assert.equal((await disabled.json()).error,'WorkTeamFiles.unavailable');process.env.WORK_TEAM_FILES_ENABLED='true';
 f.set({actor:null});assert.equal((await f.meta.GET(f.get('/api/work/team-files?team=bad'))).status,401);
 f.set({actor:'peer'});assert.equal((await f.meta.GET(f.get('/api/work/team-files?team=bad','other'))).status,403);
 assert.equal((await f.meta.POST(f.post('/api/work/team-files',{},'peer','https://foreign.invalid'))).status,403);
 f.set({allowed:false});assert.equal((await f.meta.GET(f.get('/api/work/team-files?team=bad'))).status,429);assert.equal(f.calls.length,0);
}));
test('actual HTTP reserve/commit/list/download shares one private document; unknown upload acknowledgement is recoverable',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),{ticket,bytes}=await reserve(f,team,folder);
 assert.equal(ticket.upload.providerTokenSeconds,7200);assert.equal(ticket.upload.upsert,false);assert.equal(ticket.upload.signedUrl.includes('/object/upload/sign/'),true);
 const missing=await commit(f,team,ticket);assert.equal(missing.status,409);assert.equal((await missing.json()).error,'WorkTeamFiles.uploadNotConfirmed');
 f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 const response=await commit(f,team,ticket);assert.equal(response.status,200);const saved=await response.json();assert.equal(saved.state,'committed');
 assert.equal((await commit(f,team,ticket)).status,200);assert.equal((await rows('select count(*)::int n from workspace_team_file_versions'))[0].n,1);
 f.set({actor:'actor'});const list=await f.meta.GET(f.get('/api/work/team-files?team='+team+'&folder='+folder.id));assert.equal((await list.json()).files[0].id,saved.file.id);
 const result=await f.download.GET(f.get('/api/work/team-files/'+saved.file.id+'?team='+team),{params:Promise.resolve({id:saved.file.id})});
 assert.equal(result.status,200);assert.match(result.headers.get('content-disposition'),/^attachment/);assert.match(result.headers.get('Vercel-CDN-Cache-Control'),/no-store/);assert.equal(Buffer.from(await result.arrayBuffer()).equals(bytes),true);
 const status=await f.upload.GET(f.get('/api/work/team-files/uploads?team='+team+'&id='+ticket.uploadId));assert.equal(status.status,404);
}));
test('images use required protected-media first-parent ledger and all file endpoints are excluded from shared image optimization',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),bytes=await sharp({create:{width:8,height:8,channels:3,background:'#c8ff1a'}}).png().toBuffer();
 const {ticket}=await reserve(f,team,folder,bytes,'Diagram.png','image/png');f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 const response=await commit(f,team,ticket);assert.equal(response.status,200);const saved=await response.json();
 assert.equal(f.calls.filter(x=>x.protected).length,1);const ledger=(await rows('select source_type,source_id from media_assets'))[0];assert.equal(ledger.source_type,'workspace_team_file');assert.equal(ledger.source_id,saved.file.versionId);
 const guard=f.load('lib/protected-media.ts').isProtectedMediaOptimizerSource;assert.equal(guard('/api/work/team-files/'+saved.file.id+'?team='+team,'https://app.invalid'),true);
}));
test('disguised/binary files and wrong hashes cannot become visible Team files',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f);
 for(const [bytes,name,mime] of [[Buffer.from('<script>'), 'No.pdf','application/pdf'],[Buffer.from('binary\0'), 'No.txt','text/plain'],[Buffer.from('fake'), 'No.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']]){
  const {ticket}=await reserve(f,team,folder,bytes,name,mime);f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));assert.equal((await commit(f,team,ticket)).status,400);
 }
 const {ticket}=await reserve(f,team,folder);f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob(['wrong']));assert.equal((await commit(f,team,ticket)).status,400);
 assert.equal((await (await f.meta.GET(f.get('/api/work/team-files?team='+team))).json()).files.length,0);
}));
test('membership revoked while provider signs yields no token, while file verification yields no commit, and while download reads yields no bytes',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f);f.set({afterSign:()=>changeTeam('actor','remove_member',team,{userId:'peer'})});
 const state=(await teams('actor','list')).teams.find(t=>t.id===team),bytes=Buffer.from('%PDF-1.7\nPrivate fixture');
 const signed=await f.meta.POST(f.post('/api/work/team-files',{accountId:'peer',action:'reserve',p:{teamId:team,teamRevision:state.revision,key:'revoked-sign-key',folderId:folder.id,folderRevision:folder.revision,fileId:null,fileRevision:0,name:'No.pdf',mime:'application/pdf',size:bytes.length,sha256:hash(bytes)}}));assert.equal(signed.status,404);assert.equal('upload'in await signed.json(),false);
 await changeTeam('actor','invite',team,{userId:'peer'});await changeTeam('peer','accept',team);
 const staged=await reserve(f,team,folder);f.objects.set('workspace-team-files|'+staged.ticket.upload.path,new Blob([staged.bytes]));f.set({afterDownload:()=>changeTeam('actor','remove_member',team,{userId:'peer'})});assert.equal((await commit(f,team,staged.ticket)).status,404);
 assert.equal((await rows('select count(*)::int n from workspace_team_files'))[0].n,0);
 await changeTeam('actor','invite',team,{userId:'peer'});await changeTeam('peer','accept',team);
 const good=await reserve(f,team,folder);f.objects.set('workspace-team-files|'+good.ticket.upload.path,new Blob([good.bytes]));const file=(await (await commit(f,team,good.ticket)).json()).file;
 f.set({afterDownload:()=>changeTeam('actor','remove_member',team,{userId:'peer'})});const denied=await f.download.GET(f.get('/api/work/team-files/'+file.id+'?team='+team),{params:Promise.resolve({id:file.id})});assert.equal(denied.status,404);assert.equal((await denied.json()).code,'notFound');
}));
test('session changes reject another session’s reservation; unsafe provider ticket cannot escape the configured storage origin',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),{ticket,bytes}=await reserve(f,team,folder);f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 f.set({session:'session-other-device'});assert.equal((await commit(f,team,ticket)).status,404);f.set({session:'session-peer',badTicket:true});
 const response=await f.upload.POST(f.post('/api/work/team-files/uploads',{accountId:'peer',action:'ticket',teamId:team,uploadId:ticket.uploadId}));assert.equal(response.status,503);assert.equal('upload'in await response.json(),false);
}));

test('expired staging cleanup releases charge only after verified removal; a failed provider removal retains it',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),{ticket,bytes}=await reserve(f,team,folder);f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 await pg.query("update workspace_team_file_uploads set storage_until=clock_timestamp()-interval '1 second',commit_until=clock_timestamp()-interval '2 hours' where id=$1",[ticket.uploadId]);
 const cleanup=f.load('lib/work-team-file-cleanup.ts').cleanupTeamFileStage;
 f.set({failCleanup:true});await assert.rejects(()=>cleanup(ticket.uploadId));assert.equal((await rows('select storage_cleaned_at from workspace_team_file_uploads'))[0].storage_cleaned_at,null);
 f.set({failCleanup:false});assert.equal(await cleanup(ticket.uploadId),true);assert.equal(f.objects.size,0);assert.ok((await rows('select storage_cleaned_at from workspace_team_file_uploads'))[0].storage_cleaned_at);
}));
test('image cleanup never removes a committed protected original; a failed precommit image cleans only unbound staging',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),bytes=await sharp({create:{width:8,height:8,channels:3,background:'#c8ff1a'}}).png().toBuffer();
 const {ticket}=await reserve(f,team,folder,bytes,'Image.png','image/png');f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));const file=(await (await commit(f,team,ticket)).json()).file;
 await pg.query("update workspace_team_file_uploads set storage_until=clock_timestamp()-interval '1 second' where id=$1",[ticket.uploadId]);
 const cleanup=f.load('lib/work-team-file-cleanup.ts').cleanupTeamFileStage;assert.equal(await cleanup(ticket.uploadId),true);assert.equal([...f.objects.keys()].filter(k=>k.startsWith('protected-media|')).length,1);
 const next=await reserve(f,team,folder,bytes,'Failed.png','image/png');f.objects.set('workspace-team-files|'+next.ticket.upload.path,new Blob([bytes]));f.set({afterDownload:()=>changeTeam('actor','remove_member',team,{userId:'peer'})});assert.equal((await commit(f,team,next.ticket)).status,404);
 assert.equal([...f.objects.keys()].filter(k=>k.startsWith('protected-media|')).length,2);
 await pg.query("update workspace_team_file_uploads set storage_until=clock_timestamp()-interval '1 second',commit_until=clock_timestamp()-interval '2 hours' where id=$1",[next.ticket.uploadId]);assert.equal(await cleanup(next.ticket.uploadId),true);
 assert.equal([...f.objects.keys()].filter(k=>k.startsWith('protected-media|')).length,1);assert.equal((await rows('select source_id from media_assets'))[0].source_id,file.versionId);
}));
test('overlarge streamed JSON, uppercase IDs and unknown actions are rejected without database calls',()=>tx(async()=>{
 const f=fixture();for(const request of [f.post('/api/work/team-files',{accountId:'peer',action:'create_folder',p:{teamId:'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA',teamRevision:1,key:'case-key',parentId:null,name:'No'}}),f.post('/api/work/team-files',{padding:'A'.repeat(17000)})])assert.equal((await f.meta.POST(request)).status,400);
 assert.equal(f.calls.length,0);
}));

test('actual handler streams a greater-than4.5MiB private PDF through local HTTP with exact bytes and native proof headers',()=>tx(async()=>{
 const {createServer}=await import('node:http');
 const f=fixture(),{team,folder}=await setup(f),padding=Buffer.alloc(8*1024*1024,32),objects=[];let pdf=Buffer.from('%PDF-1.7\n');
 function object(n,text){objects[n]=pdf.length;pdf=Buffer.concat([pdf,Buffer.from(n+' 0 obj\n'+text+'\nendobj\n')]);}
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Contents 4 0 R >>');objects[4]=pdf.length;
 pdf=Buffer.concat([pdf,Buffer.from('4 0 obj\n<< /Length '+padding.length+' >>\nstream\n'),padding,Buffer.from('\nendstream\nendobj\n')]);const xref=pdf.length;
 pdf=Buffer.concat([pdf,Buffer.from('xref\n0 5\n0000000000 65535 f \n'+objects.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Root 1 0 R /Size 5 >>\nstartxref\n'+xref+'\n%%EOF\n')]);
 const {ticket}=await reserve(f,team,folder,pdf,'Large plan.pdf');f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([pdf]));const file=(await (await commit(f,team,ticket)).json()).file;
 let routeChunks=0;const server=createServer(async(_req,res)=>{try{const response=await f.download.GET(f.get('/api/work/team-files/'+file.id+'?team='+team),{params:Promise.resolve({id:file.id})});res.writeHead(response.status,Object.fromEntries(response.headers));const reader=response.body.getReader();for(;;){const chunk=await reader.read();if(chunk.done)break;routeChunks++;if(!res.write(Buffer.from(chunk.value)))await new Promise(resolve=>res.once('drain',resolve));}res.end();}catch{res.statusCode=500;res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{const address=server.address(),response=await fetch('http://127.0.0.1:'+address.port+'/private-fixture');let clientChunks=0,total=0;const resultHash=createHash('sha256'),reader=response.body.getReader();for(;;){const part=await reader.read();if(part.done)break;clientChunks++;total+=part.value.byteLength;resultHash.update(part.value);}
  assert.equal(response.status,200);assert.equal(response.headers.get('content-length'),null);assert.equal(response.headers.get('transfer-encoding'),'chunked');assert.ok(routeChunks>1);assert.ok(clientChunks>1);assert.ok(total>4.5*1024*1024);assert.equal(total,pdf.length);assert.equal(resultHash.digest('hex'),hash(pdf));assert.equal(response.headers.get('X-Team-File-Size'),String(pdf.length));assert.equal(response.headers.get('X-Team-File-SHA256'),hash(pdf));assert.equal(response.headers.get('X-Team-Account'),'peer');
  if(process.env.CG_TEAM_FILES_EVIDENCE_DIR){const {mkdirSync,writeFileSync}=await import('node:fs');const output=resolve(process.env.CG_TEAM_FILES_EVIDENCE_DIR);mkdirSync(output,{recursive:true});writeFileSync(join(output,'local-large-download.safe.json'),JSON.stringify({scope:'Actual candidate handler + synthetic session/local SQL/in-memory private storage + real Node HTTP; not Next/Vercel/iPhone',status:response.status,bytes:total,routeChunks,clientChunks,transferEncoding:response.headers.get('transfer-encoding'),contentLength:response.headers.get('content-length'),sha256Matches:true,privateNoStore:/private, no-store/.test(response.headers.get('Cache-Control')),nativeSizeAndHashHeadersMatch:true},null,2)+'\n');}
 }finally{await new Promise(resolve=>server.close(resolve));}
}));

test('pending upload responses expose only approved public metadata, never private paths, version IDs or future server fields',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f);f.set({extraPrivate:true});const {ticket}=await reserve(f,team,folder);
 for(const key of ['path','versionId','privateServerOnly','sessionHash'])assert.equal(key in ticket,false);
 const status=await (await f.upload.GET(f.get('/api/work/team-files/uploads?team='+team+'&id='+ticket.uploadId))).json();
 for(const key of ['path','versionId','privateServerOnly','sessionHash','upload'])assert.equal(key in status,false);
 assert.equal(status.uploadId,ticket.uploadId);assert.equal(status.fileId,ticket.fileId);
}));

test('a valid image larger than the old4MiB bucket cap commits exact originals through the protected writer after migration',()=>tx(async()=>{
 const f=fixture(),{team,folder}=await setup(f),bytes=await sharp({create:{width:1600,height:1600,channels:3,background:'#abc'}}).png({compressionLevel:0}).toBuffer();assert.ok(bytes.length>4*1024*1024);assert.ok(bytes.length<=25*1024*1024);
 const {ticket}=await reserve(f,team,folder,bytes,'Large image.png','image/png');f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 const response=await commit(f,team,ticket);assert.equal(response.status,200);const file=(await response.json()).file;assert.equal(file.size,bytes.length);assert.equal(file.sha256,hash(bytes));
 const object=[...f.objects.entries()].find(([key])=>key.startsWith('protected-media|'));assert.ok(object);assert.equal(object[1].size,bytes.length);
}));

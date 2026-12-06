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
const oldDocuments=process.env.WORK_TEAM_DOCUMENTS_ENABLED;
before(async()=>{
 process.env.WORK_TEAM_FILES_ENABLED='true';process.env.WORK_TEAM_DOCUMENTS_ENABLED='true';process.env.NEXT_PUBLIC_SUPABASE_URL='https://private-fixture.supabase.co';
 const {createTeamErasureDb}=await import('./team-file-erasure-base-fixture.mjs');
 const h=await createTeamErasureDb({baselineRoot:base,accountMigrationPath:base+'/supabase/migrations/20261125165142_account_erasure_requests.sql',teamFilesMigrationPath:base+'/supabase/migrations/20261126084543_workspace_team_files.sql',expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});pg=h.pg;
 for(const file of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql','20261202160054_workspace_team_editable_documents.sql'])await pg.exec(readFileSync(base+'/supabase/migrations/'+file,'utf8'));
});
after(async()=>{await pg?.close();for(const [key,value] of Object.entries({WORK_TEAM_FILES_ENABLED:oldFlag,WORK_TEAM_DOCUMENTS_ENABLED:oldDocuments,NEXT_PUBLIC_SUPABASE_URL:oldURL})){if(value===undefined)delete process.env[key];else process.env[key]=value;}});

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
 },from(table){assert.equal(table,'media_assets');let deleting=false,single=false;const filters={};const q={select(){return q},delete(){deleting=true;return q},eq(k,v){filters[k]=v;return q},is(k,v){filters[k]=v;return q},maybeSingle(){single=true;return q},then(done){const query=deleting?'delete from media_assets where storage_path=$1 and owner_user_id=$2 and source_type is null returning storage_path':'select storage_path,source_type from media_assets where storage_path=$1';return pg.query(query,deleting?[filters.storage_path,filters.owner_user_id]:[filters.storage_path]).then(result=>({data:single?result.rows[0]??null:result.rows,error:null})).then(done)}};return q;},storage:{from(bucket){return {remove:async(paths)=>{calls.push({remove:true,bucket,paths});if(failCleanup)return {data:null,error:{code:'uncertain'}};for(const path of paths)objects.delete(bucket+'|'+path);return {data:[],error:null};},exists:async(path)=>({data:objects.has(bucket+'|'+path),error:null}),createSignedUploadUrl:async(path,{upsert})=>{calls.push({sign:true,bucket,path,upsert});if(afterSign){const hook=afterSign;afterSign=null;await hook();}return {data:{path,token:'fixture-token',signedUrl:(badTicket?'https://wrong.invalid':'https://private-fixture.supabase.co')+'/storage/v1/object/upload/sign/'+bucket+'/'+path+'?token=fixture-token'},error:null};},download:async(path)=>{calls.push({download:true,bucket,path});const data=objects.get(bucket+'|'+path)??null;if(afterDownload){const hook=afterDownload;afterDownload=null;await hook();}return {data,error:data?null:{code:'missing'}};}}}}};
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
 const route=name.endsWith('.cgplan')||name.endsWith('.cgshot')?f.load('app/api/work/team-files/documents/route.ts'):f.meta;
 const response=await route.POST(f.post('/api/work/team-files/documents',{accountId:'peer',action:'reserve',p:{teamId:team,teamRevision:state.teamRevision,key,folderId:folder.id,folderRevision:folder.revision,fileId:null,fileRevision:0,name,mime,size:bytes.length,sha256:hash(bytes)}}));
 assert.equal(response.status,200,JSON.stringify(await response.clone().json()));return {ticket:await response.json(),bytes};
}
async function commit(f,team,ticket,key='commit-http-'+(++n)) {return f.upload.POST(f.post('/api/work/team-files/uploads',{accountId:'peer',teamId:team,uploadId:ticket.uploadId,key,action:'commit'}));}

const planMime='application/vnd.cinegenius.floorplan+json';
const plan=()=>readFileSync(new URL('./fixtures/team-documents/floor-complex.cgplan',import.meta.url));
const docs=f=>f.load('app/api/work/team-files/documents/route.ts');
const config=f=>f.load('app/api/work/team-files/documents/config/route.ts');
const features=f=>f.load('app/api/work/team-files/documents/features/route.ts');
const reader=f=>f.load('app/api/work/team-files/documents/[id]/route.ts');
const selectedURL=(team,file)=>'/api/work/team-files/documents/'+file.id+'?'+new URLSearchParams({team,version:file.versionId,revision:String(file.revision)});
async function saved(f,s,bytes=plan(),name='Synthetic.cgplan',mime=planMime){const {ticket}=await reserve(f,s.team,s.folder,bytes,name,mime);f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));const response=await commit(f,s.team,ticket);assert.equal(response.status,200,JSON.stringify(await response.clone().json()));return {file:(await response.json()).file,ticket,bytes};}

test('new capability is exact and account-bound; legacy storage configuration retains nine fields',()=>tx(async()=>{
 const f=fixture(),s=await setup(f);const response=await config(f).GET(f.get('/api/work/team-files/documents/config?team='+s.team));assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);const body=await response.json();
 assert.deepEqual(Object.keys(body).sort(),['version','kind','accountId','teamId','teamRevision','filesRevision','formats'].sort());assert.equal(body.kind,'team_document_config');assert.equal(body.accountId,'peer');assert.equal(body.formats.length,2);assert.equal(body.formats[0].maxBytes,26214400);
 const old=await f.load('app/api/work/team-files/config/route.ts').GET(f.get('/api/work/team-files/config?team='+s.team));assert.equal(old.status,200);assert.equal(Object.keys(await old.json()).length,9);
 assert.equal((await config(f).GET(f.get('/api/work/team-files/documents/config?team='+s.team,'actor'))).status,403);
}));

test('opt-in feature discovery exposes only the exact supported formats and no private listing rows',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),url='/api/work/team-files/documents/features?team='+s.team;
 const prior=f.calls.length,response=await features(f).GET(f.get(url));assert.equal(response.status,200);
 assert.match(response.headers.get('cache-control'),/private.*no-store/);assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 const body=await response.json();assert.deepEqual(Object.keys(body).sort(),['version','kind','accountId','teamId','teamRevision','filesRevision','formats'].sort());
 assert.equal(body.version,1);assert.equal(body.kind,'team_document_features');assert.equal(body.accountId,'peer');assert.equal(body.teamId,s.team);
 assert.equal(body.teamRevision,s.state.teamRevision);assert.equal(body.filesRevision,s.state.filesRevision);
 assert.deepEqual(body.formats.map(row=>row.kind),['floorplan','shotmaker']);
 for(const row of body.formats){assert.deepEqual(Object.keys(row).sort(),['kind','formatVersion','features'].sort());assert.equal(row.formatVersion,1);assert.deepEqual(row.features,[...new Set(row.features)].sort());assert.ok(row.features.includes('floorplan-v1'));assert.ok(!row.features.includes('floorplan-future-environment-v99'));}
 assert.ok(body.formats[1].features.includes('shotmaker-v1'));
 assert.deepEqual(f.calls.slice(prior),[{rpc:'workspace_team_files_v1',action:'list'}]);
 const old=await (await config(f).GET(f.get('/api/work/team-files/documents/config?team='+s.team))).json();
 assert.equal(old.kind,'team_document_config');assert.equal(Object.keys(old).length,7);assert.ok(old.formats.every(row=>!Object.hasOwn(row,'features')));
}));

test('feature discovery rejects malformed queries and mismatched accounts before any team read',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),route=features(f),base='/api/work/team-files/documents/features';
 for(const query of ['', '?team=invalid','?team='+s.team+'&team='+s.team,'?team='+s.team+'&account=peer','?team='+s.team+'&features=future']){
  const before=f.calls.length;assert.equal((await route.GET(f.get(base+query))).status,400);assert.equal(f.calls.length,before);
 }
 const before=f.calls.length;assert.equal((await route.GET(f.get(base+'?team='+s.team,'actor'))).status,403);assert.equal(f.calls.length,before);
}));

test('feature discovery requires fresh membership and respects existing flags without affecting legacy config',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),url='/api/work/team-files/documents/features?team='+s.team;
 assert.equal((await features(f).GET(f.get(url))).status,200);
 const before=f.calls.length;process.env.WORK_TEAM_DOCUMENTS_ENABLED='false';
 try{assert.equal((await features(f).GET(f.get(url))).status,503);assert.equal(f.calls.length,before);
  assert.equal((await f.load('app/api/work/team-files/config/route.ts').GET(f.get('/api/work/team-files/config?team='+s.team))).status,200);
 }finally{process.env.WORK_TEAM_DOCUMENTS_ENABLED='true';}
 await changeTeam('actor','remove_member',s.team,{userId:'peer'});
 assert.equal((await features(f).GET(f.get(url))).status,404);
 f.set({actor:'actor'});const next=await (await features(f).GET(f.get(url))).json();assert.equal(next.accountId,'actor');assert.ok(next.teamRevision>s.state.teamRevision);
 assert.equal((await features(f).GET(f.get(url,'peer'))).status,403);
}));

test('new typed reserve/commit/list/download preserves the exact original and both revision headers',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),{file,bytes}=await saved(f,s);
 const old=await (await f.meta.GET(f.get('/api/work/team-files?team='+s.team))).json();assert.equal(old.files.length,0);
 const next=await (await docs(f).GET(f.get('/api/work/team-files/documents?team='+s.team))).json();assert.equal(next.files.length,1);assert.deepEqual(next.folders,old.folders);
 const response=await reader(f).GET(f.get(selectedURL(s.team,file)),{params:Promise.resolve({id:file.id})});assert.equal(response.status,200);assert.equal(response.headers.get('x-team-file-revision'),String(file.revision));assert.equal(response.headers.get('x-team-file-version'),file.versionId);assert.equal(response.headers.get('x-team-file-sha256'),hash(bytes));assert.equal(response.headers.get('content-type'),planMime);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 const oldRead=await f.download.GET(f.get('/api/work/team-files/'+file.id+'?team='+s.team),{params:Promise.resolve({id:file.id})});assert.equal(oldRead.status,404);
}));

test('ordinary PDF stays on old download and cannot masquerade as an editable original',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),{file}=await saved(f,s,Buffer.from('%PDF-1.7\nSynthetic'),'Export.pdf','application/pdf');
 assert.equal((await reader(f).GET(f.get(selectedURL(s.team,file)),{params:Promise.resolve({id:file.id})})).status,404);
 assert.equal((await f.download.GET(f.get('/api/work/team-files/'+file.id+'?team='+s.team),{params:Promise.resolve({id:file.id})})).status,200);
}));

test('download requires current header identity plus exact immutable selection, with no account URL fallback',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),{file}=await saved(f,s),path=selectedURL(s.team,file),get=(url,account='peer')=>reader(f).GET(f.get(url,account),{params:Promise.resolve({id:file.id})});
 assert.equal((await get(path+'&account=peer','')).status,403);assert.equal((await get(path,'actor')).status,403);
 for(const q of ['?team='+s.team,'?team='+s.team+'&version='+file.versionId+'&revision=0','?team='+s.team+'&version='+file.versionId+'&revision=1&revision=1'])assert.equal((await get('/api/work/team-files/documents/'+file.id+q)).status,400);
 const downloads=f.calls.filter(c=>c.download).length;assert.equal((await get(path.replace('revision='+file.revision,'revision=999'))).status,409);assert.equal(f.calls.filter(c=>c.download).length,downloads);
}));

test('revoked membership during the object read cannot return private original bytes',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),{file}=await saved(f,s);f.set({afterDownload:async()=>changeTeam('actor','remove_member',s.team,{userId:'peer'})});
 const response=await reader(f).GET(f.get(selectedURL(s.team,file)),{params:Promise.resolve({id:file.id})});assert.equal(response.status,404);assert.notEqual(response.headers.get('content-type'),planMime);
}));

test('malformed typed bytes never become committed, including unknown authority and duplicate keys',()=>tx(async()=>{
 const f=fixture(),s=await setup(f);
 for(const bytes of [Buffer.from('{"version":1,"version":1}'),Buffer.from('not a plan'),Buffer.from(JSON.stringify({...JSON.parse(plan()),document:{...JSON.parse(plan()).document,ownerID:'another'}}))]){
  const {ticket}=await reserve(f,s.team,s.folder,bytes,'Invalid.cgplan',planMime);f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));const response=await commit(f,s.team,ticket);assert.equal(response.status,400);
 }
 assert.equal(await sqlValue('select count(*)::int v from workspace_team_file_versions'),0);
}));

test('old reserve route refuses typed MIME and new reserve refuses extra keys/ordinary PDFs/foreign origin',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),bytes=plan(),p={teamId:s.team,teamRevision:s.state.teamRevision,key:'strict-typed-reserve',folderId:s.folder.id,folderRevision:s.folder.revision,fileId:null,fileRevision:0,name:'Plan.cgplan',mime:planMime,size:bytes.length,sha256:hash(bytes)},body={accountId:'peer',action:'reserve',p};
 assert.equal((await f.meta.POST(f.post('/api/work/team-files',body))).status,400);
 for(const value of [{...body,extra:true},{...body,p:{...p,extra:true}},{...body,p:{...p,name:'Plan.pdf',mime:'application/pdf'}}])assert.equal((await docs(f).POST(f.post('/api/work/team-files/documents',value))).status,400);
 assert.equal((await docs(f).POST(f.post('/api/work/team-files/documents',body,'peer','https://foreign.invalid'))).status,403);
}));

test('disabled documents gate blocks list, config, download and pending commit without Storage while legacy still works',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),{file}=await saved(f,s),{ticket}=await reserve(f,s.team,s.folder,plan(),'Pending.cgplan',planMime);const count=f.calls.filter(c=>c.download||c.sign).length;
 process.env.WORK_TEAM_DOCUMENTS_ENABLED='false';try{
  assert.equal((await docs(f).GET(f.get('/api/work/team-files/documents?team='+s.team))).status,503);
  assert.equal((await config(f).GET(f.get('/api/work/team-files/documents/config?team='+s.team))).status,503);
  assert.equal((await reader(f).GET(f.get(selectedURL(s.team,file)),{params:Promise.resolve({id:file.id})})).status,503);
  assert.equal((await commit(f,s.team,ticket)).status,503);assert.equal(f.calls.filter(c=>c.download||c.sign).length,count);
  assert.equal((await f.meta.GET(f.get('/api/work/team-files?team='+s.team))).status,200);
 }finally{process.env.WORK_TEAM_DOCUMENTS_ENABLED='true';}
}));


test('selected metadata returns the canonical folder in the existing list envelope and rejects ambiguous file selectors',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),{file}=await saved(f,s);await saved(f,s,plan(),'Other.cgplan');
 const url='/api/work/team-files/documents?team='+s.team+'&file='+file.id;
 const response=await docs(f).GET(f.get(url));assert.equal(response.status,200);const body=await response.json();
 assert.deepEqual(body.files,[file]);assert.equal(body.files[0].folderId,s.folder.id);assert.equal(body.nextCursor,null);assert.deepEqual(body.folders,s.state.folders);
 for(const suffix of ['&file='+file.id.replace(/.$/,'g'),'&file='+file.id])assert.equal((await docs(f).GET(f.get(url+suffix))).status,400);
 const absent=await docs(f).GET(f.get('/api/work/team-files/documents?team='+s.team+'&file=00000000-0000-0000-0000-000000000000'));assert.equal(absent.status,200);assert.deepEqual((await absent.json()).files,[]);
 await changeTeam('actor','remove_member',s.team,{userId:'peer'});assert.equal((await docs(f).GET(f.get(url))).status,404);
}));

test('configured native environment survives the actual reserve/commit/download route without rewriting bytes',()=>tx(async()=>{
 const f=fixture(),s=await setup(f);
 for(const [name,mime] of [['street-practical.cgplan',planMime],['unused-base.cgshot','application/vnd.cinegenius.shotmaker+json']]){
  const bytes=readFileSync(new URL('./fixtures/team-light-environment/native-r2/'+name,import.meta.url));
  const {file}=await saved(f,s,bytes,name,mime);
  const response=await reader(f).GET(f.get(selectedURL(s.team,file)),{params:Promise.resolve({id:file.id})});
  assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 }
 const advertised=await (await features(f).GET(f.get('/api/work/team-files/documents/features?team='+s.team))).json();
 assert.ok(advertised.formats.every(row=>row.features.includes('floorplan-light-environment-v1')));
 assert.ok(advertised.formats[1].features.includes('shotmaker-lighting-v1'));
 assert.ok(advertised.formats.every(row=>row.features.includes('camera-bodies-v1')));
}));

test('invalid environment bytes cannot commit even with matching reserved size and hash',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),value=JSON.parse(readFileSync(new URL('./fixtures/team-light-environment/native-r2/street-practical.cgplan',import.meta.url)));
 value.document.objects[0].environment.practical.lamp.kelvin=999;
 const bytes=Buffer.from(JSON.stringify(value)),{ticket}=await reserve(f,s.team,s.folder,bytes,'Invalid.cgplan',planMime);
 f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));const before=f.calls.length;
 const response=await commit(f,s.team,ticket);assert.equal(response.status,400);
 assert.ok(!f.calls.slice(before).some(call=>call.action==='commit_upload'));
}));

test('feature discovery never substitutes for current membership during a configured source commit',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),bytes=readFileSync(new URL('./fixtures/team-light-environment/native-r2/street-practical.cgplan',import.meta.url));
 assert.equal((await features(f).GET(f.get('/api/work/team-files/documents/features?team='+s.team))).status,200);
 const {ticket}=await reserve(f,s.team,s.folder,bytes,'Practical.cgplan',planMime);f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));
 f.set({afterDownload:()=>changeTeam('actor','remove_member',s.team,{userId:'peer'})});
 assert.equal((await commit(f,s.team,ticket)).status,404);
}));

test('actual native Body originals in every placement survive document reserve/commit/download unchanged',()=>tx(async()=>{
 const f=fixture(),s=await setup(f);
 for(const name of ['floor-body-only.cgplan','floor-env-body.cgplan','shot-profile-only.cgshot','shot-shot-only.cgshot','shot-setup-camera-only.cgshot','shot-unused-base-body.cgshot','shot-env-body-rig.cgshot']){
  const bytes=readFileSync(new URL('./fixtures/team-camera-body/native-r1/'+name,import.meta.url)),mime=name.endsWith('.cgplan')?planMime:'application/vnd.cinegenius.shotmaker+json';
  const {file}=await saved(f,s,bytes,name,mime),response=await reader(f).GET(f.get(selectedURL(s.team,file)),{params:Promise.resolve({id:file.id})});
  assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 }
 const advertised=await (await features(f).GET(f.get('/api/work/team-files/documents/features?team='+s.team))).json();
 assert.deepEqual(advertised.formats.map(row=>row.features.length),[16,23]);
}));

test('native-rejected Body source cannot commit even with exact reserved size and hash',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),bytes=readFileSync(new URL('./fixtures/team-camera-body/native-r1/parity/future-id-terminal-lf.cgshot',import.meta.url));
 const {ticket}=await reserve(f,s.team,s.folder,bytes,'InvalidBody.cgshot','application/vnd.cinegenius.shotmaker+json');
 f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));const before=f.calls.length;
 assert.equal((await commit(f,s.team,ticket)).status,400);assert.ok(!f.calls.slice(before).some(call=>call.action==='commit_upload'));
}));

test('native32 photometry survives authorized reserve/commit/download and exact capability discovery',()=>tx(async()=>{
 const f=fixture(),s=await setup(f);
 for(const name of ['practical-floor.cgplan','rig-only-shot.cgshot','unused-base-shot.cgshot','combined-env-sketch-rig.cgshot']){
  const bytes=readFileSync(new URL('./fixtures/team-photometry/native-r3/'+name,import.meta.url)),mime=name.endsWith('.cgplan')?planMime:'application/vnd.cinegenius.shotmaker+json';
  const {file}=await saved(f,s,bytes,name,mime),response=await reader(f).GET(f.get(selectedURL(s.team,file)),{params:Promise.resolve({id:file.id})});
  assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 }
 const advertised=await (await features(f).GET(f.get('/api/work/team-files/documents/features?team='+s.team))).json();
 assert.deepEqual(advertised.formats.map(row=>row.features.length),[16,23]);
 assert.ok(advertised.formats.every(row=>row.features.includes('lighting-photometry-v1')));
 await changeTeam('actor','remove_member',s.team,{userId:'peer'});
 assert.equal((await features(f).GET(f.get('/api/work/team-files/documents/features?team='+s.team))).status,404);
}));

test('native-rejected photometry cannot commit even when its reserved byte hash is correct',()=>tx(async()=>{
 const f=fixture(),s=await setup(f),bytes=readFileSync(new URL('./fixtures/team-photometry/native-r3/malformed/assets/027a564c-2481-81a3-a4e6-4fb22436d932.cgshot',import.meta.url));
 const {ticket}=await reserve(f,s.team,s.folder,bytes,'InvalidPhotometry.cgshot','application/vnd.cinegenius.shotmaker+json');
 f.objects.set('workspace-team-files|'+ticket.upload.path,new Blob([bytes]));const before=f.calls.length;
 assert.equal((await commit(f,s.team,ticket)).status,400);assert.ok(!f.calls.slice(before).some(call=>call.action==='commit_upload'));
}));

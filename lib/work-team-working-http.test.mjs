import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {createTeamErasureDb} from './team-file-erasure-base-fixture.mjs';
const require=createRequire(import.meta.url),ts=require('typescript'),{NextRequest,NextResponse}=require('next/server.js');
const root=process.cwd(),oldEnv={};let h,seq=0;
const fixtureRoot=process.env.CG_WORKING_FIXTURES,hash=b=>createHash('sha256').update(b).digest('hex');
before(async()=>{
 for(const [k,v] of Object.entries({WORK_TEAM_FILES_ENABLED:'true',WORK_TEAM_DOCUMENTS_ENABLED:'true',WORK_TEAM_WORKING_ENABLED:'true',NEXT_PUBLIC_SUPABASE_URL:'https://synthetic.supabase.co'})){oldEnv[k]=process.env[k];process.env[k]=v;}
 h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:resolve(root,'supabase/migrations/20261125165142_account_erasure_requests.sql'),teamFilesMigrationPath:resolve(root,'supabase/migrations/20261126084543_workspace_team_files.sql'),expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 for(const f of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql','20261202160054_workspace_team_editable_documents.sql','20261203085421_workspace_team_permanent_delete.sql','20261203104132_workspace_team_layout.sql'])await h.pg.exec(readFileSync(resolve(root,'supabase/migrations',f),'utf8'));
 await h.pg.exec(readFileSync(process.env.CG_WORKING_SQL,'utf8'));await h.pg.exec('update workspace_team_file_working_runtime set enabled=true');
 await h.pg.exec("UPDATE workspace_team_file_purge_private.runtime SET enabled=true,team_delete_enabled=true,chat_writer_since=clock_timestamp()-interval '1 day',writer_since=clock_timestamp()-interval '1 day',finish_grace_seconds=0,evidence='SYNTHETIC fixture only; no production approval',reviewed_fingerprint=workspace_team_file_purge_private.fingerprint()");
});
after(async()=>{await h?.close();for(const [k,v] of Object.entries(oldEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};

function fixture(){
 let actor='actor',session='session-actor',limited=false,hook=null,lost=false;
 const objects=new Map(),calls=[],modules=new Map();
 const database={
  async rpc(name,a){calls.push({kind:'rpc',name,action:a.p_action});assert.ok(['workspace_team_file_working_v1','workspace_team_file_working_disposition'].includes(name));const save='http_'+(++seq);await h.pg.exec('SAVEPOINT '+save);let value;
   try{value=name==='workspace_team_file_working_v1'?await h.value('select workspace_team_file_working_v1($1,$2,$3,$4::jsonb) v',[a.p_actor,a.p_session_hash,a.p_action,JSON.stringify(a.p)]):await h.value('select workspace_team_file_working_disposition($1,$2,$3::jsonb) v',[a.p_actor,a.p_session_hash,JSON.stringify(a.p)]);await h.pg.exec('RELEASE SAVEPOINT '+save);}
   catch(e){await h.pg.exec('ROLLBACK TO SAVEPOINT '+save);await h.pg.exec('RELEASE SAVEPOINT '+save);return {data:null,error:{code:e.code}};}
   if(lost&&a.p_action==='commit'){lost=false;return {data:null,error:{code:'SYNTHETIC_LOST_RESPONSE'}};}return {data:value,error:null};
  },
  storage:{from(bucket){return {
   async createSignedUploadUrl(path,{upsert}){calls.push({kind:'sign',bucket,path,upsert});if(hook){const h=hook;hook=null;await h();}return {data:{path,token:'SYNTHETIC',signedUrl:'https://synthetic.supabase.co/storage/v1/object/upload/sign/'+bucket+'/'+path+'?token=SYNTHETIC'},error:null};},
   async download(path){calls.push({kind:'download',bucket,path});const b=objects.get(bucket+'|'+path);return b?{data:new Blob([b]),error:null}:{data:null,error:{code:'not_found'}};},
  };}},
 };
 const mocks={
  'server-only':{},'@clerk/nextjs/server':{auth:async()=>({userId:actor,sessionId:session})},
  '@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:NextResponse.json({},{status:401})},'@/lib/db':{db:database},
  '@/lib/rateLimit':{rateLimit:async()=>({allowed:!limited})},'next-intl/server':{getTranslations:async ns=>key=>ns+'.'+key},
  '@/lib/messaging-backend':{MESSAGING_HEADERS:{'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'},messagingAccountId:v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)},
 };
 function load(file){
  if(modules.has(file))return modules.get(file);if(file.endsWith('.json'))return JSON.parse(readFileSync(resolve(root,file),'utf8'));
  const source=readFileSync(resolve(root,file),'utf8'),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,m={exports:{}};
  const local=n=>{if(n in mocks)return mocks[n];if(n.startsWith('@/lib/'))return load('lib/'+n.slice(6)+'.ts');if(n.startsWith('./'))return load(resolve(dirname('/'+file),n).slice(1)+(n.endsWith('.json')?'':'.ts'));return require(n);};
  new Function('require','module','exports',code)(local,m,m.exports);modules.set(file,m.exports);return m.exports;
 }
 const route=n=>load('app/api/work/team-files/working/'+n+'route.ts');
 const get=(path,account=actor)=>new NextRequest('https://app.invalid'+path,{headers:{'X-Team-Account':account??''}});
 const post=(path,body,account=actor,origin='https://app.invalid')=>new NextRequest('https://app.invalid'+path,{method:'POST',body:typeof body==='string'?body:JSON.stringify(body),headers:{'X-Team-Account':account??'','Origin':origin,'Content-Type':'application/json'}});
 return {route,get,post,objects,calls,readWorking(value,team){return load('lib/work-team-working-client.ts').readWorkingTeamListing(value,actor,team);},set(v){if('actor'in v){actor=v.actor;session='session-'+actor;}if('session'in v)session=v.session;if('limited'in v)limited=v.limited;if('hook'in v)hook=v.hook;if('lost'in v)lost=v.lost;},
  async put(ticket,bytes){const u=ticket.upload;assert.ok(u);assert.equal(u.upsert,false);objects.set(u.bucket+'|'+u.path,bytes);await h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[u.bucket,u.path,JSON.stringify({size:bytes.length,mimetype:ticket.mime})]);},
 };
}
const base='/api/work/team-files/working';
async function setup(f,file='draft-callSheet.json'){
 const team=(await h.teams('actor','create_team',{name:'SYNTHETIC HTTP team'})).teamId;let revision=(await h.teams('actor','team',{teamId:team})).revision;await h.teams('actor','invite',{teamId:team,revision,userId:'peer'});revision=(await h.teams('actor','team',{teamId:team})).revision;await h.teams('peer','accept',{teamId:team,revision});
 const data=readFileSync(resolve(fixtureRoot,file)),manifest=JSON.parse(data),list=await (await f.route('').GET(f.get(base+'?team='+team))).json(),folder=list.folders.find(v=>v.tool===manifest.tool);
 return {team,data,manifest,p:{teamId:team,teamRevision:list.teamRevision,folderId:folder.id,folderRevision:folder.revision,fileId:null,fileRevision:0,versionId:null,key:'synthetic-http-'+(++seq),name:'Synthetic-'+seq+'.cgwork',tool:manifest.tool,size:data.length,sha256:hash(data),assets:manifest.assets}};
}
const context=id=>({params:Promise.resolve({id})});
async function begin(f,s){const r=await f.route('').POST(f.post(base,{version:1,accountId:'actor',p:s.p}));assert.equal(r.status,200,JSON.stringify(await r.clone().json()));return r.json();}
async function upload(f,s,b,assetId,bytes){const path=base+'/uploads/'+b.bundleId,body={version:1,accountId:'actor',teamId:s.team,assetId};const t=await f.route('uploads/[id]/ticket/').POST(f.post(path+'/ticket',body),context(b.bundleId));assert.equal(t.status,200,JSON.stringify(await t.clone().json()));const ticket=await t.json();if(ticket.state==='assetReady')return ticket;await f.put(ticket,bytes);return f.route('uploads/[id]/commit/').POST(f.post(path+'/commit',body),context(b.bundleId));}
async function saved(f,s){const b=await begin(f,s);for(const a of s.manifest.assets){const r=await upload(f,s,b,a.id.toLowerCase(),readFileSync(resolve(fixtureRoot,a.id.toLowerCase()+'.bin')));assert.equal(r.status,200,JSON.stringify(await r.clone().json()));}const response=await upload(f,s,b,null,s.data);return {b,response};}

test('all actual working routes retain account/origin/rate gates; disabled rollout performs no provider IO',tx(async()=>{
 const f=fixture(),s=await setup(f);for(const [account,origin,status] of [['peer','https://app.invalid',403],['actor','https://foreign.invalid',403]])assert.equal((await f.route('').POST(f.post(base,{version:1,accountId:'actor',p:s.p},account,origin))).status,status);
 f.set({limited:true});assert.equal((await f.route('').GET(f.get(base+'?team='+s.team))).status,429);f.set({limited:false});const count=f.calls.length;
 process.env.WORK_TEAM_WORKING_ENABLED='false';try{assert.equal((await f.route('').GET(f.get(base+'?team='+s.team))).status,503);assert.equal((await f.route('config/').GET(f.get(base+'/config?team='+s.team))).status,503);assert.equal((await f.route('').POST(f.post(base,{version:1,accountId:'actor',p:s.p}))).status,503);assert.equal(f.calls.length,count);}finally{process.env.WORK_TEAM_WORKING_ENABLED='true';}
}));
test('new capability advertises all eight tools and bounded manifest separately from unchanged legacy formats',tx(async()=>{
 const f=fixture(),s=await setup(f),r=await f.route('config/').GET(f.get(base+'/config?team='+s.team));assert.equal(r.status,200);const v=await r.json();assert.equal(v.kind,'team_working_config');assert.equal(v.tools.length,8);assert.equal(v.manifest.maxBytes,16777216);assert.equal(v.storageOrigin,'https://synthetic.supabase.co');assert.match(r.headers.get('cache-control'),/no-store/);
}));
test('real route→SDK binding→SQL pipeline stores and returns one complete exact working draft',tx(async()=>{
 const f=fixture(),s=await setup(f),{response}=await saved(f,s);assert.equal(response.status,200,JSON.stringify(await response.clone().json()));const done=await response.json(),file=done.file;const actualList=await (await f.route('').GET(f.get(base+'?team='+s.team))).json();assert.deepEqual(f.readWorking(actualList,s.team).files[0],file);
 const path=base+'/files/'+file.id+'?'+new URLSearchParams({team:s.team,version:file.versionId,revision:String(file.revision)}),read=await f.route('files/[id]/').GET(f.get(path),context(file.id));assert.equal(read.status,200);assert.equal(read.headers.get('x-team-content-sha256'),hash(s.data));assert.match(read.headers.get('content-disposition'),/^attachment/);assert.deepEqual(Buffer.from(await read.arrayBuffer()),s.data);
 assert.equal((await (await f.route('').GET(f.get(base+'?team='+s.team))).json()).files.length,1);
}));
test('actual Continuity HTTP pipeline preserves four originals/thumbnails and canonical first parents',tx(async()=>{
 const f=fixture(),s=await setup(f,'continuity.json'),{response}=await saved(f,s);assert.equal(response.status,200,JSON.stringify(await response.clone().json()));const done=await response.json();
 const media=await h.rows('select * from media_assets where source_type=$1',['workspace_team_file']);assert.equal(media.length,4);assert.ok(media.every(a=>a.owner_user_id==='actor'&&a.source_type==='workspace_team_file'));
 for(const a of s.manifest.assets){const id=a.id.toLowerCase(),path=base+'/files/'+done.file.id+'?'+new URLSearchParams({team:s.team,version:done.file.versionId,revision:'1',asset:id}),r=await f.route('files/[id]/').GET(f.get(path),context(done.file.id));assert.equal(r.status,200);assert.equal(hash(Buffer.from(await r.arrayBuffer())),a.sha256);}
 assert.equal(f.calls.filter(v=>v.kind==='sign'&&v.bucket==='protected-media').length,4);assert.equal(f.calls.filter(v=>v.kind==='sign'&&v.bucket==='workspace-team-files').length,1);
}));
test('strict request and selector parsing rejects extra/duplicate keys before Storage',tx(async()=>{
 const f=fixture(),s=await setup(f),count=f.calls.filter(c=>c.kind==='sign').length;
 for(const body of [{version:1,accountId:'actor',p:{...s.p,url:'https://foreign.invalid'}},{version:1,accountId:'actor',p:s.p,extra:true},'{"version":1,"version":1,"accountId":"actor","p":{}}'])assert.equal((await f.route('').POST(f.post(base,body))).status,400);
 assert.equal((await f.route('').GET(f.get(base+'?team='+s.team+'&team='+s.team))).status,400);
 assert.equal(f.calls.filter(c=>c.kind==='sign').length,count);
}));
test('actual lost commit response is recovered read-only from the same bundle',tx(async()=>{
 const f=fixture(),s=await setup(f),b=await begin(f,s);for(const a of s.manifest.assets)await upload(f,s,b,a.id.toLowerCase(),readFileSync(resolve(fixtureRoot,a.id.toLowerCase()+'.bin')));f.set({lost:true});const r=await upload(f,s,b,null,s.data);assert.equal(r.status,503);
 const before=f.calls.filter(c=>c.action==='commit').length,status=await f.route('uploads/[id]/').GET(f.get(base+'/uploads/'+b.bundleId+'?team='+s.team),context(b.bundleId));assert.equal(status.status,200);assert.equal((await status.json()).state,'committed');assert.equal(f.calls.filter(c=>c.action==='commit').length,before);assert.equal(await h.value('select count(*)::integer v from workspace_team_files where team_id=$1',[s.team]),1);
}));

test('actual resolve and resume routes separate fresh-session read proof from new write permission',tx(async()=>{
 const f=fixture(),s=await setup(f),b=await begin(f,s),body={version:1,accountId:'actor',teamId:s.team,requestKey:s.p.key,sha256:s.p.sha256};
 f.set({session:'synthetic-new-session'});
 const resolve=await f.route('uploads/resolve/').POST(f.post(base+'/uploads/resolve',body));assert.equal(resolve.status,200);assert.equal((await resolve.json()).bundleId,b.bundleId);
 const path=base+'/uploads/'+b.bundleId,ticketBody={version:1,accountId:'actor',teamId:s.team,assetId:s.manifest.assets[0].id.toLowerCase()};
 assert.equal((await f.route('uploads/[id]/ticket/').POST(f.post(path+'/ticket',ticketBody),context(b.bundleId))).status,404);
 const resumed=await f.route('uploads/[id]/resume/').POST(f.post(path+'/resume',body),context(b.bundleId));assert.equal(resumed.status,200);assert.equal((await resumed.json()).state,'pending');
 assert.equal((await f.route('uploads/[id]/ticket/').POST(f.post(path+'/ticket',ticketBody),context(b.bundleId))).status,200);
 process.env.WORK_TEAM_WORKING_ENABLED='false';try{
  assert.equal((await f.route('uploads/resolve/').POST(f.post(base+'/uploads/resolve',body))).status,200);
  assert.equal((await f.route('uploads/[id]/resume/').POST(f.post(path+'/resume',body),context(b.bundleId))).status,503);
 }finally{process.env.WORK_TEAM_WORKING_ENABLED='true';}
}));
test('actual minimal working-disposition endpoint stays read-only and closed after a team purge is accepted',tx(async()=>{
 const f=fixture(),s=await setup(f),b=await begin(f,s),p={teamId:s.team,kind:'team',id:s.team},sessionHash=hash(Buffer.from('session-actor'));
 const purge=(action,p)=>h.value('select workspace_team_file_purges_v1($1,$2,$3,$4::jsonb) v',['actor',sessionHash,action,JSON.stringify(p)]);
 const preview=(await purge('preview',p)).preview;
 await purge('purge_team',{teamId:s.team,id:s.team,confirmed:true,key:'synthetic-http-purge-'+(++seq),digest:preview.digest,teamRevision:preview.teamRevision,filesRevision:preview.filesRevision,revision:preview.revision});
 const body={version:1,accountId:'actor',teamId:s.team,requestKey:s.p.key,sha256:s.p.sha256,bundleId:null};
 process.env.WORK_TEAM_WORKING_ENABLED='false';process.env.WORK_TEAM_FILES_ENABLED='false';try{
  const response=await f.route('uploads/disposition/').POST(f.post(base+'/uploads/disposition',body));assert.equal(response.status,200);
  const v=await response.json();assert.equal(v.state,'deleting');assert.equal(v.bundleId,null);assert.equal(v.readOnly,true);assert.equal(Object.keys(v).length,9);assert.match(response.headers.get('cache-control'),/no-store/);
  assert.equal((await f.route('uploads/disposition/').POST(f.post(base+'/uploads/disposition',{...body,bundleId:b.bundleId}))).status,200);
  f.set({actor:'peer'});const other=await f.route('uploads/disposition/').POST(f.post(base+'/uploads/disposition',{...body,accountId:'peer'}));assert.equal(other.status,200);assert.equal((await other.json()).state,'unresolved');
  assert.equal((await f.route('uploads/disposition/').POST(f.post(base+'/uploads/disposition',{...body,accountId:'peer',extra:true}))).status,400);
 }finally{process.env.WORK_TEAM_WORKING_ENABLED='true';process.env.WORK_TEAM_FILES_ENABLED='true';}
}));

test('actual working routes preserve the complete configured Shotmaker source, including an unused environment base',tx(async()=>{
 const native=resolve(root,'lib/fixtures/team-light-environment/native-r2'),f=fixture(),s=await setup(f,resolve(native,'unused-base.cgw')),b=await begin(f,s);
 for(const a of s.manifest.assets){const source=readFileSync(resolve(native,'assets',a.id.toLowerCase()+'.cgshot'));assert.equal(hash(source),a.sha256);const response=await upload(f,s,b,a.id.toLowerCase(),source);assert.equal(response.status,200,JSON.stringify(await response.clone().json()));}
 const response=await upload(f,s,b,null,s.data);assert.equal(response.status,200,JSON.stringify(await response.clone().json()));const done=await response.json();
 for(const a of s.manifest.assets){const path=base+'/files/'+done.file.id+'?'+new URLSearchParams({team:s.team,version:done.file.versionId,revision:String(done.file.revision),asset:a.id.toLowerCase()}),read=await f.route('files/[id]/').GET(f.get(path),context(done.file.id));assert.equal(read.status,200);assert.equal(hash(Buffer.from(await read.arrayBuffer())),a.sha256);}
}));

test('a valid working frame and matching hashes cannot authorize invalid environment source bytes',tx(async()=>{
 const native=resolve(root,'lib/fixtures/team-light-environment/native-r2'),f=fixture(),s=await setup(f,resolve(native,'street-practical.cgw')),asset=s.manifest.assets[0];
 const value=JSON.parse(readFileSync(resolve(native,'assets',asset.id.toLowerCase()+'.cgplan')));value.document.objects[0].environment.practical.lamp.dimmer=2;
 const bad=Buffer.from(JSON.stringify(value));asset.size=bad.length;asset.sha256=hash(bad);s.data=Buffer.from(JSON.stringify(s.manifest));s.p.size=s.data.length;s.p.sha256=hash(s.data);
 const b=await begin(f,s),before=f.calls.length,source=await upload(f,s,b,asset.id.toLowerCase(),bad);assert.ok(source.status>=400);assert.ok(!f.calls.slice(before).some(c=>c.action==='asset_commit'));
 const complete=await upload(f,s,b,null,s.data);assert.equal(complete.status,409);assert.equal((await (await f.route('').GET(f.get(base+'?team='+s.team))).json()).files.length,0);
}));

test('actual native Body plus environment and complete rig keeps its working source bytes through all routes',tx(async()=>{
 const native=resolve(root,'lib/fixtures/team-camera-body/native-r1'),f=fixture(),s=await setup(f,resolve(native,'shot-env-body-rig.cgw')),b=await begin(f,s);
 for(const a of s.manifest.assets){const source=readFileSync(resolve(native,'assets',a.id.toLowerCase()+'.cgshot'));assert.equal(hash(source),a.sha256);const response=await upload(f,s,b,a.id.toLowerCase(),source);assert.equal(response.status,200,JSON.stringify(await response.clone().json()));}
 const response=await upload(f,s,b,null,s.data);assert.equal(response.status,200,JSON.stringify(await response.clone().json()));const done=await response.json();
 for(const a of s.manifest.assets){const path=base+'/files/'+done.file.id+'?'+new URLSearchParams({team:s.team,version:done.file.versionId,revision:String(done.file.revision),asset:a.id.toLowerCase()}),read=await f.route('files/[id]/').GET(f.get(path),context(done.file.id));assert.equal(read.status,200);assert.equal(hash(Buffer.from(await read.arrayBuffer())),a.sha256);}
}));

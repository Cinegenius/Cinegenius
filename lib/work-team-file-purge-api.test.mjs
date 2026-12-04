import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),require=createRequire(import.meta.url),ts=require('typescript');
const{NextRequest,NextResponse}=require('next/server.js');
const team='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',job='33333333-3333-4333-8333-333333333333',token='44444444-4444-4444-8444-444444444444',targetId='55555555-5555-4555-8555-555555555555';
function load(relative,mocks,modules=new Map()){
 if(modules.has(relative))return modules.get(relative);
 const output=ts.transpileModule(readFileSync(resolve(root,relative),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true},reportDiagnostics:true});assert.equal(output.diagnostics?.length??0,0);
 const mod={exports:{}};const local=name=>name in mocks?mocks[name]:name.startsWith('@/lib/')?load('lib/'+name.slice(6)+'.ts',mocks,modules):name.startsWith('./')?load(relative.slice(0,relative.lastIndexOf('/')+1)+name.slice(2)+'.ts',mocks,modules):require(name);
 new Function('require','module','exports',output.outputText)(local,mod,mod.exports);modules.set(relative,mod.exports);return mod.exports;
}
function apiFixture(){
 let actor='actor',session='session-actor',allowed=true,result=null,sqlError=null;const calls=[];
 const db={rpc:async(name,p)=>{calls.push({name,p});return{data:result,error:sqlError};},storage:{from(){throw Error('API must not use Storage');}}};
 // This legacy projection suite keeps its original IO boundary; the actual new
 // restore orchestration + SQL/session/HTTP path has a separate integrated suite.
 const mocks={'@/lib/work-team-restore-server':{acceptTeamPurgeWithRestoreFence:async(_c,_p,accept)=>accept()},'server-only':{},'@clerk/nextjs/server':{auth:async()=>({userId:actor,sessionId:session})},'@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:NextResponse.json({},{status:401})},'@/lib/db':{db},'@/lib/rateLimit':{rateLimit:async()=>({allowed})},'next-intl/server':{getTranslations:async()=>k=>k},'@/lib/messaging-backend':{MESSAGING_HEADERS:{'Cache-Control':'private, no-store'},messagingAccountId:v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)}};
 const route=load('app/api/work/team-files/purges/route.ts',mocks),old=load('lib/work-team-file-api.ts',mocks);
 const get=(query='team='+team+'&id='+job,account=actor)=>new NextRequest('https://app.invalid/api/work/team-files/purges?'+query,{headers:{'X-Team-Account':account??''}});
 const post=(body,origin='https://app.invalid',account=actor)=>new NextRequest('https://app.invalid/api/work/team-files/purges',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json','X-Team-Account':account??'',Origin:origin}});
 return{route,old,calls,get,post,set(v){if('actor'in v)actor=v.actor;if('session'in v)session=v.session;if('allowed'in v)allowed=v.allowed;if('result'in v)result=v.result;if('sqlError'in v)sqlError=v.sqlError;}};
}
const preview={version:1,accountId:'actor',teamId:team,preview:{kind:'file',id,name:'Plan.pdf',teamRevision:3,filesRevision:4,revision:1,digest:'d'.repeat(64),files:1,folders:0,versions:2,bytes:64}};
const confirmation={accountId:'actor',teamId:team,action:'purge_file',id,teamRevision:3,filesRevision:4,revision:1,digest:'d'.repeat(64),key:'permanent-key-123',confirmed:true};
const receipt=state=>({version:1,accountId:'actor',teamId:team,purge:{id:job,state}});
const oldFlag=process.env.WORK_TEAM_FILES_ENABLED;
try{
 test('actual status works while UI flag is off; changed account, signout, missing session/rate fail before RPC',async()=>{
  process.env.WORK_TEAM_FILES_ENABLED='false';const f=apiFixture();f.set({result:receipt('pending')});assert.equal((await f.route.GET(f.get())).status,200);assert.equal(f.calls.length,1);assert.equal((await f.route.POST(f.post(confirmation))).status,503);f.calls.length=0;
  f.set({actor:null});assert.equal((await f.route.GET(f.get())).status,401);f.set({actor:'actor',session:null});assert.equal((await f.route.GET(f.get())).status,401);f.set({session:'valid'});assert.equal((await f.route.GET(f.get(undefined,'other'))).status,403);f.set({allowed:false});assert.equal((await f.route.GET(f.get())).status,429);assert.equal(f.calls.length,0);
 });
 test('preview projection strips server data and confirmation always202 even a completed replay; fresh GET verifies result',async()=>{
  process.env.WORK_TEAM_FILES_ENABLED='true';const f=apiFixture();f.set({result:{...preview,secret:'private',preview:{...preview.preview,storagePath:'secret'}}});const p=await f.route.POST(f.post({accountId:'actor',teamId:team,action:'preview',kind:'file',id}));assert.equal(p.status,200);assert.deepEqual(await p.json(),preview);f.set({result:{...receipt('completed'),token:'secret',purge:{...receipt('completed').purge,path:'secret'}}});const c=await f.route.POST(f.post(confirmation));assert.equal(c.status,202);assert.deepEqual(await c.json(),receipt('completed'));const g=await f.route.GET(f.get());assert.equal(g.status,200);assert.match(g.headers.get('cache-control'),/no-store/);assert.deepEqual(await g.json(),receipt('completed'));assert.equal(f.calls[1].p.p_session_hash,createHash('sha256').update('session-actor').digest('hex'));
 });
 test('lost-ACK lookup uses same key, exact single selector, no new mutation, current SQL membership errors map404',async()=>{
  const f=apiFixture();f.set({result:receipt('running')});assert.equal((await f.route.GET(f.get('team='+team+'&key=permanent-key-123'))).status,200);assert.deepEqual(f.calls[0].p.p,{teamId:team,key:'permanent-key-123'});for(const q of ['team='+team,'team='+team+'&id='+job+'&key=permanent-key-123','team=bad&id='+job])assert.equal((await f.route.GET(f.get(q))).status,400);f.set({sqlError:{code:'PT404'}});assert.equal((await f.route.GET(f.get())).status,404);
 });
 test('cross-origin, wrong account, malformed digest/revisions and legacy actions never mutate; malformed RPC denied',async()=>{
  const f=apiFixture();for(const body of [{...confirmation,confirmed:false},{...confirmation,digest:'x'},{...confirmation,revision:0},{...confirmation,action:'trash_file'},{...confirmation,accountId:'other'}])assert.ok([400,403].includes((await f.route.POST(f.post(body))).status));assert.equal((await f.route.POST(f.post(confirmation,'https://foreign.invalid'))).status,403);assert.equal(f.calls.length,0);f.set({result:{...receipt('pending'),accountId:'other'}});assert.equal((await f.route.GET(f.get())).status,503);f.set({result:{...preview,preview:{...preview.preview,folders:1}}});assert.equal((await f.route.POST(f.post({accountId:'actor',teamId:team,action:'preview',kind:'file',id}))).status,503);
  for(const action of ['trash_file','restore_file','trash_folder','restore_folder'])assert.throws(()=>f.old.teamFileMutation({accountId:'actor',action,p:{teamId:team,key:'legacy-key-123',teamRevision:3}},'actor'));
 });
}finally{if(oldFlag===undefined)delete process.env.WORK_TEAM_FILES_ENABLED;else process.env.WORK_TEAM_FILES_ENABLED=oldFlag;}
function workerFixture({mode='success',customTarget=null}={}){
 const calls=[],target=customTarget??{id:targetId,bucket:'workspace-team-files',path:team+'/'+id+'/original'};let confirmed=false;
 const db={rpc:async(name,p)=>{calls.push({rpc:p.p_action,p});let data;
  if(p.p_action==='claim')data={state:'claimed',id:job,teamId:team,token};else if(p.p_action==='next')data=mode==='waiting'?{state:'waiting'}:mode==='writerUnknown'?{state:'review'}:confirmed?{state:'ready'}:{state:'targets',targets:mode==='badPath'?[{...target,path:'another-team/'+id+'/original'}]:[target]};else if(p.p_action==='confirm'){if(mode==='ackUnknown')return{error:{code:'unknown'},data:null};confirmed=true;data={confirmed:true};}else if(p.p_action==='finish')data={state:mode==='finishUnknown'?'waiting':'completed'};else data={state:'deferred'};if(p.p_action!=='claim')data={...data,id:mode==='wrongJob'?id:job,teamId:team};return{data,error:null};},storage:{from(bucket){return{remove:async paths=>{calls.push({remove:paths,bucket});return{error:mode==='removeUnknown'?{code:'unknown'}:null};},info:async path=>{calls.push({info:path,bucket});return mode==='stillExists'?{data:{name:path},error:null}:['existsUnknown','removeUnknown'].includes(mode)?{data:null,error:{code:'unknown'}}:{data:null,error:{name:'StorageApiError',status:400,statusCode:'404',message:'Object not found'}};}};}}};
 const worker=load('lib/work-team-file-purge-worker.ts',{'server-only':{},'@/lib/db':{db}});return{worker,calls};
}
test('actual worker removes exact provider target, verifies absence, then SQL ACK and only then finishes',async()=>{const f=workerFixture();assert.deepEqual(await f.worker.runTeamFilePurgeSlice(),{state:'completed',removed:1});assert.deepEqual(f.calls.map(c=>c.rpc??(c.remove?'remove':'info')),['claim','next','remove','info','confirm','next','finish']);});
for(const mode of ['removeUnknown','existsUnknown','stillExists','ackUnknown','badPath','writerUnknown','waiting','finishUnknown','wrongJob'])test('actual worker cannot complete '+mode,async()=>{const f=workerFixture({mode}),result=await f.worker.runTeamFilePurgeSlice();assert.notEqual(result.state,'completed');if(['badPath','writerUnknown','waiting'].includes(mode))assert.equal(f.calls.some(c=>c.remove),false);if(['removeUnknown','existsUnknown','stillExists'].includes(mode))assert.equal(f.calls.some(c=>c.rpc==='confirm'),false);assert.equal(f.calls.some(c=>c.rpc==='defer'),true);});
test('purge cron is separately gated from UI flag and rejects unauthorized calls',async()=>{
 const env={CRON_SECRET:'fixture-secret',VERCEL_ENV:'production',WORK_TEAM_FILES_ENABLED:'false',WORK_TEAM_FILES_PURGE_CRON_ENABLED:'true'};let count=0;const{createAppServiceCron}=load('lib/app-service-cron.ts',{}),handler=createAppServiceCron('WORK_TEAM_FILES_PURGE_CRON_ENABLED',async()=>{count++;return{state:'pending'};},env);assert.equal((await handler(new Request('https://app.invalid',{headers:{authorization:'Bearer fixture-secret'}}))).status,200);assert.equal(count,1);env.WORK_TEAM_FILES_PURGE_CRON_ENABLED='false';await handler(new Request('https://app.invalid',{headers:{authorization:'Bearer fixture-secret'}}));assert.equal(count,1);assert.equal((await handler(new Request('https://app.invalid'))).status,401);
});

test('canonical working HEIC original reaches actual remove/metadata proof/SQL completion',async()=>{const target={id:targetId,bucket:'protected-media',path:'user_Synthetic/'+id.replaceAll('-','')+'.heic'},f=workerFixture({customTarget:target});assert.deepEqual(await f.worker.runTeamFilePurgeSlice(),{state:'completed',removed:1});assert.deepEqual(f.calls.find(v=>v.remove),{remove:[target.path],bucket:target.bucket});});
test('HEIC allowance does not accept other paths, suffixes or buckets',async()=>{for(const [bucket,path]of [['protected-media','../other/image.heic'],['protected-media','user_Synthetic/'+id.replaceAll('-','')+'.heif'],['message-documents','user_Synthetic/'+id.replaceAll('-','')+'.heic']]){const f=workerFixture({customTarget:{id:targetId,bucket,path}});assert.notEqual((await f.worker.runTeamFilePurgeSlice()).state,'completed');assert.equal(f.calls.some(v=>v.remove),false);}});

function cleanupFixture(mode='success'){
 const calls=[];const db={rpc:async(_name,p)=>{calls.push(p.p_action);if(p.p_action==='claim')return {data:{state:'claimed',uploadId:id,teamId:team,token},error:null};if(p.p_action==='next')return {data:{state:'target',uploadId:mode==='foreignJob'?job:id,teamId:team,bucket:'protected-media',path:mode==='badPath'?'foreign/../file.heic':'user_Synthetic/'+targetId.replaceAll('-','')+'.heic'},error:null};return mode==='ackLost'?{data:null,error:{code:'unknown'}}:{data:{state:'cleaned',uploadId:id,teamId:team},error:null};},storage:{from(bucket){return {remove:async paths=>{calls.push({remove:paths,bucket});return {error:mode==='removeLost'?{code:'unknown'}:null}},info:async()=>{calls.push('info');return mode==='present'?{data:{name:'exists'},error:null}:mode==='generic400'?{data:null,error:{name:'StorageApiError',status:400,statusCode:'400',message:'Bad request'}}:{data:null,error:{name:'StorageApiError',status:400,statusCode:'404',message:'Object not found'}}}}}}};return {calls,worker:load('lib/work-team-working-cleanup.ts',{'server-only':{},'@/lib/db':{db}})};
}
test('actual expired-transfer worker requires exact canonical HEIC removal, GET object404 and bound SQL acknowledgment',async()=>{const f=cleanupFixture();assert.deepEqual(await f.worker.runWorkingExpiredCleanupSlice(),{state:'cleaned',removed:1});assert.deepEqual(f.calls.map(v=>typeof v==='string'?v:'remove'),['claim','next','remove','info','confirm']);});
for(const mode of ['foreignJob','badPath','present','generic400','ackLost'])test('expired-transfer worker never reports reclamation for '+mode,async()=>{const f=cleanupFixture(mode);assert.deepEqual(await f.worker.runWorkingExpiredCleanupSlice(),{state:'review',removed:0});if(['foreignJob','badPath'].includes(mode))assert.equal(f.calls.some(v=>v?.remove),false);if(['present','generic400','removeLost'].includes(mode))assert.equal(f.calls.includes('confirm'),false);});

test('lost delete ACK is recoverable only with independent exact-path object404 proof',async()=>{const f=cleanupFixture('removeLost');assert.deepEqual(await f.worker.runWorkingExpiredCleanupSlice(),{state:'cleaned',removed:1});assert.ok(f.calls.includes('info'));assert.ok(f.calls.includes('confirm'));});

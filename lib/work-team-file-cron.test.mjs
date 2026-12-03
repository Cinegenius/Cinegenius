import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const own=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const backend=fs.existsSync(path.join(own,'lib/work-team-file-cleanup.ts'))
 ? own
 : process.env.WORK_TEAM_FILES_CRON_TEST_BACKEND_ROOT;
if(!backend || !path.isAbsolute(backend) || !fs.existsSync(path.join(backend,'lib/work-team-file-cleanup.ts'))) {
 throw Error('Install the Team files backend in this repository, or set WORK_TEAM_FILES_CRON_TEST_BACKEND_ROOT explicitly for an isolated candidate test.');
}
const require=createRequire(import.meta.url),ts=require('typescript');
const secret='synthetic-maintenance-secret';
const origin='https://fixture.invalid/api/cron/work-team-files';
const routePath='app/api/cron/work-team-files/route.ts';
const key=i=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
const team=key(900),owner='user_inertFixture';
function staged(i,options={}){const id=key(i);return {id,eligible:true,teamId:team,ownerUserId:owner,path:team+'/'+id+'/original',protectedPath:null,...options};}

function storageFixture(stages=[],options={}){
 const calls=[],objects=new Map(),ledger=new Map();
 for(const row of stages){objects.set('workspace-team-files/'+row.path,true);if(row.protectedPath){objects.set('protected-media/'+row.protectedPath,true);ledger.set(row.protectedPath,{owner_user_id:owner,source_type:row.bound?'workspace_team_file':null});}if(row.publishedOriginal)objects.set('protected-media/'+row.publishedOriginal,true);}
 const current=new Map(stages.map(row=>[row.id,{...row}]));
 function uploads(){const query={};const chain={
  select(value){query.select=value;return this;},is(k,v){query.is=[k,v];return this;},lt(k,v){query.lt=[k,v];return this;},or(value){query.or=value;return this;},order(value){query.order=value;return this;},limit(value){query.limit=value;return this;},
  then(resolve,reject){calls.push({op:'list',query});return Promise.resolve(options.listError?{error:{message:'INERT_PRIVATE_PATH_CANARY'}}:{data:[...current.values()].filter(x=>!x.cleaned).slice(0,query.limit).map(x=>({id:x.id}))}).then(resolve,reject);}
 };return chain;}
 function media(){const filters={};let operation='select';const result=()=>{const record=ledger.get(filters.storage_path);if(operation==='delete'){if(record&&record.owner_user_id===filters.owner_user_id&&record.source_type===null){ledger.delete(filters.storage_path);return {data:[{storage_path:filters.storage_path}]};}return {data:[]};}return {data:record?{...record,storage_path:filters.storage_path}:null};};return {
  select(){return this;},eq(k,v){filters[k]=v;return this;},is(k,v){filters[k]=v;return this;},delete(){operation='delete';return this;},maybeSingle(){calls.push({op:'ledger',operation,filters});return Promise.resolve(result());},then(resolve,reject){calls.push({op:'ledger',operation,filters});return Promise.resolve(result()).then(resolve,reject);}
 };}
 const db={
  from(table){if(table==='workspace_team_file_uploads')return uploads();if(table==='media_assets')return media();throw Error('Unexpected table');},
  async rpc(name,p){assert.equal(name,'workspace_team_file_stage_cleanup');calls.push({op:'rpc',confirm:p.p_confirm,id:p.p_upload});const row=current.get(p.p_upload);if(row?.rpcError)return {error:{code:'PT409'}};if(!row||!row.eligible||row.cleaned)return {data:null};if(p.p_confirm){if(row.confirmError)return {error:{code:'PT409'}};row.cleaned=true;return {data:{confirmed:true}};}return {data:{uploadId:row.id,teamId:row.teamId,ownerUserId:row.ownerUserId,path:row.path,protectedPath:row.protectedPath}};},
  storage:{from(bucket){return {
   async remove(paths){calls.push({op:'remove',bucket,paths});if(options.removeError)return {error:{message:'INERT_PRIVATE_STORAGE_CANARY'}};for(const name of paths)objects.delete(bucket+'/'+name);return {data:[]};},
   async info(name){calls.push({op:'info',bucket,path:name});return options.existsUncertain?{data:null,error:null}:objects.has(bucket+'/'+name)?{data:{id:'synthetic-present'},error:null}:{data:null,error:{name:'StorageApiError',status:400,statusCode:'404',message:'Object not found'}};}
  };}}
 };
 return {db,calls,objects,ledger,current};
}
function fixture(options={}){
 const env={CRON_SECRET:secret,VERCEL_ENV:'production',WORK_TEAM_FILES_ENABLED:'true',...options.env};
 const calls=[],logs=[],cache=new Map(),storage=storageFixture(options.stages,options.storageOptions);
 const context=vm.createContext({Request,Response,Headers,Buffer,Date,process:{env},console:Object.fromEntries(['log','warn','error','debug','info'].map(n=>[n,(...args)=>logs.push(args)]))});
 class TeamFileError extends Error{}
 function load(file,root=own){const identity=root+'/'+file;if(cache.has(identity))return cache.get(identity);const text=fs.readFileSync(identity,'utf8');const output=ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;const m={exports:{}};
  const localRequire=name=>{
   if(name==='node:crypto')return require(name);
   if(name==='server-only')return {};
   if(name==='@/lib/app-service-cron')return load('lib/app-service-cron.ts');
   if(name==='./listing-freshness-cron-auth')return load('lib/listing-freshness-cron-auth.ts');
   if(name==='@/lib/work-team-file-cleanup')return options.actualWorker?load('lib/work-team-file-cleanup.ts',backend):{cleanupExpiredTeamFileStages:async limit=>{calls.push(limit);if(options.error)throw options.error;if(options.run)return options.run(limit);return options.result??{examined:2,cleaned:1,failed:1};}};
   if(name==='@/lib/db')return {db:storage.db};
   if(name==='./work-team-storage-absence')return load('lib/work-team-storage-absence.ts',backend);
   if(name==='./work-team-files')return load('lib/work-team-files.ts',backend);
   if(name==='./work-team-file-api')return {TeamFileError};
   throw Error('Unmocked dependency '+name);
  };
  new vm.Script('(function(require,module,exports){'+output+'\n})',{filename:identity}).runInContext(context)(localRequire,m,m.exports);cache.set(identity,m.exports);return m.exports;
 }
 const route=load(routePath);
 return {route,env,calls,logs,storage,factory:load('lib/app-service-cron.ts').createAppServiceCron,worker:()=>load('lib/work-team-file-cleanup.ts',backend),request(method='GET',authorization=`Bearer ${secret}`,search='',headers={}){return new Request(origin+search,{method,headers:{...(authorization===null?{}:{authorization}),...headers}});}};
}
function privateResponse(response){for(const key of ['Cache-Control','CDN-Cache-Control','Vercel-CDN-Cache-Control'])assert.match(response.headers.get(key)??'',/no-store/);}
async function body(f,request=f.request(),handler='GET'){const response=await f.route[handler](request);privateResponse(response);return [response.status,await response.json()];}

test('config retains each existing schedule and adds Team files exactly once; existing factory flags still run their own work',async()=>{
 const configuration=JSON.parse(fs.readFileSync(path.join(own,'vercel.json'),'utf8'));
 for(const expected of [
  {path:'/api/cron/listing-freshness',schedule:'0 8 * * *'},
  {path:'/api/cron/profile-art',schedule:'*/5 * * * *'},
  {path:'/api/cron/shots-cleanup',schedule:'*/5 * * * *'},
  {path:'/api/cron/native-push',schedule:'*/5 * * * *'},
  {path:'/api/cron/work-team-files',schedule:'*/15 * * * *'},
 ])assert.deepEqual(configuration.crons.filter(entry=>entry.path===expected.path),[expected]);
 const f=fixture();assert.equal(f.route.runtime,'nodejs');assert.equal(f.route.dynamic,'force-dynamic');assert.equal(f.route.maxDuration,150);assert.equal(f.route.GET,f.route.HEAD);assert.deepEqual(Object.keys(f.route).sort(),['GET','HEAD','dynamic','maxDuration','runtime'].sort());
 const features=['SHOTS_CLEANUP_CRON_ENABLED','NATIVE_PUSH_CRON_ENABLED','WORK_TEAM_FILES_ENABLED'];
 for(const feature of features){
  const env={CRON_SECRET:secret,VERCEL_ENV:'production',...Object.fromEntries(features.map(key=>[key,'false']))};let ran=0;
  const handle=f.factory(feature,async()=>{ran++;return {ran:true};},env);
  env[features.find(key=>key!==feature)]='true';
  let response=await handle(f.request());privateResponse(response);assert.equal(response.status,200);assert.deepEqual(await response.json(),{status:'disabled'});assert.equal(ran,0);
  env[feature]='true';response=await handle(f.request());privateResponse(response);assert.equal(response.status,200);assert.deepEqual(await response.json(),{ran:true});assert.equal(ran,1);
 }
});
test('only exact Bearer authorization runs work; cron/user-agent/query spoofing never grants access',async()=>{
 for(const enabled of ['true','false'])for(const auth of [null,'','Basic '+secret,secret,'bearer '+secret,'Bearer wrong','Bearer  '+secret,'Bearer '+secret+'x']){
  const f=fixture({env:{WORK_TEAM_FILES_ENABLED:enabled},actualWorker:true,stages:[staged(1)]});const result=await body(f,f.request('GET',auth,'?secret='+secret,{'user-agent':'vercel-cron/1.0','x-vercel-env':'production'}));assert.deepEqual(result,[401,{error:{code:'unauthorized'}}]);assert.deepEqual(f.storage.calls,[]);assert.deepEqual(f.logs,[]);
 }
});
test('missing or empty configured secret fails closed before feature status and storage',async()=>{
 for(const value of [undefined,'']){const f=fixture({env:{CRON_SECRET:value},actualWorker:true,stages:[staged(1)]});assert.deepEqual(await body(f),[401,{error:{code:'unauthorized'}}]);assert.deepEqual(f.storage.calls,[]);}
});
test('only explicit production and exact Team files flag permits provider/database work',async()=>{
 for(const env of [{VERCEL_ENV:undefined},{VERCEL_ENV:'preview'},{VERCEL_ENV:'development'},{VERCEL_ENV:undefined,NODE_ENV:'production'},{WORK_TEAM_FILES_ENABLED:undefined},...['false','TRUE','1',''].map(x=>({WORK_TEAM_FILES_ENABLED:x})),{WORK_TEAM_FILES_ENABLED:'false',SHOTS_CLEANUP_CRON_ENABLED:'true',NATIVE_PUSH_CRON_ENABLED:'true'}]){
  const f=fixture({env,actualWorker:true,stages:[staged(1)]});assert.deepEqual(await body(f),[200,{status:'disabled'}]);assert.deepEqual(f.storage.calls,[]);
 }
});
test('HEAD and other methods reject before authentication and never inspect a stage',async()=>{
 const f=fixture({actualWorker:true,stages:[staged(1)]});for(const method of ['HEAD','POST','PUT','DELETE','OPTIONS']){const response=await f.route[method==='HEAD'?'HEAD':'GET'](f.request(method,null));assert.equal(response.status,405);assert.equal(response.headers.get('Allow'),'GET');assert.equal(await response.text(),'');privateResponse(response);}assert.deepEqual(f.storage.calls,[]);
});
test('authorized execution calls the reviewed cleanup once with20 and projects only aggregate counters',async()=>{
 const f=fixture({result:{examined:3,cleaned:2,failed:1,teamId:'INERT_PRIVATE_ID_CANARY',path:'INERT_PRIVATE_PATH_CANARY',token:'INERT_PRIVATE_TOKEN_CANARY'}});assert.deepEqual(await body(f),[200,{examined:3,cleaned:2,failed:1}]);assert.deepEqual(f.calls,[20]);assert.deepEqual(f.logs,[]);
});
test('bad aggregate metadata and raw exceptions produce only a generic private503 with no logs',async()=>{
 for(const result of [{examined:21,cleaned:0,failed:0},{examined:1,cleaned:1,failed:1},{examined:1.5,cleaned:1,failed:0},{examined:-1,cleaned:0,failed:0},{examined:1,cleaned:'1',failed:0},{cleaned:0,failed:0},{examined:1,cleaned:0,failed:NaN}]){const f=fixture({result});assert.deepEqual(await body(f),[503,{error:{code:'unavailable'}}]);assert.deepEqual(f.logs,[]);}
 const f=fixture({error:Error('INERT_PRIVATE_PATH_TOKEN_CANARY')});assert.deepEqual(await body(f),[503,{error:{code:'unavailable'}}]);assert.deepEqual(f.logs,[]);
});
test('environment guards are reevaluated per request and200 never claims all stages were cleaned',async()=>{
 const f=fixture({env:{VERCEL_ENV:'preview'},result:{examined:20,cleaned:0,failed:20}});assert.deepEqual(await body(f),[200,{status:'disabled'}]);f.env.VERCEL_ENV='production';assert.deepEqual(await body(f),[200,{examined:20,cleaned:0,failed:20}]);f.env.WORK_TEAM_FILES_ENABLED='false';assert.deepEqual(await body(f),[200,{status:'disabled'}]);assert.deepEqual(f.calls,[20]);
});
test('overlapping authorized requests remain individually bounded without an exactly-once claim',async()=>{
 let release;const pending=new Promise(resolve=>{release=resolve;});const f=fixture({run:async()=>{await pending;return {examined:0,cleaned:0,failed:0};}});const a=body(f),b=body(f);assert.deepEqual(f.calls,[20,20]);release();assert.deepEqual(await a,[200,{examined:0,cleaned:0,failed:0}]);assert.deepEqual(await b,[200,{examined:0,cleaned:0,failed:0}]);
});
test('actual cleanup helper preserves committed documents and bound or published image originals',async()=>{
 const bound=owner+'/'+'a'.repeat(32)+'.png',published=owner+'/'+'b'.repeat(32)+'.png',orphan=owner+'/'+'c'.repeat(32)+'.png';
 const f=fixture({actualWorker:true,stages:[staged(1,{eligible:false}),staged(2,{protectedPath:bound,bound:true}),staged(3,{publishedOriginal:published}),staged(4,{protectedPath:orphan}),staged(5,{eligible:false})]});assert.deepEqual(await body(f),[200,{examined:5,cleaned:2,failed:1}]);
 assert.equal(f.storage.objects.has('protected-media/'+bound),true);assert.equal(f.storage.objects.has('protected-media/'+published),true);assert.equal(f.storage.objects.has('protected-media/'+orphan),false);
 const removals=f.storage.calls.filter(x=>x.op==='remove');assert.equal(removals.length,3);assert.equal(removals.some(x=>x.paths.includes(bound)||x.paths.includes(published)),false);assert.equal(f.storage.current.get(key(1)).cleaned,undefined);assert.equal(f.storage.current.get(key(2)).cleaned,undefined);assert.equal(f.storage.current.get(key(3)).cleaned,true);assert.equal(f.storage.current.get(key(4)).cleaned,true);
 const list=f.storage.calls.find(x=>x.op==='list').query;assert.equal(list.limit,20);assert.deepEqual(list.is,['storage_cleaned_at',null]);assert.equal(list.lt[0],'storage_until');assert.ok(Number.isFinite(Date.parse(list.lt[1])));assert.equal(list.or,'committed_at.is.null,mime_type.like.image/%');assert.equal(list.order,'storage_until');
});
test('actual helper does not release quota after uncertain/failed removal or refused stage RPC',async()=>{
 for(const options of [{removeError:true},{existsUncertain:true}]){const f=fixture({actualWorker:true,stages:[staged(1)],storageOptions:options});assert.deepEqual(await body(f),[200,{examined:1,cleaned:0,failed:1}]);assert.equal(f.storage.calls.some(x=>x.op==='rpc'&&x.confirm),false);assert.equal(f.storage.current.get(key(1)).cleaned,undefined);}
 const f=fixture({actualWorker:true,stages:[staged(1,{rpcError:true})]});assert.deepEqual(await body(f),[200,{examined:1,cleaned:0,failed:1}]);assert.equal(f.storage.calls.some(x=>x.op==='remove'),false);
});
test('actual helper bounds selection at20 and repeated runs skip already confirmed staging',async()=>{
 const f=fixture({actualWorker:true,stages:Array.from({length:25},(_,i)=>staged(i+1))});assert.deepEqual(await body(f),[200,{examined:20,cleaned:20,failed:0}]);assert.equal(f.storage.calls.filter(x=>x.op==='rpc'&&!x.confirm).length,20);assert.deepEqual(await body(f),[200,{examined:5,cleaned:5,failed:0}]);assert.deepEqual(await body(f),[200,{examined:0,cleaned:0,failed:0}]);assert.equal([...f.storage.current.values()].filter(x=>x.cleaned).length,25);
});
test('overlapping actual-helper runs retain originals and safely reconcile the same synthetic eligible stage',async()=>{
 const original=owner+'/'+'d'.repeat(32)+'.png';const f=fixture({actualWorker:true,stages:[staged(1,{publishedOriginal:original})]});const out=await Promise.all([body(f),body(f)]);for(const [status,metadata]of out){assert.equal(status,200);assert.equal(metadata.examined,1);assert.equal(metadata.cleaned+metadata.failed,1);}assert.equal(out.reduce((n,[,x])=>n+x.cleaned,0),1);assert.equal(out.reduce((n,[,x])=>n+x.failed,0),1);assert.deepEqual(await body(f),[200,{examined:0,cleaned:0,failed:0}]);assert.equal(f.storage.objects.has('protected-media/'+original),true);assert.equal(f.storage.current.get(key(1)).cleaned,true);assert.equal(f.storage.calls.filter(x=>x.op==='remove').every(x=>x.bucket==='workspace-team-files'),true);
});
test('list failure is a generic503 and invalid direct batch bounds do not touch the database',async()=>{
 const f=fixture({actualWorker:true,storageOptions:{listError:true}});assert.deepEqual(await body(f),[503,{error:{code:'unavailable'}}]);assert.equal(f.storage.calls.length,1);
 const empty=fixture({actualWorker:true});for(const bad of [0,-1,51,1.5,NaN])await assert.rejects(()=>empty.worker().cleanupExpiredTeamFileStages(bad));assert.deepEqual(empty.storage.calls,[]);
});

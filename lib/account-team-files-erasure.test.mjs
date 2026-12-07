import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createClient} from '@supabase/supabase-js';

const require=createRequire(import.meta.url);
const context={id:'11111111-1111-4111-8111-111111111111',token:'22222222-2222-4222-8222-222222222222',ownerId:'user_own'};
const targetId='33333333-3333-4333-8333-333333333333';
const team='44444444-4444-4444-8444-444444444444';
const upload='55555555-5555-4555-8555-555555555555';
const image='66666666666646668666666666666666';
const raw={id:targetId,bucket:'workspace-team-files',path:team+'/'+upload+'/original',revision:1};
const picture={id:'77777777-7777-4777-8777-777777777777',bucket:'protected-media',path:'user_own/'+image+'.webp',revision:2};
const envelope=(state,extra={})=>({version:1,requestId:context.id,state,targets:[],notBefore:null,deferred:false,...extra});
const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

function fixture(options={}){
 const calls=[],deleted=[],timers=new Set();
 const responses={prepare:envelope('ready'),next:envelope('ready'),finish:envelope('done'),...options.responses};
 const clock=options.clock??(()=>Date.now());
 class FakeDate extends Date{static now(){return clock();}}
 const db={
  rpc:async(name,p)=>{
   if(name==='account_erasure_service_inventory'){assert.equal(p.p_id,context.id);assert.equal(p.p_token,context.token);calls.push({kind:'service-inventory'});return {data:{state:'done'},error:null};}
   calls.push({kind:'rpc',name,p:structuredClone(p)});
   if(options.rpc)return options.rpc(name,p,calls);
   if(name==='workspace_team_file_erasure'){
    assert.equal(p.p_request,context.id);assert.equal(p.p_token,context.token);assert.equal(p.p_owner,undefined);
    let data=p.p_action==='confirm'?envelope('confirmed',{confirmed:p.p_payload.targets.length}):responses[p.p_action];
    if(typeof data==='function')data=await data(p,calls);
    return {data:structuredClone(data),error:null};
   }
   assert.equal(name,'account_erasure');
   if(p.p_action==='claim')return {data:{...context,state:'running',identityDeleted:false,identityReady:true},error:null};
   if(p.p_action==='shots_status')return {data:options.shots??{requestId:context.id,state:'done'},error:null};
   if(p.p_action==='prepare')return {data:{files:[]},error:null};
   if(p.p_action==='cleanup')return {data:options.cleanup?options.cleanup():{ready:true},error:null};
   if(p.p_action==='identity_deleted')return {data:{state:'waiting'},error:null};
   return {data:{},error:null};
  },
  storage:{from:bucket=>options.storage?options.storage.from(bucket):({
   remove:async paths=>{calls.push({kind:'remove',bucket,paths});return options.remove?options.remove(bucket,paths):{data:[],error:null};},
   info:async path=>{calls.push({kind:'info',bucket,path});return options.info?options.info(bucket,path):{data:null,error:{name:'StorageApiError',status:400,statusCode:'404',message:'Object not found'}};},
  })},
  from:table=>{assert.equal(table,'setup_reminder_members');return {delete:()=>({eq:async(field,owner)=>{assert.equal(field,'user_id');assert.equal(owner,context.ownerId);calls.push({kind:'reminder-cleanup',owner});return{error:null};}})};},
 };
 const mocks={
  './app-restore-ledger':{appRestoreLedger(){throw Error('Worker must not create account acceptance intents');}},'./work-team-restore-server':{revalidateRestoreSession(){throw Error('Worker has no member session');}},'./country-admin-erasure':{eraseCountryAdminAccount:async owner=>{assert.equal(owner,context.ownerId);calls.push({kind:'country-cleanup',owner});}},
  'server-only':{},'node:crypto':require('node:crypto'),'@/lib/db':{db},
  '@clerk/nextjs/server':{clerkClient:async()=>({users:{getUser:async id=>({id,emailAddresses:[]}),deleteUser:async id=>{deleted.push(id);return{id};}}})},
  './account-erasure':{erasureId:value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value),erasureSummary:()=>true},
  './protected-media':{protectedMediaKey:value=>value.startsWith('/api/media/')?value.slice(11):null},
  './i18n/locales':{appLocale:()=>null},'./admin-policy':{isConfiguredAdmin:()=>false},
  './account-erasure-email':{sendErasureNotice:async()=>{},sendErasureAlert:async()=>{}},
 };
 const cache=new Map();
 function load(name){
  if(cache.has(name))return cache.get(name);
  const text=ts.transpileModule(readFileSync(new URL('./'+name+'.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  const mod={exports:{}};cache.set(name,mod.exports);
  const set=(cb,ms)=>{const id=setTimeout(cb,options.fastTimeout?0:ms);timers.add(id);return id;};
  const clear=id=>{timers.delete(id);clearTimeout(id);};
  new Function('require','module','exports','process','setTimeout','clearTimeout','Date',text)(key=>{
   if(key==='./account-erasure-files')return load('account-erasure-files');
   if(key==='./account-team-files-erasure-server')return load('account-team-files-erasure-server');
   if(key==='./work-team-storage-absence')return load('work-team-storage-absence');
   assert.ok(key in mocks,key);return mocks[key];
  },mod,mod.exports,{env:{}},set,clear,FakeDate);
  return mod.exports;
 }
 return {run:()=>load('account-team-files-erasure-server').runAccountTeamFileErasure(context),runContext:value=>load('account-team-files-erasure-server').runAccountTeamFileErasure(value),runWorker:()=>load('account-erasure-server').runAccountErasure(context.id),calls,deleted,timers};
}
const actions=f=>f.calls.filter(x=>x.kind==='rpc').map(x=>x.name+':'+x.p.p_action);
const noRemoval=f=>assert.equal(f.calls.filter(x=>x.kind==='remove').length,0);

for(const http of [400,404])test('installed Storage SDK confirms exact structured missing-object metadata '+http,async()=>{
 const provider=[];
 const client=createClient('https://synthetic-provider.invalid','synthetic-not-a-key',{
  auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(url,init)=>{
   provider.push({url:String(url),method:init?.method});
   if(init?.method==='DELETE')return new Response('[]',{status:200});
   return new Response(init?.method==='HEAD'?null:JSON.stringify({statusCode:'404',error:'not_found',message:'Object not found'}),{status:http,headers:{'Content-Type':'application/json'}});
  }},
 });
 const f=fixture({storage:client.storage,responses:{next:envelope('targets',{targets:[raw]})}});
 assert.deepEqual(await f.run(),{state:'more'});
 assert.equal(provider.length,2);
 assert.equal(provider[1].method,'GET');
 assert.equal(provider[1].url,'https://synthetic-provider.invalid/storage/v1/object/info/workspace-team-files/'+raw.path);
 assert.ok(actions(f).includes('workspace_team_file_erasure:confirm'));
});

test('empty file inventory still requires explicit finish; UI flag is absent',async()=>{
 const f=fixture();assert.deepEqual(await f.run(),{state:'done'});
 assert.deepEqual(actions(f),['workspace_team_file_erasure:prepare','workspace_team_file_erasure:next','workspace_team_file_erasure:finish']);noRemoval(f);assert.equal(f.timers.size,0);
});
test('bounded capture yields without provider calls or generic account deletion',async()=>{
 const f=fixture({responses:{prepare:envelope('preparing')}});assert.deepEqual(await f.runWorker(),{status:'pending'});
 assert.equal(f.deleted.length,0);noRemoval(f);assert.ok(actions(f).includes('account_erasure:continue'));assert.ok(!actions(f).includes('account_erasure:prepare'));
});
test('SQL ticket deferral uses released lease exactly once and never calls continue',async()=>{
 const f=fixture({responses:{next:envelope('pending',{deferred:true,notBefore:'2030-01-01T01:00:00+00:00'})}});
 assert.deepEqual(await f.runWorker(),{status:'pending'});noRemoval(f);assert.equal(f.deleted.length,0);
 assert.deepEqual(actions(f),['account_erasure:claim','account_erasure:shots_status','workspace_team_file_erasure:prepare','workspace_team_file_erasure:next']);
});
test('mixed buckets are separately removed, verified and acknowledged with exact bindings',async()=>{
 const f=fixture({responses:{next:envelope('targets',{targets:[raw,picture]})}});assert.deepEqual(await f.run(),{state:'more'});
 assert.deepEqual(f.calls.filter(x=>x.kind==='remove').map(x=>[x.bucket,x.paths]),[['workspace-team-files',[raw.path]],['protected-media',[picture.path]]]);
 const confirms=f.calls.filter(x=>x.kind==='rpc'&&x.p.p_action==='confirm');assert.deepEqual(confirms.map(x=>x.p.p_payload.targets),[[raw],[picture]]);
 for(const c of confirms){const index=f.calls.indexOf(c),item=c.p.p_payload.targets[0];assert.ok(f.calls.slice(0,index).some(x=>x.kind==='info'&&x.path===item.path));}
});
test('one manifest batch never advances to generic identity work in the same invocation',async()=>{
 const f=fixture({responses:{next:envelope('targets',{targets:[raw]})}});assert.deepEqual(await f.runWorker(),{status:'pending'});
 assert.ok(actions(f).includes('account_erasure:continue'));assert.ok(!actions(f).includes('account_erasure:prepare'));assert.equal(f.deleted.length,0);
});
for(const action of ['prepare','next','finish'])test('review at '+action+' routes through the same account review lease',async()=>{
 const f=fixture({responses:{[action]:envelope('review',{review:'provider_review'})}});assert.deepEqual(await f.runWorker(),{status:'needs_review'});noRemoval(f);
 const call=f.calls.find(x=>x.kind==='rpc'&&x.p.p_action==='review_required');assert.equal(call.p.p_id,context.id);assert.equal(call.p.p_payload.token,context.token);assert.equal(f.deleted.length,0);
});
test('generic cleanup and identity deletion begin only after team finish done',async()=>{
 const f=fixture();assert.deepEqual(await f.runWorker(),{status:'waiting'});
 const a=actions(f);assert.ok(a.indexOf('workspace_team_file_erasure:finish')<a.indexOf('account_erasure:prepare'));assert.deepEqual(f.deleted,['user_own']);assert.ok(f.calls.findIndex(c=>c.kind==='service-inventory')>f.calls.findIndex(c=>c.kind==='rpc'&&c.name==='workspace_team_file_erasure'&&c.p.p_action==='finish'));
});

for(const state of ['pending','review'])test('unfinished Shots '+state+' cannot remove Team bytes or identity',async()=>{
 const f=fixture({shots:{requestId:context.id,state}});
 assert.deepEqual(await f.runWorker(),{status:state==='pending'?'pending':'needs_review'});
 assert.equal(f.deleted.length,0);noRemoval(f);
 assert.ok(!actions(f).some(action=>action.startsWith('workspace_team_file_erasure:')));
 assert.ok(actions(f).includes('account_erasure:'+(state==='pending'?'continue':'review_required')));
});
for(const shots of [{requestId:targetId,state:'done'},{requestId:context.id,state:'ok'}])test('unbound or merely queued Shots result cannot finish account '+JSON.stringify(shots),async()=>{
 const f=fixture({shots});await assert.rejects(f.runWorker());
 assert.equal(f.deleted.length,0);noRemoval(f);
 assert.ok(!actions(f).includes('account_erasure:prepare'));
});
test('a completed Team phase resumes under the following claim after generic cleanup yields',async()=>{
 let teamDone=false,cleanups=0;
 const f=fixture({responses:{prepare:()=>envelope(teamDone?'done':'ready'),finish:()=>{teamDone=true;return envelope('done');}},cleanup:()=>++cleanups===1?{more:true}:{ready:true}});
 assert.deepEqual(await f.runWorker(),{status:'pending'});assert.equal(f.deleted.length,0);
 assert.deepEqual(await f.runWorker(),{status:'waiting'});assert.deepEqual(f.deleted,['user_own']);
 assert.equal(actions(f).filter(x=>x==='workspace_team_file_erasure:finish').length,1);
 assert.equal(actions(f).filter(x=>x==='account_erasure:prepare').length,2);
});
for(const invalid of [
 {...raw,bucket:'public'}, {...raw,path:'../../private'}, {...raw,path:team+'/'+upload+'/other'},
 {...picture,path:'user_other/'+image+'.webp'}, {...picture,path:'user_own/'+image+'.svg'},
 {...raw,revision:0}, {...raw,id:'forged'}, {...raw,session:'must-not-exist'},
])test('malformed target is rejected before Storage: '+JSON.stringify(invalid),async()=>{
 const f=fixture({responses:{next:envelope('targets',{targets:[invalid]})}});await assert.rejects(f.run(),e=>e.message==='team_file_erasure_unavailable');noRemoval(f);
});
for(const change of [
 value=>({...value,requestId:'99999999-9999-4999-8999-999999999999'}),
 value=>({...value,version:2}),value=>({...value,deferred:true}),value=>({...value,notBefore:'2030-01-01'}),
 value=>({...value,state:'done'}),value=>({...value,targets:[]}),value=>({...value,targets:[raw,raw]}),
])test('invalid manifest envelope cannot authorize physical deletion: '+String(change),async()=>{
 const f=fixture({responses:{next:change(envelope('targets',{targets:[raw]}))}});await assert.rejects(f.run());noRemoval(f);
});
for(const response of [{error:{message:'PRIVATE_PROVIDER'}},{data:null,error:null},{data:true,error:null},{data:false,error:null},{data:{name:'still-present'},error:null},{data:null,error:{name:'StorageApiError',status:404,statusCode:'404',message:'Bucket not found'}},{data:null,error:{name:'StorageApiError',status:403,statusCode:'404',message:'Object not found'}}])test('failed or uncertain metadata never confirms removal: '+JSON.stringify(response),async()=>{
 const f=fixture({responses:{next:envelope('targets',{targets:[raw]})},info:()=>response});await assert.rejects(f.run(),e=>!e.message.includes('PRIVATE_PROVIDER'));assert.ok(!actions(f).includes('workspace_team_file_erasure:confirm'));
});
test('late exact absence after metadata timeout cannot acknowledge the manifest',async()=>{
 const pending=defer();const f=fixture({fastTimeout:true,responses:{next:envelope('targets',{targets:[raw]})},info:()=>pending.promise});
 await assert.rejects(f.run());pending.resolve({data:null,error:{name:'StorageApiError',status:400,statusCode:'404',message:'Object not found'}});
 await new Promise(resolve=>setImmediate(resolve));assert.ok(!actions(f).includes('workspace_team_file_erasure:confirm'));assert.equal(f.timers.size,0);
});
test('remove error retains all targets and prevents identity deletion',async()=>{
 const f=fixture({responses:{next:envelope('targets',{targets:[raw]})},remove:()=>({error:{message:'PRIVATE_DETAIL'}})});
 await assert.rejects(f.runWorker(),e=>e.message==='account_erasure_unavailable');assert.ok(!actions(f).includes('workspace_team_file_erasure:confirm'));assert.ok(actions(f).includes('account_erasure:failed'));assert.equal(f.deleted.length,0);
});
test('a lost removal acknowledgement is unknown; later provider completion cannot secretly confirm',async()=>{
 const pending=defer();const f=fixture({fastTimeout:true,responses:{next:envelope('targets',{targets:[raw]})},remove:()=>pending.promise});
 await assert.rejects(f.run());pending.resolve({error:null});await new Promise(resolve=>setImmediate(resolve));assert.ok(!actions(f).includes('workspace_team_file_erasure:confirm'));assert.equal(f.timers.size,0);
});
test('confirmation must acknowledge all exact manifest bindings before yielding',async()=>{
 const f=fixture({responses:{next:envelope('targets',{targets:[raw]}),confirm:envelope('confirmed',{confirmed:1})},rpc:async(name,p)=>{
  if(p.p_action==='confirm')return {data:envelope('confirmed',{confirmed:0}),error:null};
  return {data:p.p_action==='next'?envelope('targets',{targets:[raw]}):envelope('ready'),error:null};
 }});await assert.rejects(f.run());assert.equal(f.deleted.length,0);
});
test('expired or forged context never calls the database',async()=>{
 const f=fixture();for(const value of [{...context,id:'bad'},{...context,token:'bad'},{...context,ownerId:'../../other'}])await assert.rejects(f.runContext(value));assert.deepEqual(f.calls,[]);
});
test('RPC failure is generic and cannot advance a partially prepared request',async()=>{
 const f=fixture({rpc:async()=>({data:null,error:{code:'PT409',message:'PRIVATE_SQL'}})});await assert.rejects(f.run(),e=>e.message==='team_file_erasure_unavailable');noRemoval(f);
});
test('total observation budget prevents starting another operation after expiry',async()=>{
 let n=0;const f=fixture({clock:()=>n++===0?0:80_000});await assert.rejects(f.run());assert.deepEqual(f.calls,[]);
});

test('actual account phase accepts only its owner canonical new working HEIC target',async()=>{const heic={...picture,path:'user_own/'+image+'.heic'},f=fixture({responses:{next:envelope('targets',{targets:[heic]})}});assert.deepEqual(await f.run(),{state:'more'});assert.deepEqual(f.calls.find(c=>c.kind==='remove').paths,[heic.path]);for(const path of ['user_other/'+image+'.heic','user_own/'+image+'.heif','user_own/../'+image+'.heic']){const bad=fixture({responses:{next:envelope('targets',{targets:[{...heic,path}]})}});await assert.rejects(()=>bad.run());noRemoval(bad);}});

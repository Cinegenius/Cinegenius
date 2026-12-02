import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';import {createClient} from '@supabase/supabase-js';
const id='9d0a1ef0-6c1a-4400-8322-c2219d8365b1',token='97e6b688-79aa-4752-833a-43e58caa8411';
function fixture({http=400,payload={statusCode:'404',error:'not_found',message:'Object not found'},network=false,present=false,onePresent=false,lostDeleteAck=false}={}){
 const calls=[],httpCalls=[];const storage=createClient('https://synthetic-storage.invalid','synthetic-service-key',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(url,init={})=>{
  const path=new URL(url).pathname,method=init.method??'GET';httpCalls.push({path,method});
  if(path==='/storage/v1/bucket/shots-ephemeral-v1')return Response.json({id:'shots-ephemeral-v1',name:'shots-ephemeral-v1',public:false});
  if(method==='DELETE'){assert.equal(path,'/storage/v1/object/shots-ephemeral-v1');if(lostDeleteAck)throw Error('synthetic lost acknowledgement');return Response.json([])}
  assert.ok([id+'/full.webp',id+'/thumbnail.webp'].some(key=>path.endsWith('/'+key)));
  if(method==='HEAD')return new Response(null,{status:400}); // Real observed ambiguous missing-object HEAD.
  assert.ok(path.startsWith('/storage/v1/object/info/shots-ephemeral-v1/'));
  if(network)throw Error('synthetic network failure');
  if(present||(onePresent&&path.endsWith('/thumbnail.webp')))return Response.json({name:'synthetic-existing',metadata:{size:70}});
  return typeof payload==='string'?new Response(payload,{status:http}):Response.json(payload,{status:http});
 }}}).storage;
 const db={storage,rpc:(_name,{p_action:action,p})=>({abortSignal:async()=>{calls.push({action,p});return{error:null,data:action==='cleanup_claim'?{status:'ok',jobs:[{id,token,paths:['full','thumbnail'].map(variant=>({variant,key:`${id}/${variant}.webp`}))}]}:action==='repair_claim'?{status:'ok',jobs:[]}:action==='cleanup_complete'?{status:'healthy'}:{status:'done'}}}})};
 const loaded=new Map();function load(path){if(loaded.has(path))return loaded.get(path);const m={exports:{}};const source=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',source)(name=>name==='server-only'?{}:name==='@/lib/db'?{db}:name==='./shots'?load('lib/shots.ts'):name==='./shots-io'?load('lib/shots-io.ts'):(()=>{throw Error('Unexpected dependency '+name)})(),m,m.exports);loaded.set(path,m.exports);return m.exports}
 return{run:()=>load('lib/shots-cleanup.ts').runShotsCleanup(),calls,httpCalls};
}
for(const http of [400,404])test(`actual SDK metadata GET confirms only explicit object absence (HTTP ${http}, structured 404)`,async()=>{
 const f=fixture({http});const result=await f.run();assert.equal(result.healthy,true);assert.equal(result.purged,1);assert.equal(f.httpCalls.filter(c=>c.path.includes('/object/info/')).length,2);assert.equal(f.httpCalls.some(c=>c.method==='HEAD'),false);assert.equal(f.calls.some(c=>c.action==='cleanup_finish'),true);
});
test('actual SDK cannot turn present bytes, generic 400, bucket failure, denied access or outages into absence',async()=>{
 for(const options of [{present:true},{onePresent:true},{http:400,payload:{statusCode:'400',message:'Bad Request'}},{http:404,payload:{statusCode:'404',message:'Bucket not found'}},{http:401},{http:403},{http:500},{http:404,payload:{statusCode:404,message:'Object not found'}},{payload:'malformed response'},{network:true}]){
  const f=fixture(options);const result=await f.run();assert.equal(result.healthy,false,JSON.stringify(options));assert.equal(result.purged,0);assert.equal(f.calls.some(c=>c.action==='cleanup_finish'),false);assert.equal(f.calls.some(c=>c.action==='cleanup_retry'),true);
 }
});
test('lost deletion acknowledgement still needs both actual SDK metadata absence responses',async()=>{
 const f=fixture({lostDeleteAck:true});const result=await f.run();assert.equal(result.healthy,true);assert.equal(result.purged,1);assert.equal(f.httpCalls.filter(c=>c.path.includes('/object/info/')).length,2);
});

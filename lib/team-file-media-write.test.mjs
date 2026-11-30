import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import ts from 'typescript';

const require=createRequire(import.meta.url),owner='user_own',path=owner+'/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp',mime='image/webp';
const bytes=new Uint8Array([1,2,3,4]),sha=createHash('sha256').update(bytes).digest('hex'),url='/api/media/'+path;
const attemptId='11111111-1111-4111-8111-111111111111',uploadId='22222222-2222-4222-8222-222222222222';
const admission={team:true,attemptId,uploadId,path};
function fixture(options={}){
 const calls=[];let reads=0,attemptState='writing';
 const bucket={
  upload:async(...args)=>{calls.push({kind:'upload',args});return options.upload?.(...args)??{error:null};},
  download:async()=>{calls.push({kind:'download'});return options.download??{data:new Blob([bytes]),error:null};},
  remove:async()=>{calls.push({kind:'remove'});return{error:null};},
 };
 const db={
  rpc:async(name,p)=>{
   calls.push({kind:'rpc',name,p:structuredClone(p)});
   if(name==='readable_media_asset')return {data:{storage_path:path,mime_type:mime},error:null};
   if(name==='workspace_team_file_media_write_begin')return options.begin??{data:admission,error:null};
   assert.equal(name,'workspace_team_file_media_write_end');
   if(options.end)return options.end(p,()=>attemptState,value=>{attemptState=value;});
   attemptState=p.p_state;return{data:{recorded:true},error:null};
  },
  storage:{from:name=>{assert.equal(name,'protected-media');return bucket;}},
  from:table=>{
   assert.equal(table,'media_assets');
   const q={select:()=>q,eq:()=>q,maybeSingle:async()=>{calls.push({kind:'ledger-read'});return reads++===0?(options.previous??{data:null,error:null}):(options.confirmedLedger??{data:null,error:null});},
    insert:async value=>{calls.push({kind:'ledger-insert',value});return options.insert??{error:null};}};
   return q;
  },
 };
 const cache=new Map();
 function load(name){
  if(cache.has(name))return cache.get(name);
  const text=ts.transpileModule(readFileSync(new URL('./'+name+'.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  const mod={exports:{}};cache.set(name,mod.exports);
  new Function('require','module','exports',text)(key=>{
   if(key==='server-only')return{};if(key==='node:crypto')return require(key);if(key==='@/lib/db')return {db};
   if(key==='@/lib/protected-media')return {PROTECTED_MEDIA_BUCKET:'protected-media',protectedMediaKey:value=>value.startsWith('/api/media/')?value.slice(11):null,protectedMediaUrl:value=>'/api/media/'+value};
   if(key==='@/lib/team-file-media-write-server')return load('team-file-media-write-server');
   throw new Error('Unexpected import '+key);
  },mod,mod.exports);
  return mod.exports;
 }
 return {calls,store:()=>load('protected-media-server').storeProtectedMedia(owner,path,bytes.buffer,mime),storeAs:(...args)=>load('protected-media-server').storeProtectedMedia(...args),
  wrap:write=>load('team-file-media-write-server').withTeamFileMediaWrite(path,sha,mime,write),state:()=>attemptState};
}
const begins=f=>f.calls.filter(x=>x.kind==='rpc'&&x.name==='workspace_team_file_media_write_begin');
const ends=f=>f.calls.filter(x=>x.kind==='rpc'&&x.name==='workspace_team_file_media_write_end');
const uploaded=f=>f.calls.filter(x=>x.kind==='upload');

test('actual shared writer admits exact server hash/MIME before upload and records stored only after ledger',async()=>{
 const f=fixture();assert.equal(await f.store(),url);
 assert.deepEqual(begins(f)[0].p,{p_path:path,p_sha256:sha,p_mime:mime});
 const begin=f.calls.indexOf(begins(f)[0]),upload=f.calls.findIndex(x=>x.kind==='upload'),ledger=f.calls.findIndex(x=>x.kind==='ledger-insert'),end=f.calls.indexOf(ends(f)[0]);
 assert.ok(begin<upload&&upload<ledger&&ledger<end);assert.equal(ends(f)[0].p.p_state,'stored');
 assert.deepEqual(uploaded(f)[0].args[2],{contentType:mime,upsert:false,cacheControl:'0'});
});
test('confirmed previous-object recovery remains read-only with no new attempt',async()=>{
 const f=fixture({previous:{data:{owner_user_id:owner,reference_url:url,content_sha256:sha},error:null}});
 assert.equal(await f.store(),url);assert.equal(begins(f).length,0);assert.equal(uploaded(f).length,0);assert.equal(ends(f).length,0);
});
test('foreign existing owner or altered immutable bytes fail before writer admission',async()=>{
 for(const data of [{owner_user_id:'user_other',reference_url:url,content_sha256:sha},{owner_user_id:owner,reference_url:url,content_sha256:'b'.repeat(64)}]){
  const f=fixture({previous:{data,error:null}});await assert.rejects(f.store());assert.equal(begins(f).length,0);assert.equal(uploaded(f).length,0);
 }
});
test('journal failure or owner-path mismatch never contacts Storage or creates attempt',async()=>{
 const f=fixture({previous:{data:null,error:{message:'PRIVATE'}}});await assert.rejects(f.store());assert.equal(begins(f).length,0);assert.equal(uploaded(f).length,0);
 const g=fixture();await assert.rejects(g.storeAs('user_other',path,bytes.buffer,mime));assert.deepEqual(g.calls,[]);
});
test('ordinary media preserves the existing upload flow and has no Team end call',async()=>{
 const f=fixture({begin:{data:{team:false},error:null}});assert.equal(await f.store(),url);assert.equal(uploaded(f).length,1);assert.equal(ends(f).length,0);
});
test('closed account or changed reservation content rejects before any provider write',async()=>{
 const f=fixture({begin:{data:null,error:{code:'PT409',message:'PRIVATE_SQL'}}});await assert.rejects(f.store(),e=>e.message==='team_media_write_unavailable');assert.equal(uploaded(f).length,0);assert.equal(ends(f).length,0);
});
for(const value of [null,[],{team:'true'}, {...admission,path:'user_other/x.webp'}, {...admission,attemptId:'bad'}, {...admission,uploadId:'bad'}, {...admission,token:'must-not-return'}, {team:false,attemptId}])test('malformed shared admission cannot authorize write: '+JSON.stringify(value),async()=>{
 const f=fixture({begin:{data:value,error:null}});await assert.rejects(f.store());assert.equal(uploaded(f).length,0);
});
test('uncertain provider failure records unknown, never not_started or stored',async()=>{
 const f=fixture({upload:()=>({error:{message:'PRIVATE_STORAGE'}}),download:{data:null,error:{message:'missing'}}});await assert.rejects(f.store());
 assert.deepEqual(ends(f).map(x=>x.p.p_state),['unknown']);assert.equal(f.state(),'unknown');
});
test('actual lost upload acknowledgement recovers only exact original bytes before stored',async()=>{
 const f=fixture({upload:()=>({error:{message:'PRIVATE_ACK'}})});assert.equal(await f.store(),url);assert.ok(f.calls.some(x=>x.kind==='download'));assert.equal(f.state(),'stored');
 const g=fixture({upload:()=>({error:{}}),download:{data:new Blob([new Uint8Array([9])]),error:null}});await assert.rejects(g.store());assert.equal(g.state(),'unknown');
});
test('lost ledger acknowledgement recovers exact immutable association before stored',async()=>{
 const f=fixture({insert:{error:{message:'PRIVATE_LEDGER'}},confirmedLedger:{data:{owner_user_id:owner,reference_url:url,content_sha256:sha},error:null}});
 assert.equal(await f.store(),url);assert.equal(f.state(),'stored');
});
test('uncertain ledger failure keeps attempt unresolved even if cleanup is attempted',async()=>{
 const f=fixture({insert:{error:{message:'PRIVATE_LEDGER'}},confirmedLedger:{data:null,error:null}});await assert.rejects(f.store());assert.equal(f.state(),'unknown');assert.ok(f.calls.some(x=>x.kind==='remove'));
});
test('failed stored acknowledgement preserves unknown and fails truthfully to caller',async()=>{
 const f=fixture({end:p=>p.p_state==='stored'?{data:null,error:{message:'PRIVATE_END'}}:{data:{recorded:true},error:null}});
 await assert.rejects(f.store(),e=>e.message==='team_media_write_unavailable');assert.deepEqual(ends(f).map(x=>x.p.p_state),['stored','unknown']);
});
test('late end failure cannot replace the original transfer error with a false completion',async()=>{
 const original=new Error('synthetic transfer failed');
 const f=fixture({end:()=>({data:null,error:{message:'PRIVATE_END'}})});
 await assert.rejects(f.wrap(async()=>{throw original;}),e=>e===original);assert.deepEqual(ends(f).map(x=>x.p.p_state),['unknown']);
});
test('durable stored state is not downgraded when its acknowledgement was lost',async()=>{
 const f=fixture({end:(p,get,set)=>{
  if(p.p_state==='stored'){set('stored');return{data:null,error:{message:'lost'}};}
  assert.equal(get(),'stored');return{data:null,error:{code:'PT409'}};
 }});await assert.rejects(f.store());assert.equal(f.state(),'stored');
});

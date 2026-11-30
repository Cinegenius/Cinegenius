import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import sharp from 'sharp';
import {shotsFixture,shotRequest} from './shots-test-fixture.mjs';
let f,photo;
before(async()=>{f=await shotsFixture();photo=await sharp({create:{width:80,height:60,channels:3,background:'#579'}}).png().toBuffer()});
after(async()=>f?.close());
const tx=async run=>{await f.pg.exec('BEGIN');f.state.actor='alice';f.state.admin=false;f.state.upload='ok';f.state.remove='ok';f.state.privateBucket=true;f.state.onDownload=null;f.objects.clear();f.calls.length=0;try{await run()}finally{await f.pg.exec('ROLLBACK')}};
const rpc=async(action,actor='alice',p={})=>(await f.pg.query('SELECT public.shots_v1($1,$2,$3::jsonb) result',[action,actor,JSON.stringify(p)])).rows[0].result;
const scope=(actor,id)=>createHash('sha256').update(JSON.stringify([actor,id])).digest('hex');
async function publish(requestId=randomUUID()){
 const form=new FormData();for(const[k,v]of Object.entries({requestId,audience:'community',format:'landscape',look:'original',grain:'0'}))form.set(k,v);form.set('photo',new File([photo],'photo.png',{type:'image/png'}));
 const response=await f.api.shotsPublishRoute(shotRequest('/api/shots','alice',{method:'POST',body:form}));return{response,data:await response.json(),requestId};
}
async function expire(id){await f.pg.query("UPDATE shots_private.shots SET published_at=date_trunc('milliseconds',now()-interval '24 hours 1 second'),expires_at=date_trunc('milliseconds',now()-interval '1 second') WHERE id=$1",[id])}
const media=(id)=>f.api.shotsMediaRoute(new Request('https://cinegenius.co/api/shots/'+id+'/media/full'),id,'full');
test('24h hides a publication from every public feed but retains owner archive and both immutable objects',()=>tx(async()=>{
 const {response,data}=await publish();assert.equal(response.status,201,f.state.sqlError);const id=data.item.id;assert.equal(Date.parse(data.item.expiresAt)-Date.parse(data.item.createdAt),86400000);await expire(id);
 assert.equal((await rpc('feed','alice',{audience:'community'})).items.length,0);assert.equal((await rpc('feed','bob',{audience:'community'})).items.length,0);
 const archive=await f.api.shotsFeedRoute(shotRequest('/api/shots/archive'),true);assert.equal(archive.status,200);assert.equal((await archive.json()).items[0].id,id);
 f.state.actor='bob';assert.equal((await media(id)).status,404);assert.equal((await rpc('archive','bob')).items.length,0);
 f.state.actor='alice';assert.equal((await media(id)).status,200);assert.equal((await f.cleanup.runShotsCleanup()).purged,0);assert.equal(f.objects.size,2);
 assert.equal((await rpc('request','alice',{requestId:data.item.requestId,requestScope:scope('alice',data.item.requestId)})).status,'published');
}));
test('cancellation before a delayed prepare reserves the request and never publishes; other accounts are isolated',()=>tx(async()=>{
 const id=randomUUID();let response=await f.api.shotsCancelRoute(shotRequest('/api/shots/requests/'+id,'alice',{method:'DELETE'}),id);assert.equal(response.status,200);assert.equal((await response.json()).purgePending,false);
 assert.equal((await publish(id)).response.status,410);assert.equal(f.objects.size,0);
 const foreign=await rpc('request','bob',{requestId:id,requestScope:scope('bob',id)});assert.equal(foreign.status,'absent');
 response=await f.api.shotsCancelRoute(shotRequest('/api/shots/requests/'+id,'bob',{method:'DELETE'}),id);assert.equal(response.status,409);
 assert.equal((await f.api.shotsCancelRoute(shotRequest('/api/shots/requests/'+id,'alice',{method:'DELETE',headers:{Origin:'https://evil.invalid'}}),id)).status,403);
}));
test('cancel after an unknown upload ACK prevents publication and observes the late-write safety window',()=>tx(async()=>{
 f.state.upload='fail';const {requestId,response}=await publish();assert.equal(response.status,202);assert.equal((await f.api.shotsCancelRoute(shotRequest('/api/shots/requests/'+requestId,'alice',{method:'DELETE'}),requestId)).status,200);
 assert.equal((await rpc('request','alice',{requestId,requestScope:scope('alice',requestId)})).status,'deleted');assert.equal((await f.cleanup.runShotsCleanup()).purged,0);
 await f.pg.exec("UPDATE shots_private.shots SET upload_until=now()-interval '3 minutes'");assert.equal((await f.cleanup.runShotsCleanup()).purged,1);
}));
test('late storage completion is repaired without touching any active or archived media',()=>tx(async()=>{
 const {data}=await publish(),id=data.item.id;const keys=[...f.objects.keys()];await f.api.shotsDeleteRoute(shotRequest('/api/shots/'+id,'alice',{method:'DELETE'}),id);
 assert.equal((await f.cleanup.runShotsCleanup()).purged,1);assert.equal(f.objects.size,0);
 f.objects.set(keys[0],Buffer.from('late orphan'));await f.pg.exec("UPDATE shots_private.purge_rechecks SET due_at=now()-interval '1 second'");
 const repair=await f.cleanup.runShotsCleanup();assert.equal(repair.repaired,1);assert.equal(f.objects.size,0);
 assert.equal((await f.pg.query('SELECT checks FROM shots_private.purge_rechecks')).rows[0].checks,1);
}));
test('report is idempotent; blocks apply to feed/media with no author identity in replies and can be retried',()=>tx(async()=>{
 const {data}=await publish(),id=data.item.id;f.state.actor='bob';
 const request=action=>shotRequest('/api/shots/'+id+'/safety','bob',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});
 for(let i=0;i<2;i++){const result=await f.api.shotsSafetyRoute(request('report'),id);assert.equal(result.status,200,f.state.sqlError);assert.doesNotMatch(JSON.stringify(await result.json()),/alice|owner_id/)}
 assert.equal((await f.pg.query('SELECT count(*) n FROM reports')).rows[0].n,1);
 for(let i=0;i<2;i++)assert.equal((await f.api.shotsSafetyRoute(request('block'),id)).status,200,f.state.sqlError);
 assert.equal((await media(id)).status,404);assert.equal((await rpc('feed','bob',{audience:'community'})).items.length,0);
}));
test('expired foreign archives and arbitrary IDs cannot create reports or become admin browsing targets',()=>tx(async()=>{
 const {data}=await publish(),id=data.item.id;await expire(id);f.state.actor='bob';
 const req=shotRequest('/api/shots/'+id+'/safety','bob',{method:'POST',body:JSON.stringify({action:'report'})});assert.equal((await f.api.shotsSafetyRoute(req,id)).status,404);
 assert.equal((await rpc('admin_get','admin',{id})).status,'missing');assert.equal((await rpc('admin_get','admin',{id:randomUUID()})).status,'missing');
}));
test('moderation is report-bound, audited, revision checked, and never erases the owner archive',()=>tx(async()=>{
 const {data}=await publish(),id=data.item.id;await rpc('report','bob',{id});const auditId=randomUUID();await f.pg.query("INSERT INTO admin_audit_log(id,actor_user_id,entity_type,entity_id,action,outcome) VALUES($1,'admin','shot',$2,'shot_moderate','started')",[auditId,id]);
 assert.equal((await rpc('admin_moderate','admin',{id,revision:1,hidden:true,auditId})).status,'conflict');
 assert.equal((await rpc('admin_moderate','admin',{id,revision:0,hidden:true,auditId})).status,'ok');
 assert.equal((await rpc('get','bob',{id})).status,'missing');assert.equal((await rpc('archive','alice')).items[0].id,id);assert.equal((await rpc('admin_get','admin',{id})).hidden,true);assert.equal(f.objects.size,2);
 assert.equal((await f.pg.query('SELECT outcome FROM admin_audit_log WHERE id=$1',[auditId])).rows[0].outcome,'succeeded');
 await expire(id);assert.equal((await f.cleanup.runShotsCleanup()).purged,0);
}));
test('explicit account erasure is durable and idempotent; other owners survive and new publishes stay denied',()=>tx(async()=>{
 const {data}=await publish(),id=data.item.id;assert.equal((await rpc('erase_owner','alice')).status,'ok');assert.equal((await rpc('erase_owner','alice')).status,'ok');assert.equal((await rpc('get','alice',{id})).status,'missing');assert.equal((await publish()).response.status,503);
 assert.equal((await f.cleanup.runShotsCleanup()).purged,1);assert.equal(f.objects.size,0);assert.equal((await f.pg.query('SELECT * FROM shots_private.erased_accounts')).rows[0].actor_digest.includes('alice'),false);
}));
test('service role only: anonymous/authenticated cannot access archive, repair or erased-account records',()=>tx(async()=>{
 for(const role of ['anon','authenticated'])for(const table of ['shots','assets','purge_rechecks','member_actions','erased_accounts']){
  const result=(await f.pg.query("SELECT has_table_privilege($1,$2,'SELECT,INSERT,UPDATE,DELETE') AS access",[role,'shots_private.'+table])).rows[0];assert.equal(result.access,false);
 }
 assert.equal((await f.pg.query("SELECT has_function_privilege('authenticated','shots_v1(text,text,jsonb)','EXECUTE') access")).rows[0].access,false);
}));

test('abandoning an uncertain upload never deletes a publication which already succeeded',()=>tx(async()=>{
 const {data,requestId}=await publish();const result=await f.api.shotsCancelRoute(shotRequest('/api/shots/requests/'+requestId,'alice',{method:'DELETE'}),requestId);assert.equal(result.status,200);assert.equal((await result.json()).status,'published');assert.equal((await rpc('archive','alice')).items[0].id,data.item.id);assert.equal((await f.cleanup.runShotsCleanup()).purged,0);assert.equal(f.objects.size,2);
}));
test('admin HTTP denies ordinary users, mismatched accounts, foreign origins and reports closed during media IO',()=>tx(async()=>{
 const {data}=await publish(),id=data.item.id;await rpc('report','bob',{id});
 const request=(overrides={})=>shotRequest('/api/admin/shots/'+id,'admin',{method:'PATCH',body:JSON.stringify({hidden:true,revision:0,reason:'Synthetic moderation reason'}),...overrides});
 assert.equal((await f.admin.shotsAdminRoute(request(),id)).status,403);f.state.admin=true;f.state.actor='admin';
 assert.equal((await f.admin.shotsAdminRoute(request({headers:{Origin:'https://evil.invalid'}}),id)).status,403);
 assert.equal((await f.admin.shotsAdminRoute(shotRequest('/api/admin/shots/'+id,'bob',{method:'PATCH'}),id)).status,409);
 const meta=await f.admin.shotsAdminRoute(new Request('https://cinegenius.co/api/admin/shots/'+id),id);assert.equal(meta.status,200);assert.deepEqual(Object.keys(await meta.json()).sort(),['hidden','id','kind','revision']);
 assert.equal((await f.admin.shotsAdminRoute(request(),id)).status,200);assert.equal((await f.admin.shotsAdminRoute(request(),id)).status,409);
 f.state.onDownload=async()=>{await f.pg.exec("UPDATE reports SET status='resolved'")};assert.equal((await f.admin.shotsAdminRoute(new Request('https://cinegenius.co/media'),id,'full')).status,404);
 assert.equal(f.objects.size,2);
}));
test('owner lifecycle helper queues only its own archive and health requires secret and complete cleanup',()=>tx(async()=>{
 const {data}=await publish();await f.account.eraseShotsForAccount('alice');assert.equal((await rpc('get','alice',{id:data.item.id})).status,'missing');
 assert.equal((await f.health.GET(new Request('https://cinegenius.co/api/internal/shots-health'))).status,401);
 const request=()=>new Request('https://cinegenius.co/api/internal/shots-health',{headers:{Authorization:'Bearer fixture-secret'}});
 assert.equal((await f.health.GET(request())).status,503);await f.cleanup.runShotsCleanup();assert.equal((await f.health.GET(request())).status,200);
 await assert.rejects(f.account.eraseShotsForAccount('invalid/id'));await f.pg.exec('DROP FUNCTION public.shots_v1(text,text,jsonb)');await assert.rejects(f.account.eraseShotsForAccount('bob'));
}));

test('blocking again after unblocking is a real mutation; actor erasure removes foreign-shot action traces',()=>tx(async()=>{
 const {data}=await publish(),id=data.item.id;await rpc('block','bob',{id});await f.pg.query('SELECT public.set_member_block($1,$2,false)',['bob','alice']);assert.equal((await rpc('feed','bob',{audience:'community'})).items.length,1);
 assert.equal((await rpc('block','bob',{id})).status,'ok');assert.equal((await rpc('feed','bob',{audience:'community'})).items.length,0);
 await rpc('erase_owner','bob');assert.equal((await f.pg.query("SELECT count(*) n FROM shots_private.member_actions WHERE actor_id='bob'")).rows[0].n,0);assert.equal((await rpc('archive','alice')).items[0].id,id);
}));

test('database archive pages preserve chronological reachability through the full 200-item quota',()=>tx(async()=>{
 await f.pg.exec("INSERT INTO shots_private.shots(request_id,owner_id,request_scope,payload_hash,audience,format,look,grain,width,height,state,published_at,expires_at) SELECT gen_random_uuid(),'alice',repeat('a',60)||lpad(i::text,4,'0'),repeat('b',64),'community','landscape','original',0,160,120,'published',date_trunc('milliseconds',now()-interval '2 days'-i*interval '1 minute'),date_trunc('milliseconds',now()-interval '1 day'-i*interval '1 minute') FROM generate_series(1,200)i");
 let cursor={},ids=[];for(let page=0;page<9;page++){const result=await rpc('archive','alice',cursor);assert.ok(result.items.length<=24);ids.push(...result.items.map(i=>i.id));if(!result.next)break;cursor={beforeId:result.next.id,beforeAt:result.next.createdAt};}
 assert.equal(ids.length,200);assert.equal(new Set(ids).size,200);assert.equal((await rpc('archive','bob')).items.length,0);
}));

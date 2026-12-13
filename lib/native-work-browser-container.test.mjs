import test from 'node:test';
import assert from 'node:assert/strict';
import {readWorkBrowserBinding,createWorkBrowserSession,nativeWorkBrowserContainer,postWorkBrowser} from './native-work-browser-container.ts';
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const initial={version:1,accountId:'user_Alpha',nonce:id(1),documentEpoch:id(2),leaseId:id(3),sequence:1,requestId:id(4)};
const tick=()=>new Promise(r=>setImmediate(r));
function fixture(){
 const state={current:true,canCheck:true,failed:false,checks:[],posts:[],covers:[],leave:null,accept:true};
 const api=createWorkBrowserSession(initial,{current:()=>state.current,canCheck:()=>state.canCheck,failed:()=>state.failed,
 check:guard=>new Promise((resolve,reject)=>state.checks.push({guard,resolve,reject})),cover:v=>state.covers.push(v),post:(binding,action)=>state.posts.push({...binding,action}),
 leave:(action,options)=>{state.leave={action,options};return state.accept;}});
 return{api,state,async ready(){api.notify();await tick();state.checks.at(-1).resolve();await tick();},next(n){return {...initial,sequence:n,leaseId:id(10+n),requestId:id(20+n)}}};
}
test('closed envelope rejects missing/extra/coerced/uppercase/unsafe values',()=>{
 assert.deepEqual(readWorkBrowserBinding(initial),initial);
 for(const patch of [{version:true},{version:'1'},{sequence:true},{sequence:'1'},{sequence:0},{sequence:1.2},{sequence:Number.MAX_SAFE_INTEGER+1},{nonce:'10000000-0000-4000-8000-00000000000A'},{accountId:''},{accountId:'../../account'},{documentEpoch:7},{extra:'https://other.test'}])assert.equal(readWorkBrowserBinding({...initial,...patch}),null);
 for(const key of Object.keys(initial)){const copy={...initial};delete copy[key];assert.equal(readWorkBrowserBinding(copy),null);}
});
test('presentation requires /work plus exact native handler, never query or old container',t=>{
 const old=globalThis.window;t.after(()=>{if(old===undefined)delete globalThis.window;else globalThis.window=old;});
 for(const pathname of ['/work/teams','/app/workspace','/work/','/apps']){globalThis.window={location:{pathname},__cgNativeWorkBrowserContainer:initial,webkit:{messageHandlers:{cinegeniusWorkBrowserContainer:{postMessage(){}}}}};assert.equal(nativeWorkBrowserContainer(),null);}
 const posts=[];globalThis.window={location:{pathname:'/work'},__cgNativeWorkBrowserContainer:initial,webkit:{messageHandlers:{cinegeniusWorkBrowserContainer:{postMessage:v=>posts.push(v)}}}};
 assert.equal(nativeWorkBrowserContainer(),initial);postWorkBrowser({...initial},initial,'ready');assert.equal(posts.length,0);
 postWorkBrowser(initial,initial,'ready');assert.equal(posts.length,1);assert.equal(Object.keys(posts[0]).length,8);
 delete window.webkit;assert.equal(nativeWorkBrowserContainer(),null);
});
test('initial ready waits for a completed current read, not access/notification alone',async()=>{
 const f=fixture();f.state.canCheck=false;f.api.notify();await tick();assert.equal(f.state.checks.length,0);
 f.state.canCheck=true;f.api.notify();await tick();assert.equal(f.state.posts.length,0);f.api.notify();assert.equal(f.state.checks.length,1);
 f.state.checks[0].resolve();await tick();assert.equal(f.state.posts[0].action,'ready');assert.equal(f.state.posts[0].requestId,initial.requestId);assert.equal(f.state.covers.at(-1),false);
});
test('cover replaces a pending initial read; only the fresh resume can uncover',async()=>{
 const f=fixture();f.api.notify();await tick();f.api.receive('cover',f.next(2));f.state.checks[0].resolve();await tick();assert.deepEqual(f.state.posts,[]);assert.equal(f.state.covers.at(-1),true);
 f.api.receive('resume',f.next(3));await tick();assert.equal(f.state.checks.length,2);f.state.checks[1].resolve();await tick();assert.equal(f.state.posts[0].sequence,3);assert.equal(f.state.posts[0].requestId,id(23));
});
test('failed read stays covered and requires a new explicit native resume',async()=>{
 const f=fixture();f.api.notify();await tick();f.state.checks[0].reject(new Error('source revoked'));await tick();assert.equal(f.state.posts.at(-1).action,'resumeFailed');assert.equal(f.state.covers.at(-1),true);
 f.api.notify();await tick();assert.equal(f.state.checks.length,1);f.api.receive('resume',f.next(2));await tick();f.state.checks[1].resolve();await tick();assert.equal(f.state.posts.at(-1).action,'ready');
});
test('stale document/account/lease, nonmonotonic and unknown-field events cannot revalidate',async()=>{
 const f=fixture();await f.ready();
 for(const value of [initial,{...f.next(2),accountId:'user_Beta'},{...f.next(2),nonce:id(9)},{...f.next(2),documentEpoch:id(9)},{...f.next(2),leaseId:initial.leaseId},{...f.next(2),requestId:initial.requestId},{...f.next(2),foo:true}])f.api.receive('resume',value);
 await tick();assert.equal(f.state.checks.length,1);assert.equal(f.state.posts.length,1);
});
test('leave waits for the existing draft guard and correlates exact request',async()=>{
 const f=fixture();await f.ready();const request={...initial,requestId:id(51)};
 f.api.receive('leave',request);assert.equal(f.state.posts.length,1);assert.equal(f.state.leave.options.withinSurface,true);const requestId=request.requestId;request.requestId=id(99);
 f.state.canCheck=false; // saving changes the UI loading state; the acknowledged guard is authoritative for completion
 f.state.leave.action();assert.equal(f.state.posts.at(-1).action,'leaveGranted');assert.equal(f.state.posts.at(-1).requestId,requestId);
 f.api.receive('leave',{...request,requestId});assert.equal(f.state.posts.length,2);
});
test('stay, busy guard, and concurrent request never grant',async()=>{
 const f=fixture();await f.ready();f.api.receive('leave',{...initial,requestId:id(51)});f.api.receive('leave',{...initial,requestId:id(52)});assert.equal(f.state.posts.at(-1).action,'leaveStayed');
 f.state.leave.options.onStay();assert.equal(f.state.posts.at(-1).requestId,id(51));assert.equal(f.state.posts.at(-1).action,'leaveStayed');
 f.state.accept=false;f.api.receive('leave',{...initial,requestId:id(53)});assert.equal(f.state.posts.at(-1).action,'leaveStayed');assert.equal(f.state.posts.filter(p=>p.action==='leaveGranted').length,0);
});
test('pending save cannot grant after cover, newer lease, account loss or disposal',async()=>{
 for(const invalidate of [f=>f.api.receive('cover',f.next(2)),f=>f.api.receive('resume',f.next(2)),f=>{f.state.current=false;},f=>f.api.dispose()]){
  const f=fixture();await f.ready();f.api.receive('leave',{...initial,requestId:id(51)});invalidate(f);f.state.leave.action();await tick();assert.equal(f.state.posts.filter(p=>p.action==='leaveGranted').length,0);
 }
});
test('document hiding sends cover once, never ready until an explicit new lease',async()=>{
 const f=fixture();await f.ready();f.api.cover();f.api.cover();f.api.notify();assert.deepEqual(f.state.posts.map(p=>p.action),['ready','cover']);assert.equal(f.state.covers.at(-1),true);
});
test('unmounted or changed account suppresses late read completion',async()=>{
 for(const invalidate of [f=>f.api.dispose(),f=>{f.state.current=false;}]){const f=fixture();f.api.notify();await tick();invalidate(f);f.state.checks[0].resolve();await tick();assert.deepEqual(f.state.posts,[]);}
});
test('explicit external request only emits its allowed destination; native later owns the single leave guard',async()=>{
 const posts=[];let leaveCount=0;
 const api=createWorkBrowserSession(initial,{current:()=>true,canCheck:()=>true,failed:()=>false,check:async()=>{},cover(){},post:(binding,action)=>posts.push({...binding,action}),external:(binding,path)=>posts.push({...binding,action:'openExternal',path}),leave:(action)=>{leaveCount++;action();return true;}});
 assert.equal(api.openExternal('/dashboard'),false);api.notify();await tick();
 assert.equal(api.openExternal('/api/work/teams'),false);assert.equal(api.openExternal('https://evil.test'),false);
 assert.equal(api.openExternal('/dashboard'),true);assert.equal(leaveCount,0);assert.equal(posts.at(-1).path,'/dashboard');assert.equal(Object.keys(posts.at(-1)).length,9);assert.notEqual(posts.at(-1).requestId,initial.requestId);
 api.receive('leave',{...initial,requestId:id(77)});assert.equal(leaveCount,1);assert.equal(posts.at(-1).action,'leaveGranted');
 api.cover();assert.equal(api.openExternal('/dashboard'),false);api.dispose();assert.equal(api.openExternal('/dashboard'),false);
});

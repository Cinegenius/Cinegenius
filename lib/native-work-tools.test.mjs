import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkBrowserSession, nativeWorkBrowserTools, postWorkBrowserNative, readWorkBrowserTools, readWorkBrowserBinding} from './native-work-browser-container.ts';
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const binding={version:1,accountId:'user_Fixture',nonce:uuid(1),documentEpoch:uuid(2),leaseId:uuid(3),sequence:1,requestId:uuid(4)};
const capability={version:1,destinations:['deviceFiles','scan','continuity']};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function windowFixture(t,tools=capability){const previous=globalThis.window,posts=[];globalThis.window={location:{pathname:'/work'},__cgNativeWorkBrowserContainer:binding,__cgNativeWorkTools:tools,webkit:{messageHandlers:{cinegeniusWorkBrowserContainer:{postMessage:message=>posts.push(message)}}}};t.after(()=>{if(previous===undefined)delete globalThis.window;else globalThis.window=previous;});return posts;}
function session(){const state={current:true,canCheck:true,failed:false,posts:[],checks:[],guard:null,leaves:0};const api=createWorkBrowserSession(binding,{current:()=>state.current,canCheck:()=>state.canCheck,failed:()=>state.failed,check:guard=>new Promise((resolve,reject)=>state.checks.push({guard,resolve,reject})),cover(){},post:(b,action)=>state.posts.push({...b,action}),native:(b,d)=>postWorkBrowserNative(binding,b,d),leave:(action,options)=>{state.leaves++;state.guard={action,options};return true;}});return {api,state,async ready(){api.notify();await tick();state.checks.at(-1).resolve();await tick();},lease(n){return {...binding,sequence:n,leaseId:uuid(100+n),requestId:uuid(200+n)}}};}
test('the separate capability requires two exact keys, required destinations and a closed unique array',()=>{
 assert.equal(readWorkBrowserTools(capability),capability);
 assert.ok(readWorkBrowserTools({version:1,destinations:['continuity','deviceFiles']}));
 for(const value of [null,[],{version:1},{destinations:capability.destinations},{...capability,version:true},{...capability,version:'1'},{...capability,extra:true},{...capability,destinations:'scan'},...([[],['deviceFiles'],['continuity'],['deviceFiles','scan'],['deviceFiles','continuity','unknown'],['deviceFiles','continuity','continuity']].map(destinations=>({version:1,destinations})))]) assert.equal(readWorkBrowserTools(value),null,JSON.stringify(value));
 assert.equal(readWorkBrowserBinding({...binding,tools:capability}),null);
});
test('normal browser, old reader, another path and replaced container cannot send native actions',t=>{
 const posts=windowFixture(t,undefined);delete window.__cgNativeWorkTools;
 assert.equal(nativeWorkBrowserTools(),null);assert.equal(postWorkBrowserNative(binding,binding,'deviceFiles'),false);
 window.__cgNativeWorkTools=capability;
 for(const path of ['/work/teams','/work/','/app/workspace']){window.location.pathname=path;assert.equal(nativeWorkBrowserTools(),null);assert.equal(postWorkBrowserNative(binding,binding,'scan'),false);}
 window.location.pathname='/work';assert.equal(postWorkBrowserNative({...binding},binding,'scan'),false);
 delete window.webkit;assert.equal(nativeWorkBrowserTools(),null);assert.equal(posts.length,0);
});
test('advertised tools send exactly nine keys with fresh request IDs and no preliminary leave',async t=>{
 const posts=windowFixture(t),f=session();await f.ready();
 for(const destination of capability.destinations){assert.equal(f.api.openNative(destination),true);const result=posts.at(-1);assert.deepEqual(Object.keys(result).sort(),[...Object.keys(binding),'action','destination'].sort());assert.equal(result.action,'openNative');assert.equal(result.destination,destination);assert.notEqual(result.requestId,binding.requestId);assert.equal(result.accountId,binding.accountId);assert.equal(result.leaseId,binding.leaseId);assert.match(result.requestId,/^[0-9a-f-]{36}$/);}
 assert.equal(new Set(posts.map(p=>p.requestId)).size,3);assert.equal(f.state.leaves,0);
 f.api.receive('leave',{...binding,requestId:uuid(44)});assert.equal(f.state.leaves,1);assert.equal(f.api.openNative('continuity'),false);f.state.guard.options.onStay();assert.equal(f.state.posts.at(-1).action,'leaveStayed');
});
test('scan is unavailable when the native device advertises only files and continuity',async t=>{
 const posts=windowFixture(t,{version:1,destinations:['deviceFiles','continuity']}),f=session();await f.ready();
 assert.equal(f.api.openNative('scan'),false);assert.equal(f.api.openNative('https://example.test'),false);assert.equal(f.api.openNative('continuity'),true);assert.equal(posts.length,1);
});
test('waiting, checking, failed, covered, busy and replaced-account states cannot open native tools',async t=>{
 const posts=windowFixture(t),f=session();assert.equal(f.api.openNative('deviceFiles'),false);f.api.notify();await tick();assert.equal(f.api.openNative('deviceFiles'),false);f.state.checks[0].reject(new Error('denied'));await tick();assert.equal(f.api.openNative('deviceFiles'),false);
 f.api.receive('resume',f.lease(2));await tick();f.state.checks.at(-1).resolve();await tick();f.state.canCheck=false;assert.equal(f.api.openNative('deviceFiles'),false);f.state.canCheck=true;f.state.current=false;assert.equal(f.api.openNative('deviceFiles'),false);f.state.current=true;f.api.cover();assert.equal(f.api.openNative('deviceFiles'),false);f.api.dispose();assert.equal(f.api.openNative('deviceFiles'),false);assert.equal(posts.length,0);
});
test('new lease and cover cancel a pending leave; resume never launches a remembered destination',async t=>{
 const posts=windowFixture(t),f=session();await f.ready();f.api.openNative('continuity');f.api.receive('leave',{...binding,requestId:uuid(99)});const old=f.state.guard;
 f.api.receive('cover',f.lease(2));old.action();assert.equal(f.state.posts.filter(p=>p.action==='leaveGranted').length,0);f.api.receive('resume',f.lease(3));await tick();f.state.checks.at(-1).resolve();await tick();assert.equal(posts.length,1);assert.equal(f.api.openNative('deviceFiles'),true);assert.equal(posts.at(-1).sequence,3);assert.equal(posts.at(-1).leaseId,uuid(103));
});

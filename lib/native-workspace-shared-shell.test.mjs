import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeSharedShellActive,nativeSharedShellServerSnapshot,requestNativeWorkspaceArea,NATIVE_WORKSPACE_AREA_REQUEST,NATIVE_SHARED_SHELL_ATTRIBUTE} from './native-workspace-shared-shell.ts';

function fixture(t) {
  const prior=Object.fromEntries(['window','document','location'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const host=new EventTarget();host.top=host;host.self=host;
  host.webkit={messageHandlers:{cinegeniusSharedShell:{postMessage(){assert.fail('Web intent must not send an unvalidated native command');}}}};
  const attrs=new Map([[NATIVE_SHARED_SHELL_ATTRIBUTE,'v1'],['data-cg-native-community-appearance','app']]);
  Object.assign(globalThis,{window:host,location:new URL('https://fixture.invalid/news'),document:{documentElement:{getAttribute:key=>attrs.get(key)??null}}});
  t.after(()=>{for(const[key,descriptor]of Object.entries(prior)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}});
  return {host,attrs};
}
test('SSR never claims native Work selection',()=>assert.equal(nativeSharedShellServerSnapshot(),false));
test('five canonical area strings are synchronously claimable without forwarding data',t=>{
  const {host}=fixture(t),received=[];
  host.addEventListener(NATIVE_WORKSPACE_AREA_REQUEST,event=>{assert.equal(event.cancelable,true);assert.equal(event.target,host);received.push(event.detail);event.preventDefault();});
  for(const area of ['shots','news','smart','projects','workspace'])assert.equal(requestNativeWorkspaceArea(area),true);
  assert.deepEqual(received,['shots','news','smart','projects','workspace']);
});
test('no listener or no claim retains the ordinary leave path',t=>{
  const {host}=fixture(t);assert.equal(requestNativeWorkspaceArea('news'),false);
  host.addEventListener(NATIVE_WORKSPACE_AREA_REQUEST,()=>{});assert.equal(requestNativeWorkspaceArea('news'),false);
});
test('URLs, account payloads and unknown areas never dispatch',t=>{
  const {host}=fixture(t);host.addEventListener(NATIVE_WORKSPACE_AREA_REQUEST,()=>assert.fail('invalid area dispatched'));
  for(const value of ['/news','https://other.invalid','profile',null,{},['news'],{area:'news',accountId:'other'}])assert.equal(requestNativeWorkspaceArea(value),false);
});
test('missing or unsupported marker, handler and appearance preserve old clients',t=>{
  const {host,attrs}=fixture(t);host.addEventListener(NATIVE_WORKSPACE_AREA_REQUEST,event=>event.preventDefault());
  for(const value of [undefined,'v2','']){if(value===undefined)attrs.delete(NATIVE_SHARED_SHELL_ATTRIBUTE);else attrs.set(NATIVE_SHARED_SHELL_ATTRIBUTE,value);assert.equal(nativeSharedShellActive(),false);assert.equal(requestNativeWorkspaceArea('news'),false);}
  attrs.set(NATIVE_SHARED_SHELL_ATTRIBUTE,'v1');attrs.set('data-cg-native-community-appearance','website');assert.equal(requestNativeWorkspaceArea('news'),false);
  attrs.set('data-cg-native-community-appearance','app');host.webkit.messageHandlers.cinegeniusSharedShell.postMessage=null;assert.equal(requestNativeWorkspaceArea('news'),false);
});
test('subframes and non-HTTPS never claim',t=>{
  const {host}=fixture(t);host.addEventListener(NATIVE_WORKSPACE_AREA_REQUEST,event=>event.preventDefault());
  host.top={};assert.equal(requestNativeWorkspaceArea('news'),false);host.top=host;globalThis.location=new URL('http://fixture.invalid');assert.equal(requestNativeWorkspaceArea('news'),false);
});
test('removing the native marker allows the existing route replay without another claim',t=>{
  const {host,attrs}=fixture(t);let calls=0;host.addEventListener(NATIVE_WORKSPACE_AREA_REQUEST,event=>{calls++;event.preventDefault();});
  assert.equal(requestNativeWorkspaceArea('news'),true);attrs.delete(NATIVE_SHARED_SHELL_ATTRIBUTE);assert.equal(requestNativeWorkspaceArea('news'),false);assert.equal(calls,1);
});
test('Native42 shared shell accepts network and excludes hidden Work only with its exact presentation capability',t=>{
 const {host,attrs}=fixture(t);attrs.set('data-cg-native-simple-app','v1');host.addEventListener(NATIVE_WORKSPACE_AREA_REQUEST,event=>event.preventDefault());
 assert.equal(requestNativeWorkspaceArea('network'),false);host.__cgNativeSimpleApp={version:1,workVisible:false};
 assert.equal(requestNativeWorkspaceArea('network'),true);assert.equal(requestNativeWorkspaceArea('workspace'),false);
 host.__cgNativeSimpleApp={version:1,workVisible:false,extra:true};assert.equal(requestNativeWorkspaceArea('network'),false);assert.equal(requestNativeWorkspaceArea('workspace'),true);
});

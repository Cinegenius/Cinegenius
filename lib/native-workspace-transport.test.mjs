import test from 'node:test';
import assert from 'node:assert/strict';
import {openNativeWorkspace} from './native-workspace-transport.ts';

test('installed Android gets only a fixed open intent; iOS remains unchanged',()=>{
  const previous=Object.fromEntries(['window','document','location'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try {
    let attribute='v1';const calls=[];const host={CineGeniusAndroidWork:{postMessage:v=>calls.push(v)}};host.self=host;host.top=host;
    globalThis.window=host;globalThis.document={documentElement:{getAttribute:()=>attribute}};globalThis.location={protocol:'https:'};
    assert.equal(openNativeWorkspace('es'),true);assert.deepEqual(calls,['open']);
    host.webkit={messageHandlers:{cinegeniusWorkplace:{postMessage:v=>calls.push(v)}}};
    assert.equal(openNativeWorkspace('hu'),true);assert.deepEqual(calls.at(-1),{action:'openWorkplace',locale:'hu'});
    host.top={};assert.equal(openNativeWorkspace('en'),false);host.top=host;
    attribute=null;assert.equal(openNativeWorkspace('en'),false);attribute='v1';
    globalThis.location.protocol='http:';assert.equal(openNativeWorkspace('en'),false);globalThis.location.protocol='https:';
    delete host.webkit;host.CineGeniusAndroidWork.postMessage=()=>{throw Error('gone')};assert.equal(openNativeWorkspace('en'),false);
    delete host.CineGeniusAndroidWork;assert.equal(openNativeWorkspace('en'),false);
    assert.equal(calls.length,2);
  } finally {for(const [key,descriptor]of Object.entries(previous)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
});

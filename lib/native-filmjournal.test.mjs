import test from 'node:test';
import assert from 'node:assert/strict';
import {isNativeFilmjournalCapability, nativeFilmjournalSnapshot, subscribeNativeFilmjournal, nativeAppNavbarSelector, NATIVE_FILMJOURNAL_READY} from './native-simple-app.ts';

test('Filmjournal accepts only a frozen one-key capability without executing getters',()=>{
  assert.equal(isNativeFilmjournalCapability(Object.freeze({version:1})),true);
  for(const value of [null,[],1,{}, {version:1}, Object.freeze({version:'1'}),Object.freeze({version:2}),
    Object.freeze({version:1,extra:true}),Object.freeze({version:1,[Symbol()]:true}),
    Object.freeze(Object.create({version:1})),Object.freeze({get version(){assert.fail('no accessor invocation')}})]) {
    assert.equal(isNativeFilmjournalCapability(value),false);
  }
});

test('v3 requires base, Simple and Filmjournal markers plus readonly capability; revocation returns v2',t=>{
  const previous=new Map(['window','document','MutationObserver'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  t.after(()=>{for(const[k,v]of previous){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}});
  delete globalThis.window;delete globalThis.document;
  assert.equal(nativeFilmjournalSnapshot(),false);assert.doesNotThrow(()=>subscribeNativeFilmjournal(()=>{})());
  const attributes=new Map([['data-cg-native-community-appearance','app'],['data-cg-native-simple-app','v1'],['data-cg-native-filmjournal','v1']]);
  const host=new EventTarget();globalThis.window=host;
  globalThis.document={documentElement:{getAttribute:key=>attributes.get(key)??null}};
  let check,options,changes=0,closed=0;
  globalThis.MutationObserver=class {constructor(cb){check=cb}observe(_node,value){options=value}disconnect(){closed++}};
  host.__cgNativeSimpleApp=Object.freeze({version:1,workVisible:false});
  host.__cgNativeFilmjournal=Object.freeze({version:1});
  assert.equal(nativeFilmjournalSnapshot(),false,'ordinary mutable global is not the native contract');
  Object.defineProperty(host,'__cgNativeFilmjournal',{value:host.__cgNativeFilmjournal,writable:false,configurable:false});
  assert.equal(nativeAppNavbarSelector(),'header[data-native-app-navbar="v3"]');
  const stop=subscribeNativeFilmjournal(()=>changes++);
  attributes.delete('data-cg-native-filmjournal');check();check();
  assert.equal(changes,1);assert.equal(nativeAppNavbarSelector(),'header[data-native-app-navbar="v2"]');
  attributes.set('data-cg-native-filmjournal','v1');host.dispatchEvent(new Event(NATIVE_FILMJOURNAL_READY));
  assert.equal(changes,2);assert.equal(nativeFilmjournalSnapshot(),true);
  for(const key of ['data-cg-native-community-appearance','data-cg-native-simple-app']){
    const value=attributes.get(key);attributes.delete(key);assert.equal(nativeFilmjournalSnapshot(),false);attributes.set(key,value);
  }
  host.__cgNativeSimpleApp={version:1,workVisible:true};check();assert.equal(changes,3);
  assert.equal(nativeAppNavbarSelector(),'header[data-native-app-navbar="v1"]');
  assert.ok(options.attributeFilter.includes('data-cg-native-filmjournal'));stop();assert.equal(closed,1);
});

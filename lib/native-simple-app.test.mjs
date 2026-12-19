import test from 'node:test';
import assert from 'node:assert/strict';
import {isNativeSimpleAppCapability, nativeSimpleAppSnapshot, nativeSimpleAppServerSnapshot, subscribeNativeSimpleApp, nativeAppNavbarSelector, NATIVE_SIMPLE_APP_READY} from './native-simple-app.ts';
import {NATIVE_APP_NAV_ITEMS, NATIVE_SIMPLE_NAV_ITEMS, NATIVE_NETWORK_ITEMS, nativeAppActiveArea} from './native-app-navigation.ts';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {translatorFor} from './i18n-test-fixture.mjs';

test('the new presentation accepts only the exact two-key versioned capability, without executing accessors', () => {
  assert.equal(isNativeSimpleAppCapability(Object.freeze({version:1,workVisible:false})),true);
  for(const value of [null,undefined,[],true,'v1',{}, {version:'1',workVisible:false},{version:1,workVisible:0},
    {version:2,workVisible:false},{version:1,workVisible:true},{version:1},{workVisible:false},
    Object.assign(new Date(),{version:1,workVisible:false}),{version:1,workVisible:false,extra:0},Object.create({version:1,workVisible:false}),
    {version:1,workVisible:false,[Symbol('extra')]:true},
    {get version(){assert.fail('accessor must not run')},workVisible:false}]) assert.equal(isNativeSimpleAppCapability(value),false);
});

test('SSR, ordinary website, marker-only and malformed inputs keep old navigation; subscription revokes and cleans up',t=>{
  const previous=new Map(['window','document','MutationObserver'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  t.after(()=>{for(const[k,v]of previous){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}});
  delete globalThis.window;delete globalThis.document;
  assert.equal(nativeSimpleAppSnapshot(),false);assert.equal(nativeSimpleAppServerSnapshot(),false);
  assert.doesNotThrow(()=>subscribeNativeSimpleApp(()=>{})());
  let appearance=null,simpleMarker="v1",changed=0,callback,disconnects=0,options;
  const host=new EventTarget();globalThis.window=host;globalThis.document={documentElement:{getAttribute:key=>key==='data-cg-native-simple-app'?simpleMarker:appearance}};
  globalThis.MutationObserver=class{constructor(cb){callback=cb}observe(_node,o){options=o}disconnect(){disconnects++}};
  host.__cgNativeSimpleApp={version:1,workVisible:false};
  assert.equal(nativeSimpleAppSnapshot(),false);
  appearance='app';simpleMarker=null;assert.equal(nativeSimpleAppSnapshot(),false);simpleMarker='v2';assert.equal(nativeSimpleAppSnapshot(),false);simpleMarker='v1';appearance=null;
  const stop=subscribeNativeSimpleApp(()=>changed++);
  appearance='app';callback();callback();assert.equal(changed,1);assert.equal(nativeAppNavbarSelector(),'header[data-native-app-navbar="v2"]');
  host.__cgNativeSimpleApp={version:1,workVisible:true};host.dispatchEvent(new Event(NATIVE_SIMPLE_APP_READY));
  assert.equal(changed,2);assert.equal(nativeAppNavbarSelector(),'header[data-native-app-navbar="v1"]');
  Object.defineProperty(host,'__cgNativeSimpleApp',{configurable:true,get(){assert.fail('window accessor must not run')}});
  assert.equal(nativeSimpleAppSnapshot(),false);
  assert.deepEqual(options.attributeFilter,['data-cg-native-community-appearance','data-cg-native-simple-app']);
  stop();assert.equal(disconnects,1);
  Object.defineProperty(host,'__cgNativeSimpleApp',{value:{version:1,workVisible:false}});
  host.dispatchEvent(new Event(NATIVE_SIMPLE_APP_READY));assert.equal(changed,2);
});

test('new five-tab navigation preserves Smart center and canonical Network routes; old navigation is intact',()=>{
  assert.deepEqual(NATIVE_SIMPLE_NAV_ITEMS.map(x=>x.id),['shots','news','smart','projects','network']);
  assert.equal(NATIVE_APP_NAV_ITEMS[4].id,'workspace');
  assert.deepEqual(NATIVE_NETWORK_ITEMS.map(x=>x.href),['/jobs','/organizations','/schools']);
  assert.equal(new Set(NATIVE_SIMPLE_NAV_ITEMS.map(x=>x.href)).size,5);
  for(const route of ['/app/network','/jobs','/jobs/fixture','/organizations','/organizations/fixture','/schools','/schools/fixture'])assert.equal(nativeAppActiveArea(route,true),'network');
  assert.equal(nativeAppActiveArea('/jobs',false),'smart');assert.equal(nativeAppActiveArea('/organizations',false),'news');
  for(const route of ['/app/network-other','/schools-other','/work','/work/teams','/work/mail','/app/workspace','/projects/neu','/messages'])assert.equal(nativeAppActiveArea(route,true),null);
  for(const [route,area]of [['/projects','projects'],['/news/organization/entry','news'],['/creators','smart'],['/app/shots','shots']])assert.equal(nativeAppActiveArea(route,true),area);
});

for(const locale of SUPPORTED_LOCALES)test(`all simplified chrome and network labels exist in ${locale}`,()=>{
  const t=translatorFor(locale);
  for(const key of [...NATIVE_SIMPLE_NAV_ITEMS.map(x=>x.labelKey),'NativeAppChrome.workPaused','nav.home','nav.savedItems','nav.contacts','NativeAppChrome.profileMenu',
    ...NATIVE_NETWORK_ITEMS.flatMap(x=>['nav.'+x.id,'NavigationGroups.'+x.id+'Description'])]){
    const value=t(key);assert.equal(typeof value,'string');assert.ok(value.trim());assert.notEqual(value,key);
  }
});

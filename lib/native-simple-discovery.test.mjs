import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {translatorFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import * as navigation from './site-navigation.ts';
import * as appNavigation from './native-app-navigation.ts';
import {nativeBootSession} from './native-app-boot-readiness.ts';
import * as photoLinks from './photo-link.ts';
import * as communityPreview from './community-preview.ts';
import {selectHomeDiscoveryPhotos} from './home-discovery.ts';

const require=createRequire(import.meta.url),style=new Proxy({}, {get:(_o,k)=>String(k)});
function fixture({journal=false,simple=true,locale='de',state='member',owner='member',sessionOwner=owner,sessionId='session',currentSessionId=sessionId,task=null,loaded=true,savedInput=""}={}) {
 const auth={isLoaded:loaded,isSignedIn:state==='member',userId:state==='guest'?null:owner,sessionId:state==='guest'?null:sessionId};
 const session=state==='guest'?null:{id:currentSessionId,status:state==='pending'?'pending':'active',user:{id:sessionOwner},currentTask:task};
 const cache=new Map(),mocks={
  'next-intl':{useTranslations:namespace=>translatorFor(locale,namespace)},
  'next/link':{default:({prefetch,...props})=>React.createElement('a',props)},
  '@clerk/nextjs':{useAuth:()=>auth,useSession:()=>({session,isLoaded:loaded})},
  '@/lib/use-native-simple-app':{useNativeSimpleApp:()=>simple,useNativeFilmjournal:()=>journal},
  '@/lib/use-view-state':{useViewState:(_key,initial)=>React.useState(savedInput || initial)},
  '@/lib/use-form-router':{useFormRouter:()=>({push(){assert.fail('render must never navigate or send the example')}})},
  '@/lib/site-navigation':navigation,'@/lib/native-app-navigation':appNavigation,
  '@/lib/native-app-boot-readiness':{nativeBootSession},'@/lib/home-discovery':{selectHomeDiscoveryPhotos},
  '@/lib/photo-link':photoLinks,'@/lib/community-preview':communityPreview,
  '@/components/ResilientPublicImage':{default:({imageClassName,...props})=>React.createElement('img',{...props,className:imageClassName})},
  '@/components/HomePhotoDiscovery':{HomePhotoDiscovery:({newPhotos})=>React.createElement('div',{'data-website-photos':newPhotos.length})},
  '@/components/HomeMap':{default:({heading})=>React.createElement('section',{'data-reader':'map'},heading)},
 };
 function load(file){
  if(cache.has(file))return cache.get(file);
  const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const mod={exports:{}};new Function('require','module','exports',code)(name=>{
   if(name in mocks)return mocks[name];if(name.endsWith('.module.css'))return {default:style};
   if(name==='./NativeSimpleAreas')return load('components/app/NativeSimpleAreas.tsx');
   return require(name);
  },mod,mod.exports);cache.set(file,mod.exports);return mod.exports;
 }
 return {load,render:(name,props)=>renderToStaticMarkup(React.createElement(load('components/app/'+name+'.tsx').default,props))};
}
const slotNames=['backdrop','feature','intro','discovery','news','jobs','partners','recommendations','apps','board','note','notice','photos'];
const slots=Object.fromEntries(slotNames.map(x=>[x,React.createElement('div',{'data-slot':x},x)]));

test('website/legacy keeps original reader order; simple Home has one map/photo/news and only public production links',()=>{
 const web=fixture({simple:false}).render('NativeHomePresentation',slots),app=fixture().render('NativeHomePresentation',slots);
 assert.deepEqual([...web.matchAll(/data-slot="([^"]+)"/g)].map(m=>m[1]),slotNames.filter(name=>name!=='photos'));
 assert.doesNotMatch(web,/data-native-simple-home|data-native-simple-areas|href="\/projects/);
 assert.equal([...app.matchAll(/data-reader="map"/g)].length,1);
 assert.deepEqual([...app.matchAll(/data-slot="([^"]+)"/g)].map(m=>m[1]),['photos','news']);
 const links=[...app.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(links,['/locations','/creators','/props','/companies','/projects/alle','/jobs']);
 assert.doesNotMatch(app,/data-native-app-boot-ready|data-native-app-auth-context|data-cg-native-home/);
});

test('Network preserves legacy children and only links to the three existing public destinations',()=>{
 const props={children:React.createElement('div',{'data-legacy-network':true},'Legacy')};
 assert.match(fixture({simple:false}).render('NativeNetworkPresentation',props),/data-legacy-network/);
 const html=fixture().render('NativeNetworkPresentation',props);
 assert.doesNotMatch(html,/data-legacy-network/);
 assert.deepEqual([...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]),['/jobs','/organizations','/schools']);
 assert.match(html,/<h1[^>]*>Netzwerk<\/h1>/);
});

for(const [name,options,ready] of [
 ['verified member',{},true],['resolved guest',{state:'guest'},true],['auth unresolved',{loaded:false},false],
 ['session belongs to another account',{sessionOwner:'another'},false],['session mismatch',{currentSessionId:'old'},false],
 ['member has a task',{task:{key:'choose-organization'}},false],['pending session',{state:'pending'},false],
])test(`Smart route readiness: ${name}`,()=>{
 const html=fixture(options).render('NativeSimpleSmart',{ready:true,denied:false,onRetry(){}});
 assert.equal(html.includes('data-native-route-ready="v1"'),ready);
 assert.match(html,/data-native-smart-landing/);
 assert.doesNotMatch(html,/data-native-app-boot-ready|data-native-app-auth-context/);
 assert.match(html,/<textarea[^>]*placeholder="[^"]+"[^>]*><\/textarea>/);
 assert.match(html,/<button[^>]*type="submit"[^>]*disabled=""/,'no example auto-submission');
});

test('wordmark is the supplied image at exact aspect ratio',()=>{
 const bytes=readFileSync(new URL('../public/app/cinegenius-start-wordmark.png',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'669c422b514a2f3676eb98b95c5785492f2a59617da022f7c414e452ec174fcb');
 assert.equal(bytes.readUInt32BE(16),642);assert.equal(bytes.readUInt32BE(20),88);
});

for(const locale of SUPPORTED_LOCALES)test(`${locale}: actual Home, Smart and Network render four/four/three public choices`,()=>{
 const f=fixture({locale});
 const home=f.render('NativeHomePresentation',slots),smart=f.render('NativeSimpleSmart',{ready:true,denied:false,onRetry(){}}),network=f.render('NativeNetworkPresentation',{children:null});
 assert.match(home,/data-native-simple-areas="home"/);assert.match(smart,/data-native-simple-areas="smart"/);
 assert.equal([...smart.matchAll(/<a\b/g)].length,4);assert.equal([...network.matchAll(/<a\b/g)].length,3);
 for(const html of [home,smart,network])assert.doesNotMatch(html,/NativeSimpleDiscovery\.|MISSING_MESSAGE|undefined/);
});

for(const [name,options] of [['unresolved',{loaded:false}],['mismatched session',{sessionOwner:'other'}]])test(`Smart masks retained input until ${name} is resolved`,()=>{
 const html=fixture({...options,savedInput:'PRIVATE FIXTURE QUERY'}).render('NativeSimpleSmart',{ready:true,denied:false,onRetry(){}});
 assert.doesNotMatch(html,/PRIVATE FIXTURE QUERY/);
 assert.match(html,/<textarea[^>]*disabled=""[^>]*><\/textarea>/);
});

for(const locale of SUPPORTED_LOCALES)test(`${locale}: Filmjournal keeps real home slots and four compact destinations without background or map`,()=>{
 const f=fixture({journal:true,locale});
 const home=f.render('NativeHomePresentation',slots),smart=f.render('NativeSimpleSmart',{ready:true,denied:false,onRetry(){}});
 assert.deepEqual([...home.matchAll(/data-slot="([^"]+)"/g)].map(m=>m[1]),['photos','news']);
 assert.doesNotMatch(home,/data-reader="map"|data-slot="backdrop"/);
 for(const html of [home,smart]){
  assert.deepEqual([...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]),['/locations','/creators','/props','/companies']);
  assert.doesNotMatch(html,/Filmjournal\.|MISSING_MESSAGE|undefined/);
 }
 assert.match(smart,/<button[^>]*type="submit"[^>]*disabled=""/);
 assert.match(smart,/<textarea[^>]*><\/textarea>/);
});

test('Filmjournal home features one supplied public photo without inventing a caption or changing its identity',()=>{
 const photos=[1,2].map(i=>({profileId:`test-${i}`,profileSlug:`test-${i}`,author:`Fixture ${i}`,imageUrl:`/test-${i}.jpg`,caption:i===1?'Original caption':'',rating:0,count:0,canLike:false,canRate:false}));
 const compact=fixture({journal:true}).render('NativeHomePhotos',{photos});
 assert.equal((compact.match(/<img /g)||[]).length,1);assert.match(compact,/Original caption/);assert.match(compact,/profile_id=test-1/);assert.doesNotMatch(compact,/test-2|Menschen hinter den Bildern/);
 const legacy=fixture().render('NativeHomePhotos',{photos});assert.equal((legacy.match(/<img /g)||[]).length,2);
 assert.match(fixture({simple:false}).render('NativeHomePhotos',{photos}),/data-website-photos="2"/);
 const noCaption=fixture({journal:true}).render('NativeHomePhotos',{photos:[photos[1]]});assert.doesNotMatch(noCaption,/<h2/);assert.match(noCaption,/Fixture 2/);
 const decoration=fixture({journal:true}).render('NativeDecorativeBackdrop',{children:React.createElement('img',{src:'/decoration.jpg'})});assert.equal(decoration,'');
 assert.match(fixture({journal:false}).render('NativeDecorativeBackdrop',{children:React.createElement('img',{src:'/decoration.jpg'})}),/decoration.jpg/);
});

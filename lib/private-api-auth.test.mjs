import * as projectPhase from './project-phase.ts';
import * as adminPasswordPolicy from './admin-password-policy.ts';
import * as adminPasswordToken from './admin-password-token.ts';
import {createTranslator} from 'next-intl';
import {resolveLocale} from './i18n/locales.ts';
import {messagesFor} from './i18n-test-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createRequire} from 'node:module';
import {NextRequest,NextResponse} from 'next/server.js';
import {editorialCredentialValid,editorialRouteAllowed} from './editorial-agent-policy.ts';
import {trustedMutationOrigin} from './request-origin.ts';
import {authorizedListingFreshnessCron} from './listing-freshness-cron-auth.ts';
import {isProtectedCreatePath,isPublicProfilePath} from './public-access.ts';
const {createRouteMatcher:actualCreateRouteMatcher}=createRequire(import.meta.url)('@clerk/nextjs/server');

function fixture(userId=null,options={}){
 const calls=[];let activeUserId=userId,authCalls=0;
 const source=ts.transpileModule(readFileSync(new URL('../proxy.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const loadedModule={exports:{}};
 // Original authentication/origin suite; actual maintenance wrapper has its own cases.
 const mocks={'@/lib/admin-password-policy':adminPasswordPolicy,'@/lib/admin-password-token':adminPasswordToken,'@/lib/app-restore-maintenance':{restoreMaintenanceResponse:async()=>null},
  '@/lib/editorial-agent-policy':{editorialCredentialValid,editorialRouteAllowed},
  'next-intl':{createTranslator},
  '@/lib/i18n/locales':{resolveLocale},
  '@/lib/i18n/messages':{loadMessages:async locale=>messagesFor(locale)},
  '@/lib/request-origin':{trustedMutationOrigin},
  '@/lib/media-optimizer-guard':{mediaOptimizerBlockStatus:async()=>null},
  '@/lib/public-access':{isProtectedCreatePath,isPublicProfilePath},
  '@clerk/nextjs/server':{clerkMiddleware:fn=>request=>fn(auth,request),createRouteMatcher:options.actualMatcher?actualCreateRouteMatcher:patterns=>request=>patterns.some(pattern=>new RegExp('^'+pattern+'$').test(request.nextUrl.pathname))},
  'next/server':{NextRequest,NextResponse},
 };
 new Function('require','module','exports',source)(name=>{if(!mocks[name])throw Error('Missing mock '+name);return mocks[name]},loadedModule,loadedModule.exports);
 const auth=Object.assign(async()=>{authCalls++;if(options.authThrows)throw Error('PRIVATE_AUTH_FAILURE');return{userId:activeUserId}},{protect:async options=>{calls.push(options);if(!activeUserId)throw Error('Protected browser navigation')}});
 return{run:request=>loadedModule.exports.default(request,{}),calls,setUserId:value=>{activeUserId=value},get authCalls(){return authCalls}};
}
const request=(path,method='GET',origin='https://www.cinegenius.co')=>new NextRequest('https://www.cinegenius.co'+path,{method,headers:{origin}});

test('signed-out private APIs return non-cacheable JSON instead of a hosted sign-in redirect',async()=>{
 for(const path of ['/api/form-drafts?key=listing%3Anew','/api/company-equipment/own/submit','/api/conversations','/api/inbox','/api/native/v1/conversations','/api/native/v1/conversations/own','/api/native/v1/friendships/own/favorite']){
  const f=fixture();const response=await f.run(request(path));assert.equal(response.status,401);assert.deepEqual(await response.json(),{code:'account'});assert.equal(response.headers.get('location'),null);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(f.calls.length,0);
 }
});

test('newsletter pages and exact POST actions work for guests while preserving origin checks',async()=>{
 for(const path of ['/newsletter/confirm','/newsletter/unsubscribe','/newsletter/confirm?token=untrusted-test-value','/newsletter/unsubscribe?id=fixture&proof=untrusted-test-value']){
  const f=fixture(null,{actualMatcher:true});const response=await f.run(request(path));
  assert.equal(response.headers.get('x-middleware-next'),'1',path);
  assert.equal(response.headers.get('location'),null);assert.equal(f.authCalls,0);assert.equal(f.calls.length,0);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(response.headers.get('referrer-policy'),'no-referrer');
  assert.equal(response.headers.get('x-middleware-request-x-cinegenius-return-path'),path.split('?')[0]);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  for(const key of ['cache-control','cdn-cache-control','vercel-cdn-cache-control']) assert.match(response.headers.get(key),/no-store/);
 }
 for(const path of ['/api/newsletter/subscribe','/api/newsletter/confirm','/api/newsletter/unsubscribe']){
  const f=fixture(null,{actualMatcher:true});const response=await f.run(request(path,'POST'));
  assert.equal(response.headers.get('x-middleware-next'),'1',path);
  assert.equal(response.headers.get('location'),null);assert.equal(f.authCalls,0);assert.equal(f.calls.length,0);
  assert.equal((await fixture(null,{actualMatcher:true}).run(request(path,'POST','https://foreign.example'))).status,403);
 }
});

test('public newsletter access never opens adjacent routes, unsupported methods or subscriber administration',async()=>{
 for(const path of ['/api/newsletter/subscribe/private','/api/newsletter/subscribe-extra','/api/newsletter/confirm/private','/api/newsletter/unsubscribe-extra','/api/newsletter','/api/admin/newsletter/audience','/api/admin/newsletter/send']){
  const f=fixture(null,{actualMatcher:true});assert.equal((await f.run(request(path,'POST'))).status,401,path);
 }
 for(const path of ['/api/newsletter/subscribe','/api/newsletter/confirm','/api/newsletter/unsubscribe'])for(const method of ['GET','HEAD','PUT','PATCH','DELETE']){
  assert.equal((await fixture(null,{actualMatcher:true}).run(request(path,method))).status,401,`${method} ${path}`);
 }
 for(const path of ['/newsletter/confirm/private','/newsletter/confirm-extra','/newsletter/unsubscribe/private','/newsletter/unsubscribe-extra']){
  await assert.rejects(()=>fixture(null,{actualMatcher:true}).run(request(path)),/Protected browser navigation/);
 }
});
test('only the exact GET reminder cron route can reach its own secret authorization without a member session',async()=>{
 const allowed=fixture();const response=await allowed.run(request('/api/cron/listing-freshness'));
 assert.equal(response.headers.get('x-middleware-next'),'1');assert.equal(allowed.calls.length,0);
 for(const path of ['/api/cron/listing-freshness/private','/api/cron/listing-freshness-extra','/api/cron/other']){
  assert.equal((await fixture().run(request(path))).status,401,path);
 }
 for(const method of ['HEAD','POST','PUT','PATCH','DELETE']){
  assert.equal((await fixture().run(request('/api/cron/listing-freshness',method))).status,401,method);
 }
});
test('the exact Genie POST requires a session without redirects and retains origin protection',async()=>{
 const guest=fixture();const rejected=await guest.run(request('/api/genie','POST'));
 assert.equal(rejected.status,401);assert.deepEqual(await rejected.json(),{error:'unauthorized'});
 assert.equal(rejected.headers.get('location'),null);assert.match(rejected.headers.get('cache-control'),/private.*no-store/);
 assert.equal(rejected.headers.get('cdn-cache-control'),'no-store');assert.equal(rejected.headers.get('vercel-cdn-cache-control'),'no-store');
 assert.equal(rejected.headers.get('x-content-type-options'),'nosniff');assert.equal(guest.authCalls,1);assert.equal(guest.calls.length,0);
 const member=fixture('own-member');const response=await member.run(request('/api/genie','POST'));
 assert.equal(response.headers.get('x-middleware-next'),'1');assert.equal(member.calls.length,0);assert.equal(member.authCalls,1);
 assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 const foreign=fixture('own-member');const denied=await foreign.run(request('/api/genie','POST','https://foreign.example'));
 assert.equal(denied.status,403);assert.equal(foreign.calls.length,0);
 assert.match(denied.headers.get('cache-control'),/private.*no-store/);
 assert.equal(denied.headers.get('cdn-cache-control'),'no-store');
 assert.equal(denied.headers.get('vercel-cdn-cache-control'),'no-store');
 for(const path of ['/api/genie/private','/api/genie-extra','/api/genie/']){
  assert.equal((await fixture().run(request(path,'POST'))).status,401,path);
 }
 for(const method of ['GET','HEAD','PUT','PATCH','DELETE','OPTIONS']){
  assert.equal((await fixture().run(request('/api/genie',method))).status,401,method);
 }
});
test('private draft mutations retain origin protection and never redirect an expired session',async()=>{
 const f=fixture();assert.equal((await f.run(request('/api/form-drafts','PUT'))).status,401);assert.equal((await f.run(request('/api/form-drafts','PUT','https://foreign.example'))).status,403);assert.equal(f.calls.length,0);
});
test('Genie rejects guests before the IP limiter, then throttles signed-in input before consuming its body',async()=>{
 const f=fixture();
 const makeRequest=(ip,body)=>new NextRequest('https://www.cinegenius.co/api/genie',{
  method:'POST',headers:{origin:'https://www.cinegenius.co','x-forwarded-for':ip,'content-type':'application/json'},body,
 });
 for(let index=0;index<25;index++){
  const req=makeRequest('192.0.2.1',index%2?'{invalid':'x'.repeat(50_000));
  const response=await f.run(req);
  assert.equal(response.status,401);assert.deepEqual(await response.json(),{error:'unauthorized'});
  assert.equal(req.bodyUsed,false);
 }
 f.setUserId('own-member');
 for(let index=0;index<20;index++){
  const req=makeRequest('192.0.2.1',index%2?'{invalid':'x'.repeat(50_000));
  assert.equal((await f.run(req)).headers.get('x-middleware-next'),'1');
  assert.equal(req.bodyUsed,false);
 }
 const blocked=makeRequest('192.0.2.1','{invalid');
 const response=await f.run(blocked);
 assert.equal(response.status,429);
 assert.deepEqual(await response.json(),{error:'rate_limited'});
 assert.equal(blocked.bodyUsed,false);
 assert.equal(f.calls.length,0);
 assert.ok(Number(response.headers.get('retry-after'))>0);
 assert.match(response.headers.get('cache-control'),/private.*no-store/);
 assert.equal(response.headers.get('cdn-cache-control'),'no-store');
 assert.equal(response.headers.get('vercel-cdn-cache-control'),'no-store');
 f.setUserId(null);
 assert.equal((await f.run(makeRequest('192.0.2.1','{}'))).status,401,'an exhausted IP bucket must not replace guest authentication failure');
 f.setUserId('own-member');
 assert.equal((await f.run(makeRequest('192.0.2.2','{}'))).headers.get('x-middleware-next'),'1');
});
test('Genie authentication failures are sanitized and never consume the early IP allowance',async()=>{
 const options={authThrows:true};const f=fixture('own-member',options);
 for(let index=0;index<25;index++){
  const response=await f.run(request('/api/genie','POST'));
  assert.equal(response.status,503);assert.deepEqual(await response.json(),{error:'unavailable'});
  assert.equal(response.headers.get('location'),null);assert.match(response.headers.get('cache-control'),/private.*no-store/);
  assert.equal(response.headers.get('cdn-cache-control'),'no-store');assert.equal(response.headers.get('vercel-cdn-cache-control'),'no-store');
 }
 options.authThrows=false;
 for(let index=0;index<20;index++)assert.equal((await f.run(request('/api/genie','POST'))).headers.get('x-middleware-next'),'1');
 assert.equal((await f.run(request('/api/genie','POST'))).status,429);assert.equal(f.calls.length,0);
});
test('authenticated private APIs still pass through Clerk protect and public reads remain public',async()=>{
 const f=fixture('own-member');const response=await f.run(request('/api/form-drafts'));assert.equal(response.headers.get('x-middleware-next'),'1');assert.equal(f.calls.length,1);
 const publicGuest=fixture();assert.equal((await publicGuest.run(request('/api/listings'))).headers.get('x-middleware-next'),'1');assert.equal(publicGuest.calls.length,0);
});
test('the exact public listing-rating summary passes the real route matcher without a session',async()=>{
 const f=fixture(null,{actualMatcher:true});
 const response=await f.run(request('/api/listing-ratings?ids=public-offer,company-offer'));
 assert.equal(response.status,200);assert.equal(response.headers.get('x-middleware-next'),'1');
 assert.equal(response.headers.get('location'),null);assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 assert.equal(f.authCalls,0);assert.equal(f.calls.length,0);
});
test('public listing-rating reads do not open writes or disable their origin checks',async()=>{
 for(const method of ['POST','PUT','PATCH','DELETE']){
  const guest=fixture(null,{actualMatcher:true});await assert.rejects(()=>guest.run(request('/api/listing-ratings',method)),/Protected browser navigation/);assert.equal(guest.calls.length,1,method+' requires Clerk protect');
  const member=fixture('own-member',{actualMatcher:true});assert.equal((await member.run(request('/api/listing-ratings',method))).headers.get('x-middleware-next'),'1');assert.equal(member.calls.length,1);
  const foreign=fixture('own-member',{actualMatcher:true});assert.equal((await foreign.run(request('/api/listing-ratings',method,'https://foreign.example'))).status,403);assert.equal(foreign.calls.length,0);
 }
});
test('the listing-rating exception cannot open prefixed endpoints or other private account APIs',async()=>{
 for(const path of ['/api/listing-ratings/private','/api/listing-ratings-extra','/api/listing-ratings.json','/api/listing-rating','/api/favorites','/api/inbox','/api/notifications']){
  const f=fixture(null,{actualMatcher:true}),response=await f.run(request(path));
  assert.equal(response.status,401,path);assert.deepEqual(await response.json(),{code:'account'});assert.equal(response.headers.get('location'),null);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(f.calls.length,0);
 }
});
test('protected browser pages retain the same-host sign-in destination',async()=>{
 const f=fixture();await assert.rejects(()=>f.run(request('/dashboard?tab=listings')),/Protected browser navigation/);assert.equal(f.calls[0].unauthenticatedUrl,'https://www.cinegenius.co/sign-in?redirect_url=%2Fdashboard%3Ftab%3Dlistings');
});

test('the public application manifest is not redirected to an HTML sign-in page; private paths still require auth',async()=>{
 const f=fixture();
 const response=await f.run(request('/manifest.webmanifest'));
 assert.equal(response.headers.get('x-middleware-next'),'1');
 assert.equal(f.calls.length,0);
 for(const path of ['/manifest.webmanifest/private','/dashboard','/inserat']){
  await assert.rejects(()=>fixture().run(request(path)),/Protected browser navigation/);
 }
});


test('strict CSP uses the same fresh nonce for server rendering and the browser; supplied headers cannot override it',async()=>{
 const f=fixture();const observed=new Set();
 for(const path of ['/','/sign-in','/creators']){
  const req=new NextRequest('https://www.cinegenius.co'+path,{headers:{'x-nonce':'untrusted','content-security-policy':"script-src *"}});
  const res=await f.run(req);const csp=res.headers.get('content-security-policy');
  const nonce=res.headers.get('x-middleware-request-x-nonce');
  assert.ok(nonce && nonce!=='untrusted');assert.ok(!observed.has(nonce));observed.add(nonce);
  assert.equal(res.headers.get('x-middleware-request-content-security-policy'),csp);
  assert.ok(csp.includes("'nonce-"+nonce+"'"));assert.ok(csp.includes("'strict-dynamic'"));
  assert.doesNotMatch(csp,/script-src \*/);assert.match(csp,/frame-src[^;]*https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp,/connect-src[^;]*https:\/\/\*\.protect\.clerk\.com:\*/);
 }
});


test('catalogue suggestions and public place options are readable without a session at their exact routes',async()=>{
 for(const path of ['/api/places?country=DE&q=Koeln&locale=de','/api/places/options?scope=marketplace','/api/places/options?scope=locations'])for(const method of ['GET','HEAD']){
  const f=fixture();const response=await f.run(request(path,method));
  assert.equal(response.headers.get('x-middleware-next'),'1',`${method} ${path}`);
  assert.equal(response.headers.get('location'),null);assert.equal(f.calls.length,0);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 }
});

test('public place reads never expose nested routes, admin review or unauthenticated mutations',async()=>{
 for(const path of ['/api/places/private','/api/places/options/private','/api/places-other','/api/places/options-extra','/api/admin/places']){
  const response=await fixture().run(request(path));assert.equal(response.status,401,path);assert.equal(response.headers.get('location'),null);
 }
 for(const path of ['/api/places','/api/places/options'])for(const method of ['POST','PUT','PATCH','DELETE']){
  const guest=fixture();await assert.rejects(()=>guest.run(request(path,method)),/Protected browser navigation/);
  assert.equal(guest.calls.length,1,`${method} ${path} must invoke session protection`);
  const foreign=fixture();assert.equal((await foreign.run(request(path,method,'https://foreign.example'))).status,403);
  assert.equal(foreign.calls.length,0);
  const member=fixture('own-member');assert.equal((await member.run(request(path,method))).headers.get('x-middleware-next'),'1');assert.equal(member.calls.length,1);
 }
 const memberAdmin=await fixture('own-member').run(request('/api/admin/places'));assert.equal(memberAdmin.status,403);
});

test('public report page and exact POST work for guests without opening sibling or private routes',async()=>{
 for(const path of ['/melden','/melden?target=%2Fprops%2Fsynthetic']){
  const f=fixture(null,{actualMatcher:true});assert.equal((await f.run(request(path))).headers.get('x-middleware-next'),'1');assert.equal(f.authCalls,0);
 }
 const f=fixture(null,{actualMatcher:true});const response=await f.run(request('/api/public-reports','POST'));assert.equal(response.headers.get('x-middleware-next'),'1');assert.equal(f.authCalls,0);
 assert.equal((await fixture(null,{actualMatcher:true}).run(request('/api/public-reports','POST','https://foreign.example'))).status,403);
 for(const path of ['/api/public-reports/private','/api/public-reports-extra','/api/public-reports/','/api/admin/public-reports','/api/conversations'])assert.equal((await fixture(null,{actualMatcher:true}).run(request(path,'POST'))).status,401,path);
 for(const method of ['GET','HEAD','PUT','PATCH','DELETE','OPTIONS'])assert.equal((await fixture(null,{actualMatcher:true}).run(request('/api/public-reports',method))).status,401,method);
 for(const path of ['/melden/private','/melden-extra','/dashboard'])await assert.rejects(()=>fixture(null,{actualMatcher:true}).run(request(path)),/Protected browser navigation/);
});


// Exercise the real proxy and real scheduler adapter together. Only the final
// storage-worker boundary and Clerk are synthetic; no production secrets load.
function shotsCronChain(envOverrides={}) {
 const env={CRON_SECRET:'synthetic-shots-cron',VERCEL_ENV:'production',SHOTS_CLEANUP_CRON_ENABLED:'true',...envOverrides};
 let runs=0;const modules=new Map();
 function load(file){
  if(modules.has(file))return modules.get(file);const mod={exports:{}};
  const source=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const imports={
   './listing-freshness-cron-auth':{authorizedListingFreshnessCron},
   '@/lib/shots-cleanup':{runShotsCleanup:async()=>{runs++;return{processed:0,purged:0,retry:0,healthy:true}}},
  };
  new Function('require','module','exports','process',source)(name=>{
   if(name==='@/lib/app-service-cron')return load('lib/app-service-cron.ts');
   if(imports[name])return imports[name];throw Error('Unexpected scheduler dependency '+name);
  },mod,mod.exports,{env});modules.set(file,mod.exports);return mod.exports;
 }
 const route=load('app/api/cron/shots-cleanup/route.ts');
 return{get runs(){return runs},async invoke(authorization='Bearer synthetic-shots-cron',path='/api/cron/shots-cleanup',method='GET'){
  const proxy=fixture(null,{actualMatcher:true});const req=new NextRequest('https://www.cinegenius.co'+path,{method,headers:{...(authorization===null?{}:{authorization}),'user-agent':'vercel-cron/1.0',...(['POST','PUT','PATCH','DELETE'].includes(method)?{origin:'https://www.cinegenius.co'}:{})}});
  const response=await proxy.run(req);if(response.headers.get('x-middleware-next')!=='1')return{response,proxy,handlerReached:false};
  return{response:await route.GET(req),proxy,handlerReached:true};
 }};
}
test('Shots scheduler reaches its real secret-protected handler through the real proxy without a member session',async()=>{
 const f=shotsCronChain();const r=await f.invoke();assert.equal(r.handlerReached,true);assert.equal(r.response.status,200);assert.equal((await r.response.json()).healthy,true);assert.equal(r.proxy.authCalls,0);assert.equal(r.proxy.calls.length,0);assert.equal(f.runs,1);
});
test('the complete Shots scheduler path rejects missing/forged credentials and keeps deployment guards',async()=>{
 for(const env of [{},{CRON_SECRET:undefined}])for(const credential of [null,'','Bearer wrong']){
  const f=shotsCronChain(env);const r=await f.invoke(credential,'/api/cron/shots-cleanup?secret=synthetic-shots-cron');assert.equal(r.handlerReached,true);assert.equal(r.response.status,401);assert.equal(f.runs,0);assert.match(r.response.headers.get('cache-control'),/no-store/);
 }
 for(const env of [{VERCEL_ENV:'preview'},{SHOTS_CLEANUP_CRON_ENABLED:'false'}]){
  const f=shotsCronChain(env);const r=await f.invoke();assert.equal(r.response.status,200);assert.deepEqual(await r.response.json(),{status:'disabled'});assert.equal(f.runs,0);
 }
});
test('Shots scheduler allowance stays exact: adjacent paths, internal tools, native push and other methods remain protected',async()=>{
 for(const path of ['/api/cron/shots-cleanup/private','/api/cron/shots-cleanup-extra','/api/cron/shots-cleanup/','/api/cron/native-push','/api/internal/shots-health','/api/internal/shots-cleanup']){
  const f=shotsCronChain();const r=await f.invoke(undefined,path);assert.equal(r.handlerReached,false,path);assert.equal(r.response.status,401,path);assert.equal(f.runs,0);
 }
 for(const method of ['HEAD','POST','PUT','PATCH','DELETE','OPTIONS']){
  const f=shotsCronChain();const r=await f.invoke(undefined,undefined,method);assert.equal(r.handlerReached,false,method);assert.equal(r.response.status,401,method);assert.equal(f.runs,0);
 }
});


test('public project page POST reaches its bounded read handler without opening project mutations',async()=>{
 const f=fixture(null,{actualMatcher:true});const response=await f.run(request('/api/projects/browse','POST'));
 assert.equal(response.headers.get('x-middleware-next'),'1');assert.equal(f.authCalls,0);assert.equal(f.calls.length,0);
 assert.equal((await fixture(null,{actualMatcher:true}).run(request('/api/projects/browse','POST','https://foreign.example'))).status,403);
 for(const path of ['/api/projects/browse/private','/api/projects/browse-extra','/api/projects/browse/','/api/projects/fixture']) {
  const guarded=fixture(null,{actualMatcher:true});await assert.rejects(guarded.run(request(path,'POST')), /Protected browser navigation/,path);assert.equal(guarded.calls.length,1);
 }
 await assert.rejects(fixture(null,{actualMatcher:true}).run(request('/api/projects','POST')), /Protected browser navigation/);
 for(const method of ['PUT','PATCH','DELETE']){const guarded=fixture(null,{actualMatcher:true});await assert.rejects(guarded.run(request('/api/projects/browse',method)),/Protected browser navigation/,method);assert.equal(guarded.calls.length,1);}
});


test('actual project page handler and proxy agree on anonymous scope and reject a forged signed-in scope',async()=>{
 const load=(file,mocks)=>{const m={exports:{}};const source=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',source)(key=>{assert.ok(Object.hasOwn(mocks,key),key);return mocks[key]},m,m.exports);return m.exports;};
 let reads=0;
 const pageModule=load('lib/project-browse-page.ts',{'./project-phase':projectPhase,'./i18n/locales':{isAppLocale:x=>x==='de'},'./project-category-filter':{canonicalProjectCategoryId:()=>null}});
 const route=load('app/api/projects/browse/route.ts',{'next/server':{NextRequest,NextResponse},'@clerk/nextjs/server':{auth:async()=>({userId:null,sessionId:null})},'next-intl/server':{getTranslations:async()=>x=>x},'@/lib/project-browse-page':pageModule,'@/lib/project-browse-page-server':{projectPagingEnabled:()=>true,readProjectPage:async()=>{reads++;return{items:[],total:0}},checkProjectPage:async()=>{throw Error('not expected')},ProjectPageError:class extends Error{}}});
 const body={mode:'page',query:{locale:'de',category:null,query:'',country:'',type:'',year:'',director:'',sort:'year_desc',preferredCountry:''},scope:'[null,null]'};
 for(const [scope,status] of [['[null,null]',200],['["forged-user","forged-session"]',409]]){
  const req=new NextRequest('https://www.cinegenius.co/api/projects/browse',{method:'POST',headers:{origin:'https://www.cinegenius.co','Content-Type':'application/json'},body:JSON.stringify({...body,scope})});
  assert.equal((await fixture(null,{actualMatcher:true}).run(req)).headers.get('x-middleware-next'),'1');const response=await route.POST(req);assert.equal(response.status,status);assert.match(response.headers.get('cache-control'),/private, no-store/);
 }
 assert.equal(reads,1);
});

for (const route of ['/api/registration/terms', '/api/registration/metrics']) test('only the exact POST is public and origin protection applies: ' + route,async()=>{
 const f=fixture(null,{actualMatcher:true});const allowed=await f.run(request(route,'POST'));
 assert.equal(allowed.headers.get('x-middleware-next'),'1');assert.equal(f.authCalls,0);
 assert.equal((await fixture().run(request(route,'POST','https://foreign.example'))).status,403);
 for(const path of [route+'/private',route+'-extra',route+'/'])
  assert.equal((await fixture(null,{actualMatcher:true}).run(request(path,'POST'))).status,401);
 for(const method of ['GET','HEAD','PUT','PATCH','DELETE','OPTIONS'])
  assert.equal((await fixture(null,{actualMatcher:true}).run(request(route,method))).status,401);
});

test('daily registration totals are private even though increments arrive before signup',async()=>{
 const path='/api/admin/registration-daily';
 assert.equal((await fixture(null,{actualMatcher:true}).run(request(path))).status,401);
 assert.equal((await fixture('ordinary-member',{actualMatcher:true}).run(request(path))).status,403);
});

test("profile embeds are limited to player paths in the document frame policy, including client navigation entry points", async () => {
  const players = ["https://www.youtube-nocookie.com/embed/", "https://player.vimeo.com/video/"];
  for (const path of ["/", "/creators", "/profile/example", "/api/search?q=fixture"]) {
    const response = await fixture().run(request(path));
    const csp = response.headers.get("content-security-policy");
    assert.equal(response.headers.get("x-middleware-request-content-security-policy"), csp);
    const frames = csp.split("; ").find(rule => rule.startsWith("frame-src "));
    const media = csp.split("; ").filter(rule => rule.startsWith("media-src "));
    assert.deepEqual(media, path.startsWith("/api/") ? [] : ["media-src 'self' blob:"]);
    assert.ok(csp.split("; ").includes("default-src 'self'"));
    assert.doesNotMatch(csp.split("; ").find(rule => rule.startsWith("script-src ")), /blob:/);
    const providers = /youtube|vimeo/i;
    assert.deepEqual(frames.split(" ").filter(host => providers.test(host)), path.startsWith("/api/") ? [] : players);
    assert.doesNotMatch(csp.replace(frames, ""), providers);
    assert.match(csp, /frame-ancestors 'none'/);
  }
});

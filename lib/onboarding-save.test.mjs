import { portfolioDependencies } from "./test-fixtures/portfolio-routes.mjs";
import * as privateDraft from './profile-editor-private-draft.ts';
import * as personalDraft from './places/personal-draft.ts';
import * as presentation from "./profile-presentation.ts";
import * as occupationForm from "./occupation-form.ts";
import * as currency from "./currency.ts";
import {intlServerFor} from './i18n-test-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import * as primaryOccupation from './primary-occupation.ts';
import {createOnboardingSaveQueue,isQuickStartContentSaved,clerkRateLimitSeconds} from './onboarding-save.ts';
import {START_QUICK_START_DRAFT} from './quick-start-flow.ts';
import * as quickStart from './quick-start-flow.ts';
const require=createRequire(import.meta.url);
const draft=()=>structuredClone(START_QUICK_START_DRAFT);

test('autosave serializes concurrent writes and skips acknowledged duplicate snapshots',async()=>{
 const calls=[]; let release;const gate=new Promise(r=>release=r);
 const q=createOnboardingSaveQueue(async d=>{calls.push(d.name);if(calls.length===1)await gate;return true;});
 const a={...draft(),name:'Alex'},b={...a,name:'Alex Test'};
 const pending=[q.save(a),q.save(a),q.save(b),q.save(b)];
 await Promise.resolve();await Promise.resolve();release();
 assert.deepEqual(await Promise.all(pending),[true,true,true,true]);assert.deepEqual(calls,['Alex','Alex Test']);
 q.acknowledge(b);await q.save(b);assert.equal(calls.length,2);
});
test('a failed snapshot stays retryable and is never acknowledged as saved',async()=>{
 let count=0;const q=createOnboardingSaveQueue(async()=>++count>1);const d=draft();
 assert.equal(await q.save(d),false);assert.equal(await q.save(d),true);assert.equal(await q.save(d),true);assert.equal(count,2);
});
test('completion waits for every selected resource; searching requires no public profile',()=>{
 const d=draft();assert.equal(isQuickStartContentSaved(d),false);
 d.intents=['search'];assert.equal(isQuickStartContentSaved(d),true);
 d.intents=['crew','talent','company','location','equipment','search'];d.completed={profile:true,company:'company',listings:{location:'location'}};
 assert.equal(isQuickStartContentSaved(d),false);d.completed.listings.equipment='equipment';assert.equal(isQuickStartContentSaved(d),true);
});
test('rate limits preserve the supplied cooldown and handle Clerk retryAfter zero',()=>{
 assert.equal(clerkRateLimitSeconds({status:429,retryAfter:0}),10);assert.equal(clerkRateLimitSeconds({status:429,retryAfter:2.2}),3);
 assert.equal(clerkRateLimitSeconds({errors:[{code:'too_many_requests'}]}),10);assert.equal(clerkRateLimitSeconds({status:503}),null);
});
function routeFixture({limited=false,guest=false,progress}={}){
 const metadata={other:'keep',cinegeniusOnboarding:{quickStart:{name:'private draft'},profileEditorDraftEncoded:'preserve',intent:'crew',setupComplete:false}};
 if (progress !== undefined) metadata.cinegeniusOnboarding = structuredClone(progress);
 const writes=[],reads=[];
 function merge(target,patch){for(const [key,value] of Object.entries(patch)){if(value===null)delete target[key];else if(typeof value==='object'&&!Array.isArray(value)){target[key]??={};merge(target[key],value);}else target[key]=value;}}
 const deps={'@/lib/places/personal-draft':personalDraft,'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUser:async id=>{reads.push(id);return{privateMetadata:metadata};},updateUserMetadata:async(id,patch)=>{writes.push({id,patch});if(limited)throw{status:429,retryAfter:0};merge(metadata,patch.privateMetadata);}}})},'@/lib/auth':{requireAuth:async()=>guest?require('next/server').NextResponse.json({error:'unauthorized'},{status:401}):{userId:'own-test-account'}},'@/lib/profile-editor-private-draft':privateDraft,'@/lib/quick-start-flow':quickStart,'@/lib/onboarding-save':{clerkRateLimitSeconds}};
 const output=ts.transpileModule(readFileSync(new URL('../app/api/onboarding/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new Function('require','module','exports',output)(n=>n==='next-intl/server'?intlServerFor():n==='@/lib/profile-presentation'?presentation:n==='@/lib/occupation-form'?occupationForm:deps[n]??require(n),mod,mod.exports);
 return{metadata,writes,reads,save:body=>mod.exports.PUT(new(require('next/server').NextRequest)('https://test.invalid/api/onboarding',{method:'PUT',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}})),get:()=>mod.exports.GET(new(require('next/server').NextRequest)('https://test.invalid/api/onboarding')),remove:()=>mod.exports.DELETE(new(require('next/server').NextRequest)('https://test.invalid/api/onboarding?type=quick-start'))};
}
test('actual completion route removes the nested draft with one atomic write, preserving other private data',async()=>{
 const f=routeFixture();const res=await f.remove();assert.equal(res.status,200);assert.equal((await res.json()).completed,true);
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart,undefined);assert.equal(f.metadata.cinegeniusOnboarding.setupComplete,true);
 assert.equal(f.metadata.other,'keep');assert.equal(f.metadata.cinegeniusOnboarding.profileEditorDraftEncoded,'preserve');
 assert.equal(f.reads.length,1);assert.equal(f.writes.length,1);assert.equal(f.writes[0].id,'own-test-account');
 assert.equal((await f.remove()).status,200);assert.equal(f.reads.length,2);
});
test('failed completion reports a retryable 429 and never claims success or loses the draft',async()=>{
 const f=routeFixture({limited:true});const res=await f.remove();assert.equal(res.status,429);assert.equal(res.headers.get('Retry-After'),'10');
 const body=await res.json();assert.equal(body.completed,undefined);assert.equal(body.retryAfter,10);assert.ok(f.metadata.cinegeniusOnboarding.quickStart);
});
test('signed-out callers cannot clear progress',async()=>{
 const f=routeFixture({guest:true});assert.equal((await f.remove()).status,401);assert.equal(f.writes.length,0);assert.equal(f.reads.length,0);
});

test('repeated actual profile GETs read the owner profile without consuming Clerk metadata writes',async()=>{
 let clerkCalls=0;const profile={user_id:'own-test-account',display_name:'Alex',positions:['Licht'],location:'München'};
 const query={select:()=>query,eq:(_key,id)=>{assert.equal(id,'own-test-account');return query;},maybeSingle:async()=>({data:profile,error:null})};
 const deps={'@/lib/places/personal-draft':personalDraft,'@/lib/profile-identity':await import('./profile-identity.ts'),'@/lib/crew-occupations':await import('./crew-occupations.ts'),'@/lib/db':{db:{from:()=>query}},'@/lib/auth':{requireAuth:async()=>({userId:'own-test-account'})},'@clerk/nextjs/server':{clerkClient:async()=>{clerkCalls++;throw new Error('GET must never write Clerk');}},'next/cache':{},'@/lib/profile-types':{PROFILE_TYPE_LABELS:{}},'@/lib/primary-occupation':primaryOccupation,'@/lib/profile-display':{},'@/lib/profile-cover':{},'@/lib/profile-db-compat':{selectOptionalProfileColumns:async()=>({data:{},unavailableFields:[]})}};
 Object.assign(deps, portfolioDependencies);
 const compiled=ts.transpileModule(readFileSync(new URL('../app/api/profile/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 deps['@/lib/currency']=currency;
 deps['@/lib/profile-links']=await import('./profile-links.ts');
 deps['@/lib/career-stage']=await import('./career-stage.ts');
 deps['@/lib/profile-locations-server']={normalizeLocationSettings(){throw new Error('GET must not normalize or write locations');}};
 deps['@/lib/profile-art-save-server']={saveProfileWithArt(){throw new Error('GET must not save profile art');}};
 deps['@/lib/profile-art-reservations']={profileArtDatabaseFailure(){throw new Error('No profile art failure expected');}};
 const mod={exports:{}};new Function('require','module','exports',compiled)(n=>n==='next-intl/server'?intlServerFor():n==='@/lib/profile-presentation'?presentation:n==='@/lib/occupation-form'?occupationForm:deps[n]??require(n),mod,mod.exports);
 for(let i=0;i<12;i++){const res=await mod.exports.GET();assert.equal(res.status,200);assert.equal((await res.json()).profile.display_name,'Alex');assert.match(res.headers.get('Cache-Control'),/private, no-store/);}
 assert.equal(clerkCalls,0);
});


test('new accounts can autosave before choosing a goal without becoming search members', async () => {
 const f = routeFixture({progress: {}});
 const fresh = {...draft(), name: 'New member', step: 'goals'};
 assert.equal((await f.save({intent: null, setupComplete: false, quickStart: fresh})).status, 200);
 assert.equal(f.metadata.cinegeniusOnboarding.intent, undefined);
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart.name, 'New member');
 for (const intent of quickStart.QUICK_START_NEW_INTENTS) {
  assert.equal((await f.save({intent, setupComplete: false, quickStart: {...fresh, intents: [intent], activeIntent: intent}})).status, 200);
 }
});

test('new search-only selections are rejected even from stale clients or direct requests', async () => {
 const progressCases = [{}, {intent: 'crew', setupComplete: false}, {intent: 'search', setupComplete: false, quickStart: draft()}];
 for (const progress of progressCases) {
  const f = routeFixture({progress}), before = structuredClone(f.metadata);
  for (const body of [
   {intent: 'search', setupComplete: true},
   {intent: 'search', setupComplete: false, quickStart: {...draft(), intents: ['search'], activeIntent: 'search'}},
   {intent: 'crew', setupComplete: false, quickStart: {...draft(), intents: ['crew', 'search']}},
   {intent: null, setupComplete: true, quickStart: draft()},
  ]) {
   const res = await f.save(body); assert.equal(res.status, 400);
   assert.match(res.headers.get('Cache-Control'), /private, no-store/);
  }
  assert.deepEqual(f.metadata, before); assert.equal(f.writes.length, 0);
 }
});

test('legacy search members and selected search drafts remain readable and can finish unchanged', async () => {
 for (const progress of [
  {intent: 'search', setupComplete: true},
  {intent: 'search', setupComplete: false},
  {intent: 'search', setupComplete: false, quickStart: {...draft(), name: 'Existing member', intents: ['search']}},
  {intent: 'search', setupComplete: false, quickStart: {intent: 'search', name: 'Old draft', step: 1}},
 ]) {
  const f = routeFixture({progress}), before = structuredClone(f.metadata);
  assert.deepEqual((await (await f.get()).json()).draft, progress);
  assert.deepEqual(f.metadata, before); assert.equal(f.writes.length, 0);
  const savedDraft = {...draft(), name: 'Existing member', intents: ['search'], activeIntent: 'search'};
  assert.equal((await f.save({intent: 'search', setupComplete: false, quickStart: savedDraft})).status, 200);
  assert.equal((await f.remove()).status, 200);
  assert.equal(f.metadata.cinegeniusOnboarding.intent, 'search');
  assert.equal(f.metadata.cinegeniusOnboarding.setupComplete, true);
 }
});

test('the old unselected search placeholder cannot be completed as a search member', async () => {
 const f = routeFixture({progress: {intent: 'search', setupComplete: false, quickStart: draft()}});
 const before = structuredClone(f.metadata);
 assert.equal((await f.remove()).status, 400);
 assert.deepEqual(f.metadata, before); assert.equal(f.writes.length, 0);
 assert.equal((await f.save({profileEditorDraft: {}, setupComplete: true})).status, 400);
 assert.deepEqual(f.metadata, before);
 // Current clients recover the old unselected draft without losing entries.
 assert.equal((await f.save({intent: null, setupComplete: false, quickStart: {...draft(), name: 'Preserved name'}})).status, 200);
 assert.equal(f.metadata.cinegeniusOnboarding.intent, undefined);
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart.name, 'Preserved name');
});

test('profile photo choice survives the actual private onboarding save/reload without completing setup',async()=>{
 const f=routeFixture({progress:{intent:'crew',setupComplete:false}});
 for(const profilePresentation of presentation.PROFILE_PRESENTATIONS){
  const quickStart={...structuredClone(quickStartFixture()),profilePresentation};
  assert.equal((await f.save({intent:'crew',setupComplete:false,quickStart})).status,200);
  const body=await (await f.get()).json();
  assert.equal(body.draft.quickStart.profilePresentation,profilePresentation);
  assert.equal(body.draft.setupComplete,false);
  assert.equal(f.metadata.other,'keep');
 }
 function quickStartFixture(){return {...structuredClone(quickStart.START_QUICK_START_DRAFT),intents:['crew'],step:'intro',name:'Own example'};}
});

test('onboarding recovery keeps other progress but never persists a private street in the personal town',async()=>{
 const f=routeFixture({progress:{intent:'crew',setupComplete:false}});
 const onboardingDraft={...structuredClone(quickStart.START_QUICK_START_DRAFT),intents:['crew'],step:'intro',name:'Synthetic member',personCity:'Main Street 12',personCountry:'GB'};
 assert.equal((await f.save({intent:'crew',setupComplete:false,quickStart:onboardingDraft})).status,200);
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart.personCity,'');
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart.personCountry,'GB');
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart.name,'Synthetic member');
 assert.equal(f.metadata.other,'keep');
 const read=await(await f.get()).json();assert.equal(read.draft.quickStart.personCity,'');assert.equal(read.draft.setupComplete,false);
});

test('invalid optional links remain recoverable in private progress but cannot enter the final review',async()=>{
 const section={...quickStart.createQuickStartIntentData(),title:'Fixture company',city:'Berlin, Deutschland',categoryIds:['filmproduktion'],profileLinks:[{label:'Website',url:'my studio.example.com'}]};
 const d={...draft(),name:'Fixture member',step:'intro',intents:['company'],activeIntent:'company',sections:{company:section}};
 const f=routeFixture({progress:{}});
 const payload=value=>({intent:'company',setupComplete:false,quickStart:value});
 assert.equal((await f.save(payload(d))).status,200);
 const before=structuredClone(f.metadata);
 const response=await f.save(payload({...d,step:'review'}));assert.equal(response.status,400);assert.deepEqual(f.metadata,before);
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart.sections.company.profileLinks[0].url,'my studio.example.com');
 const corrected={...d,step:'review',sections:{company:{...section,profileLinks:[{label:'Website',url:'studio.example.com'}]}}};
 assert.equal((await f.save(payload(corrected))).status,200);
 assert.equal(f.metadata.cinegeniusOnboarding.setupComplete,false);
});

function companyProgress(description) {
 const company={...quickStart.createQuickStartIntentData(),title:'Preserved title',city:'Berlin, DE',categoryIds:['filmproduktion'],description};
 return {intent:'company',setupComplete:false,quickStart:{...draft(),name:'Alex',step:'review',intents:['company'],activeIntent:'company',sections:{company},requestKeys:{company:'11111111-1111-4111-8111-111111111111'}}};
}
test('oversized multilingual descriptions survive Clerk deep merge, resume, replacement, shortening, explicit removal and completion',async()=>{
 const f=routeFixture({progress:{other:'keep'}});
 for(const description of ['First','映像制作'.repeat(550), '東京で撮影した短編映画です。'.repeat(240).slice(0,3000),'Short','தமிழ்'.repeat(580),'']){
  const body=companyProgress(description);
  assert.equal((await f.save(body)).status,200);
  const stored=f.metadata.cinegeniusOnboarding;
  assert.ok(Buffer.byteLength(JSON.stringify(stored))<=7000);
  const raw=stored.quickStart.sections.company;
  if(description.length>1000) {assert.ok(raw.descriptionGzip);assert.equal(raw.description,'');}
  else {assert.equal(raw.description,description);assert.equal(raw.descriptionGzip,undefined);}
  assert.equal(raw.title,'Preserved title');assert.equal(stored.other,'keep');
  assert.equal(quickStart.validateQuickStartDraft(quickStart.normalizeQuickStartDraft(stored.quickStart)),null);
  const before=structuredClone(stored);
  const saved=(await (await f.get()).json()).draft.quickStart;
  assert.equal(saved.sections.company.description,description);assert.equal(saved.sections.company.descriptionGzip,undefined);
  assert.deepEqual(saved.requestKeys,body.quickStart.requestKeys);
  assert.deepEqual(stored,before);
 }
 await f.save(companyProgress('映画会社'.repeat(740)));
 assert.equal((await f.remove()).status,200);
 assert.equal(f.metadata.cinegeniusOnboarding.quickStart,undefined);
 assert.equal(f.metadata.cinegeniusOnboarding.other,'keep');
});

test('a damaged or over-expanded stored description cannot be mistaken for a fresh blank draft',async()=>{
 const {gzipSync}=await import('node:zlib');
 for(const encoded of ['broken',gzipSync(JSON.stringify('a'.repeat(3001))).toString('base64'),gzipSync(' '.repeat(30_000)+'"ok"').toString('base64')]){
  const progress=companyProgress('');
  progress.quickStart.sections.company.descriptionGzip=encoded;
  const f=routeFixture({progress});
  assert.equal((await f.get()).status,503);
  assert.deepEqual(f.metadata.cinegeniusOnboarding,progress);assert.equal(f.writes.length,0);
 }
});

test('stored progress still has a strict size ceiling and failed writes keep the previous draft',async()=>{
 const progress=companyProgress('Confirmed');
 const f=routeFixture({progress});
 const next=companyProgress('映画会社'.repeat(700));next.unrelated='a'.repeat(7000);
 assert.equal((await f.save(next)).status,413);
 assert.equal(f.writes.length,0);assert.deepEqual(f.metadata.cinegeniusOnboarding,progress);
});

test('profile recovery omits unused rows and keeps a partially selected country without saving a street',async()=>{
 const f=routeFixture({progress:{}});
 const row={kind:'base',location:'',label:'',selectedCityId:'',mapVisible:false};
 const settings={version:1,primary:{label:'',mapVisible:false},additional:[{...row,id:'blank'},{...row,id:'partial',location:', , FR'}]};
 const quickStart={...draft(),step:'location',intents:['crew'],personLocationSettings:settings};
 assert.equal((await f.save({intent:'crew',setupComplete:false,quickStart})).status,200);
 const saved=(await (await f.get()).json()).draft.quickStart;
 assert.deepEqual(saved.personLocationSettings.additional,[{...settings.additional[1],location:"FR"}]);
});

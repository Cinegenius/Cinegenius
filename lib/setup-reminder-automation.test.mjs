import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import * as policy from './setup-reminder-policy.ts';
import * as accountStatus from './admin-account-status.ts';
import * as reminderTask from './setup-reminder-task.ts';
import {redactSetupReminderToken} from './setup-reminder-privacy.ts';
import * as cron from './listing-freshness-cron-auth.ts';
import * as layout from './email-layout.ts';
import {createTranslator} from 'use-intl/core';
const copy=JSON.parse(readFileSync(new URL('../messages/en.json',import.meta.url),'utf8')).SetupReminderMail;
const user={id:'user_Fixture',createdAt:Date.now()-20*86400000,firstName:'Own',lastName:'Fixture',primaryEmailAddressId:'primary',emailAddresses:[{id:'primary',emailAddress:'own@example.invalid',verification:{status:'verified'}}],privateMetadata:{}};
const facts={profile:null,hasPublishedCompany:false,hasSubmittedOffer:false};
const settings={enabled:true,revision:1,cutoff_at:new Date(0).toISOString(),first_days:3,second_days:10,templates:{first:{subject:copy.firstSubject,body:copy.firstBody},second:{subject:copy.secondSubject,body:copy.secondBody}}};
function load(path,mocks,env={}){
 const source=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};new Function('require','module','exports','process',source)(name=>{assert.ok(Object.hasOwn(mocks,name),'Unexpected dependency '+name);return mocks[name];},module,module.exports,{env});return module.exports;
}

test('only unfinished verified accounts qualify; every completed provider and restriction stops reminders',()=>{
 assert.equal(policy.reminderEligibility(user,facts).eligible,true);
 for(const privateMetadata of [{cinegeniusOnboarding:{setupComplete:true,intent:'company'}},{cinegeniusOnboarding:{setupComplete:true,intent:'search'}},{cinegeniusOnboarding:{setupComplete:true,intent:'crew'}}])assert.equal(policy.reminderEligibility({...user,privateMetadata},facts).eligible,false);
 for(const change of [{hasPublishedCompany:true},{hasSubmittedOffer:true},{profile:{display_name:'Own',location:'Berlin',positions:['light']}}])assert.equal(policy.reminderEligibility(user,{...facts,...change}).eligible,false);
 for(const change of [{banned:true},{locked:true},{primaryEmailAddressId:null},{createdAt:NaN},{emailAddresses:[{id:'primary',emailAddress:'unverified@example.invalid'}]}])assert.equal(policy.reminderEligibility({...user,...change},facts).eligible,false);
});
test('resume paths preserve each existing setup and reject foreign or injected destinations',()=>{
 for(const [intent,draftKey,path]of[['company','companyDraft','/company-setup?onboarding=1&resume=1'],['talent','profileDraft','/guided-profile?resume=1'],['location','listingDraft','/guided-listing?type=location&resume=1'],['equipment','listingDraft','/guided-listing?type=equipment&resume=1']]){
  const result=policy.reminderEligibility({...user,privateMetadata:{cinegeniusOnboarding:{intent,[draftKey]:{name:'Own draft'}}}},facts);
  assert.equal(result.href,path);assert.equal(policy.safeReminderResumePath(path),true);
 }
 for(const path of ['https://evil.invalid','//evil.invalid','/dashboard','/profile-setup?welcome=1&redirect=evil'])assert.equal(policy.safeReminderResumePath(path),false);
});
test('editable intervals and templates validate together; missing production gates fail closed',()=>{
 assert.ok(policy.parseReminderSettings(settings));
 for(const v of [{first_days:0},{second_days:3},{second_days:181},{revision:-1},{enabled:'yes'},{templates:{...settings.templates,first:{subject:'Injected\r\nHeader',body:'Hello'}}}])assert.equal(policy.parseReminderSettings({...settings,...v}),null);
 for(const env of [{},{VERCEL_ENV:'preview',SETUP_REMINDERS_ENABLED:'true'},{VERCEL_ENV:'production'}])assert.equal(policy.setupReminderSchedulerEnabled(env),false);
 assert.equal(policy.setupReminderSchedulerEnabled({VERCEL_ENV:'production',SETUP_REMINDERS_ENABLED:'true'}),true);
});

test('actual email uses English, escapes content, keeps opt-out token in fragment, freezes deterministic request',async()=>{
 const sent=[];
 const mail=load('lib/setup-reminder-email.ts',{'server-only':{},'next-intl/server':{getTranslations:async({locale,namespace})=>{assert.equal(locale,'en');assert.equal(namespace,'SetupReminderMail');return createTranslator({locale,messages:copy});}},'@/lib/email-layout':layout,'@/lib/setup-reminder-policy':policy,resend:{Resend:class{emails={send:async(body,options)=>{sent.push({body,options});return{data:{id:'fixture-id'}};}}}}},{RESEND_API_KEY:'fake-only'});
 const payload=await mail.buildSetupReminderEmail('own@example.invalid','/profile-setup?resume=1','a'.repeat(64),{subject:'Own <subject>',body:'Own <script>alert(1)</script>'});
 assert.ok(payload.html.includes('&lt;script&gt;'));assert.ok(!payload.html.includes('<script>'));
 assert.match(payload.text,/\/reminders\/unsubscribe#token=a{64}/);assert.match(payload.text,/same CineGenius account/);
 assert.equal(payload.replyTo,'hello@cinegenius.co');
 assert.equal(mail.isSetupReminderEmail({...payload,replyTo:'other@example.invalid'}),false);
 await mail.sendSetupReminderEmail(payload,'fixture-key');assert.equal(sent[0].options.idempotencyKey,'fixture-key');assert.equal(sent[0].body.href,undefined);
 await assert.rejects(()=>mail.buildSetupReminderEmail('own@example.invalid','https://evil.invalid','a'.repeat(64),settings.templates.first));
});
function workerFixture(options={}){
 const events=[];let userReads=0,memberReads=0;
 const payload={from:'CineGenius <noreply@cinegenius.co>',replyTo:'hello@cinegenius.co',to:'own@example.invalid',subject:'Own test',html:'<p>Own test</p>',text:'Own test',href:'/profile-setup?welcome=1'};
 const db={from(table){let query;const result=()=>{
  if(table==='setup_reminder_settings')return{data:{...settings,...options.settings},error:null};
  if(table==='profiles')return{data:options.complete||options.completeBeforeSend&&userReads>1?{display_name:'Own',location:'Own city',positions:['Own role']}:null,error:options.readError?{}:null};
  if(table==='companies')return{data:[],error:null};
  if(table==='listings')return{data:options.pending?[{id:'own-listing'}]:[],error:null};
  if(table==='setup_reminder_members'){memberReads++;return{data:{unsubscribe_token:'a'.repeat(64),opted_out_at:options.optedOut||options.unsubscribeBeforeSend&&memberReads>1?'2026-01-01':null},error:null};}
  if(table==='setup_reminder_deliveries')return{data:options.frozen?{payload:options.frozen}:null,error:null};
  throw new Error('Unexpected table '+table);
 };query={select:()=>query,eq:()=>query,neq:()=>query,limit:()=>query,delete:()=>query,single:async()=>result(),maybeSingle:async()=>result(),then:(resolve,reject)=>Promise.resolve(result()).then(resolve,reject)};return query;},async rpc(name,args){events.push({name,args});
  if(name==='lease_setup_reminders')return{data:args.p_offset!==undefined?null:options.noLease?null:{...settings,scan_offset:0},error:null};
  if(name==='setup_reminder_candidates')return{data:[{user_id:user.id,stage:1}],error:null};
  if(name==='observe_setup_reminder')return{data:true,error:null};
  if(name==='claim_setup_reminder')return{data:options.noClaim?null:{id:'fixture-delivery',claim_token:'own-claim',payload:args.p_payload},error:null};
  if(name==='finish_setup_reminder')return{data:true,error:null};
  throw new Error('Unexpected RPC '+name);
 }};
 const server=load('lib/setup-reminder-server.ts',{'server-only':{},'node:crypto':{randomUUID:()=> 'fixture-worker'},'@/clerk/nextjs/server':{},'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUserList:async()=>({data:[],totalCount:0}),getUser:async()=>{userReads++;return{...user,...options.user};}}})},'next-intl/server':{getTranslations:async()=>createTranslator({locale:'en',messages:copy})},'@/lib/db':{db},'@/lib/admin-account-status':accountStatus,'@/lib/setup-reminder-task':reminderTask,'@/lib/setup-reminder-policy':{...policy,setupReminderSchedulerEnabled:()=>!options.disabled},'@/lib/setup-reminder-email':{buildSetupReminderEmail:async()=>payload,isSetupReminderEmail:p=>!!p&&p.to==='own@example.invalid',sendSetupReminderEmail:async(p,key)=>{events.push({name:'send',payload:p,key});if(options.sendError)throw new Error('Own transport timeout');return 'own-provider-id';}}},{RESEND_API_KEY:options.noKey?'':'fake-only'});
 return{server,events};
}
for(const [label,options,expected]of[['normal',{},1],['disabled',{disabled:true},0],['unconfigured',{noKey:true},0],['no lease',{noLease:true},0],['complete',{complete:true},0],['pending review',{pending:true},0],['opted out',{optedOut:true},0],['complete before send',{completeBeforeSend:true},0],['unsubscribe before send',{unsubscribeBeforeSend:true},0],['unverified',{user:{primaryEmailAddressId:null}},0],['database error',{readError:true},0],['claim unavailable',{noClaim:true},0]])test('worker: '+label,async()=>{
 const f=workerFixture(options);await f.server.runSetupReminderWorker();assert.equal(f.events.filter(e=>e.name==='send').length,expected);
 if(expected)assert.equal(f.events.find(e=>e.name==='send').key,'setup-reminder/fixture-delivery');
});
test('ambiguous provider timeout retains retry claim instead of reporting success',async()=>{const f=workerFixture({sendError:true});const r=await f.server.runSetupReminderWorker();assert.equal(r.sent,0);assert.equal(r.retry,1);assert.equal(f.events.find(e=>e.name==='finish_setup_reminder').args.p_status,'retry');});
test('cron requires secret and HEAD does not run a worker',async()=>{
 let runs=0;const route=load('app/api/cron/setup-reminders/route.ts',{'next/server':{NextRequest,NextResponse},'@/lib/listing-freshness-cron-auth':cron,'@/lib/setup-reminder-server':{runSetupReminderWorker:async()=>{runs++;return{status:'test'};}}},{CRON_SECRET:'fake-cron-secret'});
 assert.equal((await route.GET(new NextRequest('https://cinegenius.co/api/cron/setup-reminders'))).status,401);assert.equal(route.HEAD().status,405);assert.equal(runs,0);
 assert.equal((await route.GET(new NextRequest('https://cinegenius.co/api/cron/setup-reminders',{headers:{authorization:'Bearer fake-cron-secret'}}))).status,200);assert.equal(runs,1);
});

test('a changed frozen recipient or resume path is terminally skipped, never re-sent',async()=>{
 for(const frozen of [{to:'old@example.invalid',href:'/profile-setup?welcome=1'},{to:'own@example.invalid',href:'/company-setup?onboarding=1&resume=1'}]){
  const f=workerFixture({frozen});await f.server.runSetupReminderWorker();
  assert.equal(f.events.filter(e=>e.name==='send').length,0);
  assert.equal(f.events.find(e=>e.name==='finish_setup_reminder').args.p_status,'skipped');
 }
});

function adminFixture({admin=true,origin=true,allowed=true,eligible=true,conflict=false,failure=false}={}){
 const calls=[];const db={rpc:async(name,args)=>{calls.push({name,args});return {data:conflict?false:name==='configure_setup_reminders'?{status:'saved'}:true,error:failure?{code:'fixture'}:null};}};
 const route=load('app/api/admin/setup-reminders/route.ts',{'next/server':{NextRequest,NextResponse},'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUser:async()=>user}})},'@/lib/auth':{requireAdmin:async()=>admin?{userId:'user_Admin'}:NextResponse.json({error:'forbidden'},{status:403})},'@/lib/db':{db},'@/lib/request-origin':{trustedMutationOrigin:()=>origin},'@/lib/rateLimit':{rateLimit:async()=>({allowed})},'@/lib/setup-reminder-server':{currentReminder:async()=>({eligible}),previewSetupReminders:async()=>({settings,accounts:[]}),reminderSettings:async()=>settings},'@/lib/setup-reminder-policy':policy});
 const invoke=(method,body)=>route[method](new NextRequest('https://www.cinegenius.co/api/admin/setup-reminders',{method,headers:{origin:'https://www.cinegenius.co','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));return{calls,invoke};
}
for(const [label,options,status]of[['not admin',{admin:false},403],['foreign origin',{origin:false},403],['limited',{allowed:false},429],['database unavailable',{failure:true},503]])test('admin reminder mutations: '+label,async()=>{
 const f=adminFixture(options);assert.equal((await f.invoke('PUT',settings)).status,status);
 if(status!==503)assert.equal(f.calls.length,0);
});
test('admin preview never enrolls or sends; only an explicit current eligible selection enrolls',async()=>{
 const f=adminFixture();assert.equal((await f.invoke('GET')).status,200);assert.equal(f.calls.length,0);
 const body={action:'enroll',userId:user.id,revision:1};assert.equal((await f.invoke('POST',body)).status,200);
 assert.deepEqual(f.calls.map(x=>x.name),['observe_setup_reminder']);assert.equal(f.calls[0].args.p_actor,'user_Admin');
 for(const options of [{eligible:false},{conflict:true}])assert.equal((await adminFixture(options).invoke('POST',body)).status,409);
 assert.equal((await f.invoke('PUT',{...settings,second_days:3})).status,400);
});
test('public unsubscribe requires an explicit same-origin POST; malformed tokens cannot query accounts',async()=>{
 let origin=true,failed=false;const calls=[];
 const route=load('app/api/setup-reminders/unsubscribe/route.ts',{'next/server':{NextRequest,NextResponse},'@/lib/db':{db:{rpc:async(name,args)=>{calls.push({name,args});return {error:failed?{}:null};}}},'@/lib/request-origin':{trustedMutationOrigin:()=>origin}});
 const invoke=token=>route.POST(new NextRequest('https://www.cinegenius.co/api/setup-reminders/unsubscribe',{method:'POST',body:JSON.stringify({token})}));
 assert.equal(route.GET,undefined);origin=false;assert.equal((await invoke('a'.repeat(64))).status,403);origin=true;assert.equal((await invoke('short')).status,400);assert.equal(calls.length,0);
 for(const token of ['a'.repeat(64),'b'.repeat(64)]){const r=await invoke(token);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});assert.match(r.headers.get('cache-control'),/no-store/);}
 failed=true;assert.equal((await invoke('a'.repeat(64))).status,503);
});
test('accepted account deletion retries reminder cleanup before the identity worker runs', async () => {
  // This endpoint acknowledges durable acceptance. The separate worker and
  // foreign-account isolation are exercised in account-erasure.test.mjs.
  const receipt = {id:'13f2bcde-a615-4b98-8de1-af5fb56e333a',state:'pending',requestedAt:new Date().toISOString()};
  const erasure = await import('./account-erasure.ts');
  const calls = [];
  const db = {
    rpc: async (name, args) => {
      calls.push([name,args.p_actor,args.p_action]);
      return {data:receipt,error:null};
    },
    from: table => ({delete: () => ({eq: async (key,id) => {
      calls.push([table,key,id]);
      return {error:calls.length === 3 ? {} : null};
    }})}),
  };
  const server = load('lib/account-erasure-server.ts', {
    'server-only':{},'node:crypto':await import('node:crypto'),'@/lib/db':{db},'./account-erasure':erasure,
    '@clerk/nextjs/server':{auth:async()=>({userId:user.id,sessionId:'test-session'})},
    './app-restore-ledger':{},'./work-team-restore-server':{},'./country-admin-erasure':{},
    './account-erasure-files':{},'./i18n/locales':{},'./admin-policy':{},'./account-erasure-email':{},
    './account-team-files-erasure-server':{},
  });
  const route = load('app/api/account/route.ts', {
    'next/server':{NextResponse},'@/lib/auth':{requireAuth:async()=>({userId:user.id})},
    '@/lib/account-erasure-server':server,'@/lib/account-erasure':erasure,
  });
  const request = () => route.DELETE(new Request('https://fixture.invalid/api/account',{
    method:'DELETE',headers:{'X-Account-Id':user.id},
  }));
  assert.equal((await request()).status,503);
  const retry = await request();
  assert.equal(retry.status,202);
  assert.deepEqual((await retry.json()).request,receipt);
  const attempt = [['account_erasure',user.id,'read_own'],['account_erasure',user.id,'request'],['setup_reminder_members','user_id',user.id]];
  assert.deepEqual(calls,[...attempt,...attempt]);
});

test('opt-out bearer tokens are removed from nested telemetry without changing source objects',()=>{
 const url='https://www.cinegenius.co/reminders/unsubscribe#token='+'a'.repeat(64);
 const event={request:{url},breadcrumbs:[{data:{from:url,to:'/dashboard'}}],message:url,keep:42};
 const safe=redactSetupReminderToken(event);assert.ok(!JSON.stringify(safe).includes('a'.repeat(64)));assert.equal(safe.breadcrumbs[0].data.to,'/dashboard');assert.equal(safe.keep,42);assert.equal(event.request.url,url);
});

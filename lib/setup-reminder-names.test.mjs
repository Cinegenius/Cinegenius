import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import * as policy from './setup-reminder-policy.ts';
import * as accountStatus from './admin-account-status.ts';
import * as reminderTask from './setup-reminder-task.ts';

const user=(id,extra={})=>({id,createdAt:Date.parse('2026-12-01'),firstName:null,lastName:null,primaryEmailAddressId:'p',emailAddresses:[{id:'p',emailAddress:id+'@example.invalid',verification:{status:'verified'}}],privateMetadata:{secret:'PRIVATE_SENTINEL'},...extra});
const settings={enabled:true,revision:1,cutoff_at:'2026-11-30',first_days:3,second_days:10,templates:{}};
function load(path,mocks){
 const source=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new Function('require','module','exports',source)(name=>{assert.ok(Object.hasOwn(mocks,name),'Unexpected dependency '+name);return mocks[name];},mod,mod.exports);return mod.exports;
}
function fixture({users=[],profiles=[],failure=false,authorized=true}={}){
 const reads=[],clerkReads=[],writes=[];
 const db={from(table){let fields,ids,owner;const q={select(v){fields=v;return q},in(k,v){assert.equal(k,'user_id');ids=v;return q},eq(k,v){if(k==='user_id')owner=v;return q},neq(){return q},limit(){return q},order(){return q},range(){return q},single(){return q},maybeSingle(){return q},then(resolve,reject){
  reads.push({table,fields,ids,owner});let data;
  if(table==='profiles')data=owner?profiles.find(p=>p.user_id===owner)??null:profiles.filter(p=>ids.includes(p.user_id)).map(p=>({user_id:p.user_id,display_name:p.display_name}));
  else if(table==='setup_reminder_settings')data=settings;
  else if(table==='setup_reminder_deliveries')data=users.map(u=>({id:'delivery-'+u.id,user_id:u.id,stage:1,status:'sent',updated_at:'2026-12-06'}));
  else if(['companies','listings','setup_reminder_members'].includes(table))data=[];
  else throw new Error('Unexpected table '+table);
  return Promise.resolve({data:failure&&table==='profiles'?null:data,error:failure&&table==='profiles'?{code:'private-error'}:null,count:users.length}).then(resolve,reject);
 }};return q},rpc(){writes.push('rpc');throw new Error('No mutation permitted');}};
 const clerk={users:{getUserList:async options=>{clerkReads.push(options);return {data:users,totalCount:users.length};}}};
 const server=load('lib/setup-reminder-server.ts',{'server-only':{},'node:crypto':{},'@clerk/nextjs/server':{clerkClient:async()=>clerk},'next-intl/server':{getTranslations:async()=>key=>key},'@/lib/db':{db},'@/lib/setup-reminder-policy':policy,'@/lib/admin-account-status':accountStatus,'@/lib/setup-reminder-task':reminderTask,'@/lib/setup-reminder-email':{sendSetupReminderEmail(){writes.push('email');throw new Error('No mail permitted');}}});
 const route=load('app/api/admin/setup-reminders/route.ts',{'next/server':{NextRequest,NextResponse},'@clerk/nextjs/server':{clerkClient:async()=>clerk},'@/lib/db':{db},'@/lib/auth':{requireAdmin:async()=>authorized?{userId:'admin'}:NextResponse.json({error:'forbidden'},{status:403})},'@/lib/request-origin':{},'@/lib/rateLimit':{},'@/lib/setup-reminder-server':server,'@/lib/setup-reminder-policy':policy});
 return {server,reads,clerkReads,writes,get:view=>route.GET(new NextRequest('https://www.cinegenius.co/api/admin/setup-reminders?view='+view))};
}

test('completed profile names are shown even when the sign-in account has no name; preview adds no name queries',async()=>{
 const users=[user('crew')],profiles=[{user_id:'crew',display_name:'  Synthetic Profile  ',location:'Berlin',positions:['Gaffer']}];
 const f=fixture({users,profiles}),res=await f.get('preview'),body=await res.json();
 assert.equal(res.status,200);assert.equal(body.accounts[0].name,'Synthetic Profile');assert.equal(body.accounts[0].reason,'complete');assert.equal(body.accounts[0].canEnroll,false);
 assert.equal(body.accounts[0].task.action,'complete');assert.equal(body.accounts[0].task.messageKey,null);
 assert.equal(f.reads.filter(r=>r.table==='profiles').length,1);assert.deepEqual(f.writes,[]);
 assert.doesNotMatch(JSON.stringify(body),/PRIVATE_SENTINEL|privateMetadata|positions/);
});

test('responsible person, sign-in name and saved setup name resolve consistently in preview and history',async()=>{
 const users=[user('responsible',{privateMetadata:{cinegeniusResponsiblePerson:{firstName:'Synthetic',lastName:'Contact',public:false}}}),user('login',{firstName:'Synthetic',lastName:'Login'}),user('draft',{privateMetadata:{cinegeniusOnboarding:{quickStart:{name:'  Synthetic Draft  '}}}}),user('single',{firstName:'Madonna'}),user('unknown')];
 const f=fixture({users}),preview=await (await f.get('preview')).json(),historyResponse=await f.get('history'),history=await historyResponse.json();
 const expected=['Synthetic Contact','Synthetic Login','Synthetic Draft','Madonna',''];
 assert.deepEqual(preview.accounts.map(row=>row.name),expected);assert.deepEqual(history.items.map(row=>row.name),expected);
 assert.ok(preview.accounts.every(row=>row.reason==='incomplete'));
 for(const name of ['cache-control','cdn-cache-control','vercel-cdn-cache-control'])assert.match(historyResponse.headers.get(name),/no-store/);
 assert.doesNotMatch(JSON.stringify({preview,history}),/privateMetadata|cinegeniusResponsiblePerson|PRIVATE_SENTINEL/);assert.deepEqual(f.writes,[]);
});

test('history resolves only its account IDs in one small name query and profile name takes priority',async()=>{
 const users=[user('one',{firstName:'Stale',lastName:'Name'}),user('two')];
 const f=fixture({users,profiles:[{user_id:'one',display_name:'Current Name'},{user_id:'two',display_name:'Second Name'},{user_id:'foreign',display_name:'Must not return'}]});
 const body=await (await f.get('history')).json();assert.deepEqual(body.items.map(row=>row.name),['Current Name','Second Name']);
 assert.deepEqual(f.reads.filter(r=>r.table==='profiles'),[{table:'profiles',fields:'user_id,display_name',ids:['one','two'],owner:undefined}]);
 assert.deepEqual(f.clerkReads[0],{userId:['one','two'],limit:100});assert.deepEqual(f.writes,[]);
});

test('missing names remain empty instead of being guessed from an email, and failed profile reads are retryable',async()=>{
 const empty=fixture();assert.equal((await empty.server.setupReminderNames([])).size,0);assert.equal(empty.reads.length,0);
 const f=fixture({users:[user('name-in-email')],failure:true});
 for(const view of ['preview','history']){const res=await f.get(view);assert.equal(res.status,503);assert.deepEqual(await res.json(),{code:'unavailable'});}
 assert.deepEqual(f.writes,[]);
});

test('both reminder views deny non-admins before reading any account or profile',async()=>{
 const f=fixture({users:[user('private')],authorized:false});
 for(const view of ['preview','history'])assert.equal((await f.get(view)).status,403);
 assert.deepEqual(f.reads,[]);assert.deepEqual(f.clerkReads,[]);assert.deepEqual(f.writes,[]);
});

test('preview returns only the current saved next step and performs no extra draft queries or mutations',async()=>{
 const users=[user('company',{privateMetadata:{cinegeniusOnboarding:{quickStart:{version:3,name:'Private Owner',intents:['company'],sections:{company:{title:'SECRET COMPANY',city:''}}}}}})];
 const f=fixture({users}),res=await f.get('preview'),body=await res.json();
 assert.equal(body.accounts[0].reason,'incomplete');assert.deepEqual(body.accounts[0].task,{areas:['company'],action:'resume',messageKey:'setup.companyPlaceRequired'});
 assert.doesNotMatch(JSON.stringify(body),/SECRET COMPANY|sections|privateMetadata/);assert.deepEqual(f.writes,[]);
 assert.deepEqual(f.reads.map(row=>row.table).sort(),['companies','listings','profiles','setup_reminder_members','setup_reminder_settings']);
});

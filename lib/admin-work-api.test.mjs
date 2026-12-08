import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as work from './admin-work.ts';
import * as countries from './country-admin.ts';
import * as policy from './admin-policy.ts';
import * as origin from './request-origin.ts';
import {intlServerFor} from './i18n-test-fixture.mjs';
class ReviewError extends Error {constructor(status){super('PRIVATE BACKEND DETAIL');this.status=status;}}
class NextResponse extends Response {static json(value,init={}){return new NextResponse(JSON.stringify(value),init);}}
const row={kind:'person',id:'subject',assigned_to:'user_colleague'},event={actor:'user_colleague',title:'Allowed source'};
function fixture(o={}){
 const calls=[],names=[],identities=[];
 const mocks={
  'next/server':{NextResponse},'next-intl/server':intlServerFor(o.locale??'en'),
  '@/lib/auth':{requireStaff:async()=>o.denied?NextResponse.json({}, {status:o.denied}):{userId:'staff'}},
  '@/lib/admin-policy':policy,'@/lib/request-origin':origin,'@/lib/rateLimit':{rateLimit:async()=>({allowed:!o.limited})},
  '@/lib/admin-work':work,'@/lib/country-admin':countries,'@/lib/admin-review-server':{ReviewError},
  '@/lib/country-admin-server':{actorArgs:a=>({p_actor:a.userId,p_admin:a.admin}),countryRpc:async(name,args)=>{
   calls.push({name,args});if(o.failure)throw new ReviewError(o.failure);if(o.revoke&&calls.length>1)throw new ReviewError(403);
   return name==='admin_work_candidates'?['user_colleague']:name==='admin_work_update'?{saved:true}:name==='admin_work_case_detail'?{scope:'allowed',row:{id:'case',assigned_to:'user_colleague'}}:{admin:!!o.admin,rows:name==='admin_history_list'?[event]:[row],total:1,page:0,pageSize:30};
  }},
  '@/lib/admin-work-server':{workNames:async ids=>{names.push(ids);return {names:new Map([['user_colleague','Molo Test']]),unavailable:false};}},
  '@clerk/nextjs/server':{clerkClient:async()=>({users:{getUser:async id=>{identities.push(id);if(o.clerkFailure)throw Error('PRIVATE SECRET');return{id,primaryEmailAddressId:'email',emailAddresses:[{id:'email',verification:{status:o.unverified?'unverified':'verified'}}],banned:!!o.banned,locked:!!o.locked};}}})},
 };
 const code=ts.transpileModule(readFileSync(new URL('../app/api/managed-services/work/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new vm.Script('(function(require,module,exports){'+code+'\n})').runInNewContext({Buffer,Response,Request,Headers,URL,process:{env:{NODE_ENV:'production',ADMIN_USER_IDS:o.admin?'staff,root':'root'}},console})(name=>{assert.ok(name in mocks,name);return mocks[name]},mod,mod.exports);
 const request=(body,headers={})=>new Request('https://www.cinegenius.co/api/managed-services/work',{method:'POST',headers:{origin:'https://www.cinegenius.co','Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify({action:'list',accountId:'staff',...body})});
 return{post:mod.exports.POST,request,calls,names,identities};
}
const command={action:'update',kind:'person',id:'subject',revision:'source-version',workRevision:3,operation:'handoff',target:'user_colleague'};
for(const[name,options,body,headers,status]of[
 ['anonymous',{denied:401},{},{},401],['locked admin area',{denied:403},{},{},403],['foreign origin',{}, {},{origin:'https://other.test'},403],['switched account',{}, {accountId:'another'},{},409],['oversized body',{},'ä'.repeat(5000),{},413],['malformed body',{},'{',{},400],['rate limit',{limited:true},{},{},429],['invalid filter',{}, {filter:'everyones_private_notes'},{},400],['invalid country',{}, {country:'ZZ'},{},400],['negative page',{}, {page:-1},{},400],['invalid timestamp',{}, {...command,operation:'schedule',followUp:'not a date'},{},400],['missing target',{}, {...command,target:undefined},{},400],['blocked target',{banned:true},command,{},409],['locked target',{locked:true},command,{},409],['unverified target',{unverified:true},command,{},409]
])test('work API rejects '+name+' before reading or changing work',async()=>{const f=fixture(options),response=await f.post(f.request(body,headers));assert.equal(response.status,status);assert.match(response.headers.get('Cache-Control'),/private.*no-store/);assert.equal(f.calls.length,0);});
for(const action of ['list','history','candidates'])test(action+' resolves only authorized names and repeats access check after lookup',async()=>{
 const f=fixture(),r=await f.post(f.request({action,kind:'person',id:'subject',country:'MX',area:'people'}));assert.equal(r.status,200);assert.equal(f.calls.length,2);assert.deepEqual(f.names.flat(),['user_colleague']);assert.match(await r.text(),/Molo Test/);
 const revoked=fixture({revoke:true}),denied=await revoked.post(revoked.request({action,kind:'person',id:'subject'}));assert.equal(denied.status,403);assert.doesNotMatch(await denied.text(),/Molo Test|Allowed source/);
});
test('authority, target privileges and revision values originate from their proper sources',async()=>{
 const f=fixture(),response=await f.post(f.request({...command,target:'root',p_actor:'root',p_admin:true,p_target_admin:true,admin:true,followUp:'forged'}));assert.equal(response.status,200);
 assert.deepEqual(f.identities,['root']);const a=f.calls[0].args;assert.equal(a.p_admin,false);assert.equal(a.p_actor,'staff');assert.equal(a.p_target_admin,true);assert.equal(a.p_work_revision,3);assert.equal(a.p_revision,'source-version');assert.equal(a.p_follow_up,null);
 const safe=fixture();assert.equal((await safe.post(safe.request({...command,operation:'take',target:{bad:true},followUp:{bad:true}}))).status,200);assert.equal(safe.calls[0].args.p_target,null);assert.equal(safe.identities.length,0);
});
test('clear assignment and follow-up use explicit null; no email call exists',async()=>{for(const fields of [{operation:'handoff',target:null},{operation:'schedule',followUp:null}]){const f=fixture();assert.equal((await f.post(f.request({...command,...fields}))).status,200);assert.equal(f.identities.length,0);assert.equal(f.calls.length,1);}});
test('case detail repeats scoped access after resolving the assigned staff name',async()=>{const f=fixture();assert.equal((await f.post(f.request({action:'case',kind:'case',id:'case'}))).status,200);assert.equal(f.calls[0].name,'admin_work_case_detail');assert.equal(f.names.length,1);assert.equal(f.calls.length,2);});
for(const locale of ['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk'])test(locale+': conflict stays localized without internal failure details',async()=>{const f=fixture({locale,failure:409}),r=await f.post(f.request(command));assert.equal(r.status,409);const body=await r.text();assert.doesNotMatch(body,/PRIVATE|BACKEND|SECRET/);assert.ok(JSON.parse(body).error.length>10);});
test('history destinations return to the same protected workspace with escaped identifiers',()=>{assert.equal(work.workDestination({kind:'person',id:'a/b'},false),'/services/tasks/person/a%2Fb');assert.equal(work.workDestination({kind:'case',id:'case',scope_id:'scope'},false),'/services/tasks/case/case');assert.equal(work.workDestination({kind:'unknown',id:'x'},false),null);assert.equal(work.workDestination({kind:'app',id:'x'},false),'/services/apps');});
test('service offer history uses service membership instead of the independent moderation workspace',()=>{assert.equal(work.workDestination({kind:'listing',id:'offer',scope_id:'location-mx'},false),'/services/offers?scope=location-mx');assert.equal(work.workDestination({kind:'listing',id:'offer'},false),'/services/tasks/listing/offer');});

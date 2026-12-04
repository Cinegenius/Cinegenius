import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {intlServerFor} from './i18n-test-fixture.mjs';

class ReviewError extends Error{constructor(message,status){super(message);this.status=status;}}
const plain=value=>JSON.parse(JSON.stringify(value));
function module(file,mocks){
 const code=ts.transpileModule(readFileSync(new URL('./'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const result={exports:{}};
 new vm.Script('(function(require,module,exports){'+code+'\n})').runInNewContext({console,URL})(name=>{if(!(name in mocks))throw Error('Unmocked '+name);return mocks[name];},result,result.exports);
 return result.exports;
}
function participants(o={}){
 const calls=[];
 const exports=module('admin-support-participants.ts',{'server-only':{},'next-intl/server':intlServerFor('en'),'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUserList:async args=>{calls.push(args);return{data:args.userId.map(id=>({id,firstName:'Account',lastName:id,primaryEmailAddressId:'primary',emailAddresses:[],...o.user?.(id)})).concat(o.extra??[])}}}})}});
 return {resolve:exports.adminSupportParticipants,calls};
}
test('named profiles avoid identity calls; blank profiles resolve current account names while keeping real profile links',async()=>{
 const p=participants();const profiles=[{user_id:'named',display_name:'Public name',slug:'real',avatar_url:null},{user_id:'blank',display_name:'  ',slug:'existing',avatar_url:'/existing'}];
 const r=await p.resolve(['named','blank','account','account'],profiles);
 assert.equal(r.get('named').display_name,'Public name');assert.equal(r.get('blank').display_name,'Account blank');assert.equal(r.get('blank').slug,'existing');assert.equal(r.get('account').slug,null);
 assert.deepEqual(plain(p.calls),[{userId:['blank','account'],limit:100}]);
});
test('only the primary email is used as account fallback, and unexpected Clerk identities are ignored',async()=>{
 const p=participants({user:()=>({firstName:null,lastName:null,emailAddresses:[{id:'other',emailAddress:'not-primary@example.test'},{id:'primary',emailAddress:'primary@example.test'}]}),extra:[{id:'outsider',firstName:'FORBIDDEN'}]});
 const r=await p.resolve(['member'],[]);assert.equal(r.get('member').display_name,'primary@example.test');assert.equal(r.has('outsider'),false);
});
test('identity lookups batch and deduplicate IDs at the supported limit',async()=>{
 const p=participants();await p.resolve(Array.from({length:205},(_,i)=>'user-'+i),[]);assert.deepEqual(p.calls.map(c=>c.userId.length),[100,100,5]);
});
function support(o={}){
 const calls=[],identityCalls=[];
 const row={kind:'support',id:'thread',area:'support',title:'Account',country:'MX',status:'support_sent',pending:false,revision:'revision',createdAt:null,canDecide:false,assignment:null,support:{userId:'allowed',memberName:null,subject:'Account',preview:'Synthetic message',createdAt:'2026-12-04T12:00:00Z',fromSupport:true,hasAttachments:false}};
 const result={rows:[row],total:1,page:0,pageSize:30};let listCalls=0;
 const exports=module('country-admin-support.ts',{'server-only':{},'next-intl/server':intlServerFor('en'),'./admin-review-server':{ReviewError},'./country-admin-server':{actorArgs:a=>({p_actor:a.userId,p_admin:a.admin}),countryRpc:async(name,args)=>{
  calls.push({name,args});if(o.denied)throw new ReviewError('forbidden',403);
  if(name==='country_admin_support_members')return[{user_id:'allowed',display_name:'Search Name',slug:null,avatar_url:null}];
  listCalls++;if(listCalls===2&&o.revoke)throw new ReviewError('forbidden',403);
  return plain(listCalls===2&&o.stale?{...result,rows:[{...row,revision:'new-message'}]}:result);
 }},'./admin-support-participants':{adminSupportParticipants:async(ids,profiles)=>{identityCalls.push({ids,profiles});return new Map(ids.map(id=>[id,{user_id:id,display_name:o.blank?'':'Search Name',slug:'PRIVATE_SLUG',avatar_url:'PRIVATE_AVATAR'}]));}}});
 return{run:()=>exports.countrySupportList({userId:'staff',admin:false},{country:'MX',page:0,search:o.search??'',filter:'all'}),calls,identityCalls};
}
test('support list resolves only scoped page members and returns no identity internals',async()=>{
 const f=support(),r=await f.run();assert.equal(r.rows[0].title,'Search Name');assert.equal(f.calls.length,2);assert.deepEqual(plain(f.identityCalls[0].ids),['allowed']);
 assert.ok(!JSON.stringify(r).includes('PRIVATE_'));assert.equal(r.rows[0].support.userId,undefined);assert.equal(r.rows[0].support.memberName,undefined);
});
test('name search resolves only server-scoped members before paging and forwards only matched IDs',async()=>{
 const f=support({search:'search'});await f.run();assert.equal(f.calls[0].name,'country_admin_support_members');assert.deepEqual(plain(f.calls[1].args.p_matches),['allowed']);assert.equal(f.calls[1].args.p_actor,'staff');assert.equal(f.calls[1].args.p_admin,false);
});
for(const [name,options,status]of[['denied',{denied:true},403],['revoked during identity lookup',{revoke:true},403],['changed during identity lookup',{stale:true},409]])test('support list fails closed when '+name,async()=>{
 const f=support(options);await assert.rejects(f.run,e=>e.status===status);if(options.denied)assert.equal(f.identityCalls.length,0);
});
test('missing display data gets an honest unnamed-member label',async()=>{const f=support({blank:true});assert.equal((await f.run()).rows[0].title,'Unnamed member');});

function detail(kind,o={}){
 const record=kind==='entry'?{title:'Entry',external_url:'https://example.test/story',registration_url:'https://example.test/join',organization_id:'org',private_secret:'FORBIDDEN'}:{target_type:'review',target_id:'review-id',reason:'spam',private_secret:'FORBIDDEN'};
 const calls=[];let sourceCalls=0;
 const db={rpc:async(name,args)=>{
  calls.push({name,args});if(name==='country_admin_source'){sourceCalls++;return{data:{record,item:{kind,id:'item',country:'MX',revision:o.stale&&sourceCalls>1?'new':'same'},work:null,canDecide:true}};}
  if(name==='country_admin_report_context')return{data:{title:'Reported review',fields:[{key:'body',value:'Reported text'}]}};
  return{data:false};
 },from:()=>{const q={select(){return q},eq(){return q},order(){return q},limit:async()=>({data:[],error:null}),maybeSingle:async()=>({data:{name:'Source organization'},error:null})};return q;}};
 const exports=module('country-admin-server.ts',{'server-only':{},'@/lib/db':{db},'@/lib/admin-review':{reviewFields:()=>[],reviewImages:()=>[],reportReviewPath:()=>'/admin/review/fixture'},'@/lib/admin-review-server':{ReviewError,reviewRevision:v=>v},'@/lib/places/catalog':{},'@/lib/project-review':{},'@/lib/project-drafts':{},'@/lib/project-series':{},'./admin-support-participants':{}});
 return{run:()=>exports.countryDetail({userId:'staff',admin:false},kind,'item'),calls};
}
test('news reviewers can inspect both URLs and organization reference without arbitrary stored data',async()=>{
 const f=detail('entry'),r=await f.run();assert.deepEqual(plain(r.fields.map(f=>f.key)),['title','external_url','registration_url','organization_id']);assert.ok(!JSON.stringify(r).includes('FORBIDDEN'));assert.equal(r.fields.find(f=>f.key==='organization_id').value,'Source organization');
});
test('report detail requests context using the authorized report ID and includes target reference',async()=>{
 const f=detail('report'),r=await f.run();assert.equal(r.subject.title,'Reported review');assert.ok(r.fields.some(f=>f.key==='target_id'));assert.deepEqual(plain(f.calls.find(c=>c.name==='country_admin_report_context').args),{p_actor:'staff',p_admin:false,p_id:'item'});assert.ok(!JSON.stringify(r).includes('FORBIDDEN'));
});
test('changed report source never discloses stale review context',async()=>{await assert.rejects(detail('report',{stale:true}).run,e=>e.status===409);});

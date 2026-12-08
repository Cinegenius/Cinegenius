import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
import {adminTeamPeople} from './admin-team.ts';
import {intlServerFor} from './i18n-test-fixture.mjs';

const scope={id:'scope',country:'MX',service:'location'};
const grants=[{user_id:'staff',country:'MX',kind:'profile',can_decide:true,active:true},{user_id:'old',country:'DE',kind:'profile',can_decide:true,active:false}];
test('configured admins appear without a team profile; display names cannot grant admin access',()=>{
 const people=adminTeamPeople(['root','root'],grants,[{user_id:'staff',scope_id:'scope',active:true},{user_id:'old',scope_id:'scope',active:false}],[scope],[{userId:'staff',name:'Main admin',email:null},{userId:'stranger',name:'Admin',email:null}]);
 assert.deepEqual(people.map(p=>p.userId),['root','staff']);assert.equal(people[0].mainAdmin,true);assert.equal(people[1].mainAdmin,false);assert.equal(people[1].grants.length,1);assert.equal(people[1].services.length,1);
});
function fixture({denied=0,dbError=false,clerkError=false,many=false}={}){
 const calls=[],lookups=[];
 class NextResponse extends Response{static json(value,init={}){return new NextResponse(JSON.stringify(value),init)}}
 const tables={service_review_grants:grants,service_members:[],service_scopes:[scope],service_profiles:[],profiles:[{user_id:'root',display_name:'Mathias Synthetic'}]};
 if(many)tables.service_review_grants=Array.from({length:501},(_,i)=>({...grants[0],user_id:'staff'+i}));
 const db={from(table){let ids=null;const q={select(cols){calls.push([table,cols]);return q},order(){return q},range(start,end){return Promise.resolve({error:dbError?{code:'XX000'}:null,data:tables[table].slice(start,end+1)})},in(_,values){ids=values;return Promise.resolve({error:dbError?{}:null,data:tables[table].filter(p=>ids.includes(p.user_id))})}};return q;}};
 const mocks={'next/server':{NextResponse},'next-intl/server':intlServerFor('en'),'@/lib/auth':{requireAdmin:async()=>denied?NextResponse.json({error:'Denied'},{status:denied}):{userId:'root'}},'@/lib/db':{db},'@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},'@/lib/admin-team':{adminTeamPeople},'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUserList:async params=>{lookups.push(params);if(clerkError)throw Error('private key');return{data:params.userId.map(id=>({id,firstName:id==='root'?'Mathias':'Staff',lastName:'Synthetic',emailAddresses:[{id:'mail',emailAddress:id+'@example.test',verification:{status:'verified'}}],primaryEmailAddressId:'mail',banned:false,locked:false}))}}}})}};
 const code=ts.transpileModule(readFileSync(new URL('../app/api/admin/team/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new vm.Script('(function(require,module,exports){'+code+'\n})').runInNewContext({Response,process:{env:{ADMIN_USER_IDS:'root'}},console})(name=>{if(!(name in mocks))throw Error(name);return mocks[name]},mod,mod.exports);
 return{get:mod.exports.GET,calls,lookups};
}
for(const denied of [401,403])test('team roster denies access before private reads: '+denied,async()=>{const f=fixture({denied}),r=await f.get();assert.equal(r.status,denied);assert.equal(f.calls.length,0);assert.equal(f.lookups.length,0);assert.match(r.headers.get('Cache-Control'),/no-store/)});
test('roster resolves configured admin and country staff with exact verified emails',async()=>{const f=fixture(),r=await f.get(),b=await r.json();assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/);assert.equal(b.people[0].name,'Mathias Synthetic');assert.equal(b.people[0].mainAdmin,true);assert.equal(b.people[1].grants[0].country,'MX');assert.equal(b.people.length,2);assert.deepEqual(f.lookups[0].userId,['root','staff']);assert.equal(b.people[0].email,'root@example.test');});
test('identity outage preserves verified rights and profile name with an explicit warning',async()=>{const f=fixture({clerkError:true}),r=await f.get(),b=await r.json();assert.equal(r.status,200);assert.equal(b.identitiesUnavailable,true);assert.equal(b.people[0].name,'Mathias Synthetic');assert.equal(b.people[0].email,null);assert.equal(b.people[0].mainAdmin,true);assert.equal(JSON.stringify(b).includes('private key'),false);});
test('incomplete database inventory is an error, never an empty successful roster',async()=>{const f=fixture({dbError:true}),r=await f.get();assert.equal(r.status,503);assert.equal(f.lookups.length,0);});
test('rights beyond the first database page are retained; identity lookup stays bounded',async()=>{const f=fixture({many:true}),r=await f.get(),b=await r.json();assert.equal(r.status,200);assert.equal(b.people.length,502);assert.ok(b.people.some(p=>p.userId==='staff500'));assert.ok(f.lookups.every(p=>p.userId.length<=100));assert.equal(f.lookups.length,6);});

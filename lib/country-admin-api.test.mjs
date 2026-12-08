import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {intlServerFor} from './i18n-test-fixture.mjs';
import {COUNTRY_CODES} from './places/countries.ts';
import * as policy from './admin-policy.ts';
import * as origin from './request-origin.ts';
import {createCountryAdminDb} from './test-support/country-admin-fixture.mjs';
const secret='PRIVATE_INTERNAL@example.test';
class ReviewError extends Error{constructor(message,status=503){super(message);this.status=status;}}
class NextResponse extends Response{static json(value,init={}){return new NextResponse(JSON.stringify(value),{...init,headers:{'Content-Type':'application/json',...init.headers}});}}
function fixture(o={}){
 const calls=[],emails=[],targets=[],accounts=[];
 const rpc=async(name,args)=>{calls.push({name,args});if(o.failure)throw new ReviewError(secret,o.failure);return o.rpc?.(name,args)??{ok:true};};
 const actorArgs=a=>({p_actor:a.userId,p_admin:a.admin});
 const source=async(a,kind,id)=>{if(o.revoke)throw new ReviewError(secret,403);return {item:{country:o.country??'MX'},record:{support_user_id:'recipient'}};};
 const mocks={
  'next/server':{NextResponse},'next-intl/server':intlServerFor(o.locale??'en'),'next/cache':{revalidatePath(){},revalidateTag(){}},
  '@/lib/auth':{requireStaff:async()=>o.guest?NextResponse.json({}, {status:401}):{userId:'staff'}},'@/lib/admin-policy':policy,'@/lib/request-origin':origin,
  '@/lib/rateLimit':{rateLimit:async()=>({allowed:!o.limited})},'./places/countries':{COUNTRY_CODES},
  '@/lib/admin-review-server':{ReviewError},'@/lib/country-admin-server':{actorArgs,countryRpc:rpc,countryDetail:async()=>({}),countryDecision:async(a,b)=>rpc('decision',{actor:a,command:b}),countrySource:source},
  '@/lib/country-admin-support':{countrySupportList:async(a,b)=>rpc('supportList',{actor:a,command:b})},
  '@/lib/country-admin-accounts':{countryAccounts:async(a,b)=>{accounts.push({a,b});return{rows:[],total:0};},currentAccountCountry:async()=>o.country??'MX'},
  '@/lib/admin-support':{resolveAdminSupportTarget:async(kind,id,user)=>{targets.push({kind,id,user});return {recipientUserId:'recipient',targetType:kind,targetId:id,targetLabel:'Stored label',editUrl:'/dashboard'};}},
  '@/lib/db':{db:{from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{email_new_message:o.notify??false},error:null})})})})}},
  '@clerk/nextjs/server':{clerkClient:async()=>({users:{getUser:async()=>({primaryEmailAddressId:'primary',emailAddresses:[{id:'primary',emailAddress:'recipient@example.test'}]})}})},
  '@/lib/email':{sendNewMessageEmail:async(...args)=>{emails.push(args);if(o.mailFailure)throw Error(secret);}},
  '@/lib/message-attachment-server':{attachMessageFiles:async rows=>rows.map(r=>({...r,attachments:[{id:'attachment',url:'/api/messages/attachments/attachment'}]}))},
 };
 const cache=new Map(),context=vm.createContext({Buffer,Response,Request,Headers,URL,AbortSignal,TextEncoder,process:{env:{ADMIN_USER_IDS:o.root?'staff':'root',NODE_ENV:'production'}},console});
 function load(file){if(cache.has(file))return cache.get(file);const mod={exports:{}};const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;const imp=name=>name==='@/lib/country-admin'?load('lib/country-admin.ts'):name in mocks?mocks[name]:(()=>{throw Error('Unmocked '+name)})();new vm.Script('(function(require,module,exports){'+code+'\n})').runInContext(context)(imp,mod,mod.exports);cache.set(file,mod.exports);return mod.exports;}
 const request=(body,headers={})=>new Request('https://www.cinegenius.co/api/managed-services/admin',{method:'POST',headers:{origin:'https://www.cinegenius.co','Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify({accountId:'staff',...body})});
 return{api:load('app/api/managed-services/admin/route.ts'),parse:load('lib/country-admin.ts').parseCountryAdminCommand,request,calls,emails,targets,accounts};
}
for(const [name,o,body,headers,status]of[
 ['guest',{guest:true},{action:'overview'},{},401],['foreign origin',{}, {action:'overview'},{origin:'https://foreign.test'},403],['wrong account',{}, {accountId:'other',action:'overview'},{},409],['unknown action',{}, {action:'sql'},{},400],['malformed JSON',{},'{',{},400],['bounded byte body',{},'ä'.repeat(21000),{},413],['limited',{limited:true},{action:'overview'},{},429],['invalid country',{}, {action:'list',area:'people',country:'ALL'},{},400],['negative page',{}, {action:'list',area:'people',page:-1},{},400]
])test('country API rejects '+name+' before data access',async()=>{const f=fixture(o),r=await f.api.POST(f.request(body,headers));assert.equal(r.status,status);assert.match(r.headers.get('Cache-Control'),/no-store/);assert.equal(f.calls.length,0);});
test('principal, main-admin status and database action come only from server',async()=>{const f=fixture(),r=await f.api.POST(f.request({action:'list',area:'people',country:'MX',p_admin:true,p_actor:'root',payload:{p_admin:true}}));assert.equal(r.status,200);assert.equal(f.calls[0].name,'country_admin_list');assert.equal(f.calls[0].args.p_admin,false);assert.equal(f.calls[0].args.p_actor,'staff');assert.equal(f.calls[0].args.p_country,'MX');});
for(const locale of ['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk'])test(locale+': country failures never expose backend details',async()=>{const f=fixture({locale,failure:403}),r=await f.api.POST(f.request({action:'overview'}));assert.equal(r.status,403);assert.ok(!(await r.text()).includes(secret));});
test('stale revision is retryable, preserves caller input, and never sends a message',async()=>{const f=fixture({failure:409}),input={action:'work',kind:'person',id:'person',revision:'old',workRevision:0,payload:{note:'Unsaved note',state:'in_progress',take:true}};const r=await f.api.POST(f.request(input));assert.equal(r.status,409);assert.equal(input.payload.note,'Unsaved note');assert.equal(f.emails.length,0);});
test('contact resolves stored recipient and rejects client country changes',async()=>{const f=fixture(),r=await f.api.POST(f.request({action:'contact',kind:'account',id:'person',country:'DE',payload:{content:'Hello',key:'request'}}));assert.equal(r.status,403);assert.equal(f.targets.length,0);});
test('new contact uses resolved target, independent support rights and explicit text',async()=>{const f=fixture(),r=await f.api.POST(f.request({action:'contact',kind:'account',id:'person',country:'MX',payload:{content:'Hello',key:'request',recipientId:'attacker'}}));assert.equal(r.status,200);assert.deepEqual(f.calls.slice(0,2).map(c=>c.args.p_kind),['support','people']);const args=f.calls.at(-1).args;assert.equal(args.p_target.recipientUserId,'recipient');assert.equal(args.p_content,'Hello');assert.equal(f.emails.length,0);});
test('only newly committed explicit sends notify in English; mail failure does not undo success',async()=>{for(const created of [true,false]){const f=fixture({notify:true,mailFailure:true,rpc:()=>({created})}),r=await f.api.POST(f.request({action:'supportReply',kind:'support',id:'thread',payload:{content:'Reply',key:'request'}}));assert.equal(r.status,200);assert.equal(f.emails.length,created?1:0);if(created)assert.equal(f.emails[0].at(-1),'en');}});
test('support attachments use the scoped endpoint and are rechecked before disclosure',async()=>{const f=fixture({rpc:()=>[{id:'message'}]}),r=await f.api.POST(f.request({action:'supportMessages',kind:'support',id:'thread'}));assert.equal(r.status,200);assert.equal((await r.json()).data[0].attachments[0].url,'/api/managed-services/admin/attachments/attachment');const revoked=fixture({revoke:true,rpc:()=>[{id:'message'}]}),denied=await revoked.api.POST(revoked.request({action:'supportMessages',kind:'support',id:'thread'}));assert.equal(denied.status,403);assert.ok(!(await denied.text()).includes('attachment'));});
test('incomplete account inventory receives only parsed country and authenticated actor',async()=>{const f=fixture(),r=await f.api.POST(f.request({action:'accounts',country:'MX',payload:{admin:true}}));assert.equal(r.status,200);assert.equal(f.accounts[0].a.admin,false);assert.equal(f.accounts[0].b.country,'MX');});

test('real SQL moderation results passed through HTTP never reveal private draft names',async()=>{
 const pg=await createCountryAdminDb();
 try{
  await pg.query("select service_review_grant('root',true,'staff','MX','project',true,true)");
  const d=(await pg.query("insert into project_drafts(user_id,draft_data) values('actor',$1) returning *",[{title:'Test project',type:'Spielfilm',crew_entries:[{name:'SYNTHETIC_PRIVATE_PERSON'}],private_field:'SECRET_ONLY_IN_DRAFT'}])).rows[0];
  await pg.query("select country_admin_submit_project('actor',$1,$2,null,'MX')",[d.id,d.updated_at]);
  const f=fixture({rpc:async(name,args)=>{
   assert.equal(name,'decision');const b=args.command;
   return (await pg.query("select country_admin_decide('staff',false,$1,$2,$3,$4,$5,true,$6,'{}','{}') result",[b.kind,b.id,b.revision,b.decision,b.reason,b.payload.fields??{}])).rows[0].result;
  }});
  for(const decision of ['edit','changes_requested','delete']){
   const source=(await pg.query("select country_admin_source('staff',false,'project_draft',$1,false) result",[d.id])).rows[0].result;
   const r=await f.api.POST(f.request({action:'decide',kind:'project_draft',id:d.id,revision:source.item.revision,decision,reason:'Explicit synthetic check',payload:{confirmed:true,fields:{title:'Complete title',type:'Spielfilm'}}}));
   assert.equal(r.status,200);assert.deepEqual(await r.json(),{data:{saved:true}});
  }
 }finally{await pg.close();}
});

import * as phases from "./project-phase.ts";
import * as phaseLabels from "./project-phase-labels.ts";
import * as series from './project-series.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createClient} from '@supabase/supabase-js';
import {NextResponse} from 'next/server.js';
import * as policy from './admin-policy.ts';
import * as origin from './request-origin.ts';
const require=createRequire(import.meta.url);
const intl={'@/lib/project-duplicates-server':{findProjectDuplicates:async()=>[]},'next-intl/server':{getTranslations:async()=>key=>key}};
const cache={'next/cache':{revalidatePath(){},revalidateTag(){}}};
const id='10000000-0000-4000-8000-000000000001';
function load(file,mocks){mocks={'./project-phase':phases,'./project-phase-labels':phaseLabels,'@/lib/project-phase-labels':phaseLabels,...mocks};const m={exports:{}};const js=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;new Function('require','module','exports','process',js)(name=>Object.hasOwn(mocks,name)?mocks[name]:name==='@/lib/project-series'?series:name==='@/lib/project-search-server'?{searchGroupedProjects(){assert.fail('Private mine route must not search the public catalogue')}}:name==='@/lib/project-series-server'?{withProjectSeries(){assert.fail('PATCH must not load public filmography')}}:require(name),m,m.exports,{env:{NODE_ENV:'production',ADMIN_USER_IDS:'admin'}});return m.exports;}
function mockDb(handler){const calls=[];return {calls,db:createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async(input,init)=>{const url=new URL(input);const call={url,table:url.pathname.split('/').at(-1),method:init.method,body:init.body?JSON.parse(init.body):null};calls.push(call);return Response.json(await handler(call));}}})};}
const body={credit_id:id,project_id:id,role:'Gaffer',own_name:'Martin Maier',project_revision:'2026-11-29T12:00:00.000Z',response:'accepted'};
const request=(value=body,headers={})=>new Request('https://www.cinegenius.co/api/project-credit-suggestions',{method:'POST',headers:{origin:'https://www.cinegenius.co','content-type':'application/json',...headers},body:JSON.stringify(value)});
function consentFixture({account='martin',limited=false,dbError=null}={}){const calls=[];const api=load('app/api/project-credit-suggestions/route.ts',{...intl,...cache,'@/lib/auth':{isAdminSession:async()=>false,requireAuth:async()=>account?{userId:account}:NextResponse.json({}, {status:401})},'@/lib/db':{db:{rpc:async(name,args)=>{calls.push({name,args});return {data:name==='project_credit_suggestions'?[]:id,error:dbError};}}},'@/lib/rateLimit':{rateLimit:async()=>({allowed:!limited})},'@/lib/request-origin':origin});return {api,calls};}

test('suggestions require authentication, derive only the current actor, and are never publicly cacheable',async()=>{
 for(const account of [null,'martin']){const f=consentFixture({account});const res=await f.api.GET(new Request('https://www.cinegenius.co/api/project-credit-suggestions?name=someone-else&user_id=forged'));assert.equal(res.status,account?200:401);assert.match(res.headers.get('cache-control'),/private, no-store/);assert.deepEqual(f.calls,account?[{name:'project_credit_suggestions',args:{p_actor:'martin'}}]:[]);}
});
test('consent accepts only explicit responses and a trusted origin, never a supplied actor',async()=>{
 const f=consentFixture();assert.equal((await f.api.POST(request({...body,user_id:'forged',p_actor:'forged'}))).status,200);assert.equal(f.calls[0].args.p_actor,'martin');
 for(const [value,headers,expected] of [[{...body,response:'later'},{},400],[{...body,credit_id:'no'},{},400],[{...body,project_revision:'no'},{},400],[body,{origin:'https://evil.invalid'},403],[null,{},400]]){
 const g=consentFixture();assert.equal((await g.api.POST(request(value,headers))).status,expected);assert.equal(g.calls.length,0);}
});
test('rate limits and changed-credit errors do not become successful confirmations',async()=>{
 const limited=consentFixture({limited:true});assert.equal((await limited.api.POST(request())).status,429);assert.equal(limited.calls.length,0);
 const changed=consentFixture({dbError:{code:'PT409'}});assert.equal((await changed.api.POST(request())).status,409);
});
test('legacy bulk claim is closed and old public person page never fetches a name or emits metadata',async()=>{
 const closed=load('app/api/unclaimed-profiles/[slug]/claim/route.ts',intl);assert.equal((await closed.POST()).status,404);
 const page=load('app/person/[slug]/page.tsx',{'next/navigation':{notFound(){throw Error('404')}}});assert.throws(()=>page.default(),/404/);assert.deepEqual(page.metadata.robots,{index:false,follow:false});
});
test('external-entry search and detail constrain private records to the signed-in creator',async()=>{
 for(const file of ['app/api/unclaimed-profiles/route.ts','app/api/unclaimed-profiles/[slug]/route.ts']){
 const f=mockDb(()=>[]);const api=load(file,{...intl,'@/lib/db':f,'@/lib/auth':{isAdminSession:async()=>false,requireAuth:async()=>({userId:'owner'})},'@/lib/rateLimit':{},'@/lib/project-media-rights':{publicProjectCredits:x=>x}});
 const response=await api.GET(new Request('https://www.cinegenius.co/api/unclaimed-profiles?q=Martin'),{params:Promise.resolve({slug:'private-entry'})});assert.ok([200,404].includes(response.status));assert.equal(f.calls[0].url.searchParams.get('created_by'),'eq.owner');assert.equal(f.calls[0].url.searchParams.get('claimed_by'),'is.null');
 const denied=load(file,{...intl,'@/lib/db':{db:{from(){assert.fail('no DB before auth')}}},'@/lib/auth':{isAdminSession:async()=>false,requireAuth:async()=>NextResponse.json({}, {status:401})},'@/lib/rateLimit':{},'@/lib/project-media-rights':{}});
 assert.equal((await denied.GET(new Request('https://www.cinegenius.co/?q=Martin'),{params:Promise.resolve({slug:'name'})})).status,401);
 }
});
test('new private names use opaque IDs and never search another creator’s names or slug collisions',async()=>{
 const f=mockDb(call=>call.method==='GET'?[]:{id,...call.body});const api=load('app/api/unclaimed-profiles/route.ts',{...intl,'@/lib/db':f,'@/lib/auth':{isAdminSession:async()=>false,requireAuth:async()=>({userId:'tobi'})},'@/lib/rateLimit':{rateLimit:async()=>({allowed:true})}});
 const r=await api.POST({json:async()=>({name:'李 明',primary_role:'Gaffer',created_by:'forged'})});assert.equal(r.status,201);assert.equal(f.calls.length,2);assert.equal(f.calls[0].url.searchParams.get('created_by'),'eq.tobi');assert.equal(f.calls[1].body.created_by,'tobi');assert.match(f.calls[1].body.slug,/^project-credit-/);assert.doesNotMatch(f.calls[1].body.slug,/李/);
});
test('public project API omits external and hidden identities, their roles and their rows',async()=>{
 const f=mockDb(call=>call.table==='project_credits'?[{id:'external',user_id:null,role:'External secret role'},{id:'hidden',user_id:'private-user',role:'Private secret role'},{id:'visible',user_id:'public-user',role:'Gaffer'}]:[{user_id:'public-user',display_name:'Visible Name',avatar_url:null,role:'Gaffer'}]);
 const api=load('app/api/projects/[id]/route.ts',{...intl,...cache,'@clerk/nextjs/server':{auth:async()=>({userId:null})},'@/lib/linked-profile-access':{visibleLinkedProfileIds:async()=>new Set(['public-user'])},'@/lib/db':f,'@/lib/guards':{},'@/lib/admin-audit':{},'@/lib/project-drafts-server':{},'@/lib/project-records-server':{getProjectRecord:async()=>({kind:'found',project:{id,title:'Film'}})},'@/lib/project-record':{toPublicProjectRecord:x=>x}});
 const response=await api.GET(null,{params:Promise.resolve({id})});const result=await response.json();assert.equal(result.credits.length,1);assert.doesNotMatch(JSON.stringify(result),/secret role|private-user|external|hidden/);assert.equal(f.calls[1].url.searchParams.get('user_id'),'in.(public-user)');assert.match(response.headers.get('cache-control'),/no-store/);
});
test('project directory counts only public participants, with no unnamed external rows',async()=>{
 const f=mockDb(call=>call.table==='projects'?[{id,title:'Film',metadata:{},created_by:'creator'}]:call.table==='profiles'?[{user_id:'visible',display_name:'Public Name'}]:[{project_id:id,user_id:null},{project_id:id,user_id:'hidden'},{project_id:id,user_id:'visible'}]);
 const api=load('lib/projects-browse-server.ts',{'@/lib/db':f,'@/lib/linked-profile-access':{visibleLinkedProfileIds:async()=>new Set(['visible'])},'@/lib/places/core':{countryCode:()=>null},'@/lib/project-record':{projectRecordWithDetails:x=>x},'@/lib/project-media-rights':{publicProjectMedia:x=>x}});
 assert.equal((await api.getBrowseProjects())[0].crew_count,1);
});
test('deletion queues only the current member and the cleanup inventory targets personal project data',async()=>{
 const queued=[];
 const api=load('app/api/account/route.ts',{
   '@/lib/auth':{requireAuth:async()=>({userId:'creator'})},
   '@/lib/account-erasure-server':{requestErasure:async(...args)=>{queued.push(args);return {state:'pending'}}},
   '@/lib/account-erasure':{ERASURE_HEADERS:{'Cache-Control':'no-store'}}
 });
 const remove=account=>api.DELETE(new Request('https://www.cinegenius.co/api/account',{method:'DELETE',headers:{'X-Account-Id':account}}));
 assert.equal((await remove('other')).status,403);
 assert.deepEqual(queued,[]);
 const result=await remove('creator');
 assert.equal(result.status,202);
 assert.equal((await result.json()).request.state,'pending');
 assert.deepEqual(queued,[['creator','member',undefined]]);
 const sql=['20261125165142_account_erasure_requests','20261130203354_account_erasure_shots_bridge']
   .map(name=>readFileSync(new URL('../supabase/migrations/'+name+'.sql',import.meta.url),'utf8')).join('\n');
 for(const table of ['project_credits','project_credit_responses','project_drafts'])assert.ok(sql.includes("'public','"+table+"','user_id'"));
 for(const table of ['projects','project_festivals','unclaimed_profiles'])assert.ok(!sql.includes("'public','"+table+"','user_id'"));
});
test('creators are denied all published-project edit/delete and festival mutations before writes',async()=>{
 for(const file of ['app/api/projects/[id]/route.ts','app/api/project-festivals/route.ts','app/api/project-festivals/[id]/route.ts']){
 const mocks={...intl,...cache,'@/lib/db':{db:{from(){assert.fail('must reject before data')}}},'@/lib/auth':{requireAdmin:async()=>NextResponse.json({}, {status:403})},'@/lib/guards':{requireAdmin:async()=>NextResponse.json({}, {status:403})},'@/lib/admin-audit':{},'@/lib/project-drafts-server':{},'@/lib/project-records-server':{},'@/lib/project-record':{},'@/lib/linked-profile-access':{},'@clerk/nextjs/server':{}};
 const api=load(file,mocks);for(const method of ['PATCH','POST','DELETE'])if(api[method])assert.equal((await api[method]({json:async()=>({title:'Forged',user_id:'admin'})},{params:Promise.resolve({id})})).status,403);
 }
});
test('legacy edit drafts are denied at both save and publish even for their original author',async()=>{
 const f=mockDb(()=>[{id,user_id:'creator',source_project_id:id,updated_at:body.project_revision,draft_data:{title:'Changed'}}]);
 const mocks={...intl,...cache,'@/lib/db':f,'@/lib/auth':{isAdminSession:async()=>false,requireAuth:async()=>({userId:'creator'})},'@/lib/admin-policy':policy,'@/lib/admin-audit':{},'@/lib/project-drafts':{},'@/lib/project-media-rights':{},'@/lib/places/catalog':{}};
 const edit=load('app/api/project-drafts/[id]/route.ts',mocks),publish=load('app/api/project-drafts/[id]/publish/route.ts',mocks);
 assert.equal((await edit.PATCH({json:async()=>({draftData:{title:'Changed'},expectedUpdatedAt:body.project_revision})},{params:Promise.resolve({id})})).status,403);
 assert.equal((await publish.POST({json:async()=>({})},{params:Promise.resolve({id})})).status,403);assert.ok(f.calls.every(c=>c.method==='GET'));
});

test('confirmed participation appears in My Projects even when somebody else created the project',async()=>{
 const f=mockDb(call=>call.table==='projects'?[{id:'created',title:'Created here',created_by:'martin'}]:[{projects:{id:'other',title:'Worked here',created_by:'tobi'}},{projects:{id:'created',title:'Created here',created_by:'martin'}}]);
 const api=load('app/api/projects/route.ts',{...intl,'@/lib/db':f,'@/lib/auth':{isAdminSession:async()=>false,requireAuth:async()=>({userId:'martin'})},'@/lib/project-drafts-server':{},'@/lib/project-media-rights':{publicProjectMedia:x=>x}});
 const res=await api.GET(new Request('https://www.cinegenius.co/api/projects?mine=true&user_id=forged'));const data=await res.json();assert.deepEqual(data.projects.map(x=>x.id),['created','other']);assert.equal(f.calls.find(c=>c.table==='project_credits').url.searchParams.get('user_id'),'eq.martin');assert.match(res.headers.get('cache-control'),/no-store/);
});

test('old edit drafts remain privately readable with editing disabled, and deleting the draft never deletes its project',async()=>{
 const f=mockDb(call=>call.method==='GET'?[{id,user_id:'creator',source_project_id:id,draft_data:{title:'Private saved work'}}]:[{id}]);
 const api=load('app/api/project-drafts/[id]/route.ts',{...intl,'@/lib/db':f,'@/lib/auth':{isAdminSession:async()=>false,requireAuth:async()=>({userId:'creator'})},'@/lib/admin-policy':policy,'@/lib/project-drafts':{}});
 const read=await api.GET(null,{params:Promise.resolve({id})});assert.equal(read.status,200);assert.equal((await read.json()).draft.can_edit,false);
 assert.equal((await api.DELETE(null,{params:Promise.resolve({id})})).status,200);assert.ok(f.calls.every(c=>c.table==='project_drafts'&&c.url.searchParams.get('user_id')==='eq.creator'));
});

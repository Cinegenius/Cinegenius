import * as phases from "./project-phase-labels.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createClient} from '@supabase/supabase-js';
import {NextResponse} from 'next/server.js';
const require=createRequire(import.meta.url);
const id='10000000-0000-4000-8000-000000000001',version='2026-11-13T12:00:00.000Z';
function load(path,mocks){const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};new Function('require','module','exports',code)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),m,m.exports);return m.exports;}
const policy=load('./admin-policy.ts',{});
const series=load('./project-series.ts',{});
const review=load('./project-review.ts',{'./project-phase-labels':phases,'@/lib/project-series':series});
const duplicateRules=load('./project-duplicates.ts',{'@/lib/project-series':series});
const intl={'@/lib/project-phase-labels':phases,'@/lib/project-duplicates':duplicateRules,'@/lib/project-duplicates-server':{findProjectDuplicates:async()=>[]},'@/lib/project-series':series,'next-intl/server':{getTranslations:async()=>key=>key}};
const cache={'next/cache':{revalidatePath(){},revalidateTag(){}}};


function fixture({admin=true,origin=true,state='pending',revision=version,rpcError=null,duplicateMatches=[],duplicateFailure=false,rpcMessage=''}={}) {
 const calls=[],audits=[];
 const row={id,user_id:'submitter',source_project_id:null,published_project_id:null,updated_at:revision,review_status:state,draft_data:{title:'Title',type:'Serie',year:2026,myRole:'Gaffer',images:[]}};
 const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async(input,init)=>{const url=new URL(input),body=init.body?JSON.parse(init.body):null;calls.push({url,method:init.method,body});if(url.pathname.includes('/rpc/'))return rpcError?Response.json({code:rpcError,message:rpcMessage},{status:400}):Response.json(url.pathname.includes('publish')?id:{...row,...body?.p_patch});return Response.json([row]);}}});
 const api=load('../app/api/admin/project-reviews/[id]/route.ts',{...intl,...cache,'@/lib/project-duplicates-server':{findProjectDuplicates:async()=>{if(duplicateFailure)throw Error('unavailable');return duplicateMatches}},'@/lib/db':{db},'@/lib/guards':{requireAdmin:async()=>admin?{userId:'real-admin'}:NextResponse.json({}, {status:403})},'@/lib/admin-audit':{validateAdminReason:policy.validateAdminReason,startAdminAudit:async a=>{audits.push(a);return{id:'audit'}},finishAdminAudit:async()=>true},'@/lib/request-origin':{trustedMutationOrigin:()=>origin},'@/lib/project-review':review,'@/lib/project-drafts':{projectDraftMetadata:d=>({title:d.title})},'@/lib/places/catalog':{placeWriteFields:()=>({})},'@/lib/project-record':{isProjectId:()=>true}});
 return {api,calls,audits,row,db};
}
const request=(action='approve',extra={})=>({url:'https://www.cinegenius.co/api/admin/project-reviews/'+id,headers:new Headers({origin:'https://www.cinegenius.co'}),json:async()=>({action,expectedUpdatedAt:version,reason:'Checked production title',...extra})});
const context={params:Promise.resolve({id})};
test('only administrators can inspect or mutate the review queue',async()=>{
 const f=fixture({admin:false});assert.equal((await f.api.POST(request(),context)).status,403);assert.equal(f.calls.length,0);assert.equal(f.audits.length,0);
 const queue=load('../app/api/admin/project-reviews/route.ts',{...intl,'@/lib/db':{db:{from(){assert.fail('No reads')}}},'@/lib/guards':{requireAdmin:async()=>NextResponse.json({}, {status:403})},'@/lib/request-origin':{trustedMutationOrigin:()=>true},'@/lib/project-review':review});assert.equal((await queue.GET({})).status,403);
});
test('review requires reason and exact current revision; changes requested cannot be silently approved',async()=>{
 for(const mode of [{revision:'changed'}, {state:'changes_requested'}]){const f=fixture(mode);assert.equal((await f.api.POST(request(),context)).status,409);assert.equal(f.audits.length,0);assert.ok(f.calls.every(c=>c.method==='GET'));}
 const f=fixture();assert.equal((await f.api.POST(request('approve',{reason:''}),context)).status,400);assert.equal(f.calls.length,0);
});
test('approval uses the authenticated admin and exact draft data, never forged actor or unsaved form fields',async()=>{
 const f=fixture();assert.equal((await f.api.POST(request('approve',{actor:'forged',draftData:{title:'Forged'}}),context)).status,200);
 assert.equal(f.audits[0].actorUserId,'real-admin');assert.equal(f.audits[0].action,'projects.approve');
 const write=f.calls.find(c=>c.method==='POST');assert.equal(write.body.p_actor,'real-admin');assert.equal(write.body.p_fields.title,'Title');assert.equal(write.body.p_expected_updated_at,version);
});
test('admin edits cannot change the submitter, participation, crew consent or media rights',async()=>{
 const patch={title:'Complete title',alt_title:'Working title',type:'Serie',year:'2025',director:'Director',description:'Full description',production_company:'Studio',myRole:'Forged',crew_entries:[],mediaRights:{confirmed:true},user_id:'forged'};
 const f=fixture();assert.equal((await f.api.POST(request('edit',{draftData:patch}),context)).status,200);
 const write=f.calls.find(c=>c.method==='POST');assert.deepEqual(Object.keys(write.body.p_patch).sort(),['title','alt_title','type','year','director','description','production_company','series_parent_id','season_number','episode_title'].sort());assert.equal(write.body.p_patch.year,2025);
 for(const bad of [{...patch,year:'no year'},{...patch,title:''},{...patch,type:''}]){const g=fixture();assert.equal((await g.api.POST(request('edit',{draftData:bad}),context)).status,400);assert.equal(g.audits.length,0);}
});
test('racing review never returns a false successful approval',async()=>{
 const f=fixture({rpcError:'PT409'});assert.equal((await f.api.POST(request(),context)).status,409);
});
test('owner updates and deletions cannot alter a pending or deleted submission',async()=>{
 for(const state of ['pending','deleted']){const f=fixture({state});const api=load('../app/api/project-drafts/[id]/route.ts',{...intl,'@/lib/db':{db:f.db},'@/lib/auth':{requireAuth:async()=>({userId:'submitter'})},'@/lib/admin-policy':policy,'@/lib/project-drafts':{sanitizeProjectDraftData:x=>x}});
 assert.equal((await api.PATCH({json:async()=>({expectedUpdatedAt:version,draftData:{title:'Overwrite'}})},context)).status,409);assert.ok(f.calls.every(c=>c.method==='GET'));
 await api.DELETE({},context);const deletion=f.calls.find(c=>c.method==='DELETE');assert.match(deletion.url.searchParams.get('review_status'),/draft,changes_requested/);assert.equal(deletion.url.searchParams.get('user_id'),'eq.submitter');}
});

test('review rejects an untrusted origin before reading private submissions',async()=>{const f=fixture({origin:false});assert.equal((await f.api.POST(request(),context)).status,403);assert.equal(f.calls.length,0);});

test('withdrawal is owner-scoped, requires the pending revision, and handles races without reopening a draft',async()=>{
 const calls=[];
 let result=[];
 const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async(input,init)=>{calls.push({url:new URL(input),method:init.method,body:JSON.parse(init.body)});return Response.json(result);}}});
 const api=load('../app/api/project-drafts/[id]/withdraw/route.ts',{...intl,'@/lib/db':{db},'@/lib/auth':{requireAuth:async()=>({userId:'real-owner'})},'@/lib/request-origin':{trustedMutationOrigin:()=>true},'@/lib/project-review':review});
 assert.equal((await api.POST(request('withdraw'),context)).status,409);
 const write=calls[0];assert.equal(write.method,'PATCH');
 assert.equal(write.url.searchParams.get('user_id'),'eq.real-owner');assert.equal(write.url.searchParams.get('updated_at'),'eq.'+version);
 assert.equal(write.url.searchParams.get('review_status'),'eq.pending');assert.equal(write.url.searchParams.get('published_project_id'),'is.null');assert.equal(write.url.searchParams.get('source_project_id'),'is.null');
 assert.deepEqual(Object.keys(write.body).sort(),['review_status','review_media_rights','submitted_at','updated_at'].sort());assert.equal(write.body.review_status,'draft');assert.equal(write.body.review_media_rights,null);
 result=[{id,review_status:'draft'}];const response=await api.POST(request('withdraw'),context);assert.equal(response.status,200);assert.equal((await response.json()).draft.can_edit,true);
});

test('an exact duplicate or unavailable lookup cannot be approved, and no audit or publication starts',async()=>{for(const mode of [{duplicateMatches:[{id:'existing',title:'Title',type:'Serie',year:2023}]},{duplicateFailure:true}]){const f=fixture(mode),result=await f.api.POST(request(),context);assert.equal(result.status,mode.duplicateFailure?503:409);assert.equal(f.audits.length,0);assert.ok(f.calls.every(c=>c.method==='GET'));if(!mode.duplicateFailure)assert.equal((await result.json()).code,'project_duplicate')}});
test('database duplicate errors during a racing approval remain explicit conflicts',async()=>{for(const error of [{rpcError:'PT409',rpcMessage:'project_duplicate'},{rpcError:'23505',rpcMessage:'violates unique constraint "projects_creation_identity_unique"'}]){const f=fixture(error),result=await f.api.POST(request(),context);assert.equal(result.status,409);assert.equal((await result.json()).code,'project_duplicate')}});
test('review accepts actual production phases but rejects the planning filter group before any audit/write',async()=>{
 const patch={title:'Planned',alt_title:'',type:'Kurzfilm',year:'',director:'',description:'',production_company:''};
 const f=fixture();assert.equal((await f.api.POST(request('edit',{draftData:{...patch,status:'finanzierung'}}),context)).status,200);assert.equal(f.calls.find(c=>c.method==='POST').body.p_patch.status,'finanzierung');
 const g=fixture();assert.equal((await g.api.POST(request('edit',{draftData:{...patch,status:'planung'}}),context)).status,400);assert.equal(g.audits.length,0);
});

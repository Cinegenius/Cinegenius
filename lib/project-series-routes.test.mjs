import * as phases from "./project-phase.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server.js';
import * as series from './project-series.ts';
import * as duplicates from './project-duplicates.ts';
import * as media from './project-media-rights.ts';
import * as policy from './admin-policy.ts';
import * as record from './project-record.ts';
const require=createRequire(import.meta.url);
const id='10000000-0000-4000-8000-000000000001',parent='10000000-0000-4000-8000-000000000002',revision='2026-11-29T12:00:00Z';
function load(file,mocks){const m={exports:{}};const js=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',js)(name=>name==='./project-phase'?phases:Object.hasOwn(mocks,name)?mocks[name]:require(name),m,m.exports);return m.exports;}
const intl={'next-intl/server':{getTranslations:async()=>key=>key}};
const request=(extra={})=>({url:'https://www.cinegenius.co/api/admin/project-series/'+id,headers:new Headers({origin:'https://www.cinegenius.co'}),json:async()=>({reason:'Checked exact production',expectedUpdatedAt:revision,parentRevision:revision,series_parent_id:parent,episode_title:'A named film',...extra})});
function fixture({admin=true,origin=true,error=null}={}){
 const writes=[],audits=[],invalidations=[];
 const api=load('app/api/admin/project-series/[id]/route.ts',{...intl,'next/cache':{revalidatePath:(...args)=>invalidations.push(args),revalidateTag:(...args)=>invalidations.push(args)},'@/lib/db':{db:{rpc:async(name,args)=>{writes.push({name,args});return {data:null,error};}}},'@/lib/guards':{requireAdmin:async()=>admin?{userId:'actual-admin'}:NextResponse.json({}, {status:403})},'@/lib/project-series':series,'@/lib/project-duplicates':duplicates,'@/lib/project-record':record,'@/lib/request-origin':{trustedMutationOrigin:()=>origin},'@/lib/admin-audit':{validateAdminReason:policy.validateAdminReason,startAdminAudit:async input=>{audits.push(input);return {id:'audit'}},finishAdminAudit:async()=>{}}});
 return {api,writes,audits,invalidations};
}
test('series mutations require admin, trusted origin, valid relationship and exact source/parent revisions',async()=>{
 for(const config of [{admin:false},{origin:false}]){const f=fixture(config);assert.equal((await f.api.POST(request(),{params:Promise.resolve({id})})).status,403);assert.equal(f.writes.length+f.audits.length,0);}
 for(const patch of [{reason:''},{expectedUpdatedAt:null},{parentRevision:null},{season_number:0},{episode_number:0},{episode_number:1.5},{episode_number:10000},{episode_number:true},{episode_title:'x'.repeat(301)},{series_parent_id:'forged'}]){const f=fixture();assert.equal((await f.api.POST(request(patch),{params:Promise.resolve({id})})).status,400);assert.equal(f.writes.length+f.audits.length,0);}
});
test('admin actor comes from session; unnamed season is null, ungroup is explicit and shared views invalidate',async()=>{
 const f=fixture();assert.equal((await f.api.POST(request({actor:'forged',season_number:'2',episode_number:'5',episode_title:'The Witness'}),{params:Promise.resolve({id})})).status,200);
 assert.equal(f.writes[0].args.p_actor,'actual-admin');assert.equal(f.writes[0].name,'admin_group_project_series_v2');assert.equal(f.writes[0].args.p_season,2);assert.equal(f.writes[0].args.p_episode_number,5);assert.equal(f.writes[0].args.p_episode,'The Witness');assert.equal(f.writes[0].args.p_parent,parent);assert.equal(f.audits[0].action,'projects.series');assert.ok(f.invalidations.some(args=>args[0]==='/profile/[slug]'));
 const ungroup=fixture();await ungroup.api.POST(request({series_parent_id:null}),{params:Promise.resolve({id})});assert.equal(ungroup.writes[0].args.p_parent,null);assert.equal(ungroup.writes[0].args.p_parent_revision,null);assert.equal(ungroup.writes[0].args.p_episode_number,undefined);assert.equal(ungroup.writes[0].name,'admin_group_project_series');
});
test('a changed series returns conflict, not success or hidden automatic retry',async()=>{
 const f=fixture({error:{code:'PT409'}});assert.equal((await f.api.POST(request(),{params:Promise.resolve({id})})).status,409);assert.equal(f.writes.length,1);assert.equal(f.invalidations.length,0);
});
test('search pages past hundreds of matching parts and applies limit to distinct series; root keeps its own media permissions',async()=>{
 const roots=[{id:'root',title:'Canonical series',year:2020,type:'Serie',created_by:'owner',poster_url:'https://fixture.invalid/allowed',metadata:{private_note:'SECRET',media_rights:{version:1,confirmed_by:'owner',confirmed_at:revision,basis:'own',holder:'Owner',urls:['https://fixture.invalid/allowed']}}},{id:'other',title:'Other series',year:2025,type:'Serie'}];
 const parts=Array.from({length:250},(_,i)=>({id:'part'+i,title:'Matching episode',year:2026,type:'Serie',series_parent_id:'root',metadata:{private_note:'SECRET'},poster_url:'https://fixture.invalid/not-approved'}));
 const calls=[];const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async input=>{const url=new URL(input);calls.push(url);if(url.searchParams.has('id'))return Response.json(roots);if(url.searchParams.has('series_parent_id'))return Response.json(Number(url.searchParams.get('offset')||0)===0?parts:[]);return Response.json(Number(url.searchParams.get('offset')||0)===0?parts:[roots[1]]);}}});
 const search=load('lib/project-search-server.ts',{'@/lib/db':{db},'@/lib/project-media-rights':media,'@/lib/project-series':series});
 const result=await search.searchGroupedProjects('Matching episode',2);assert.equal(result.length,2);assert.equal(result[0].id,'root');assert.equal(result[0].poster_url,'https://fixture.invalid/allowed');assert.equal(result[0].series_years,'2020, 2026');assert.doesNotMatch(JSON.stringify(result),/SECRET|created_by|not-approved/);assert.ok(calls.some(url=>url.searchParams.get('offset')==='250'&&url.searchParams.has('or')));
});
test('series crew total deduplicates people across parts and excludes private, nameless and unclaimed people',async()=>{
 const projects=[{id:'root',title:'Series',year:2023,type:'Serie'}, {id:'child',title:'Series',year:2026,type:'Serie',series_parent_id:'root'}];
 const credits=[{project_id:'root',user_id:'visible'},{project_id:'child',user_id:'visible'},{project_id:'child',user_id:'private'},{project_id:'child',user_id:'nameless'},{project_id:'child',user_id:null}];
 const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async input=>{const url=new URL(input);return Response.json(url.pathname.endsWith('/projects')?projects:url.pathname.endsWith('/project_credits')?credits:[{user_id:'visible',display_name:'Visible Person'},{user_id:'nameless',display_name:''}]);}}});
 const browse=load('lib/projects-browse-server.ts',{'@/lib/db':{db},'@/lib/linked-profile-access':{visibleLinkedProfileIds:async()=>new Set(['visible','nameless'])},'@/lib/places/core':{countryCode:()=>null},'@/lib/project-record':record,'@/lib/project-media-rights':media});
 const result=await browse.getBrowseProjects();assert.ok(result.every(p=>p.crew_count===1&&p.series_crew_count===1));assert.doesNotMatch(JSON.stringify(result),/private|nameless|Visible Person|user_id/);
});

test('filmography only enriches existing authorized credits; optional grouping failure preserves originals',async()=>{
 const own=[{id:'own-credit',project_id:'child',role:'Gaffer',projects:{id:'child',title:'Named film',year:2026,type:'Serie',series_parent_id:parent}}];
 for(const failed of [false,true]){
  const calls=[];const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async input=>{calls.push(new URL(input));return failed?Response.json({code:'database_unavailable'},{status:503}):Response.json([{id:parent,title:'Series',type:'Serie',year:2020}]);}}});
  const api=load('lib/project-series-server.ts',{'@/lib/db':{db},'@/lib/project-series':series});
  const result=await api.withProjectSeries(own);assert.equal(result.length,1);assert.equal(result[0].projects.year,2026);assert.equal(result[0].role,'Gaffer');assert.equal(result[0].series?.title??null,failed?null:'Series');assert.ok(calls.every(url=>url.pathname.endsWith('/projects')&&url.searchParams.get('id').includes(parent)));
 }
});

test('a concurrent series move or root deletion does not leave the detail panel with a missing current production',async()=>{
 const child={id,title:'Part',year:2026,type:'Serie',series_parent_id:parent};
 const root={id:parent,title:'Series',year:2023,type:'Serie'};
 for(const entries of [[root,child],[root],[{...child,series_parent_id:null}]]){
  const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async()=>Response.json(entries)}});
  const api=load('lib/project-series-server.ts',{'@/lib/db':{db},'@/lib/project-series':series});
  const result=await api.getProjectSeries(child);
  if(entries.length===2){assert.equal(result.root.id,parent);assert.ok(result.entries.some(entry=>entry.id===id));}
  else assert.equal(result,null);
 }
});

test('episode duplicates are actionable conflicts and explicit clearing uses the new endpoint',async()=>{
 const duplicate=fixture({error:{code:'PT409',message:'project_duplicate'}});
 const conflict=await duplicate.api.POST(request({episode_number:5}),{params:Promise.resolve({id})});
 assert.equal(conflict.status,409);assert.equal((await conflict.json()).error,'ProjectDuplicate.notice');assert.equal(duplicate.invalidations.length,0);
 const clear=fixture();await clear.api.POST(request({episode_number:null}),{params:Promise.resolve({id})});
 assert.equal(clear.writes[0].name,'admin_group_project_series_v2');assert.equal(clear.writes[0].args.p_episode_number,null);
});

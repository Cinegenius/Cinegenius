import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createClient} from '@supabase/supabase-js';
import {profileAccess} from './profile-privacy.ts';
import {projectResultLimit,PROJECT_RESULT_BATCH} from './project-result-window.ts';
const require=createRequire(import.meta.url);
function load(file,mocks){const m={exports:{}};const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',js)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),m,m.exports);return m.exports;}
const pid=n=>'project-'+String(n).padStart(5,'0');
function fixture({size=107,creditCount=2,users=12,fail=null,source='lib/projects-browse-server.ts'}={}){
 const projects=Array.from({length:size},(_,i)=>({id:pid(i),title:'Film '+i,metadata:{},series_parent_id:i===1?pid(0):null}));
 const credits=projects.flatMap((p,i)=>Array.from({length:creditCount},(_,j)=>({project_id:p.id,user_id:j===creditCount-1?null:'user-'+((i+j)%users)})));
 let hidden=new Set(['user-1']),active=0,maxActive=0;const calls=[];
 const ids=u=>u.searchParams.get('user_id')??u.searchParams.get('project_id');
 const matches=(u,id)=>!ids(u)||ids(u).slice(4,-1).split(',').includes(id);
 const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async(input)=>{
  const url=new URL(input),table=url.pathname.split('/').at(-1),start=performance.now();active++;maxActive=Math.max(maxActive,active);
  const call={table,ids:ids(url),start};calls.push(call);
  await new Promise(r=>setTimeout(r,4));active--;call.end=performance.now();
  if(table===fail)return Response.json({message:'unavailable',code:'XX000'},{status:500});
  let data=table==='projects'?projects:table==='project_credits'?credits.filter(c=>matches(url,c.project_id)):Array.from({length:users},(_,i)=>({user_id:'user-'+i,profile_visibility:hidden.has('user-'+i)?'private':'public',ghost_mode:false,display_name:i===2?' ':'Name '+i})).filter(p=>matches(url,p.user_id));
  const offset=Number(url.searchParams.get('offset')||0),limit=Number(url.searchParams.get('limit')||data.length);return Response.json(data.slice(offset,offset+limit));
 }}});
 const permissions=load('lib/linked-profile-access.ts',{'server-only':{},'@/lib/db':{db},'@/lib/profile-privacy':{profileAccess}});
 const api=load(source,{'./project-phase':load('lib/project-phase.ts',{}),'@/lib/db':{db},'@/lib/linked-profile-access':permissions,'@/lib/places/core':{countryCode:()=>null},'@/lib/project-record':{projectRecordWithDetails:x=>x},'@/lib/project-media-rights':{publicProjectMedia:x=>x}});
 return {api,calls,projects,credits,get maxActive(){return maxActive},hideAll(){hidden=new Set(Array.from({length:users},(_,i)=>'user-'+i));},reset(){calls.length=0;maxActive=0;},expected(){return projects.map(p=>new Set(credits.filter(c=>c.project_id===p.id&&c.user_id&&!hidden.has(c.user_id)&&c.user_id!=='user-2').map(c=>c.user_id)).size)}};
}

test('107 projects: same public projection with five reads instead of seven and bounded concurrency',async()=>{
 const f=fixture(),rows=await f.api.getBrowseProjects();
 assert.equal(rows.length,107);assert.deepEqual(rows.map(p=>p.crew_count),f.expected());assert.equal(f.calls.length,5);assert.equal(f.maxActive,2);
 assert.doesNotMatch(JSON.stringify(rows),/user-|Name |metadata/);
 assert.equal(rows[0].series_crew_count,1);assert.equal(rows[1].series_crew_count,1);
});
test('pagination exceeds 250 credits, repeated identities across batches are checked only once',async()=>{
 const f=fixture({size:307,creditCount:8,users:12}),rows=await f.api.getBrowseProjects();
 assert.equal(rows.length,307);assert.deepEqual(rows.map(p=>p.crew_count),f.expected());assert.equal(f.maxActive,3);
 assert.equal(f.calls.filter(c=>c.table==='user_settings').length,1);assert.equal(f.calls.filter(c=>c.table==='profiles').length,1);
 assert.equal(f.calls.filter(c=>c.table==='project_credits').length,13);
});
test('more than 100 unique people are checked in bounded batches with no truncated counts',async()=>{
 const f=fixture({size:307,creditCount:3,users:303}),rows=await f.api.getBrowseProjects();
 assert.deepEqual(rows.map(p=>p.crew_count),f.expected());assert.equal(f.maxActive,3);
 const checks=f.calls.filter(c=>c.table==='user_settings');assert.equal(checks.length,4);
 const requested=checks.flatMap(c=>c.ids.slice(4,-1).split(','));assert.equal(requested.length,new Set(requested).size);
 assert.ok(checks.every(c=>c.ids.slice(4,-1).split(',').length<=100));
});
test('permission changes are evaluated on each visit; no earlier count or identity is resurrected',async()=>{
 const f=fixture();assert.ok((await f.api.getBrowseProjects()).some(p=>p.crew_count>0));f.hideAll();f.reset();
 assert.ok((await f.api.getBrowseProjects()).every(p=>p.crew_count===0&&p.series_crew_count===0));
 assert.equal(f.calls.filter(c=>c.table==='user_settings').length,1);assert.equal(f.calls.filter(c=>c.table==='profiles').length,0);
});
test('empty directory performs no membership or identity reads',async()=>{const f=fixture({size:0});assert.deepEqual(await f.api.getBrowseProjects(),[]);assert.deepEqual(f.calls.map(c=>c.table),['projects']);});
for(const fail of ['projects','project_credits','profiles'])test(`${fail} failure does not produce a partially successful catalogue`,async()=>{const f=fixture({fail});await assert.rejects(f.api.getBrowseProjects(),/Unable to load/);assert.ok(f.maxActive<=3);});
test('permission lookup failure fails closed without fetching names',async()=>{const f=fixture({fail:'user_settings'});assert.ok((await f.api.getBrowseProjects()).every(p=>p.crew_count===0));assert.ok(!f.calls.some(c=>c.table==='profiles'));});
test('render window keeps Back extent, resets on changed filters and clamps removed records',()=>{
 assert.equal(PROJECT_RESULT_BATCH,24);assert.equal(projectResultLimit(null,'a',107),24);
 assert.equal(projectResultLimit({key:'a',count:72},'a',107),72);
 assert.equal(projectResultLimit({key:'a',count:72},'b',107),24);
 assert.equal(projectResultLimit({key:'a',count:72},'a',27),27);
 for(const count of [NaN,Infinity,-1,0,25.5])assert.equal(projectResultLimit({key:'a',count},'a',107),24);
});
if(process.env.CINEGENIUS_PERF_BASELINE&&process.env.CINEGENIUS_PERF_REPORT)test('record identical synthetic inputs before/after, network bytes independent of rendering limit',async()=>{
 const records=[];
 for(const creditCount of [2,8]){
  const pair=[];
  for(const [version,source] of [['before',process.env.CINEGENIUS_PERF_BASELINE],['after','lib/projects-browse-server.ts']]){
   const f=fixture({source,creditCount}),start=performance.now(),rows=await f.api.getBrowseProjects();
   pair.push(rows);records.push({version,projects:107,credits:107*creditCount,requests:f.calls.length,maxConcurrent:f.maxActive,fixtureDelayMs:4,elapsedMs:Math.round((performance.now()-start)*100)/100,projectionBytes:Buffer.byteLength(JSON.stringify(rows)),queries:f.calls.map(c=>c.table)});
  }
  assert.deepEqual(pair[0],pair[1]);
 }
 writeFileSync(process.env.CINEGENIUS_PERF_REPORT,JSON.stringify({synthetic:true,networkAndDatabaseWrites:false,records},null,2));
});

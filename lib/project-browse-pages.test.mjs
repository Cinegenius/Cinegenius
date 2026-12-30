import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
import {projectBrowseSelection,sortProjects} from './projects-browse.ts';
import * as categories from './project-category-filter.ts';
import * as contracts from './project-browse-page.ts';
import * as cursor from './project-browse-cursor.ts';
import {countryCode} from './places/core.ts';
import {publicProjectMedia} from './project-media-rights.ts';
import {projectRecordWithDetails} from './project-record.ts';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {createProjectBrowseMemory,retainProjectPage} from './project-browse-memory.ts';
const require=createRequire(import.meta.url);
const sql=readFileSync(new URL('../supabase/migrations/20261130190416_app_project_browse_pages.sql',import.meta.url),'utf8');
function load(file,mocks){const m={exports:{}};const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',js)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),m,m.exports);return m.exports;}
const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const query={locale:'de',category:null,query:'',country:'',type:'',year:'',director:'',sort:'year_desc',preferredCountry:''};
const scope=contracts.projectPageScope('fixture-user','fixture-session');
const secret='fixture-only-not-a-real-secret-value-32';
process.env.APP_PROJECT_BROWSE_ENABLED='true';process.env.PROJECT_BROWSE_CURSOR_SECRET=secret;
import {fixture} from './test-support/project-browse-fixture.mjs';

test('cold metadata then bounded 24/48 pages; fresh warm check loads no metadata/credits/identities',async()=>{
 const f=await fixture();try{
 const first=await f.read();assert.equal(first.total,106);assert.equal(first.items.length,24);assert.ok(first.items.every(p=>p.crew_count===1));
 const second=await f.read({},first.nextCursor,48);assert.equal(second.items.length,48);assert.equal(new Set([...first.items,...second.items].map(p=>p.id)).size,72);
 const count=f.calls.length;assert.deepEqual(await f.api.checkProjectPage(first.query,scope,first.ticket),{unchanged:true,revision:first.revision});
 assert.deepEqual(f.calls.slice(count).map(c=>[c.name,c.args.p_metadata]),[['project_browse_snapshot_v1',false]]);
 assert.equal(f.calls.filter(c=>c.args.p_metadata===true).length,1);
 assert.doesNotMatch(JSON.stringify(first),/author|private|Visible|license|metadata|created_by|user_id/);
 assert.ok(first.facets.years.some(y=>y.value==='1991'));assert.ok(first.facets.directors.some(d=>d.value==='Last director'));
 assert.equal((await f.read({query:'Late episode'})).items[0].id,id(1));
 assert.equal((await f.read({query:'Film 107'})).items[0].id,id(107));
 }finally{await f.close();}
});
test('all 17 locales, five sorts and geography retain the existing full-list semantics',async()=>{
 const f=await fixture();try{
 const raw=(await f.db.query('SELECT * FROM projects ORDER BY id')).rows.map(p=>({...p,alt_title:null,place_country_code:countryCode(projectRecordWithDetails(p).country),crew_count:1,series_crew_count:1}));
 for(const locale of SUPPORTED_LOCALES)for(const sort of ['recent','title_asc','year_asc','year_desc','crew_desc']){
  const dict=JSON.parse(readFileSync(new URL(`../messages/${locale}.json`,import.meta.url),'utf8'));
  const t=k=>k.split('.').reduce((a,x)=>a?.[x],dict)??k;
  const q={...query,locale,sort,preferredCountry:'IT'};
  const expected=sortProjects(projectBrowseSelection(raw,q,locale,t).projects,sort,locale).sort((a,b)=>Number(b.place_country_code==='IT')-Number(a.place_country_code==='IT'));
  let token=null,rows=[];do{const p=await f.api.readProjectPage(q,scope,t,token,48);rows.push(...p.items);token=p.nextCursor;}while(token);
  assert.deepEqual(rows.map(p=>p.id),expected.map(p=>p.id),locale+':'+sort);
 }
 }finally{await f.close();}
});
test('invalid director is canonicalized before cursor signing and continuation remains valid',async()=>{
 const f=await fixture();try{const p=await f.read({director:'obsolete'});assert.equal(p.query.director,'');const next=await f.read({director:''},p.nextCursor);assert.equal(next.items.length,24);assert.equal(next.queryKey,p.queryKey);}finally{await f.close();}
});
test('private/members/ghost/blank/duplicate people excluded, including over250 credits and whole-series uniqueness',async()=>{
 const f=await fixture();try{assert.ok(Number((await f.db.query('SELECT count(*) FROM project_credits')).rows[0].count)>250);const p=await f.read();assert.equal(p.items.find(p=>p.id===id(1)).crew_count,1);
 await f.db.query("UPDATE user_settings SET ghost_mode=true WHERE user_id='named'");const after=await f.read();assert.ok(after.items.every(p=>p.crew_count===0));assert.notEqual(after.revision,p.revision);
 }finally{await f.close();}
});
test('every relevant DELETE changes revision; settings-deletion intermediate state is never retained after subsequent profile/credit deletion',async()=>{
 const f=await fixture();try{
 const p=await f.read();await f.db.query("DELETE FROM user_settings WHERE user_id='private'");const intermediate=await f.read();assert.ok(intermediate.items.every(p=>p.crew_count===2));
 await f.db.query("DELETE FROM profiles WHERE user_id='private'");assert.equal((await f.api.checkProjectPage(intermediate.query,scope,intermediate.ticket)).unchanged,false);
 await assert.rejects(f.read({},intermediate.nextCursor),e=>e.code==='catalogue_changed');const final=await f.read();assert.ok(final.items.every(p=>p.crew_count===1));
 for(const statement of ["DELETE FROM project_credits WHERE user_id='named'","DELETE FROM projects WHERE id='"+id(107)+"'","DELETE FROM user_settings WHERE user_id='named'"]){const before=await f.rev();await f.db.exec(statement);assert.notEqual(await f.rev(),before);}
 assert.equal((await f.api.checkProjectPage(p.query,scope,p.ticket)).unchanged,false);
 }finally{await f.close();}
});
test('metadata edits, media withdrawal, series regrouping and new named profiles invalidate old pages; cursor cannot mix revisions',async()=>{
 const f=await fixture();try{for(const statement of ["UPDATE projects SET title='Edited' WHERE id='"+id(107)+"'","UPDATE projects SET metadata='{}',poster_url=NULL WHERE id='"+id(1)+"'","UPDATE projects SET series_parent_id=NULL WHERE id='"+id(2)+"'","UPDATE profiles SET display_name='New' WHERE user_id='empty'"]){const p=await f.read();await f.db.exec(statement);await assert.rejects(f.read({},p.nextCursor),e=>e.code==='catalogue_changed');assert.equal((await f.api.checkProjectPage(p.query,scope,p.ticket)).unchanged,false);}}
 finally{await f.close();}
});
test('SQL name policy exactly follows JS trim for v, VT, NBSP, BOM and mixed edges',async()=>{
 const f=await fixture();try{for(const name of ['v','\v','\u00A0','\uFEFF',' \v\u00A0v\uFEFF ']){
  const decoded=name;await f.db.query("UPDATE profiles SET display_name=$1 WHERE user_id='named'",[decoded]);
  assert.ok((await f.read()).items.every(p=>p.crew_count===(decoded.trim()?1:0)),name);
 }}finally{await f.close();}
});

test('rollback preserves revision and data; STABLE RPC sees one query snapshot even with an interleaved statement-side update',async()=>{
 const f=await fixture();try{const before=await f.rev();await f.db.exec("BEGIN;DELETE FROM profiles WHERE user_id='named';ROLLBACK");assert.equal(await f.rev(),before);
 await f.db.exec("CREATE FUNCTION fixture_mutate() RETURNS int VOLATILE LANGUAGE plpgsql AS $$ BEGIN DELETE FROM profiles WHERE user_id='named';RETURN 1;END $$");
 const result=(await f.db.query('WITH change AS MATERIALIZED (SELECT fixture_mutate()) SELECT project_browse_snapshot_v1(false) value FROM change')).rows[0].value;
 assert.equal(result.revision,before);assert.notEqual(await f.rev(),before);
 }finally{await f.close();}
});
test('snapshot and page are server-only, RLS enabled; invalid page size rejected',async()=>{
 const f=await fixture();try{assert.equal((await f.db.query("SELECT relrowsecurity FROM pg_class WHERE relname='project_browse_revision'")).rows[0].relrowsecurity,true);
 for(const role of ['anon','authenticated']){await f.db.exec('SET ROLE '+role);await assert.rejects(f.db.query('SELECT project_browse_snapshot_v1(true)'),e=>e.code==='42501');await assert.rejects(f.db.query('SELECT * FROM project_browse_revision'),e=>e.code==='42501');await f.db.exec('RESET ROLE');}
 await f.db.exec('SET ROLE service_role');assert.ok((await f.db.query('SELECT project_browse_snapshot_v1(false) value')).rows[0].value.revision);await f.db.exec('RESET ROLE');
 await assert.rejects(f.db.query('SELECT project_browse_page_v1($1,$2,false,0,49)',[await f.rev(),[]]),e=>e.code==='PT400');
 }finally{await f.close();}
});
test('signed cursor binds filters, account/session, revision, expiry, position; no account plaintext',()=>{
 const key=contracts.projectPageQueryKey(query),now=Date.now(),token=cursor.signProjectCursor(secret,'7',key,scope,24,now);
 assert.equal(cursor.readProjectCursor(secret,token,key,scope,now).offset,24);
 for(const [t,k,s,n]of [[token+'x',key,scope,now],[token,key+'x',scope,now],[token,key,'another-session',now],[token,key,scope,now+900001]])assert.equal(cursor.readProjectCursor(secret,t,k,s,n),null);
 assert.doesNotMatch(Buffer.from(token.split('.')[0],'base64url').toString(),/fixture-user|fixture-session/);
});
test('exact main route allowlist and bounded per-instance memory',()=>{
 for(const p of ['/projects','/projects/alle',...categories.PROJECT_CATEGORIES.map(c=>'/projects/'+c.id)])assert.ok(contracts.projectMainRoute(p));
 for(const p of ['/projects/neu','/projects/'+id(1),'/projects/film/edit','/admin/projects','/dashboard/projects'])assert.equal(contracts.projectMainRoute(p),null);
 assert.ok(contracts.parseProjectPageQuery(query));assert.equal(contracts.parseProjectPageQuery({...query,locale:'unknown'}),null);
 const a=createProjectBrowseMemory(),b=createProjectBrowseMemory();retainProjectPage(a,{queryKey:'q',items:Array(24).fill({})},'alias');assert.equal(b.page,null);assert.deepEqual(a.aliases,['alias','q']);retainProjectPage(a,{queryKey:'q',items:Array(481).fill({})},'q');assert.equal(a.page,null);
});

test('a mutation after metadata bootstrap and before the page RPC cannot mislabel stale facets/items',async()=>{
 const f=await fixture();try{let changed=false;f.intercept(async name=>{if(name==='project_browse_page_v1'&&!changed){changed=true;await f.db.query('DELETE FROM projects WHERE id=$1',[id(107)]);}});
 const page=await f.read();assert.equal(page.total,105);assert.ok(!page.facets.years.some(o=>o.value==='1991'));assert.equal(page.revision,await f.rev());assert.equal(f.calls.filter(c=>c.args.p_metadata===true).length,2);
 }finally{await f.close();}
});

test('read-only HTTP contract rejects cross-origin, oversized/malformed input, changed session and forged cursor; every response no-store',async()=>{
 const f=await fixture();try{
 const {NextRequest,NextResponse}=require('next/server');
 const route=load('app/api/projects/browse/route.ts',{'@clerk/nextjs/server':{auth:async()=>({userId:'fixture-user',sessionId:'fixture-session'})},'next-intl/server':{getTranslations:async()=>k=>k},'next/server':{NextRequest,NextResponse},'@/lib/project-browse-page':contracts,'@/lib/project-browse-page-server':f.api});
 const run=async(body,headers={})=>route.POST(new NextRequest('http://fixture.test/api/projects/browse',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)}));
 const input={mode:'page',query,scope};const good=await run(input);assert.equal(good.status,200);const page=await good.json();assert.equal(page.items.length,24);
 for(const [body,headers,status]of [[input,{origin:'http://evil.invalid'},403],[{...input,scope:'other'}, {},409],[{...input,limit:500},{},400],[{...input,cursor:'forged'},{},400],['{',{},400],['a'.repeat(8001),{},400]]){const response=await run(body,headers);assert.equal(response.status,status);assert.match(response.headers.get('cache-control'),/private, no-store/);}
 process.env.APP_PROJECT_BROWSE_ENABLED='false';const calls=f.calls.length;assert.equal((await run(input)).status,503);assert.equal(await f.api.projectPagingAvailable(),false);assert.equal(f.calls.length,calls);process.env.APP_PROJECT_BROWSE_ENABLED='true';
 }finally{process.env.APP_PROJECT_BROWSE_ENABLED='true';await f.close();}
});

test('poster and public credit stay together and disappear on withdrawal without exposing private rights data',async()=>{
 const f=await fixture();try{
 const url='/api/media/fixture/poster.jpg',grant={version:1,confirmed_by:'author',confirmed_at:'2026-01-01',holder:'PRIVATE HOLDER',source:'INTERNAL SOURCE',credit:'© Studio',basis:'press',urls:[url]};
 await f.db.query('UPDATE projects SET poster_url=$1,metadata=$2 WHERE id=$3',[url,{media_rights:grant},id(1)]);
 const first=await f.read({query:'Film 1'});
 const entry=first.items.find(p=>p.id===id(1));
 assert.equal(entry.poster_url,url);
 assert.equal(entry.image_credit,grant.credit);
 assert.doesNotMatch(JSON.stringify(first.items),/PRIVATE HOLDER|INTERNAL SOURCE|confirmed_by|media_rights/);
 await f.db.query("UPDATE projects SET metadata='{}' WHERE id=$1",[id(1)]);
 assert.equal((await f.api.checkProjectPage(first.query,scope,first.ticket)).unchanged,false);
 const withdrawn=(await f.read({query:'Film 1'})).items.find(p=>p.id===id(1));
 assert.equal(withdrawn.poster_url,null);
 assert.equal(withdrawn.image_credit,null);
 await f.db.query("UPDATE projects SET metadata=$1 WHERE id=$2",[{media_rights:{...grant,urls:[url+'.other']}},id(1)]);
 const unbound=(await f.read({query:'Film 1'})).items.find(p=>p.id===id(1));
 assert.equal(unbound.poster_url,null);
 assert.equal(unbound.image_credit,null);
 }finally{await f.close();}
});

test('cookie-less iOS WebView uses an empty shell; ordinary website and explicit optout retain SSR',async()=>{
 const wk='Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
 for(const [hint,agent,enabled,paged]of [[null,wk,true,true],['1','Safari',true,true],[null,wk+' Version/26.1 Safari/604.1',true,false],[null,wk+' CriOS/140.0',true,false],['0',wk,true,false],[null,'desktop',true,false],[null,'',true,false],['1',wk,false,false]]){
  let full=0;
  const entry=load('lib/project-browse-entry-server.ts',{'server-only':{},'next/headers':{cookies:async()=>({get:()=>hint===null?undefined:{value:hint}}),headers:async()=>new Headers({'user-agent':agent})},'./projects-browse-server':{getBrowseProjects:async()=>{full++;return [{id:'legacy'}]}},'./project-browse-page-server':{projectPagingEnabled:()=>enabled}});
  const result=await entry.projectBrowseEntry();assert.equal(result.paged,paged,JSON.stringify([hint,agent,enabled]));assert.equal(full,paged?0:1);assert.equal(result.projects.length,paged?0:1);
 }
});

test('cold search snapshot excludes artwork and private notes; only selected24 groups fetch media grants',async()=>{
 const f=await fixture();try {
  const url='/api/media/synthetic/poster.jpg';
  const grant={version:1,confirmed_by:'author',confirmed_at:'2026-12-03',holder:'SYNTHETIC private holder',basis:'license',source:'SYNTHETIC private contract',urls:[url]};
  await f.db.query("UPDATE projects SET poster_url=$1,metadata=metadata||$2",[url,{media_rights:grant,private_note:'SYNTHETIC '.repeat(500),description:'not a browse field'}]);
  await f.db.query("UPDATE projects SET metadata=metadata||$1 WHERE id=$2",[{project_details:{country:null,alt_title:null},country:'IT',alt_title:'Alternate last production'},id(107)]);
  const raw=(await f.db.query('SELECT project_browse_snapshot_v1(true) value')).rows[0].value;
  assert.equal(raw.projects.length,107);assert.doesNotMatch(JSON.stringify(raw),/poster_url|media_rights|private_note|created_by|SYNTHETIC|description/);
  assert.equal(raw.projects.find(p=>p.id===id(107)).country,'IT');
  const first=await f.read();assert.equal(first.items.length,24);assert.ok(first.items.every(p=>p.poster_url===url));
  const call=f.calls.find(c=>c.name==='project_browse_page_v1');
  const page=(await f.db.query('SELECT project_browse_page_v1($1,$2,$3,$4,$5) value',[call.args.p_revision,call.args.p_groups,false,0,24])).rows[0].value;
  assert.equal(page.items.length,24);assert.ok(page.items.every(p=>p.media.metadata.media_rights.holder==='SYNTHETIC private holder'));
  assert.doesNotMatch(JSON.stringify(first),/SYNTHETIC|media_rights|private_note|created_by|description/);
  const found=await f.read({query:'Alternate last production'});assert.equal(found.items.length,1);assert.equal(found.items[0].id,id(107));
 }finally{await f.close();}
});

test('non-string sort cannot execute coercion or become a server error',()=>{
 for(const sort of [null,4,{},[],{toString:'no'}])assert.equal(contracts.parseProjectPageQuery({...query,sort}),null);
});

test('multiple categories use a separate project query key and validate every choice', () => {
 const multi={...query,categories:['film','werbung']};
 const parsed=contracts.parseProjectPageQuery(multi);
 assert.deepEqual(parsed.categories,multi.categories);
 assert.notEqual(contracts.projectPageQueryKey(parsed),contracts.projectPageQueryKey(query));
 for(const invalid of [{categories:['film','invalid']},{categories:['film','film']},{category:'film'}])
   assert.equal(contracts.parseProjectPageQuery({...multi,...invalid}),null);
});

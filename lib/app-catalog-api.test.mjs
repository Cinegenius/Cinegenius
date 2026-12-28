import * as directorySections from './directory-sections.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {NextResponse} from 'next/server.js';
import * as domain from './app-catalog.ts';
import * as protectedMedia from './protected-media.ts';
import * as origin from './request-origin.ts';
import * as admin from './admin-policy.ts';
const require=createRequire(import.meta.url),id='b0063000-0000-4000-8000-000000000001';
function load(file,mocks){const m={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(n=>Object.hasOwn(mocks,n)?mocks[n]:require(n),m,m.exports);return m.exports;}
function fixture({actor='owner',error=null,data={},limited=false}={}){
 const calls=[],rates=[],downloads=[];
 const db={rpc:async(name,args)=>{calls.push({name,args});return {data:typeof data==='function'?data(args.p):data,error}},storage:{from:()=>({download:async(path)=>{downloads.push(path);return {data:new Blob(['image']),error:null}}})}};
 const server=load('lib/app-catalog-server.ts',{'server-only':{},'./db':{db},'./directory-sections':directorySections,'./app-catalog':domain,'./places/countries':require('./places/countries.ts')});
 const mocks={'server-only':{},'next/server':{NextResponse},'next-intl/server':{getTranslations:async()=>k=>k},'@/lib/auth':{isAdminSession:async()=>false,requireStaff:async()=>actor?{userId:actor}:NextResponse.json({},{status:401}),requireAuth:async()=>actor?{userId:actor}:NextResponse.json({},{status:401})},'@/lib/admin-policy':admin,'@/lib/db':{db},'@/lib/rateLimit':{rateLimit:async(...args)=>{rates.push(args);return {allowed:!limited}}},'@/lib/request-origin':origin,'@/lib/app-catalog-server':server,'@/lib/app-catalog':domain,'@/lib/protected-media':protectedMedia};
 return {calls,rates,downloads,server,manage:load('app/api/apps/manage/route.ts',mocks),metrics:load('app/api/apps/metrics/route.ts',mocks),media:load('app/api/apps/review-media/route.ts',mocks)};
}
const request=(body,from='https://www.cinegenius.co')=>new Request('https://www.cinegenius.co/api/apps/manage',{method:'POST',headers:{'Content-Type':'application/json',origin:from},body:JSON.stringify(body)});
const c={...domain.emptyAppContent(),name:'QA app',publisher:'QA',summary:'QA',description:'QA',publisherCountry:'MX',languages:['es'],links:{android:'https://play.google.com/store/apps/details?id=co.example.qa'}};
const save={action:'save',id,revision:0,submit:true,rights:true,accountId:'owner',content:c};
test('private writes enforce same origin, authentication and exact current account before database calls',async()=>{for(const [options,body,from,status] of[[{},save,'https://evil.example.com',403],[{actor:null},save,undefined,401],[{}, {...save,accountId:'other'},undefined,409]]){const f=fixture(options);assert.equal((await f.manage.POST(request(body,from))).status,status);assert.equal(f.calls.length,0);}});
test('submission needs rights confirmation; drafts do not, and public fields cannot override admin or owner',async()=>{const f=fixture();assert.equal((await f.manage.POST(request({...save,rights:false}))).status,400);assert.equal(f.calls.length,0);const result=await f.manage.POST(request({...save,admin:true,owner_user_id:'another',status:'approved'}));assert.equal(result.status,200);assert.equal(f.calls[0].args.p_actor,'owner');assert.equal(f.calls[0].args.p_admin,false);assert.equal(f.calls[0].args.p.status,undefined);assert.equal(f.calls[0].args.p.owner_user_id,undefined);assert.equal(f.server.appManagePayload({...save,submit:false,rights:false}).action,'save');});
test('concurrency, duplicate identity and forbidden review remain actionable private errors',async()=>{for(const[code,status,label]of[['PT409',409,'conflict'],['23505',409,'duplicate'],['42501',403,'forbidden'],['P0002',404,'missing'],['XX000',503,'unavailable']]){const f=fixture({error:{code}}),r=await f.manage.POST(request(save));assert.equal(r.status,status);assert.equal((await r.json()).code,label);assert.match(r.headers.get('cache-control'),/private.*no-store/);}});
test('limits, malformed fields and unknown platforms never call the write function',async()=>{for(const content of[{...c,links:{unknown:'https://example.com'}},{...c,publisherCountry:'XX'},{...c,name:'a'.repeat(40001)}]){const f=fixture();assert.equal((await f.manage.POST(request({...save,content}))).status,400);assert.equal(f.calls.length,0);}const limited=fixture({limited:true});assert.equal((await limited.manage.POST(request(save))).status,429);assert.equal(limited.calls.length,0);});
test('current reviewer authorization gates every media download; unavailable is not public fallback',async()=>{const url=`https://www.cinegenius.co/api/apps/review-media?id=${id}&ref=${encodeURIComponent('/api/media/owner/aa000000000000000000000000000001.webp')}`;for(const[data,status,count]of[[[],404,0],[[{storage_path:'private/path.webp',mime_type:'image/webp'}],200,1]]){const f=fixture({data}),r=await f.media.GET(new Request(url));assert.equal(r.status,status);assert.equal(f.downloads.length,count);assert.equal(f.calls[0].args.p_actor,'owner');assert.equal(f.calls[0].args.p_admin,false);assert.match(r.headers.get('cache-control'),/no-store/);}const f=fixture({error:{code:'unavailable'}});assert.equal((await f.media.GET(new Request(url))).status,503);assert.equal(f.downloads.length,0);});
test('review media cannot enter shared image optimization through encoded or absolute paths',()=>{for(const path of['/api/apps/review-media?id=x','https://www.cinegenius.co/api/apps/review-media?id=x',encodeURIComponent('/api/apps/review-media?id=x')])assert.equal(protectedMedia.isProtectedMediaOptimizerSource(path,'https://www.cinegenius.co'),true);});
test('metrics require consent and a defined event, never accept claimed downloads or purchases',async()=>{for(const b of[{id,event:'view',platform:'',consent:false},{id,event:'download',platform:'android',consent:true},{id,event:'purchase',platform:'ios',consent:true},{id,event:'click',platform:'unknown',consent:true}]){const f=fixture();assert.equal((await f.metrics.POST(request(b))).status,400);assert.equal(f.calls.length,0);}});
test('consented metrics contain only app/event/platform; rate bucket hides raw IP and rotates daily',async()=>{const old=process.env.CLERK_SECRET_KEY;process.env.CLERK_SECRET_KEY='synthetic-test-only';try{const f=fixture(),r=request({id,event:'click',platform:'android',consent:true,account:'ignore',downloadCount:99});r.headers.set('x-vercel-forwarded-for','192.0.2.11');assert.equal((await f.metrics.POST(r)).status,204);assert.deepEqual(f.calls[0],{name:'app_catalog_metric',args:{p_id:id,p_event:'click',p_platform:'android'}});assert.match(f.rates[0][0],/^apps-metrics:[0-9a-f]{64}$/);assert.doesNotMatch(f.rates[0][0],/192\.0/);}finally{if(old===undefined)delete process.env.CLERK_SECRET_KEY;else process.env.CLERK_SECRET_KEY=old;}});
test('filters are bounded and reject non-country/non-platform values',()=>{const f=fixture(),p=f.server.appFilters({q:'a'.repeat(200),page:999999,country:'XX',platform:'whatever',category:'bad',pricing:'other'});assert.equal(p.q.length,100);assert.equal(p.page,1000);for(const key of['country','platform','category','pricing'])assert.equal(p[key],'');});

function cleanupFixture({confirmed=true,failedRemove=false,environment='production'}={}){
 const calls=[],removed=[],verified=[];
 const db={rpc:async(name,args)=>{calls.push({name,args});return {data:args?.p_finish?{removed:true}:[{storage_path:'apps/orphan.webp'}],error:null};},storage:{from:()=>({remove:async paths=>{removed.push(paths);if(failedRemove)throw Error('lost_ack');return {data:[],error:null};},info:async path=>{verified.push(path);return confirmed?{data:null,error:{name:'StorageApiError',status:400,statusCode:'404',message:'Object not found'}}:{data:null,error:{name:'StorageApiError',status:404,statusCode:'404',message:'Unavailable'}};}})}};
 const deletion=load('lib/work-team-storage-absence.ts',{'server-only':{},'@/lib/db':{db}});
 const cron=load('app/api/cron/apps-cleanup/route.ts',{'@/lib/listing-freshness-cron-auth':load('lib/listing-freshness-cron-auth.ts',{}),'@/lib/app-catalog-server':{APP_PRIVATE_HEADERS:{'Cache-Control':'private, no-store'}},'@/lib/db':{db},'@/lib/protected-media':protectedMedia,'@/lib/work-team-storage-absence':deletion});
 return {cron,calls,removed,verified,environment};
}
async function withCron(f,action){const old={secret:process.env.CRON_SECRET,environment:process.env.VERCEL_ENV};process.env.CRON_SECRET='synthetic-cron-only';process.env.VERCEL_ENV=f.environment;try{await action();}finally{for(const[key,value]of[['CRON_SECRET',old.secret],['VERCEL_ENV',old.environment]])if(value===undefined)delete process.env[key];else process.env[key]=value;}}
const cronRequest=(authorized=true)=>new Request('https://www.cinegenius.co/api/cron/apps-cleanup',{headers:authorized?{authorization:'Bearer synthetic-cron-only'}:{}});
test('cleanup refuses unauthenticated, HEAD and preview calls without touching database or storage',async()=>{const f=cleanupFixture();await withCron(f,async()=>{assert.equal((await f.cron.GET(cronRequest(false))).status,401);assert.equal(f.cron.HEAD().status,405);assert.equal(f.calls.length,0);});const preview=cleanupFixture({environment:'preview'});await withCron(preview,async()=>{assert.equal((await preview.cron.GET(cronRequest())).status,200);assert.equal(preview.calls.length,0);});});
test('cleanup retains the durable retry row when storage absence is not proven',async()=>{const f=cleanupFixture({confirmed:false});await withCron(f,async()=>{const r=await f.cron.GET(cronRequest());assert.equal(r.status,503);assert.deepEqual(await r.json(),{removed:0,failed:1});assert.equal(f.calls.length,1);assert.deepEqual(f.verified,['apps/orphan.webp']);});});
test('lost delete acknowledgement is accepted only after exact provider absence and then journal completion',async()=>{const f=cleanupFixture({failedRemove:true});await withCron(f,async()=>{const r=await f.cron.GET(cronRequest());assert.equal(r.status,200);assert.deepEqual(await r.json(),{removed:1,failed:0});assert.deepEqual(f.removed,[['apps/orphan.webp']]);assert.deepEqual(f.verified,['apps/orphan.webp']);assert.deepEqual(f.calls[1],{name:'app_catalog_orphan_media',args:{p_path:'apps/orphan.webp',p_finish:true}});});});

test('profile choices use the current account and reject stale sessions without querying private companies',async()=>{const f=fixture({data:{companies:[]}});assert.equal((await f.manage.POST(request({action:'profileOptions',accountId:'owner',p_actor:'other',admin:true}))).status,200);assert.deepEqual(f.calls[0].args.p,{});assert.equal(f.calls[0].args.p_actor,'owner');assert.equal(f.calls[0].args.p_admin,false);const stale=fixture();assert.equal((await stale.manage.POST(request({action:'profileOptions',accountId:'old'}))).status,409);assert.equal(stale.calls.length,0);});
test('revoked profile association produces a localized recoverable field error, not successful publication',async()=>{const f=fixture({error:{code:'PT422'}});const r=await f.manage.POST(request(save));assert.equal(r.status,422);assert.deepEqual(await r.json(),{error:'errors.profileAssociation',code:'profileAssociation',field:'profileAssociation'});assert.match(r.headers.get('cache-control'),/no-store/);});

test('app directory previews filter each category with the same country/platform/pricing and bounded limit',async()=>{
 const f=fixture({data:p=>p.category?{rows:[{id:p.category,content:{category:p.category}}],total:8}:{rows:[],total:96}});
 const filters=f.server.appFilters({country:'MX',platform:'android',pricing:'free',language:'es',sort:'name'});
 const result=await f.server.browseAppDirectory(filters);assert.equal(result.sections.length,domain.APP_CATEGORIES.length);assert.equal(result.total,96);
 for(const {name,args} of f.calls){assert.equal(name,'app_catalog_browse');assert.equal(args.p.country,'MX');assert.equal(args.p.platform,'android');assert.equal(args.p.pricing,'free');assert.equal(args.p.language,'es');assert.equal(args.p.sort,'name');if(args.p.category)assert.equal(args.p.limit,3);}
});
test('small app catalogues need one read; search and selected categories keep ordinary paging',async()=>{
 const f=fixture({data:{rows:[{id:'a',content:{category:'camera'}},{id:'b',content:{category:'lighting'}}],total:2}});
 assert.equal((await f.server.browseAppDirectory(f.server.appFilters({}))).sections.length,2);assert.equal(f.calls.length,1);
 for(const params of [{q:'Film'},{category:'camera'},{page:1}])assert.equal((await f.server.browseAppDirectory(f.server.appFilters(params))).sections,null);
});

test('unfinished links save as a private draft without rights confirmation and cannot be submitted',async()=>{
 const content={...c,links:{ios:'Drehzeit',android:'https://play.google.com/'},website:'example.com'};
 const f=fixture({data:{status:'draft'}});const result=await f.manage.POST(request({...save,content,submit:false,rights:false}));assert.equal(result.status,200);
 assert.equal(f.calls[0].args.p.submit,false);assert.equal(f.calls[0].args.p.rights,false);assert.deepEqual(f.calls[0].args.p.content.links,content.links);assert.deepEqual(f.calls[0].args.p.identities,[]);
 const submitted=fixture();const refused=await submitted.manage.POST(request({...save,content}));assert.equal(refused.status,400);assert.equal((await refused.json()).field,'links.ios');assert.equal(submitted.calls.length,0);
});

test('multi-category public browsing combines names, equal dates and filtered pages in a stable order',async()=>{
 const source=Array.from({length:141},(_,i)=>({
  id:String(i).padStart(4,'0'),updated_at:new Date(Date.UTC(2026,0,1,0,0,i%9)).toISOString(),
  content:{name:['Camera','aPP','Editing'][i%3],category:['lighting','sound','camera','camera','writing'][i%5]},
 }));
 const categories=['camera','lighting','writing'];
 for(const sort of ['name','newest']){
  const compare=(a,b)=>(sort==='name'?a.content.name.toLowerCase().localeCompare(b.content.name.toLowerCase()):0)
   || b.updated_at.localeCompare(a.updated_at) || a.id.localeCompare(b.id);
  const expected=source.filter(row=>categories.includes(row.content.category)).sort(compare);
  const found=[];
  const f=fixture({data:p=>{
   assert.ok(categories.includes(p.category));
   assert.equal(p.country,'DE');assert.equal(p.platform,'ios');assert.equal(p.q,'editor');assert.equal(p.sort,sort);
   const selected=source.filter(row=>row.content.category===p.category).sort(compare);
   return {rows:selected.slice(p.page*24,p.page*24+24),total:selected.length};
  }});
  for(let page=0;page<=Math.ceil(expected.length/24);page++){
   const filters=f.server.appFilters({category:'camera,lighting,writing,camera',country:'DE',platform:'ios',q:'editor',sort,page});
   assert.equal(filters.category,'camera,lighting,writing');
   const result=await f.server.browseAppDirectory(filters);
   assert.equal(result.total,expected.length);assert.equal(result.sections,null);
   found.push(...result.rows);
  }
  assert.deepEqual(found,expected);
 }
});

test('deep combined app pages skip sorted blocks and never walk all earlier pages',async()=>{
 const f=fixture({data:p=>{
  assert.ok(p.page<=1000);
  const rows=Array.from({length:24},(_,index)=>({
   id:String(2*(p.page*24+index)+(p.category==='camera'?0:1)).padStart(7,'0'),
   updated_at:'2026-01-01T00:00:00Z',content:{name:'App',category:p.category},
  }));
  return {rows,total:25000};
 }});
 const result=await f.server.browseAppDirectory(f.server.appFilters({page:1000,category:'camera,lighting'}));
 assert.equal(result.total,50000);
 assert.deepEqual(result.rows.map(row=>Number(row.id)),Array.from({length:24},(_,i)=>24000+i));
 assert.ok(f.calls.length<=50,`expected bounded lookups, got ${f.calls.length}`);
});

test('invalid app category combinations do not become RPC filters, and a failed category keeps the retry state',async()=>{
 const f=fixture({error:{code:'unavailable'}});
 for(const category of ['camera,bad','camera,,lighting','camera,','camera, lighting','camera,Camera']){
  assert.equal(f.server.appFilters({category}).category,'');
 }
 assert.equal(f.server.appManagePayload({action:'mine',category:'camera,lighting'}).payload.category,'');
 await assert.rejects(f.server.browseAppDirectory(f.server.appFilters({category:'camera,lighting'})),/apps_unavailable/);
});

test('app facets use every public search page, ignore only their own filter and never publish app payloads',async()=>{
 const sample=(id,patch={})=>({id,content:{...domain.emptyAppContent(),category:'camera',countries:['DE'],worldwide:false,languages:['de'],links:{ios:'https://example.invalid/app'},pricing:'free',...patch}});
 const rows=[
  ...Array.from({length:24},(_,i)=>sample('camera-'+i)),
  sample('light',{category:'lighting'}),
  sample('sound',{category:'sound',countries:['AT']}),
  sample('international',{category:'camera',countries:['FR'],languages:['pt-BR']}),
  sample('android',{links:{android:'https://example.invalid/app'}}),
  sample('paid',{pricing:'paid'}),
  sample('spanish',{languages:['es']}),
  sample('global',{worldwide:true,countries:[]}),
 ];
 const f=fixture({data:p=>{
  assert.equal(p.q,'film');
  const matches=rows.filter(({content:c})=>(!p.category||p.category===c.category)&&(!p.platform||c.links[p.platform])&&
   (!p.language||c.languages.includes(p.language))&&(!p.pricing||c.pricing===p.pricing)&&(!p.country||c.worldwide||c.countries.includes(p.country)));
  return {total:matches.length,rows:matches.slice(24*p.page,24*p.page+24)};
 }});
 const filters=f.server.appFilters({q:'film',country:'DE',platform:'ios',language:'de',pricing:'free',category:'camera'});
 let result=await f.server.browseAppDirectory(filters,true);
 assert.equal(result.rows.length,24);
 assert.equal(result.total,25);
 assert.deepEqual(result.facets,{category:['camera','lighting'],platform:['ios','android'],language:['de','es'],pricing:['free','paid'],country:['DE'],worldwide:true});
 assert.equal(f.calls.length,3,'a filtered result and two uncut public search pages');
 assert.ok(f.calls.every(({name})=>name==='app_catalog_browse'));
 result=await f.server.browseAppDirectory({...filters,category:'camera,lighting',language:'',country:''},true);
 assert.deepEqual(result.facets.category,['camera','lighting','sound']);
 assert.deepEqual(result.facets.language,['de','pt-BR','es']);
 assert.deepEqual(result.facets.country,['DE','FR']);
 assert.equal(result.facets.worldwide,true);
 result=await f.server.browseAppDirectory({...filters,category:'lighting'},true);
 assert.deepEqual(result.facets.country,['DE']);
 assert.equal(result.facets.worldwide,false);
 assert.deepEqual(result.facets.platform,['ios']);
});

test('app facets never infer options from a short, changed or duplicate public page',async()=>{
 const rows=Array.from({length:24},(_,index)=>({id:String(index),content:{...domain.emptyAppContent(),category:'camera'}}));
 for(const second of [{rows:[],total:25},{rows:[rows[0]],total:25},{rows:[{...rows[0],id:'new'}],total:26}]){
  const f=fixture({data:p=>p.page?second:{rows,total:25}});
  const result=await f.server.browseAppDirectory(f.server.appFilters({q:'film'}),true);
  assert.equal(result.facets,null);
  assert.equal(result.total,25);
  assert.equal(result.rows.length,24);
  assert.equal(f.calls.length,2);
 }
});

test('a changed search between the filtered app page and the option read preserves cards, never stale facets',async()=>{
 const row={id:'old',content:{...domain.emptyAppContent(),category:'camera'}};
 for (const replacement of [{...row,id:'new'},{...row,content:{...row.content,category:'lighting'}}]) {
  const f=fixture({data:p=>({rows:[p.category ? row : replacement],total:1})});
  const result=await f.server.browseAppDirectory(f.server.appFilters({category:'camera'}),true);
  assert.deepEqual(result.rows,[row]);
  assert.equal(result.facets,null);
 }
});

import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import ts from 'typescript';import * as source from './website-sync/source.ts';import {authorizedListingFreshnessCron} from './listing-freshness-cron-auth.ts';
const require=createRequire(import.meta.url),next=require('next/server'),id='10000000-0000-4000-8000-000000000001',url='https://school.example',digest=s=>createHash('sha256').update(s).digest('hex');
function load(file,mocks,environment=process){const mod={exports:{}};new Function('require','module','exports','process',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports,environment);return mod.exports;}
function fixture(options={}){
 const calls=[],deferred=[];let stored=options.source??null;
 const server={readWebsiteSource:async()=>stored,sourceView:s=>s,previewWebsite:async(url)=>{calls.push(['fetch',url]);if(options.fetchError)throw new Error(options.fetchError);return{events:[{id:'one',title:'Course'}],sourceUrl:url,hash:'a'.repeat(64)};},syncWebsite:async(id)=>{calls.push(['sync',id]);return{ok:true,processed:true}}};
 const db={from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{website_url:url,moderation_status:options.approval??'approved'},error:options.dbError??null})};return q;},rpc:async(name,params)=>{calls.push(['rpc',name,params]);if(options.rpcError)return{error:{code:options.rpcError}};stored={revision:params.p_revision+1,enabled:params.p_action!=='pause',sourceUrl:params.p_source};return{data:true}}};
 const mocks={'next/server':{...next,after:fn=>deferred.push(fn)},'@/lib/auth':{requireAuth:async()=>options.signedOut?next.NextResponse.json({error:'unauthorized'},{status:401}):{userId:'owner'}},'@/lib/organization-access':{canManageOrganization:async()=>!options.denied},'@/lib/db':{db},'@/lib/rateLimit':{rateLimit:async()=>({allowed:!options.limited})},'@/lib/website-sync/source':source,'@/lib/website-sync/server':server,'@/lib/website-sync/company':{readCompanyWebsiteSource:async()=>assert.fail('organization request cannot read company source'),syncCompanyWebsite:async()=>assert.fail('organization request cannot sync company source')}};
 return{route:load('app/api/organizations/website/route.ts',mocks),notify:load('app/api/webhooks/school-website/route.ts',mocks),calls,deferred};
}
const request=(body={},headers={})=>new next.NextRequest('https://www.cinegenius.co/api/organizations/website',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({organizationId:id,action:'preview',revision:0,sourceUrl:url,...body})});

test('anonymous and unauthorized members cannot read configuration or initiate external fetches',async()=>{
 for(const opts of [{signedOut:true},{denied:true}]){const f=fixture(opts);for(const res of [await f.route.GET(new next.NextRequest('https://www.cinegenius.co/api/organizations/website?organizationId='+id)),await f.route.POST(request())])assert.equal(res.status,opts.signedOut?401:403);assert.equal(f.calls.length,0);}
});
test('cross-site, non-json, malformed and oversized requests are rejected before work starts',async()=>{
 const f=fixture();assert.equal((await f.route.POST(request({}, {'sec-fetch-site':'cross-site'}))).status,403);assert.equal((await f.route.POST(request({}, {'content-type':'text/plain'}))).status,403);assert.equal((await f.route.POST(request({padding:'x'.repeat(9000)}))).status,413);assert.equal(f.calls.length,0);
});
test('preview validates approval, same website and rate limit without changing stored data',async()=>{
 for(const [options,body,status] of [[{approval:'pending'},{},409],[{limited:true},{},429],[{},{sourceUrl:'https://evil.example'},400],[{},{revision:1},409]]){const f=fixture(options);assert.equal((await f.route.POST(request(body))).status,status);assert.equal(f.calls.length,0);}
 const f=fixture(),res=await f.route.POST(request());assert.equal(res.status,200);assert.ok((await res.json()).preview);assert.deepEqual(f.calls,[['fetch',url+'/']]);assert.match(res.headers.get('cache-control'),/no-store/);
});
test('activation requires explicit consent and refetches source instead of trusting a submitted preview',async()=>{
 const f=fixture();assert.equal((await f.route.POST(request({action:'connect'}))).status,400);assert.equal(f.calls.length,0);
 assert.equal((await f.route.POST(request({action:'connect',consent:true,events:[{title:'forged'}]}))).status,200);const rpc=f.calls.find(c=>c[0]==='rpc')[2];assert.equal(rpc.p_actor,'owner');assert.equal(rpc.p_events[0].title,'Course');assert.equal(rpc.p_revision,0);
});
test('database recheck handles revoked rights and concurrent edits honestly; fetch failures do not save',async()=>{
 for(const [rpcError,status] of [['PT403',403],['PT409',409],['unknown',503]]){const f=fixture({rpcError});assert.equal((await f.route.POST(request({action:'connect',consent:true}))).status,status);}
 const f=fixture({fetchError:'source_unsupported'});assert.equal((await f.route.POST(request({action:'connect',consent:true}))).status,422);assert.equal(f.calls.some(c=>c[0]==='rpc'),false);
});
test('webhook secret is random, returned once and only its digest is persisted',async()=>{
 const f=fixture({source:{revision:2,enabled:true}}),res=await f.route.POST(request({action:'token',revision:2})),data=await res.json();assert.equal(res.status,200);assert.match(data.token,/^[a-f0-9]{64}$/);const rpc=f.calls.find(c=>c[0]==='rpc')[2];assert.equal(rpc.p_webhook,digest(data.token));assert.notEqual(rpc.p_webhook,data.token);assert.match(data.webhookUrl,new RegExp(id));
});
test('notification accepts only the matching enabled source token and schedules after response',async()=>{
 const token='c'.repeat(64);const req=(value=token,organization=id)=>new next.NextRequest('https://www.cinegenius.co/api/webhooks/school-website?organizationId='+organization,{method:'POST',headers:{authorization:'Bearer '+value},body:'{}'});
 for(const options of [{source:null},{source:{enabled:false,webhook_hash:digest(token)}},{source:{enabled:true,webhook_hash:digest('other')}}]){const f=fixture(options);assert.equal((await f.notify.POST(req())).status,401);assert.equal(f.calls.length,0);}
 const f=fixture({source:{enabled:true,webhook_hash:digest(token)}});assert.equal((await f.notify.POST(req('bad'))).status,401);assert.equal((await f.notify.POST(req(token,'-'.repeat(36)))).status,401);assert.equal((await f.notify.POST(req())).status,202);assert.equal(f.calls.length,0);await f.deferred[0]();assert.deepEqual(f.calls,[['sync',id]]);
 const limited=fixture({limited:true,source:{enabled:true,webhook_hash:digest(token)}});assert.equal((await limited.notify.POST(req())).status,429);assert.equal(limited.deferred.length,0);
});

function publicFixture({enabled=true,approval='approved',registered=url,stored=url,error=null}={}){
 const calls=[];const db={from:table=>{calls.push(table);const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:table==='organizations'?(approval==='approved'?{website_url:registered}:null):{enabled,approved_website:stored,source_url:stored+'/seminars',succeeded_at:'2026-12-10',events:[{id:'future',expires:'2099-01-01'},{id:'past',expires:'2000-01-01'}],webhook_hash:'secret'},error})};return q;}};
 return{calls,module:load('lib/website-sync/server.ts',{'server-only':{},'@/lib/db':{db},'./source':source,'./fetch':{fetchWebsite:()=>assert.fail('public views must not fetch external sources')}})};
}
test('public profile only serves current approved, enabled website; private token never leaves the server',async()=>{
 for(const options of [{enabled:false},{approval:'rejected'},{registered:'https://new.example'}])assert.equal(await publicFixture(options).module.publicWebsiteEvents(id),null);
 const f=publicFixture(),data=await f.module.publicWebsiteEvents(id);assert.deepEqual(data.events,[{id:'future',expires:'2099-01-01'}]);assert.equal(JSON.stringify(data).includes('secret'),false);assert.equal(f.calls.length,2);
 await assert.rejects(()=>publicFixture({error:{}}).module.publicWebsiteEvents(id),/load/);
});

function cronFixture(env={},outcome={processed:true,ok:true}){let runs=0;const route=load('app/api/cron/school-websites/route.ts',{'next/server':next,'@/lib/listing-freshness-cron-auth':{authorizedListingFreshnessCron},'@/lib/website-sync/server':{syncWebsite:async(id,signal)=>{runs++;assert.equal(id,null);assert.ok(signal instanceof AbortSignal);if(outcome instanceof Error)throw outcome;return outcome;}},'@/lib/website-sync/company':{syncCompanyWebsite:async(id,signal)=>{runs++;assert.equal(id,null);assert.ok(signal instanceof AbortSignal);if(outcome instanceof Error)throw outcome;return outcome;}}},{env});return{route,get runs(){return runs}};}
const cronRequest=token=>new next.NextRequest('https://www.cinegenius.co/api/cron/school-websites',{headers:token?{authorization:token}:{}});
test('school cron requires exact secret even in production and does no work in previews',async()=>{
 for(const token of [null,'secret','Bearer wrong']){const f=cronFixture({CRON_SECRET:'secret',VERCEL_ENV:'production'});assert.equal((await f.route.GET(cronRequest(token))).status,401);assert.equal(f.runs,0);}
 const preview=cronFixture({CRON_SECRET:'secret',VERCEL_ENV:'preview'});assert.equal((await preview.route.GET(cronRequest('Bearer secret'))).status,200);assert.equal(preview.runs,0);
});
test('school cron caps work at forty claims, stops when empty and rejects HEAD',async()=>{
 const full=cronFixture({CRON_SECRET:'secret',VERCEL_ENV:'production'});assert.deepEqual(await (await full.route.GET(cronRequest('Bearer secret'))).json(),{processed:40,failed:0});assert.equal(full.runs,40);assert.equal(full.route.HEAD().status,405);assert.equal(full.runs,40);
 const empty=cronFixture({CRON_SECRET:'secret',VERCEL_ENV:'production'},{processed:false,ok:true});assert.deepEqual(await (await empty.route.GET(cronRequest('Bearer secret'))).json(),{processed:0,failed:0});assert.equal(empty.runs,4);
 const failed=cronFixture({CRON_SECRET:'secret',VERCEL_ENV:'production'},new Error('private-canary'));const res=await failed.route.GET(cronRequest('Bearer secret'));assert.equal(res.status,503);assert.equal((await res.text()).includes('private-canary'),false);
});

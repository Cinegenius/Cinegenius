import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{createRequire}from'node:module';import{randomUUID}from'node:crypto';
import*as io from'./profile-art-io.ts';import{authorizedListingFreshnessCron}from'./listing-freshness-cron-auth.ts';import{validProfileArtSave}from'./profile-art-save.ts';
const require=createRequire(import.meta.url),ts=require('typescript');class NextResponse extends Response{static json(body,init){return new NextResponse(JSON.stringify(body),{...init,headers:{'Content-Type':'application/json',...init?.headers}})}}
function load(path,deps){const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,m={exports:{}};new Function('require','module','exports',code)(n=>{assert.ok(n in deps,n);return deps[n]},m,m.exports);return m.exports;}
function picker({user='own',limited=false}={}){const calls=[];return{calls,route:load('../app/api/profile-art/route.ts',{'next/server':{NextResponse},'next-intl/server':{getTranslations:async()=>k=>k},'@/lib/auth':{requireAuth:async()=>user?{userId:user}:NextResponse.json({}, {status:401})},'@/lib/rateLimit':{rateLimit:async()=>({allowed:!limited})},'@/lib/profile-art-io':io,'@/lib/profile-art-reservations-server':{runProfileArtReservation:async(input,account)=>{calls.push({input,account});return{ok:true,data:{revision:0,available:[],lease:null}}}}})}}
const request=(body,account='own')=>new Request('https://www.cinegenius.co/api/profile-art',{method:'POST',headers:{'X-Profile-Account':account},body:typeof body==='string'?body:JSON.stringify(body)});
test('picker rejects guests, changed accounts, quotas, oversized and malformed input before inventory work',async()=>{for(const[options,body,account,status]of[[{user:null},{},'own',401],[{}, {},'foreign',409],[{limited:true},{},'own',429],[{},' '.repeat(2049),'own',400],[{},'{','own',400]]){const f=picker(options);assert.equal((await f.route.POST(request(body,account))).status,status);assert.equal(f.calls.length,0);}});
test('picker sends only current account and emits no-store responses',async()=>{const f=picker(),body={action:'read',kind:'avatar'},r=await f.route.POST(request(body));assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/);assert.deepEqual(f.calls,[{input:body,account:'own'}]);});
test('worker cannot create costs without its own secret and production activation; staging cron remains disabled',async()=>{const before={...process.env};let calls=0;try{process.env.PROFILE_ART_WORKER_SECRET='manual-secret';process.env.CRON_SECRET='cron-secret';process.env.VERCEL_ENV='production';process.env.PROFILE_ART_WORKER_ENABLED='false';process.env.OPENAI_API_KEY='test-only-not-real';const r=load('../app/api/cron/profile-art/route.ts',{'node:crypto':{randomUUID},'next/server':{NextResponse},'@/lib/listing-freshness-cron-auth':{authorizedListingFreshnessCron},'@/lib/profile-art-refill-server':{enqueueServerProfileArtRefill:async()=>{calls++},runServerProfileArtRefill:async()=>{calls++;return{status:'review',inventoryReady:false}}}});const req=secret=>new Request('https://www.cinegenius.co/api/cron/profile-art',{headers:{authorization:'Bearer '+secret}});assert.equal((await r.POST(req('cron-secret'))).status,401);assert.equal((await r.GET(req('wrong'))).status,401);assert.equal((await(await r.GET(req('cron-secret'))).json()).status,'disabled');assert.equal(calls,0);assert.equal((await(await r.POST(req('manual-secret'))).json()).status,'review');assert.equal(calls,3);assert.equal(r.HEAD().status,405);process.env.VERCEL_ENV='preview';assert.equal((await(await r.POST(req('manual-secret'))).json()).status,'disabled');assert.equal(calls,3);}finally{for(const k of Object.keys(process.env))if(!(k in before))delete process.env[k];Object.assign(process.env,before);}});
test('atomic save adapter validates its contract before any database call',async()=>{const calls=[];const r=load('./profile-art-save-server.ts',{'server-only':{},'next/server':{after:()=>{}},'@/lib/db':{db:{rpc:(name,args)=>{calls.push({name,args});return{abortSignal:async()=>({data:{id:'saved'},error:null})}}}},'@/lib/profile-art-save':{validProfileArtSave},'@/lib/profile-art-reservations':{PROFILE_ART_RESERVATIONS_ENABLED:true}});assert.equal((await r.saveProfileWithArt('own',{},null,false)).error.code,'PT400');assert.equal(calls.length,0);const art={requestKey:randomUUID(),expectedUpdatedAt:null,choices:[{kind:'avatar',token:randomUUID(),revision:1,requestKey:randomUUID()}]};assert.equal((await r.saveProfileWithArt('own',{display_name:'Test'},art,true)).data.id,'saved');assert.equal(calls[0].args.p_user,'own');assert.equal(calls[0].args.p_create,true);});

test('one daily stock pass can submit, collect, review and clean several jobs with bounded work',async()=>{
  const before={...process.env};
  try {
    Object.assign(process.env,{CRON_SECRET:'scheduled',PROFILE_ART_WORKER_ENABLED:'true',VERCEL_ENV:'production',OPENAI_API_KEY:'fixture'});
    const enqueued=[],steps=['batch_ready','ready','batch_cleaned','batch_submitted','waiting','idle'];
    let fallback='idle',runs=0;
    const route=load('../app/api/cron/profile-art/route.ts',{
      'node:crypto':{randomUUID},'next/server':{NextResponse},
      '@/lib/listing-freshness-cron-auth':{authorizedListingFreshnessCron},
      '@/lib/profile-art-refill-server':{
        enqueueServerProfileArtRefill:async kind=>{enqueued.push(kind);return {state:kind==='cover'?'sufficient':'queued'};},
        runServerProfileArtRefill:async()=>{runs++;return {status:steps.shift()??fallback};},
      },
    });
    const run=async()=> (await route.GET(new Request('https://www.cinegenius.co/api/cron/profile-art',{headers:{authorization:'Bearer scheduled'}}))).json();
    assert.deepEqual((await run()).counts,{batch_ready:1,ready:1,batch_cleaned:1,batch_submitted:1,waiting:1,idle:1});
    assert.deepEqual(enqueued,['avatar','cover','avatar','avatar','avatar','avatar','avatar']);
    assert.equal(runs,6);
    fallback='unconfirmed';assert.deepEqual((await run()).counts,{unconfirmed:1});
    fallback='batch_submitted';assert.deepEqual((await run()).counts,{batch_submitted:30});
    assert.equal(runs,37);
  } finally {
    for(const k of Object.keys(process.env))if(!(k in before))delete process.env[k];
    Object.assign(process.env,before);
  }
});

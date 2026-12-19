import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import * as expiry from './job-expiry.ts';
import * as metadata from './job-metadata.ts';
const id='10000000-0000-4000-8000-000000000001';
const future={date:'2099-01-01',timeZone:'Europe/Berlin'};
const schedule={employmentType:'freelance',startDate:'2099-02-01',endDate:'2099-02-02'};
const request=(body={},method='POST')=>new NextRequest('https://cinegenius.co/api/listings',{method,body:JSON.stringify(body)});
const params={params:Promise.resolve({id})};
function fixture(path,extra={}){
 let actor='owner',concurrent=false;const writes=[],filters=[];
 const record={id,type:'job',user_id:'owner',company_id:null,title:'Own test job',city:'Berlin',description:'Rolle: Kamera · Drehtage: February\n\nOwn description',published:false,moderation_status:'draft',content_revision:5,responsible_person:{userId:'owner',name:'Own member'},metadata:{job:schedule,job_expiry:future},...extra};
 let patch;
 const query={select(){return query},eq(k,v){filters.push([k,v]);return query},order(){return query},in(){return query},maybeSingle:async()=>({data:record,error:null}),insert(data){writes.push({insert:data});patch=data;return query},update(data){writes.push({update:data});patch=data;return query},single:async()=>concurrent?{data:null,error:{code:'PGRST116'}}:{data:{...record,...patch},error:null}};
 const person={validateResponsiblePerson:async()=>({person:record.responsible_person}),bindResponsiblePerson:v=>v};
 const mocks={
  'next/server':{NextRequest,NextResponse},'next-intl/server':{getTranslations:async()=>key=>key},'next/cache':{revalidatePath(){},revalidateTag(){}},
  '@/lib/job-expiry':expiry,'@/lib/job-metadata':metadata,
  '@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:NextResponse.json({}, {status:401})},
  '@/lib/db':{db:{from:()=>query,rpc:async(name,args)=>{writes.push({name,args});return {data:'saved',error:null}}}},
  '@/lib/listing-access':{canEditListing:async()=>actor==='owner'},
  '@/lib/responsible-person-server':person,'@/lib/responsible-person':person,
  '@/lib/offer-moderation':{attemptedApproval:body=>body.published===true},
  '@/lib/listing-price':{listingPriceMetadataError:()=>null},
  '@/lib/listing-production-details':{productionContext:()=>({}),productionDetailsError:()=>null},
  '@/lib/places/catalog':{cityWriteFields:city=>({city})},
  '@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},
  '@/lib/listing-provider':{getListingProvider:async()=>({kind:'person',contactUserId:'owner'})},
  '@/lib/listing-publication':{validateListingPublication:()=>null},
  '@/lib/listing-routes':{listingDetailPath:()=>'/jobs/'+id},
 };
 const code=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};new Function('require','module','exports',code)(name=>{
  if(name in mocks)return mocks[name];
  // Unused imports fail loudly if an unrelated operation is accidentally invoked.
  return new Proxy({}, {get:(_o,key)=>{if(key==='__esModule')return true;return ()=>{throw Error('Unexpected dependency: '+name+'.'+String(key));}}});
 },module,module.exports);
 return {api:module.exports,writes,record,filters,setActor:v=>actor=v,setConcurrent:()=>concurrent=true};
}
for(const value of [undefined,null,{date:'2020-01-01',timeZone:'UTC'},{date:'2099-02-30',timeZone:'UTC'}])test('submission rejects absent/expired/invalid date before moderation write: '+JSON.stringify(value),async()=>{
 const f=fixture('app/api/listings/[id]/publish/route.ts',{metadata:{job:schedule,job_expiry:value}});
 const response=await f.api.POST(request(),params);assert.equal(response.status,400);assert.equal((await response.json()).field,'job_expiry');assert.equal(f.writes.length,0);
});
test('submission sends a dated current snapshot to existing review, never self-publishes',async()=>{
 const f=fixture('app/api/listings/[id]/publish/route.ts');const response=await f.api.POST(request(),params);assert.equal(response.status,200);assert.equal((await response.json()).published,false);
 assert.equal(f.writes.length,1);assert.equal(f.writes[0].args.p_action,'submit');assert.equal(f.writes[0].args.p_expected.metadata.job_expiry,future);
});
test('expired approved and pending shortcuts cannot claim successful publication',async()=>{
 for(const status of ['approved','pending']){const f=fixture('app/api/listings/[id]/publish/route.ts',{moderation_status:status,published:true,metadata:{job_expiry:{date:'2020-01-01',timeZone:'UTC'}}});assert.equal((await f.api.POST(request(),params)).status,400);assert.equal(f.writes.length,0);}
});
test('foreign and signed-out actors cannot extend or submit an offer',async()=>{
 for(const path of ['app/api/listings/[id]/route.ts','app/api/listings/[id]/publish/route.ts'])for(const [actor,status]of [[null,401],['foreign',404]]){
  const f=fixture(path);f.setActor(actor);const response=await (f.api.PATCH??f.api.POST)(request({metadata:{job:schedule,job_expiry:future},content_revision:5}),params);assert.equal(response.status,status);assert.equal(f.writes.length,0);
 }
});
test('renewal uses current permission and compare-and-swap, preserving other metadata',async()=>{
 const f=fixture('app/api/listings/[id]/route.ts',{metadata:{job:schedule,job_expiry:future,memberFact:'preserve'}});
 const extended={date:'2099-02-01',timeZone:'Europe/Berlin'};
 const response=await f.api.PATCH(request({metadata:{job:schedule,job_expiry:extended},content_revision:5},'PATCH'),params);
 assert.equal(response.status,200);assert.equal(f.writes.length,1);assert.equal(f.writes[0].update.metadata.memberFact,'preserve');assert.equal(f.writes[0].update.metadata.job_expiry.date,extended.date);assert.ok(f.filters.some(([k,v])=>k==='content_revision'&&v===5));assert.equal(f.writes[0].update.published,undefined);
});
test('stale, missing or concurrently superseded revisions cannot overwrite a deadline',async()=>{
 for(const revision of [undefined,4]){const f=fixture('app/api/listings/[id]/route.ts');assert.equal((await f.api.PATCH(request({metadata:{job:schedule,job_expiry:future},content_revision:revision},'PATCH'),params)).status,409);assert.equal(f.writes.length,0);}
 const f=fixture('app/api/listings/[id]/route.ts');f.setConcurrent();const concurrent=await f.api.PATCH(request({metadata:{job:schedule,job_expiry:future},content_revision:5},'PATCH'),params);assert.equal(concurrent.status,409);assert.equal((await concurrent.json()).error,'OfferModeration.stale');
});
test('an editor cannot remove or save an expired deadline',async()=>{
 for(const value of [null,{date:'2020-01-01',timeZone:'UTC'}]){const f=fixture('app/api/listings/[id]/route.ts');assert.equal((await f.api.PATCH(request({metadata:{job:schedule,job_expiry:value},content_revision:5},'PATCH'),params)).status,400);assert.equal(f.writes.length,0);}
});
test('creation requires a date for normal submission while an unfinished private draft may omit it',async()=>{
 for(const [draft,status]of [[false,400],[true,200]]){const f=fixture('app/api/listings/route.ts');const response=await f.api.POST(request({type:'job',title:'Own job',city:'Berlin',draft,metadata:{job:schedule}}));assert.equal(response.status,status);if(draft){assert.equal(f.writes[0].insert.published,false);assert.equal(f.writes[0].insert.moderation_status,'draft');}else assert.equal(f.writes.length,0);}
});

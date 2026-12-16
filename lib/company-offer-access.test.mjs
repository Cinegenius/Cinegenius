import * as profileLinks from './profile-links.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { NextResponse } from 'next/server.js';
import { listingBrowseDependencies } from './test-fixtures/listing-browse.mjs';
import * as roles from './company-roles.ts';
import * as market from './marketplace-offer.ts';
import * as categories from './marketplaceCategories.ts';
import * as responsible from './responsible-person.ts';
import * as gallery from './listing-image-gallery.ts';
import * as prices from './listing-price.ts';
const require = createRequire(import.meta.url);
function load(file,mocks) {
 mocks={'@/lib/profile-links':profileLinks,...mocks};
 const js=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};new Function('require','module','exports',js)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),module,module.exports);return module.exports;
}
function fixture() {
 const state={actor:'editor', fail:null, writes:0, publications:0, companies:[{id:'buff',name:'Fixture Buff',owner_user_id:'owner',responsible_person:{private:true}},{id:'foreign',name:'Other company',owner_user_id:'stranger'}],company_members:[],listings:[]};
 for(const role of ['admin','editor','manager','member','owner']) state.company_members.push({company_id:'buff',user_id:role==='owner'?'orphan-owner':role,role,status:'accepted'});
 state.company_members.push({company_id:'buff',user_id:'pending',role:'admin',status:'pending'},{company_id:'buff',user_id:'revoked',role:'admin',status:'revoked'});
 const db={from(table){let filters=[],columns='*',action=null,payload;
  const q={select(value='*'){columns=value;return q},eq(key,value){filters.push(row=>row[key]===value);return q},is(key,value){return q.eq(key,value)},in(key,values){filters.push(row=>values.includes(row[key]));return q},contains(key,value){filters.push(row=>Object.entries(value).every(([k,v])=>row[key]?.[k]===v));return q},order(){return q},limit(){return q},insert(value){action='insert';payload=value;return q},delete(){action='delete';return q},then(ok,no){return Promise.resolve(run()).then(ok,no)},maybeSingle:async()=>{const r=run();return {...r,data:r.data?.[0]??null}},single:async()=>{const r=run();return {...r,data:r.data?.[0]??null}}};
  function run(){if(state.fail===table)return {data:null,error:{message:'fixture outage'}};
   if(action==='insert'){state.writes++;const row={id:'offer-'+state.writes,...payload};state[table].push(row);return {data:[row],error:null}};
   let rows=(state[table]??[]).filter(row=>filters.every(filter=>filter(row)));
   if(action==='delete'){state.writes++;state[table]=state[table].filter(row=>!rows.includes(row));return {data:[],error:null}};
   if(columns!=='*'&&!columns.includes(':')&&!columns.includes(' '))rows=rows.map(row=>Object.fromEntries(columns.split(',').map(key=>[key,row[key]])));
   return {data:rows,error:null};}
  return q;
 },rpc:async()=>{throw Error('Unexpected fixture RPC')}};
 const access=load('./listing-access.ts',{'server-only':{},'@/lib/db':{db},'@/lib/company-roles':roles});
 const mocks={...listingBrowseDependencies,'server-only':{},'@/lib/db':{db},'next/server':{NextResponse},'next/cache':{revalidatePath(){},revalidateTag(){}},'next-intl/server':{getTranslations:async()=>key=>key,getLocale:async()=> 'de'},'@/lib/auth':{requireAuth:async()=>state.actor?{userId:state.actor}:NextResponse.json({}, {status:401})},'@/lib/listing-access':access,'@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},'@/lib/offer-moderation':{attemptedApproval:body=>body.published===true||body.moderation_status!==undefined,OFFER_MODERATION_COLUMNS:''},'@/lib/marketplace-offer':market,'@/lib/marketplaceCategories':categories,'@/lib/listing-price':prices,'@/lib/listing-image-gallery':gallery,'@/lib/responsible-person':responsible,'@/lib/responsible-person-server':{validateResponsiblePerson:async(value,userId)=>value?.userId&&value.userId!==userId?{response:NextResponse.json({}, {status:403})}:{person:responsible.bindResponsiblePerson(value,userId)},validateMarketplaceResponsiblePerson:async(value,userId)=>value?.userId&&value.userId!==userId?{response:NextResponse.json({}, {status:403})}:{person:responsible.bindResponsiblePerson(value,userId)}},'@/lib/marketplace-publication-server':{publishMarketplaceOffer:async(row,actor)=>{state.publications++;assert.equal(await access.canEditListing(actor,row),true);return {outcome:'published',row:{...row,published:true,moderation_status:'owner_published'}}}}};
 const routes=load('../app/api/listings/route.ts',mocks),options=load('../app/api/companies/offer-options/route.ts',mocks);
 return {state,access,options,create:(extra={})=>routes.POST(new Request('https://fixture.invalid/api/listings',{method:'POST',body:JSON.stringify({type:'prop',category:'Kostüme',title:'Fixture stunt dummy',city:'Berlin',company_id:'buff',draft:true,responsible_person:{firstName:'Fixture',lastName:'Editor',public:false},...extra})})),remove:id=>routes.DELETE({nextUrl:new URL('https://fixture.invalid/api/listings?id='+id)})};
}
for(const actor of ['owner','admin','editor','manager'])test(`${actor} can choose and create for the company while the actor/contact stay personal`,async()=>{
 const f=fixture();f.state.actor=actor;
 const response=await f.options.GET();assert.match(response.headers.get('Cache-Control'),/private.*no-store/);
 assert.deepEqual((await response.json()).data,[{id:'buff',name:'Fixture Buff'}]);
 for(const type of ['prop','vehicle','location','animal','job']) {
  // Animal portfolios have independent required taxonomy; the access check is covered by the same route.
  if(type==='animal')continue;
  const created=await f.create({type});assert.equal(created.status,200);const row=(await created.json()).data;
  assert.equal(row.company_id,'buff');assert.equal(row.user_id,actor);assert.equal(row.responsible_person.userId,actor);assert.equal(row.responsible_person.public,false);assert.equal(row.published,false);
 }
 const published=await f.create({draft:false});assert.equal((await published.json()).data.published,true);assert.equal(f.state.publications,1);
 assert.equal(f.state.companies[0].owner_user_id,'owner');
});
for(const actor of ['member','pending','revoked','unrelated','orphan-owner'])test(`${actor} gets no company choices and cannot forge a company creation`,async()=>{
 const f=fixture();f.state.actor=actor;assert.deepEqual((await(await f.options.GET()).json()).data,[]);
 assert.equal((await f.create()).status,403);assert.equal(f.state.writes,0);
});
test('anonymous and unavailable permissions fail closed without reads becoming empty success',async()=>{
 const f=fixture();f.state.actor=null;assert.equal((await f.options.GET()).status,401);assert.equal((await f.create()).status,401);
 f.state.actor='admin';for(const table of ['companies','company_members']){f.state.fail=table;assert.equal((await f.options.GET()).status,503);assert.equal((await f.create()).status,503)}assert.equal(f.state.writes,0);
});
test('foreign company, private contact impersonation and approval injection are rejected',async()=>{
 const f=fixture();for(const company_id of ['foreign','missing',{id:'buff'}])assert.equal((await f.create({company_id})).status,403);
 assert.equal((await f.create({responsible_person:{userId:'owner'}})).status,403);
 assert.equal((await f.create({published:true})).status,403);assert.equal(f.state.writes,0);
});
test('role withdrawal is checked again after selection and a technical creator cannot retain delete rights',async()=>{
 const f=fixture();assert.equal((await(await f.options.GET()).json()).data.length,1);
 const row=(await(await f.create()).json()).data;f.state.company_members.find(row=>row.user_id==='editor').status='revoked';
 assert.equal((await f.create()).status,403);assert.equal((await f.remove(row.id)).status,404);assert.equal(f.state.listings.length,1);
 f.state.actor='owner';assert.equal((await f.remove(row.id)).status,200);assert.equal(f.state.listings.length,0);
});
test('personal offers stay independent and draft retries never move an offer to another provider',async()=>{
 const f=fixture();f.state.actor='member';assert.equal((await f.create({company_id:null})).status,200);
 f.state.actor='admin';const body={onboarding_request_key:'10000000-0000-4000-8000-000000000001'};const first=(await(await f.create(body)).json()).data;
 const second=(await(await f.create(body)).json()).data;assert.equal(second.id,first.id);assert.equal(f.state.listings.length,2);
 assert.equal((await f.create({...body,company_id:null})).status,409);assert.equal((await f.create({...body,type:'location'})).status,409);
 assert.equal(f.state.listings[1].company_id,'buff');
});

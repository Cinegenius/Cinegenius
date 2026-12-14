import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import {publicMapPoint} from './places/public-map-point.ts';
import {navigateMessageView,navigateInboxView} from './message-navigation.ts';
const id='30000000-0000-4000-8000-000000000001';
function fixture(){
 const state={actor:'customer',fail:false,calls:[],company:{id:'company',slug:'own-rental',name:'Own Rental',owner_user_id:'owner',published:true},item:{id,company_id:'company',name:'Own camera',published:true}};
 const db={from(table){const filters=[];return{select(){return this;},eq(k,v){filters.push([k,v]);return this;},async maybeSingle(){state.calls.push({table,filters});const row=table==='companies'?state.company:state.item;return{data:row&&filters.every(([k,v])=>row[k]===v)?row:null,error:state.fail?{message:'unavailable'}:null};}};}};
 const load=(file,extra={})=>{const mod={exports:{}};const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;const mocks={'next/server':{NextResponse},'@/lib/db':{db},'@/lib/auth':{requireAuth:async()=>state.actor?{userId:state.actor}:NextResponse.json({},{status:401})},'@clerk/nextjs/server':{auth:async()=>({userId:state.actor})},'next/navigation':{redirect:url=>{throw Object.assign(Error('redirect'),{url});},notFound:()=>{throw Error('not-found');}},'next-intl/server':{getTranslations:async()=>key=>key},'react/jsx-runtime':{jsx:(_,p)=>p},...extra};new Function('require','module','exports',code)(name=>{assert.ok(Object.hasOwn(mocks,name),name);return mocks[name];},mod,mod.exports);return mod.exports;};
 const context=load('app/api/companies/contact-context/route.ts'),entry=load('app/companies/[slug]/message/page.tsx');
 return{state,get:(query={})=>context.GET(new NextRequest('https://fixture.invalid/api/companies/contact-context?'+new URLSearchParams({slug:'own-rental',recipient:'owner',equipment_id:id,...query}))),enter:()=>entry.default({params:Promise.resolve({slug:'own-rental'}),searchParams:Promise.resolve({equipment_id:id})})};
}
test('catalogue inquiry resolves only the current published provider and its own published item',async()=>{
 const f=fixture();const r=await f.get();assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/private, no-store/);assert.deepEqual((await r.json()).company,{name:'Own Rental',slug:'own-rental',item:{id,name:'Own camera',href:`/companies/own-rental/catalog/${id}`}});
 assert.equal((await f.get({recipient:'forged-owner'})).status,404);
 f.state.item.company_id='foreign';assert.equal((await f.get()).status,404);
 f.state.item.company_id='company';f.state.item.published=false;assert.equal((await f.get()).status,404);
 f.state.item.published=true;f.state.company.published=false;assert.equal((await f.get()).status,404);
});
test('anonymous, malformed and unavailable catalogue inquiry context never returns an identity',async()=>{
 const f=fixture();f.state.actor=null;assert.equal((await f.get()).status,401);assert.equal(f.state.calls.length,0);
 f.state.actor='customer';assert.equal((await f.get({equipment_id:'-'.repeat(36)})).status,400);
 f.state.fail=true;const r=await f.get();assert.equal(r.status,503);assert.equal((await r.json()).company,null);
});
test('article inquiry survives sign-in and routes to the owner; hidden or foreign items cannot create contact',async()=>{
 const f=fixture();f.state.actor=null;await assert.rejects(f.enter(),e=>new URL(new URL(e.url,'https://fixture.invalid').searchParams.get('redirect_url'),'https://fixture.invalid').searchParams.get('equipment_id')===id);
 f.state.actor='customer';await assert.rejects(f.enter(),e=>{const u=new URL(e.url,'https://fixture.invalid');assert.equal(u.pathname,'/messages');assert.equal(u.searchParams.get('to'),'owner');assert.equal(u.searchParams.get('equipment_id'),id);return true;});
 f.state.item.company_id='foreign';await assert.rejects(f.enter(),/not-found/);
});
test('catalogue map visibility is opt-in in the projection and uses only city centres',()=>{
 const row={catalog_source:'company_catalog',city:'Berlin, Deutschland',lat:1,lng:2};
 for(const value of [false,undefined,'true',null])assert.deepEqual(publicMapPoint({...row,catalog_map_visible:value}),{lat:null,lng:null});
 const visible=publicMapPoint({...row,catalog_map_visible:true});assert.notEqual(visible.lat,null);assert.notDeepEqual(visible,{lat:1,lng:2});
});

test('switching conversations or opening the inbox removes the previous company article context',()=>{
 const browser={location:new URL('https://fixture.invalid/messages?to=owner&company_slug=own-rental&equipment_id='+id),history:{state:null,pushState(state,unused,href){this.state=state;browser.location=new URL(href,browser.location);},replaceState(state,unused,href){this.pushState(state,unused,href);}}};
 navigateMessageView(browser,'customer',{conversationId:'other-conversation'});assert.equal(browser.location.searchParams.has('equipment_id'),false);assert.equal(browser.location.searchParams.has('company_slug'),false);
 navigateMessageView(browser,'customer',{recipientId:'owner',companySlug:'own-rental',equipmentId:id});assert.equal(browser.location.searchParams.get('equipment_id'),id);
 navigateInboxView(browser,'friends');assert.equal(browser.location.searchParams.has('equipment_id'),false);
});

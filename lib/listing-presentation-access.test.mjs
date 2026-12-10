/** Synthetic local SQL + actual page, metadata, access and projection code.
 * Child rendering is separately checked in browser; no real user/provider. */
import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import ts from 'typescript';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
let f;const req=createRequire(import.meta.url),owner='user_Alpha',other='user_Beta',providerCalls=[];
before(async()=>{f=await createWorkspaceBrowserFixture();await f.h.pg.exec('ALTER TABLE listings ADD COLUMN blocked_dates text[],ADD COLUMN floor_plan_url text;');});after(async()=>f?.close());
function page(type){const paths={location:'locations',prop:'props',vehicle:'vehicles'},m={exports:{}},translate=k=>k;translate.rich=k=>k;
 const mocks={'next-intl/server':{getTranslations:async()=>translate,getLocale:async()=>'de'},'@/lib/db':{db:f.db}};
 mocks['@/lib/managed-services-server']={getServiceListingProvider:async(row,viewer)=>{providerCalls.push(viewer);return{name:'SYNTHETIC public provider',contactUserId:null,kind:'profile',profileHref:null,imageUrl:null,service:null};}};
 mocks['@/lib/ratings']={fetchRatingSummaries:async()=>({})};
 const code=ts.transpileModule(readFileSync('app/'+paths[type]+'/[slug]/page.tsx','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 new Function('require','module','exports',code)(id=>{
  if(mocks[id])return mocks[id];if(id==='react/jsx-runtime')return req(id);
  if(id==='next/navigation')return{notFound(){throw Error('SYNTHETIC_NOT_FOUND')}};
  if(id==='@clerk/nextjs/server')return{auth:async()=>({userId:f.state.actor})};
  if(id==='next/link')return{__esModule:true,default:'Link'};
  if(id==='lucide-react')return new Proxy({},{get:(_,k)=>String(k)});
  if(id.startsWith('@/components/'))return{__esModule:true,default:id.split('/').at(-1)};
  if(id.startsWith('@/lib/'))return f.load(id.slice(2)+'.ts');throw Error('Unexpected page dependency '+id);
 },m,m.exports);return m.exports;
}
const props=(id,preview)=>({params:Promise.resolve({slug:id}),searchParams:Promise.resolve(preview===undefined?{}:{preview})});
function nodes(v,out=[]){if(Array.isArray(v))v.forEach(x=>nodes(x,out));else if(v&&typeof v==='object'){if(v.type)out.push(v);if(v.props)nodes(v.props.children,out);}return out;}
async function seed(type,company=null){const id=randomUUID();await f.h.pg.query('INSERT INTO listings(id,user_id,company_id,type,title,city,description,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)',[id,owner,company,type,'SYNTHETIC secret draft title','Berlin','SYNTHETIC public description',JSON.stringify({location_area:{lat:52.52,lng:13.405},private_notes:'NEVER_DISCLOSE',address:'PRIVATE_ADDRESS',production_credits:[{title:'SECRET_CREDIT',visibility:'private'}]})]);return id;}
async function publish(id){await f.h.pg.exec("SET cinegenius.offer_action='approve';SET cinegenius.offer_actor='user_Alpha'");try{await f.h.pg.query('UPDATE listings SET published=true WHERE id=$1',[id]);}finally{await f.h.pg.exec('RESET cinegenius.offer_action;RESET cinegenius.offer_actor');}}
for(const type of ['location','prop','vehicle']){
 test(type+': private normal link stays unavailable even for its owner, including metadata',async()=>{const id=await seed(type),p=page(type);f.state.actor=owner;assert.deepEqual(await p.generateMetadata(props(id)),{robots:{index:false,follow:false}});await assert.rejects(()=>p.default(props(id)),/SYNTHETIC_NOT_FOUND/);});
 test(type+': explicit owner preview renders only public fields, no JSON-LD/OG/canonical and no anonymous reuse',async()=>{const id=await seed(type),p=page(type);f.state.actor=owner;providerCalls.length=0;const meta=await p.generateMetadata(props(id,'true')),tree=await p.default(props(id,'true'));assert.equal(meta.robots.index,false);assert.equal(meta.openGraph,undefined);assert.equal(meta.alternates,undefined);assert.equal(nodes(tree).filter(n=>n.type==='JsonLd').length,0);assert.equal(nodes(tree).filter(n=>n.type==='ListingPreviewNotice').length,1);assert.doesNotMatch(JSON.stringify(tree),/NEVER_DISCLOSE|PRIVATE_ADDRESS|SECRET_CREDIT/);assert.ok(providerCalls.length>0);assert.ok(providerCalls.every(x=>x===null));assert.equal(p.dynamic,'force-dynamic');f.state.actor=null;await assert.rejects(()=>p.default(props(id,'true')),/SYNTHETIC_NOT_FOUND/);});
 test(type+': foreign viewer and ambiguous preview parameter cannot expose draft',async()=>{const id=await seed(type),p=page(type);f.state.actor=other;assert.equal((await p.generateMetadata(props(id,'true'))).title,undefined);await assert.rejects(()=>p.default(props(id,'true')),/SYNTHETIC_NOT_FOUND/);f.state.actor=owner;for(const value of ['false',['true'],'1'])await assert.rejects(()=>p.default(props(id,value)),/SYNTHETIC_NOT_FOUND/);});
 test(type+': normal published link is public for owner/guest; withdrawal removes both body and metadata',async()=>{const id=await seed(type),p=page(type);await publish(id);for(const actor of [owner,null]){f.state.actor=actor;const meta=await p.generateMetadata(props(id));assert.equal(meta.title,'SYNTHETIC secret draft title');assert.ok(meta.alternates.canonical);const tree=await p.default(props(id));assert.equal(nodes(tree).filter(n=>n.type==='JsonLd').length,1);assert.doesNotMatch(JSON.stringify(tree),/NEVER_DISCLOSE|PRIVATE_ADDRESS|SECRET_CREDIT/);}await f.h.pg.query('UPDATE listings SET published=false WHERE id=$1',[id]);assert.equal((await p.generateMetadata(props(id))).title,undefined);await assert.rejects(()=>p.default(props(id)),/SYNTHETIC_NOT_FOUND/);});
 test(type+': company viewer membership and old creator do not grant preview, accepted editor does',async()=>{const company=randomUUID();await f.h.pg.query("INSERT INTO companies(id,owner_user_id,published,name) VALUES($1,$2,true,'SYNTHETIC company')",[company,other]);await f.h.pg.query("INSERT INTO company_members(company_id,user_id,role,status) VALUES($1,$2,'viewer','accepted')",[company,owner]);const id=await seed(type,company),p=page(type);f.state.actor=owner;await assert.rejects(()=>p.default(props(id,'true')),/SYNTHETIC_NOT_FOUND/);await f.h.pg.query("UPDATE company_members SET role='editor' WHERE company_id=$1",[company]);assert.equal(nodes(await p.default(props(id,'true'))).filter(n=>n.type==='ListingPreviewNotice').length,1);await f.h.pg.query("DELETE FROM company_members WHERE company_id=$1",[company]);await assert.rejects(()=>p.default(props(id,'true')),/SYNTHETIC_NOT_FOUND/);});
}

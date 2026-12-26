import * as logoBackground from './company-logo-background.ts';
import * as occupationFocus from './crew-occupations.ts';
import * as occupationForm from './occupation-form.ts';
import * as departments from './departments.ts';
import * as occupationSearch from './occupation-search.ts';
import * as privacy from "./profile-privacy.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { runInNewContext } from 'node:vm';

import * as requestOrigin from "./request-origin.ts";
import { GenieError } from "./genie-error.ts";
import { createRequire } from "node:module";

const bounded = {};
const require = createRequire(import.meta.url);
const boundedCode = ts.transpileModule(readFileSync(new URL('./bounded-request.ts', import.meta.url), 'utf8'), {
  compilerOptions: {target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS},
}).outputText;
new Function('exports', 'require', boundedCode)(bounded, name =>
  name === "server-only" ? {} : name === "@/lib/genie-error" ? { GenieError } : require(name));

function endpoint({failCompanies=false,viewerId=null}={}) {
  const rows={
    listings:[...Array.from({length:40},(_,id)=>({id:`vehicle-${id}`,type:'vehicle',published:true,title:'Match'})),{id:'job',type:'job',published:true,title:'Match'},{id:'private-prop',type:'prop',published:false,title:'Private'}],
    profiles:[...Array.from({length:100},(_,id)=>({user_id:`private-${id}`,display_name:'Private match'})),{user_id:'public-last-page',display_name:'Public match'},{user_id:'members-only',display_name:'Member match'}],
    companies:[{id:'public-company',slug:'company',published:true,name:'Public company'},{id:'private-company',published:false,name:'Private company'}],
  };
  const queries=[];
  const db={from(table){let source=rows[table==='privacy_visible_listings'?'listings':table],from=0,to=Infinity;const conditions=[];const builder={select(){return builder},eq(key,value){conditions.push([key,value]);source=source.filter(row=>row[key]===value);return builder},or(){return builder},not(){return builder},neq(){return builder},order(){return builder},limit(count){to=count-1;return builder},range(a,b){from=a;to=b;return builder},then(resolve,reject){queries.push({table,from,to,conditions});return Promise.resolve({data:source.slice(from,to+1),error:failCompanies&&table==='companies'?new Error('offline'):null}).then(resolve,reject)}};return builder}};
  const exports={};
  const labels=()=>Object.assign(key=>key,{has:()=>true});
  const code=ts.transpileModule(readFileSync(new URL('../app/api/search/route.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  runInNewContext(code,{exports,process:{env:{NODE_ENV:"production"}},require(name){
    if(name==='@/lib/request-origin')return requestOrigin;
    if(name==='@/lib/bounded-request')return bounded;
    if(name==='@/lib/company-logo-background')return logoBackground;
    if(name==='@clerk/nextjs/server')return {auth:async()=>({userId:viewerId})};
    if(name==='@/lib/crew-occupations')return occupationFocus;
    if(name==='@/lib/occupation-form')return occupationForm;
    if(name==='@/lib/departments')return departments;
    if(name==='@/lib/occupation-search')return occupationSearch;
    if(name==='@/lib/profile-privacy')return privacy;
    if(name==='@/lib/profile-privacy-server')return {profileAccessFor:async (ids,viewer)=>new Map(ids.map(id=>[id,privacy.profileAccess({profile_visibility:id.startsWith('private-')?'private':id==='members-only'?'members':'public'},id,viewer)]))};
    if(name==='@/lib/db')return {db};
    if(name==='next-intl/server')return {getTranslations:async()=>labels(),getLocale:async()=>'de'};
    if(name==='next/server')return {NextResponse:{json:(body,init)=>({body,init})}};
    if(name==='@/lib/trust')return {getPrivateProfileIds:async ids=>new Set(ids.filter(id=>id.startsWith('private-')))};
    if(name==='@/lib/animal-taxonomy')return {animalProfileSearchValues:()=>[],animalCompanySearchFilter:()=>''};
    if(name==='@/lib/catering-taxonomy')return {getCateringProfileSearchValues:()=>[],isCateringSearchQuery:()=>false};
    if(name==='@/lib/safety-medical-taxonomy')return {safetyMedicalProfileValues:()=>[],safetyMedicalSearchTerms:()=>false};
    if(name==='@/lib/marketplaceCategories')return {marketplaceSearchCategories:()=>[]};
    if(name==='@/lib/places/catalog')return {placeSearchFilter:()=>'',placeReadFields:()=>({})};
    if(name==='@/lib/places/core')return {placeDisplay:()=>''};
    if(name==='@/lib/listing-price')return {listingPriceLabel:()=>''};
    throw new Error(name);
  }});
  return {post:(data, origin='https://cinegenius.co')=>exports.POST(new Request('https://cinegenius.co/api/search', {
    method:'POST', headers:{'content-type':'application/json',origin},body:JSON.stringify(data),
  })),get:type=>exports.GET({nextUrl:new URL(`https://fixture.invalid/api/search?q=match&type=${type}`)}),queries};
}

test('search facets represent each public type beyond the mixed result cap, including later public profiles',async()=>{
  const api=endpoint();const result=await api.get('all');
  assert.deepEqual(new Set(result.body.availableTypes),new Set(['vehicle','job','profile','company']));
  assert(result.body.results.some(row=>row.id==='public-last-page'));
  assert(!result.body.results.some(row=>row.id.startsWith('private')));
  assert(api.queries.some(query=>query.table==='profiles'&&query.from===100));
  for(const query of api.queries.filter(query=>['privacy_visible_listings','companies'].includes(query.table)))assert(query.conditions.some(([key,value])=>key==='published'&&value===true));
});
test('changing the selected search type retains other real choices and only returns the requested type',async()=>{
  const result=await endpoint().get('job');
  assert.deepEqual(Array.from(result.body.results,row=>row.id),['job']);
  assert.deepEqual(new Set(result.body.availableTypes),new Set(['vehicle','job','profile','company']));
  assert.equal(result.init.headers['Cache-Control'],'private, no-store');
});
test('query failures do not turn an available search type into an empty facet',async()=>{
  await assert.rejects(endpoint({failCompanies:true}).get('all'),/search_unavailable/);
});

test('global search includes member profiles only for a current authenticated viewer',async()=>{
 const guest=await endpoint().get('all');assert(!guest.body.results.some(row=>row.id==='members-only'));
 const member=await endpoint({viewerId:'signed-in'}).get('all');assert(member.body.results.some(row=>row.id==='members-only'));
 assert.equal(member.init.headers['Cache-Control'],'private, no-store');
});

test('POST accepts bounded search data and keeps the same access restrictions as legacy links', async () => {
  const api = endpoint();
  assert.equal((await api.post({ q:'match' }, 'https://example.org')).init.status, 403);
  assert.equal((await api.post({ q:'match', userId:'member' })).init.status, 400);
  assert.equal((await api.post({ q:'a'.repeat(42 * 1024) })).init.status, 413);
  assert.equal(api.queries.length, 0);
  const result = await api.post({q:'match'});
  assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
  assert.deepEqual(result.body, (await api.get('all')).body);
  assert(!result.body.results.some(row => row.id === 'members-only' || row.id.startsWith('private')));
});

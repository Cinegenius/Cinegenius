import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as model from './home-map.ts';
import * as privacy from './profile-privacy.ts';
import * as provider from './profile-provider-filters.ts';
import * as locations from './profile-locations.ts';
import * as locationServer from './profile-locations-server.ts';
import * as core from './places/core.ts';
import * as cityPoints from './places/public-map-point.ts';
import * as catalog from './places/catalog.ts';
const city=catalog.profilePlaceWriteFields('München, DE','geonames:2867714');
const branch=(id,location='Budapest, HU',selectedCityId='geonames:3054643',mapVisible=true,kind='branch')=>({id,location,selectedCityId,mapVisible,kind,label:''});
const settings=(additional=[],mapVisible=true)=>({version:1,primary:{label:'',mapVisible},additional});
const person=(id,extra={})=>({user_id:id,slug:id,display_name:id,profile_type:'crew',role:'Camera Operator',...city,...extra});
const company=(id,extra={})=>({id,slug:id,name:id,published:true,...city,...extra});
function load(file,deps){const js=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};new Function('require','module','exports',js)(name=>{assert.ok(name in deps,name);return deps[name]},m,m.exports);return m.exports;}
function fixture({profiles=[],companies=[],preferences=[],rules={},search,errorTable,privacyError=false}={}){
 const calls=[],accessCalls=[];const tables={profiles,companies,user_settings:preferences};
 const db={from(table){let rows=[...tables[table]],start=0,end=Infinity;const q={select(fields){calls.push({table,fields});return q},not(k,op,v){rows=rows.filter(r=>r[k]!==v);return q},neq(k,v){rows=rows.filter(r=>r[k]!==v);return q},eq(k,v){rows=rows.filter(r=>r[k]===v);return q},in(k,values){rows=rows.filter(r=>values.includes(r[k]));return q},order(k){rows.sort((a,b)=>String(a[k]).localeCompare(String(b[k])));return q},range(a,b){start=a;end=b;return q},abortSignal(signal){signal.throwIfAborted();return q},then(resolve){resolve({data:rows.slice(start,end+1),error:table===errorTable?{code:'failed'}:null})}};return q}};
 const deps={'server-only':{},'./db':{db},'./profile-privacy-server':{profileAccessFor:async(ids,viewer)=>{accessCalls.push({ids,viewer});if(privacyError)throw Error('privacy unavailable');return new Map(ids.map(id=>[id,privacy.profileAccess(rules[id]??null,id,viewer)]))}},'./profile-privacy':privacy,'./profile-provider-filters':provider,'./profile-locations-server':locationServer,'./profile-locations':locations,'./places/core':core,'./places/public-map-point':cityPoints,'./home-map':model,'./unified-search-server':{executeUnifiedSearch:search??(async plan=>({groups:[{area:plan.searches[0].area,results:[],nextOffset:null}]}))}};
 return {...load('./home-map-server.ts',deps),calls,accessCalls};
}
const run=f=>f.getHomeMapEntries('de',new AbortController().signal);
test('only public map facts leave the server, never original coordinates or contact fields',async()=>{
 const f=fixture({profiles:[person('one',{lat:12.12345,lng:34.12345,email:'private@invalid',phone:'private',address:'Secret street'})]});const rows=await run(f);assert.equal(rows.length,1);assert.notEqual(rows[0].lat,12.12345);assert.equal(rows[0].count,1);assert.deepEqual(Object.keys(rows[0]).sort(),['area','lat','lng','count'].sort());assert.doesNotMatch(JSON.stringify(rows),/one|private|Secret/);assert.ok(f.accessCalls.every(c=>c.viewer===null));
});
for(const [name,rule] of Object.entries({ghost:{ghost_mode:true},private:{profile_visibility:'private'},members:{profile_visibility:'members'},hiddenTown:{location_visibility:'hidden'},friendsTown:{location_visibility:'friends'},hiddenMap:{map_visibility:'hidden'},membersMap:{map_visibility:'members'}}))test(`${name} excludes all person locations`,async()=>{
 const f=fixture({profiles:[person('hidden',{crew:{location_settings:settings([branch('b',undefined,undefined,true,'base')])}})],rules:{hidden:rule}});assert.deepEqual(await run(f),[]);
});
test('homepage opt-out and malformed saved preference remain excluded',async()=>{const f=fixture({profiles:['default','optout','unknown','allowed'].map(id=>person(id)),preferences:[{user_id:'optout',show_in_home_crew:false},{user_id:'unknown',show_in_home_crew:null},{user_id:'allowed',show_in_home_crew:true}]});assert.equal((await run(f))[0].count,2);});
test('company-only accounts do not appear as Crew; only published companies appear',async()=>{const f=fixture({profiles:[person('firm',{role:null,profile_type:'company'})],companies:[company('public'),company('draft',{published:false})]});assert.deepEqual((await run(f)).map(r=>[r.area,r.count]),[['companies',1]]);});
test('main point and branch at same town become one point while other companies stay distinct',async()=>{const f=fixture({companies:[company('one',{location_settings:settings([branch('duplicate','München, DE','geonames:2867714'),branch('other')])}),company('two')]});const rows=await run(f);assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>r.count).sort(),[1,2]);});
test('disabled main location still allows a visible branch, not work areas or hidden branches',async()=>{const f=fixture({companies:[company('one',{location_settings:settings([branch('shown'),branch('hidden','Berlin, DE','geonames:2950159',false),branch('area','Paris, FR','geonames:2988507',false,'work_area')],false)})]});const rows=await run(f);assert.equal(rows.length,1);assert.equal(rows[0].lat,cityPoints.publicMapPoint({location:'Budapest, HU'}).lat);});
test('malformed settings and unknown towns cannot fall back to exact stored coordinates',async()=>{const f=fixture({companies:[company('bad',{location_settings:{version:1}}),{id:'unknown',name:'Unknown',city:'Unknown',published:true,lat:1,lng:2}]});assert.deepEqual(await run(f),[]);});
test('pagination includes old and new records beyond the first database batch',async()=>{const f=fixture({profiles:Array.from({length:251},(_,i)=>person('p'+String(i).padStart(3,'0')))});const rows=await run(f);assert.equal(rows.length,1);assert.equal(rows[0].count,251);});
test('all remaining domains continue every cursor and request city-only projection',async()=>{
 const calls=[];const f=fixture({search:async(plan,locale,viewer,signal,cursor,view,seed,filters,projection)=>{assert.equal(projection,'city');calls.push({area:plan.searches[0].area,...cursor,viewer,view});return{groups:[{results:[{id:`s${cursor.offset}`,sourceId:`s${cursor.offset}`,type:'location',title:'Allowed',subtitle:'München, DE',mapPoint:cityPoints.publicMapPoint(city)},{id:'unmapped',type:'location',mapPoint:null}],nextOffset:cursor.offset===0?180:null}]}}});const rows=await run(f);assert.equal(rows.length,7);assert.ok(rows.every(r=>r.count===2&&r.lat===cityPoints.publicMapPoint(city).lat));assert.ok(rows.every(r=>!('radiusMeters' in r)));assert.equal(calls.length,14);assert.ok(calls.every(c=>c.viewer===null&&c.view==='map'));assert.equal(new Set(calls.map(c=>c.area)).size,7);
});
for(const errorTable of ['profiles','companies','user_settings'])test(`failure reading ${errorTable} is explicit, never a partial successful map`,async()=>{await assert.rejects(()=>run(fixture({profiles:[person('one')],errorTable})));});
test('permission failure and request cancellation fail closed',async()=>{await assert.rejects(()=>run(fixture({privacyError:true})));const c=new AbortController();c.abort();await assert.rejects(()=>fixture().getHomeMapEntries('de',c.signal));});
test('stuck shared search cursor fails instead of looping',async()=>{await assert.rejects(()=>run(fixture({search:async()=>({groups:[{results:[],nextOffset:0}]})})),/pagination/);});
test('anonymous aggregation rejects invalid points and drops every source identity field',()=>{
 const input={id:'private-id',area:'crew',lat:48,lng:11,title:'Private name',email:'private@invalid',href:'/profile/private',image:'/photo'};
 const result=model.aggregateHomeMapPoints([input,{...input},{...input,id:'second'},{...input,id:'invalid',lat:999}]);
 assert.deepEqual(result,[{area:'crew',lat:48,lng:11,count:2}]);assert.doesNotMatch(JSON.stringify(result),/private|second|profile|photo|title|email/);
});
test('GET errors are non-cacheable, abort pending work and do not leak details',async()=>{
 let signal;const json=(body,options={})=>new Response(JSON.stringify(body),{...options,headers:{...options.headers,'Content-Type':'application/json'}});
 for(const fail of [false,true]){const route=load('../app/api/home/map/route.ts',{'next/server':{NextResponse:{json}},'next-intl/server':{getLocale:async()=>'de'},'@/lib/home-map-server':{getHomeMapEntries:async(locale,s)=>{signal=s;if(fail)throw Error('private detail');return[]}}});const response=await route.GET(new Request('https://example.invalid/api/home/map'));assert.equal(response.status,fail?503:200);assert.match(response.headers.get('Cache-Control'),/no-store/);assert.equal(response.headers.get('Vercel-CDN-Cache-Control'),'no-store');assert.doesNotMatch(await response.text(),/private detail/);if(fail)assert.equal(signal.aborted,true);}
});

for(const locale of ['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk'])test(`anonymous city projection is locale-stable: ${locale}`,async()=>{
 const f=fixture({search:async()=>({groups:[{results:[{id:'private-id',type:'location',title:'private name',subtitle:core.placeDisplay(city,'',locale),mapPoint:cityPoints.publicMapPoint(city)}],nextOffset:null}]})});
 const rows=await f.getHomeMapEntries(locale,new AbortController().signal);assert.equal(rows.length,7);assert.ok(rows.every(row=>row.lat===cityPoints.publicMapPoint(city).lat));assert.doesNotMatch(JSON.stringify(rows),/private|radiusMeters/);
});

test('verified Brazilian city points are not lost by reparsing a translated city-region-country label',async()=>{
 const f=fixture({search:async(plan,locale,viewer,signal,cursor,view,seed,filters,projection)=>{
 assert.equal(projection,'city');return {groups:[{results:[{id:'brazil',subtitle:'Campinas, São Paulo, Brasilien',mapPoint:{lat:-22.90556,lng:-47.06083}}],nextOffset:null}]};
 }});const rows=await run(f);assert.equal(rows.length,7);assert.ok(rows.every(row=>row.lat===-22.90556&&row.lng===-47.06083));
});

for (const visible of [true,false]) test(`world map counts crew only at primary location; visible=${visible}`,async()=>{
 const raw=person('multi',{crew:{location_settings:settings([
   branch('budapest',undefined,undefined,true,'base'),
   branch('berlin','Berlin, DE','geonames:2950159',true,'base')
 ],visible)}});
 const before=JSON.stringify(raw), rows=await run(fixture({profiles:[raw]}));
 assert.equal(rows.length,visible?1:0);
 if(visible) { assert.equal(rows[0].count,1);assert.equal(rows[0].lat,cityPoints.publicMapPoint(city).lat); }
 assert.equal(JSON.stringify(raw),before);
});

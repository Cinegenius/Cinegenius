import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as taxonomy from './organization-taxonomy.ts';
import * as filters from './organization-directory-filters.ts';
import * as countries from './browse-country.ts';
import * as core from './places/core.ts';
import * as points from './places/public-map-point.ts';
import * as geography from './browse-geography.ts';
import {placeWriteFields} from './places/catalog.ts';

const org=(id,city='Berlin',country='DE',extra={})=>({id,slug:id,name:id,logo_url:null,moderation_status:'approved',city,...placeWriteFields(`${city}, ${country}`),...extra});
const defaults={country:'',city:'',q:'',page:1};
function fixture(rows,options={}){
 const calls=[];
 const db={from(table){const call={table,where:[],orders:[],from:0,to:Infinity};const q={
  select(fields,opts){call.fields=fields;call.count=opts?.count;return q},
  eq(...args){call.where.push(['eq',...args]);return q},or(value){call.where.push(['or',value]);return q},ilike(...args){call.where.push(['ilike',...args]);return q},
  overlaps(...args){call.where.push(['overlaps',...args]);return q},
  order(key,options){call.orders.push([key,options]);return q},range(from,to){call.from=from;call.to=to;return q},abortSignal(signal){call.signal=signal;return q},
  async then(resolve,reject){try{calls.push(call);call.signal.throwIfAborted();if(options.gate)await options.gate(call);
   let selected=rows;
   for(const [method,key,value] of call.where){if(method==='eq')selected=selected.filter(row=>row[key]===value);
    if(method==='or'){
     if(key==='place_country_code.is.null,place_country_code.eq.""')selected=selected.filter(row=>!row.place_country_code);
     else if(key==='and(place_country_code.eq.DE)')selected=selected.filter(row=>row.place_country_code==='DE');
     else if(key==='or(place_country_code.is.null,place_country_code.neq.DE)')selected=selected.filter(row=>row.place_country_code!=='DE');
     else assert.fail('Unexpected geographic fixture clause: '+key);
    }
    if(method==='overlaps')selected=selected.filter(row=>value.some(item=>row[key]?.includes(item)));
    if(method==='ilike')selected=selected.filter(row=>row[key].toLocaleLowerCase().includes(value.slice(1,-1).toLocaleLowerCase()));}
   if(call.orders[0]?.[0]==='name')selected=[...selected].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
   else if(call.orders[0]?.[0]==='created_at' && selected.every(row=>row.created_at))selected=[...selected].sort((a,b)=>b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id));
   const result={data:selected.slice(call.from,call.to+1),count:call.count==='exact'?selected.length:null,error:options.error?{}:null};
   return resolve(result);
  }catch(error){return reject(error)}}
 };return q}};
 const mocks={'./organization-taxonomy':taxonomy,'server-only':{},'@/lib/db':{db},'@/lib/browse-country':countries,'@/lib/places/core':core,'@/lib/places/public-map-point':points,'./organization-directory-filters':filters,'./browse-geography':geography};
 const mod={exports:{}};const source=ts.transpileModule(readFileSync('lib/organization-directory.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',source)(id=>{assert.ok(id in mocks,id);return mocks[id]},mod,mod.exports);
 return {calls,read:(params={},signal=AbortSignal.timeout(10000))=>mod.exports.organizationDirectory({...defaults,...params},'de',signal,options.preferred??null)};
}

test('organization city choices inspect the full approved country pool, while results and exact counts are filtered before paging',async()=>{
 const rows=[...Array.from({length:260},(_,i)=>org(`berlin-${i}`)),org('hamburg','Hamburg'),org('vienna','Wien','AT'),org('private','München','DE',{moderation_status:'draft'})];
 const f=fixture(rows),page=await f.read({country:'DE',page:11});
 assert.equal(page.count,261);assert.equal(page.organizations.length,21);assert.equal(page.hasMore,false);
 assert.equal(page.cities.length,2);assert.ok(page.cities.some(city=>city.label==='Hamburg'));
 const hamburg=page.cities.find(city=>city.label==='Hamburg').value;
 const filtered=await f.read({country:'DE',city:hamburg});assert.equal(filtered.count,1);assert.deepEqual(filtered.organizations.map(row=>row.id),['hamburg']);
 assert.ok(filtered.organizations[0].lat!==null);
 assert.ok(f.calls.some(call=>!call.count&&call.from===250));
 assert.ok(f.calls.every(call=>call.table==='organizations'&&call.where.some(item=>item[1]==='moderation_status'&&item[2]==='approved')));
 assert.ok(f.calls.every(call=>!/(email|phone|members|user_id|address)/.test(call.fields)));
});

test('same-name unverified cities stay separate by country; unknown seats stay in the list without invented coordinates',async()=>{
 const legacy=(id,country)=>org(id,'Springfield',country,{place_status:'pending',place_city_id:null,place_city_name:null,place_country_code:country});
 const f=fixture([legacy('us','US'),legacy('ca','CA'),org('unknown','',null,{city:'Unbekannter Ort',place_status:'pending',place_city_id:null,place_city_name:null,place_country_code:null})]);
 const all=await f.read();assert.equal(all.count,3);assert.equal(all.cities.length,3);
 const selected=await f.read({city:'text:CA:Springfield'});assert.deepEqual(selected.organizations.map(row=>row.id),['ca']);
 const missing=await f.read({country:core.UNASSIGNED_COUNTRY});assert.deepEqual(missing.organizations.map(row=>row.id),['unknown']);
 assert.equal(missing.organizations[0].lat,null);assert.equal(missing.organizations[0].lng,null);
 assert.equal(all.cities.filter(city=>city.label.startsWith('Springfield')).length,2);assert.notEqual(all.cities[0].label,all.cities[1].label);
});

test('search, no matches, page links and URL escaping preserve the selected country and city',async()=>{
 const f=fixture([org('Camera & Film'),org('Other')]);assert.equal((await f.read({q:'camera'})).count,1);
 const empty=await f.read({q:'absent'});assert.equal(empty.count,0);assert.deepEqual(empty.organizations,[]);
 const url=new URL(filters.organizationDirectoryHref({country:'DE',city:'text:DE:A & B',q:'Foto & Film',page:3}),'https://example.test');
 assert.equal(url.searchParams.get('city'),'text:DE:A & B');assert.equal(url.searchParams.get('q'),'Foto & Film');assert.equal(url.searchParams.get('page'),'3');assert.equal(url.searchParams.get('country'),'DE');
 assert.equal(new URL(filters.organizationDirectoryHref(defaults),'https://example.test').searchParams.get('country'),'all');
});

test('facet and result reads start independently; cancellation, query errors and malformed filters never become successful empty lists',async()=>{
 const gate=Promise.withResolvers(),f=fixture([org('one')],{gate:call=>call.count?undefined:gate.promise});
 const pending=f.read();await new Promise(resolve=>setImmediate(resolve));assert.equal(f.calls.length,2);gate.resolve();assert.equal((await pending).count,1);
 await assert.rejects(()=>fixture([],{error:true}).read(),/unavailable/);
 const aborted=new AbortController();aborted.abort();await assert.rejects(()=>fixture([]).read({},aborted.signal));
 for(const params of [{country:'invented-country'},{page:0},{page:1.2},{q:'x'.repeat(121)},{city:'text:bad:Paris'},{city:'id:'},{q:'\u0000'}]){
  const invalid=fixture([]);await assert.rejects(()=>invalid.read(params));assert.equal(invalid.calls.length,0);
 }
});


test('automatic country priority precedes pagination while explicit global selection preserves source order',async()=>{
 const rows=[...Array.from({length:30},(_,i)=>org(`at-${i}`,'Wien','AT')),...Array.from({length:30},(_,i)=>org(`de-${i}`))];
 const f=fixture(rows,{preferred:{country:'DE',region:'',city:''}});
 const first=await f.read({automatic:true}),second=await f.read({automatic:true,page:2});
 assert.equal(first.count,60);assert.equal(first.organizations.length,24);assert.ok(first.organizations.every(row=>row.country==='DE'));
 assert.equal(second.organizations.length,24);assert.deepEqual(second.organizations.slice(0,6).map(row=>row.id),rows.slice(54).map(row=>row.id));assert.ok(second.organizations.slice(6).every(row=>row.country==='AT'));
 const global=await f.read({automatic:false});assert.ok(global.organizations.every(row=>row.country==='AT'));
 const automaticURL=new URL(filters.organizationDirectoryHref({...defaults,automatic:true,page:2,q:'Kamera'}),'https://example.test');
 assert.equal(automaticURL.searchParams.has('country'),false);assert.equal(automaticURL.searchParams.get('page'),'2');assert.equal(automaticURL.searchParams.get('q'),'Kamera');
 const globalURL=new URL(filters.organizationDirectoryHref({...defaults,automatic:false,page:2}),'https://example.test');assert.equal(globalURL.searchParams.get('country'),'all');
});


test('category facets include every approved page, count multiple topics once and exclude private/invalid categories', async () => {
 const rows=[...Array.from({length:260},(_,i)=>org(`Film ${String(i).padStart(3,'0')}`,'Berlin','DE',{topics:['industry']})),org('Last school','Hamburg','DE',{topics:['education','technology','education','bogus']}),org('France fund','Paris','FR',{topics:['funding']}),org('Secret','Paris','FR',{topics:['networking'],moderation_status:'draft'})];
 const f=fixture(rows),data=await f.read({country:'DE',sort:'name'});
 assert.equal(data.count,261);assert.equal(data.organizations.length,24);
 assert.deepEqual(data.topics,[{value:'industry',count:260},{value:'education',count:1},{value:'technology',count:1}]);
 assert.deepEqual(data.countries,[{value:'DE',count:261},{value:'FR',count:1}]);
 for(const topic of ['education','technology']){
  const selected=await f.read({country:'DE',topic,sort:'name'});
  assert.equal(selected.count,1);assert.equal(selected.organizations[0].name,'Last school');
  assert.deepEqual(selected.organizations[0].topics,['education','technology']);
  assert.equal(selected.cities.length,1);assert.equal(selected.cities[0].label,'Hamburg');
 }
 assert.equal((await f.read({topic:'networking'})).count,0);
});

test('alphabetical and newest ordering are applied before pagination and explicit sorting ignores geographic preference',async()=>{
 const rows=Array.from({length:30},(_,i)=>org(`Org ${String(29-i).padStart(2,'0')}`,i%2?'Berlin':'Wien',i%2?'DE':'AT',{created_at:`2026-12-${String(i+1).padStart(2,'0')}`}));
 const f=fixture(rows,{preferred:{country:'DE',region:'',city:''}});
 const first=await f.read({sort:'name',automatic:true}),last=await f.read({sort:'name',page:2});
 assert.equal(first.organizations[0].name,'Org 00');assert.equal(first.organizations[23].name,'Org 23');
 assert.equal(last.organizations[0].name,'Org 24');assert.equal(last.organizations.length,6);
 assert.equal(new Set([...first.organizations,...last.organizations].map(item=>item.id)).size,30);
 assert.equal((await f.read({sort:'newest'})).organizations[0].name,'Org 00');
 assert.equal(first.count,30);
});

test('combined country/category/city/search filtering retains unassigned records in the global directory',async()=>{
 const f=fixture([org('Berlin school','Berlin','DE',{topics:['education']}),org('Berlin fund','Berlin','DE',{topics:['funding']}),org('Vienna school','Wien','AT',{topics:['education']}),org('Unknown','',null,{topics:[],place_country_code:null,place_city_id:null,place_city_name:null,place_status:'pending'})]);
 const data=await f.read({country:'DE',topic:'education'});
 assert.equal((await f.read({country:'DE',topic:'education',city:data.cities[0].value,q:'school'})).count,1);
 assert.equal((await f.read({country:'DE',topic:'education',q:'absent'})).count,0);
 assert.equal((await f.read()).count,4);assert.equal((await f.read({country:'unassigned'})).count,1);
 assert.ok((await f.read()).countries.some(item=>item.value==='unassigned'&&item.count===1));
});

test('URL defaults are worldwide alphabetical and malformed filter values normalize without crashing',()=>{
 assert.deepEqual(filters.parseOrganizationDirectoryFilters({}),{country:'',city:'',q:'',page:1,topic:'',sort:'name',automatic:false});
 const input=filters.parseOrganizationDirectoryFilters({country:'Deutschland',topic:'education',sort:'newest',page:'3',q:'  Film & TV  ',city:'text:DE:Berlin'});
 const url=new URL(filters.organizationDirectoryHref(input),'https://example.test');
 assert.deepEqual(filters.parseOrganizationDirectoryFilters(Object.fromEntries(url.searchParams)),input);
 const bad=filters.parseOrganizationDirectoryFilters({country:['DE','FR'],topic:'private',city:'id:',q:'a\u0000b',sort:'rating',page:'Infinity'});
 assert.equal(bad.country,'');assert.equal(bad.topic,'');assert.equal(bad.city,'');assert.equal(bad.q,'ab');assert.equal(bad.sort,'name');assert.equal(bad.page,10000);
});

test('direct invalid topic or sort never reaches the database',async()=>{
 for(const params of [{topic:'private'},{topic:'education',topics:['education','private']},{sort:'random'}]){const f=fixture([]);await assert.rejects(()=>f.read(params),/invalid/);assert.equal(f.calls.length,0);}
});

test('several organization topics use a union before pagination and keep country and city facets unique',async()=>{
 const input=filters.parseOrganizationDirectoryFilters({topic:['education','industry','education','unknown'],page:'2'});
 assert.deepEqual(filters.organizationTopics(input),['education','industry']);
 const url=new URL(filters.organizationDirectoryHref(input),'https://example.test');
 assert.deepEqual(url.searchParams.getAll('topic'),['education','industry']);
 assert.equal(url.searchParams.get('page'),'2');
 const rows=Array.from({length:24},(_,i)=>org('Academy '+i,'Berlin','DE',{topics:['education','industry']}));
 rows.push(org('Werkstatt','Wien','AT',{topics:['industry']}),org('Unrelated','Hamburg','DE',{topics:['funding']}));
 const result=await fixture(rows).read(input);
 assert.equal(result.count,25);
 assert.deepEqual(result.organizations.map(r=>r.name),['Werkstatt']);
 assert.deepEqual(result.countries.map(r=>r.count),[24,1]);
 assert.equal(result.cities.length,2);
 assert.equal((await fixture(rows).read({...input,country:'AT',page:1})).count,1);
});

test('search and city scope organization topics, while changing a country clears the city',async()=>{
 const f=fixture([org('Academy','Berlin','DE',{topics:['education']}),org('Fund','Berlin','DE',{topics:['funding']}),
   org('Other','Hamburg','DE',{topics:['industry']}),org('Academy Vienna','Wien','AT',{topics:['networking']})]);
 const berlin=(await f.read({country:'DE',q:'Academy'})).cities[0].value;
 const selected=await f.read({country:'DE',city:berlin,q:'Academy'});
 assert.deepEqual(selected.topics.map(t=>t.value),['education']);
 assert.deepEqual(selected.countries.map(t=>t.value).sort(),['AT','DE']);
 const variants=await f.read({country:'DE',city:berlin,topic:'education'});
 assert.deepEqual(variants.topics.map(t=>t.value).sort(),['education','funding']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {directorySections,readDirectorySections,OFFER_DIRECTORY_PREVIEW_SIZE} from './directory-sections.ts';
import {locationSectionKey,LOCATION_SECTION_ORDER} from './location-directory-sections.ts';
import {LOCATION_CATEGORIES} from './location-categories.ts';
import {DEPARTMENTS,MARKETPLACE_SECTION_ORDER} from './marketplaceCategories.ts';
import {marketplaceSectionKey} from './marketplace-browse.ts';
import {DEFAULT_LOCATION_LANDING_FILTERS,filterLandingLocations,locationLandingParams,readLocationLandingFilters} from './locations-landing-filters.ts';

test('location previews cover every stored type and unknown values once, including old categories after 300 newer rows',()=>{
 const rows=[...Array.from({length:301},(_,i)=>({id:`new${i}`,type:'Studio'})),...LOCATION_CATEGORIES.map((c,i)=>({id:`type${i}`,type:c.value})),{id:'legacy',type:' Filmstudio '},{id:'custom',type:'Original place'},{id:'empty',type:''}];
 const sections=directorySections(rows,r=>locationSectionKey(r.type),LOCATION_SECTION_ORDER);
 assert.equal(sections[0].id,'Studio');assert.equal(sections[0].rows.length,3);
 for(const row of rows)assert.ok(sections.some(s=>s.id===locationSectionKey(row.type)),row.type);
 assert.equal(new Set(sections.map(s=>s.id)).size,sections.length);
 assert.ok(sections.find(s=>s.id==='Medizin'));assert.equal(locationSectionKey('Fotostudio'),'Studio');
 const before=JSON.stringify(rows);directorySections(rows,r=>locationSectionKey(r.type),LOCATION_SECTION_ORDER);assert.equal(JSON.stringify(rows),before);
});
test('location previews follow a fixed order, skip empty sections and keep each row in its incoming order',()=>{
 const rows=['Speziallocation','Zahnarztpraxis','Industrie','Büro','Hotel','Sport','Gastronomie','Wohnen','Fotostudio','Sport','Filmstudio'].map((type,id)=>({id,type}));
 const sections=directorySections(rows,row=>locationSectionKey(row.type),LOCATION_SECTION_ORDER,OFFER_DIRECTORY_PREVIEW_SIZE);
 assert.deepEqual(sections.map(section=>section.id),['Studio','Wohnen','Gastronomie','Sport','Hotel','Büro','Industrie','Medizin','Speziallocation']);
 assert.deepEqual(sections[0].rows,[rows[8],rows[10]]);
 assert.deepEqual(sections[3].rows,[rows[5],rows[9]]);
 const canonical=[...new Set(LOCATION_CATEGORIES.map(row=>locationSectionKey(row.value))),'__other'];
 assert.deepEqual([...LOCATION_SECTION_ORDER].sort(),canonical.sort());
 assert.deepEqual(LOCATION_SECTION_ORDER.slice(-2),['Speziallocation','__other']);
});
test('all marketplace categories have a stable section and vehicle type wins over inconsistent legacy data',()=>{
 for(const dept of DEPARTMENTS)for(const g of dept.groups)assert.equal(marketplaceSectionKey({type:dept.id==='fahrzeuge'?'vehicle':'prop',category:g.id}),dept.id);
 assert.equal(marketplaceSectionKey({type:'vehicle',category:'licht-signal'}),'fahrzeuge');
 assert.equal(marketplaceSectionKey({type:'prop',category:'Unknown original'}),'__other');
 assert.equal(marketplaceSectionKey({type:'prop',category:' LED '}),'__other','unsupported stored spelling must use the same fallback as the database filter');
 const rows=[{type:'prop',category:'ton-mikrofone',price:1},{type:'prop',category:'kamera-kameras',price:900},{type:'prop',category:'licht-signal',price:20}];
 assert.deepEqual(directorySections(rows,marketplaceSectionKey,MARKETPLACE_SECTION_ORDER).map(s=>s.id),['kamera','licht','ton']);
});
test('marketplace previews interleave departments in a fixed order without moving offers within a row',async()=>{
 const first=['kamera','kostuem','requisiten','licht','fahrzeuge','ton','maske','dienstleistungen','grip','stunts','catering'];
 assert.deepEqual(MARKETPLACE_SECTION_ORDER.slice(0,first.length),first);
 assert.deepEqual([...MARKETPLACE_SECTION_ORDER].sort(),[...DEPARTMENTS.map(d=>d.id),'__other'].sort());
 assert.equal(MARKETPLACE_SECTION_ORDER.at(-1),'__other');

 const rows=['licht-led','kamera-filter','kostuem-jacken','fahrzeuge-pkw','kamera-kameras','requisiten-stuehle','ton-ansteck','unknown']
   .map(category=>({category,type:category==='fahrzeuge-pkw'?'vehicle':'prop'}));
 const local=directorySections(rows,marketplaceSectionKey,MARKETPLACE_SECTION_ORDER,OFFER_DIRECTORY_PREVIEW_SIZE);
 assert.deepEqual(local.map(s=>s.id),[...first.slice(0,6),'__other']);
 assert.deepEqual(local[0].rows,[rows[1],rows[4]]);
 assert.deepEqual(local[1].rows,[rows[2]]);
 const remote=await readDirectorySections(MARKETPLACE_SECTION_ORDER,async id=>rows.filter(row=>marketplaceSectionKey(row)===id),OFFER_DIRECTORY_PREVIEW_SIZE);
 assert.deepEqual(remote,local);
});
test('opening a location section preserves geography and detail filters; studio and medical subtypes stay reachable',()=>{
 const base={...DEFAULT_LOCATION_LANDING_FILTERS,country:'DE',cityText:'Berlin',section:'Studio',power:'1'};
 assert.deepEqual(readLocationLandingFilters(Object.fromEntries(locationLandingParams(base))),base);
 const make=(type,city='Berlin',power=true)=>({type,city,title:type,price:0,priceOnRequest:true,rating:0,place_country_code:'DE',metadata:{power_available:power}});
 assert.deepEqual(filterLandingLocations([make('Filmstudio'),make('Fotostudio'),make('Studio','Berlin',false),make('Studio','München'),make('Krankenhaus')],base,x=>x).map(r=>r.type),['Filmstudio','Fotostudio']);
 assert.equal(filterLandingLocations([make('Krankenhaus')],{...base,section:'Medizin'},x=>x).length,1);
});
test('parallel preview reads are bounded, preserve catalogue order and omit empty sections',async()=>{
 let active=0,max=0;const finished=[];
 const result=await readDirectorySections(['first','empty','third','fourth','last'],async(id,limit)=>{
  assert.equal(limit,3);max=Math.max(max,++active);await new Promise(r=>setTimeout(r,id==='first'?20:1));active--;finished.push(id);return id==='empty'?[]:[1,2,3,4].map(n=>({id:`${id}${n}`}));
 });
 assert.ok(max<=3);assert.equal(active,0);assert.notEqual(finished[0],'first');assert.deepEqual(result.map(s=>s.id),['first','third','fourth','last']);assert.ok(result.every(s=>s.rows.length===3));
});
test('partial category read failure is not reported as a complete directory',async()=>{
 await assert.rejects(readDirectorySections(['ok','broken'],async id=>{if(id==='broken')throw new Error('unavailable');return [{id}];}),/unavailable/);
});

test('failed previews stop scheduling new categories after the active reads',async()=>{
 const calls=[];await assert.rejects(readDirectorySections(Array.from({length:16},(_,i)=>String(i)),async id=>{calls.push(id);if(id==='0')throw new Error('down');await new Promise(r=>setTimeout(r,5));return[];}),/down/);
 await new Promise(r=>setTimeout(r,25));assert.ok(calls.length<=3);
});

test('six offer previews retain category order and source order, while apps retain three',async()=>{
 const rows=Array.from({length:20},(_,i)=>({id:i,category:i<10?'first':'second'}));
 const order=['empty','second','first'];
 const local=directorySections(rows,r=>r.category,order,OFFER_DIRECTORY_PREVIEW_SIZE);
 assert.deepEqual(local.map(s=>s.rows.map(r=>r.id)),[[10,11,12,13,14,15],[0,1,2,3,4,5]]);
 let active=0,max=0;
 const remote=await readDirectorySections(order,async(id,limit)=>{
   assert.equal(limit,6);max=Math.max(max,++active);
   await new Promise(resolve=>setTimeout(resolve,1));active--;
   return rows.filter(row=>row.category===id);
 },OFFER_DIRECTORY_PREVIEW_SIZE);
 assert.deepEqual(remote,local);assert.ok(max<=3);
 assert.deepEqual(directorySections(rows,r=>r.category,order).map(s=>s.rows.length),[3,3]);
});

import {matchesSearchPlace} from './unified-search-matching.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {normalizeLocationSettings, publicLocationFields} from './profile-locations-server.ts';
import {emptyLocationSettings, readLocationSettings, swapPrimaryLocation, mappedLocations} from './profile-locations.ts';
import {profileAccess, projectProfilePrivacy} from './profile-privacy.ts';
import {profilePlaceWriteFields} from './places/catalog.ts';
import {placeOptions, placeSearchMatches} from './places/core.ts';
import {publicMapPoint} from './places/public-map-point.ts';
import {matchesBrowsePlace, matchesBrowseLocation, browseRadiusCenter} from './browse-radius.ts';
import {directoryLocationItems, directoryEntityCounts} from './directory-location-items.ts';
import {normalizeQuickStartDraft, START_QUICK_START_DRAFT} from './quick-start-flow.ts';
import {setupProfilePayload} from './provider-profile-setup.ts';
import {sanitizePersonalDraft} from './places/personal-draft.ts';
const city=(location,selectedCityId)=>({location,selectedCityId});
const munich=city('München, DE','geonames:2867714'),budapest=city('Budapest, HU','geonames:3054643'),berlin=city('Berlin, DE','geonames:2950159');
const extra=(id,place,kind='branch',mapVisible=true,label='')=>({id,...place,kind,mapVisible,label});
const settings=(additional=[],mapVisible=true)=>({version:1,primary:{label:'',mapVisible},additional});
const companySettings=()=>settings([extra('hu',budapest,'branch',true,'Budapest'),extra('de',berlin,'work_area',false)]);
const company=()=>{const raw={id:'company',name:'Own test company',...profilePlaceWriteFields(munich.location,munich.selectedCityId),location_settings:companySettings()};return {...raw,...publicLocationFields(raw,'de',true)}};
const crew=()=>({user_id:'owner',...profilePlaceWriteFields(munich.location,munich.selectedCityId),crew:{experience_years:5,location_settings:settings([extra('hu',budapest,'base'),extra('de',berlin,'work_area',false)])}});
const project=(rules,viewer=null,friend=false)=>{const row=projectProfilePrivacy(crew(),profileAccess(rules,'owner',viewer,friend));return {...row,...publicLocationFields(row)}};
test('legacy profiles retain their main town and map preference defaults',()=>{assert.deepEqual(readLocationSettings(null),emptyLocationSettings());const row=profilePlaceWriteFields(munich.location,munich.selectedCityId);const result=publicLocationFields(row);assert.equal(result.additional_locations.length,0);assert.equal(result.lat,publicMapPoint(row).lat);});
test('canonical international branch identity and label survive a save',()=>{const value=normalizeLocationSettings(companySettings(),true);assert.equal(value.additional[0].selectedCityId,budapest.selectedCityId);assert.equal(value.additional[0].label,'Budapest');});
test('client coordinates, addresses and forged country metadata are discarded',()=>{const value=companySettings();Object.assign(value.additional[0],{lat:1,lng:2,address:'private',place_country_code:'US'});const parsed=normalizeLocationSettings(value,true);assert.equal('lat' in parsed.additional[0],false);const projected=publicLocationFields({location_settings:parsed},'de',true).additional_locations[0];assert.equal(projected.place_country_code,'HU');assert.notEqual(projected.lat,1);assert.equal('address' in projected,false);});
for(const [name,change] of [
 ['unknown version',v=>v.version=2],['missing main preference',v=>delete v.primary.mapVisible],['invalid map value',v=>v.primary.mapVisible='yes'],
 ['duplicate id',v=>v.additional.push({...v.additional[0],...berlin})],['duplicate branch',v=>v.additional.push({...v.additional[0],id:'other'})],
 ['wrong city identity',v=>v.additional[0].selectedCityId=munich.selectedCityId],['private street',v=>v.additional[0].location='Teststraße 12, München, DE'],
 ['work area pin',v=>v.additional[0].kind='work_area'],['too many places',v=>v.additional=Array.from({length:21},(_,i)=>({...v.additional[0],id:String(i),label:String(i)}))],
 ['wrong company type',v=>v.additional[0].kind='base'],['missing country',v=>{v.additional[0].location='Unknown town';v.additional[0].selectedCityId=''}],
])test(`rejects ${name} before persistence`,()=>{const value=companySettings();change(value);assert.equal(normalizeLocationSettings(value,true),null)});
test('personal place labels cannot become another private address field',()=>{const value=crew().crew.location_settings;value.additional[0].label='private';assert.equal(normalizeLocationSettings(value),null)});
test('unconfirmed city can be saved without inventing a map point',()=>{const value=settings([extra('unknown',city('Unlistedownexample, DE',''),'base')]);assert.ok(normalizeLocationSettings(value));const point=publicLocationFields({crew:{location_settings:value}}).additional_locations[0];assert.equal(point.lat,null);assert.equal(point.lng,null);});
test('main map disabled does not hide a deliberately visible branch',()=>{const row=company();row.location_settings.primary.mapVisible=false;const result=publicLocationFields(row,'de',true);assert.equal(result.lat,null);assert.equal(typeof result.additional_locations[0].lat,'number');assert.equal(result.additional_locations[1].lat,null)});
for(const [label,rules,viewer,friend] of [['ghost',{ghost_mode:true},'friend',true],['hidden location',{location_visibility:'hidden'},'member',false],['friends-only location',{location_visibility:'friends'},'stranger',false],['members-only profile',{profile_visibility:'members'},null,false]])test(`${label} removes every extra before discovery`,()=>{const row=project(rules,viewer,friend);assert.equal(row.additional_locations.length,0);assert.equal(row.crew.location_settings,null);assert.equal(matchesBrowsePlace(row,{country:'HU',region:'',city:''}),false);assert.equal(row.lat,null)});
test('map-hidden profiles keep permitted town text but no point at any base',()=>{const row=project({map_visibility:'hidden'});assert.equal(row.additional_locations.length,2);assert.equal(row.lat,null);assert.ok(row.additional_locations.every(p=>p.lat===null&&p.lng===null));});
test('accepted friends retain allowed secondary bases, owner settings are not mutated',()=>{const raw=crew(),before=JSON.stringify(raw);const row=project({location_visibility:'friends',map_visibility:'friends'},'friend',true);assert.equal(row.additional_locations[0].lat,null);assert.equal(row.additional_locations[0].place_city_id,budapest.selectedCityId);assert.equal(typeof row.lat,'number');assert.equal(JSON.stringify(raw),before);});
test('branch and work area filter options and spelling aliases use canonical city identities',()=>{const row=company();assert.ok(placeOptions([row],'country','de').some(o=>o.value==='HU'));assert.ok(placeOptions([row],'city','de','HU').some(o=>o.value===budapest.selectedCityId));assert.ok(placeSearchMatches(row,'Budapest'));assert.ok(matchesBrowsePlace(row,{country:'DE',region:'',city:berlin.selectedCityId}));assert.equal(matchesBrowsePlace(row,{country:'DE',region:'',city:budapest.selectedCityId}),false)});
test('map country filter excludes the headquarters while listing the company once',()=>{const row=company(),accepts=p=>matchesBrowseLocation(p,{country:'HU',region:'',city:''});const items=directoryLocationItems({id:row.id,title:row.name,href:'/companies/test',lat:row.lat,lng:row.lng},row,'de',accepts);assert.equal(items[0].lat,null);assert.equal(items.length,2);assert.ok(items.every(p=>p.href==='/companies/test'));assert.deepEqual(directoryEntityCounts(items,null),{total:1,mapped:1,visible:1,outside:0,unmapped:0});});
test('unfiltered branches share the entity count, work areas have no pin',()=>{const row=company();const items=directoryLocationItems({id:row.id,title:row.name,href:'/companies/test',lat:row.lat,lng:row.lng},row,'de');assert.equal(items.length,2);const b=row.additional_locations[0];const bounds={south:b.lat-.01,north:b.lat+.01,west:b.lng-.01,east:b.lng+.01};assert.equal(directoryEntityCounts(items,bounds).visible,1);assert.equal(directoryEntityCounts(items,bounds).outside,0)});
test('secondary city radius uses its own centre and not headquarters',()=>{const row=company(),center=browseRadiusCenter([row],budapest.selectedCityId);assert.equal(center.lat,row.additional_locations[0].lat);assert.ok(matchesBrowsePlace(row,{country:'',region:'',city:''},{city:budapest.selectedCityId,km:10,...center}));});
test('promoting a branch preserves the former primary and both map preferences',()=>{const value=companySettings();value.primary.label='Zentrale';value.primary.mapVisible=false;const next=swapPrimaryLocation(value,0,munich,true);assert.deepEqual(next.primary,budapest);assert.equal(next.settings.primary.label,'Budapest');assert.equal(next.settings.additional[0].location,munich.location);assert.equal(next.settings.additional[0].label,'Zentrale');assert.equal(next.settings.additional[0].mapVisible,false);assert.equal(swapPrimaryLocation(value,1,munich,true),null)});
test('quick-start recovery and profile save carry optional location choices',()=>{const values=crew().crew.location_settings;const draft=normalizeQuickStartDraft({...START_QUICK_START_DRAFT,intents:['crew'],personLocationSettings:values,sections:{company:{locationSettings:companySettings()}}});assert.deepEqual(draft.personLocationSettings,readLocationSettings(values));assert.deepEqual(draft.sections.company.locationSettings,companySettings());assert.deepEqual(setupProfilePayload(draft,null,[]).crew.location_settings,readLocationSettings(values))});
test('old setup draft preserves existing secondary locations',()=>{const value=crew();const payload=setupProfilePayload({...START_QUICK_START_DRAFT,intents:['crew']},{crew:value.crew},[]);assert.deepEqual(payload.crew.location_settings,value.crew.location_settings)});
for(const quick of [true,false])test(`personal ${quick?'onboarding':'editor'} draft removes private-address text in additional locations`,()=>{const values=crew().crew.location_settings;values.additional[0].location='Teststraße 12, München, DE';values.additional[0].label='private';const key=quick?'personLocationSettings':'locationSettings';const clean=sanitizePersonalDraft({[key]:values},quick);assert.equal(clean[key].additional[0].location,'');assert.equal(clean[key].additional[0].label,'')});
test('company migration preserves existing rows and rejects malformed JSON shapes',async()=>{const db=new PGlite();try{await db.exec("create table public.companies(id text primary key, name text);insert into companies values('existing','Keep me');");await db.exec(readFileSync(new URL('../supabase/migrations/20261209142427_multiple_company_locations.sql',import.meta.url),'utf8'));assert.deepEqual((await db.query('select * from companies')).rows,[{id:'existing',name:'Keep me',location_settings:null}]);for(const value of [{},[],{version:1},{version:1,primary:{mapVisible:true},additional:42}])await assert.rejects(db.query('update companies set location_settings=$1',[JSON.stringify(value)]));await db.query('update companies set location_settings=$1',[JSON.stringify(companySettings())]);assert.equal((await db.query('select location_settings from companies')).rows[0].location_settings.additional.length,2)}finally{await db.close()}});

test('shared search radius also respects the main map switch',()=>{const row=crew();row.crew.location_settings.primary.mapVisible=false;assert.equal(matchesSearchPlace(row,{city:'München',country:'DE',continent:'',radiusKm:10}),false);assert.equal(matchesSearchPlace(row,{city:'München',country:'DE',continent:'',radiusKm:0}),true)});

for (const visible of [true, false]) test(`crew legacy secondary map switches cannot add pins; main visible=${visible}`,()=>{
 const raw=crew();raw.crew.location_settings.primary.mapVisible=visible;const before=JSON.stringify(raw);
 const projected={...raw,...publicLocationFields(raw)};
 assert.equal(projected.additional_locations.length,2);
 assert.ok(projected.additional_locations.every(p=>p.map_visible===false&&p.lat===null&&p.lng===null));
 assert.equal(mappedLocations(projected).filter(p=>typeof p.lat==='number').length,visible?1:0);
 const items=directoryLocationItems({id:'owner',title:'Synthetic crew',href:'/profile/synthetic',lat:projected.lat,lng:projected.lng},projected,'de');
 assert.equal(items.filter(p=>typeof p.lat==='number').length,visible?1:0);
 assert.ok(matchesBrowsePlace(projected,{country:'HU',region:'',city:budapest.selectedCityId}));
 assert.equal(JSON.stringify(raw),before);
});
for (const visible of [true,false]) test(`promoting a crew base retains primary visibility ${visible} without leaving another pin`,()=>{
 const value=settings([extra('hu',budapest,'base',false)],visible);
 const next=swapPrimaryLocation(value,0,munich,false);
 assert.deepEqual(next.primary,budapest);
 assert.equal(next.settings.primary.mapVisible,visible);
 assert.equal(next.settings.additional[0].mapVisible,false);
 assert.equal(next.settings.additional[0].location,munich.location);
});
test('legacy personal map switches normalize off without rejecting or removing towns',()=>{
 const value=crew().crew.location_settings;
 for (const normalized of [readLocationSettings(value),normalizeLocationSettings(value)]) {
   assert.equal(normalized.additional[0].mapVisible,false);
   assert.equal(normalized.additional[0].selectedCityId,budapest.selectedCityId);
 }
});

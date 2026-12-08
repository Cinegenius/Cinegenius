import test from 'node:test';
import assert from 'node:assert/strict';
import {profilePlaceWriteFields,placeCatalog} from './places/catalog.ts';
import {projectPersonalLocation} from './places/personal-location.ts';
import {sanitizePersonalDraft} from './places/personal-draft.ts';
import {publicMapPoint} from './places/public-map-point.ts';
import {projectProfilePrivacy,profileAccess} from './profile-privacy.ts';

test('legacy private addresses and precise coordinates are never serialized regardless of saved visibility',()=>{
 const original={user_id:'own-synthetic',display_name:'Synthetic person',location:'Hauptstraße 12, 10115 Berlin',address:'Hauptstraße 12',postal_code:'10115',place_original:'Hauptstraße 12, Berlin',lat:52.53123456,lng:13.39123456,place_city_name:'Berlin',place_region_name:'Berlin',place_country_code:'DE',place_city_id:'geonames:2950159',place_status:'verified'};
 for(const viewer of [null,'friend','own-synthetic']){
  const result=projectProfilePrivacy(original,profileAccess({},original.user_id,viewer,true));
  assert.equal(result.location,'Berlin, Berlin, DE');
  for(const key of ['address','postal_code','place_original','lat','lng'])assert.equal(result[key],null,key);
  assert.doesNotMatch(JSON.stringify(result),/Hauptstraße|10115|52\.53123456/);
  const point=publicMapPoint(result);assert.ok(point.lat);assert.notEqual(point.lat,original.lat);
 }
 assert.equal(original.address,'Hauptstraße 12');
 const raw=projectPersonalLocation({location:'12 Main Street, London',city:'12 Main Street',location_city:'12 Main Street',street:'Main Street',postal_code:'12345'});
 for(const key of ['location','city','location_city','street','postal_code'])assert.equal(raw[key],null);
});

test('saving unchanged old text retains a reviewer-confirmed city but discards the address source',()=>{
 const current={location:'Hauptstraße 12, Berlin',place_original:'Hauptstraße 12',place_city_id:'geonames:2950159',place_city_name:'Berlin',place_region_name:'Berlin',place_country_code:'DE',place_status:'verified'};
 const result=profilePlaceWriteFields(current.location,undefined,current);
 assert.equal(result.location,'Berlin, Berlin, DE');assert.equal(result.place_original,result.location);assert.equal(result.place_city_id,current.place_city_id);
 assert.equal(profilePlaceWriteFields('Hauptstraße 99, Berlin, DE',undefined,current),null);
});

test('all catalogued town names including numbered and international towns remain usable',()=>{
 const regions=new Map(placeCatalog.regions.map(region=>[region.id,region]));
 for(const city of placeCatalog.cities){
  const raw=[city.name,regions.get(city.region)?.name,city.country].filter(Boolean).join(', ');
  const result=profilePlaceWriteFields(raw,city.id);assert.ok(result,raw);assert.equal(result.place_city_id,city.id);
  const projected=projectPersonalLocation(result);assert.equal(projected.place_city_name,city.name,raw);
 }
 for(const raw of ['Kleines Dorf, Bayern, DE','Aït Benhaddou, MA','São Vicente, BR','San José del Cabo, MX','東京, JP'])assert.ok(profilePlaceWriteFields(raw),raw);
});

test('personal drafts retain other work while omitting addresses, and never touch company/listing sections',()=>{
 const draft={form:{city:'Main Street 12',country:'GB',name:'Synthetic person',bio:'Keep description',address:'private'},skills:['camera'],step:'details'};
 const clean=sanitizePersonalDraft(draft);assert.equal(clean.form.city,'');assert.equal(clean.form.country,'GB');assert.equal(clean.form.name,draft.form.name);assert.equal(clean.form.bio,draft.form.bio);assert.equal('address' in clean.form,false);assert.deepEqual(clean.skills,draft.skills);assert.equal(draft.form.city,'Main Street 12');
 const quick={personCity:'Main Street 12',personCountry:'GB',sections:{company:{city:'London'},location:{address:'Studio address'}},name:'Synthetic'};
 const sanitized=sanitizePersonalDraft(quick,true);assert.equal(sanitized.personCity,'');assert.deepEqual(sanitized.sections,quick.sections);
 const safe={form:{city:'Kleines Dorf, Bayern, DE',country:'',selected_place_city_id:''},skills:['sound']};assert.deepEqual(sanitizePersonalDraft(safe),safe);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { MEDICAL_LOCATION_CATEGORIES as locations, MEDICAL_LOCATION_ROOMS as rooms, MEDICAL_PROP_CATEGORIES as props, MEDICAL_VEHICLE_CATEGORIES as vehicles, MEDICAL_COMPANY_CATEGORIES as companies } from './medical-offer-catalog.ts';
import { marketplaceCategoryOptions, searchMarketplaceCategoryOptions } from './marketplace-category-search.ts';
import { marketplaceCategory, marketplaceSearchCategories } from './marketplaceCategories.ts';
import { marketplaceDraft, serializeMarketplaceDraft, marketplaceMetadataPatch, validateMarketplaceOffer } from './marketplace-offer.ts';
import { readSearchBrowseFilters, matchesBrowseFilters } from './browse-filters.ts';
import { locationCategoryLabel } from './location-category-labels.ts';
import { locationRooms, locationRoomLabel } from './location-rooms.ts';
import { readLocationLandingFilters, filterLandingLocations } from './locations-landing-filters.ts';
import { QUICK_START_CATEGORIES } from './quick-start-flow.ts';
import { taxonomyLabel } from './departments.ts';
import { canonicalCompanyServiceIds } from './company-service-filter.ts';
import { companyCategoryMatchesQuery } from './companyCategories.ts';
import { productionDetailsError, mergeProductionDetails, publicProductionDetails } from './listing-production-details.ts';
import { translatorFor } from './i18n-test-fixture.mjs';
import { SUPPORTED_LOCALES } from './i18n/locales.ts';

for (const locale of SUPPORTED_LOCALES) test(`${locale}: medical choices round-trip through offer validation, translated search, setup and filters`, () => {
  const t = translatorFor(locale), market = translatorFor(locale,'MarketplaceCatalog'), menu = translatorFor(locale,'menu');
  for (const [category,label] of [...props,...vehicles]) {
    const type = vehicles.some(([id])=>id===category)?'vehicle':'prop';
    const text = market(`subcategories.${category}`);
    assert.equal(taxonomyLabel(label,t),text);
    assert.ok(marketplaceCategoryOptions(market,locale,{vehicleOnly:type==='vehicle'}).some(item=>item.value===category));
    assert.ok(searchMarketplaceCategoryOptions(text,market,locale).some(item=>item.value===category),text);
    const draft = marketplaceDraft(category,130,{}); draft.values.currency='BRL';
    const serialized=serializeMarketplaceDraft(draft);
    assert.equal(validateMarketplaceOffer(category,type,serialized,true),null);
    assert.ok(validateMarketplaceOffer(category,type==='prop'?'vehicle':'prop',serialized,true));
    const restored=marketplaceDraft(category,130,marketplaceMetadataPatch(draft));
    assert.equal(restored.category,category); assert.equal(restored.values.currency,'BRL');
    const filter=readSearchBrowseFilters({version:1,marketplace:[category]});
    assert.ok(matchesBrowseFilters('marketplace',{type,category},filter));
    assert.ok(!matchesBrowseFilters('marketplace',{type:'prop',category:'licht-quellen'},filter));
  }
  for(const {value,messageKey} of locations){
    assert.equal(locationCategoryLabel(value,menu),menu(messageKey));
    assert.equal(taxonomyLabel(QUICK_START_CATEGORIES.location.find(c=>c.value===value).label,t),menu(messageKey));
    assert.deepEqual(locationRooms(value).slice(0,rooms.length),rooms);
    assert.ok(locationRooms(value).some(([id]) => id === "main_area"));
    for(const [id] of rooms)assert.equal(locationRoomLabel(id,value,t),t(`MedicalOffers.rooms.${id.slice(8)}`));
    const filter=readSearchBrowseFilters({version:1,locationTypes:[value]});
    assert.ok(matchesBrowseFilters('locations',{category:value},filter));
    assert.ok(!matchesBrowseFilters('locations',{category:'Wohnen'},filter));
  }
  for(const [id,label] of companies){
    assert.equal(taxonomyLabel(label,t),t(`CompanyDirections.categories.${id}`));
    assert.ok(companyCategoryMatchesQuery(id,taxonomyLabel(label,t),taxonomyLabel(label,t)));
    assert.deepEqual(canonicalCompanyServiceIds({categories:[id]}),[id]);
    assert.ok(QUICK_START_CATEGORIES.company.some(c=>c.value===id));
  }
});

test('medical umbrella filters include the specific types without treating unknown or unrelated locations as medical',()=>{
  const types=['Medizin',...locations.map(c=>c.value),'Wohnen','Custom hospital'];
  const rows=types.map(type=>({id:type,type,city:'Berlin',title:'Test',price:0,rating:0,metadata:{}}));
  const selected=filterLandingLocations(rows,readLocationLandingFilters({type:'Medizin'}),x=>x).map(r=>r.id).sort();
  assert.deepEqual(selected,types.slice(0,-2).sort());
  const browse=readSearchBrowseFilters({version:1,locationTypes:['Medizin']});
  assert.deepEqual(types.filter(category=>matchesBrowseFilters('locations',{category},browse)).sort(),selected);
  assert.deepEqual(filterLandingLocations(rows,readLocationLandingFilters({type:'Arztpraxis'}),x=>x).map(r=>r.id),['Arztpraxis']);
});

test('common medical search words find the right category; old values keep their original identity',()=>{
  for(const [query,id] of Object.entries({Rettungswagen:'fahrzeuge-rtw',Notarzt:'fahrzeuge-nef',RTW:'fahrzeuge-rtw',KTW:'fahrzeuge-ktw',NEF:'fahrzeuge-nef',NAW:'fahrzeuge-naw',ITW:'fahrzeuge-itw',Krankenbett:'medizin-betten',Rollstuhl:'medizin-mobilitaet',Defibrillator:'medizin-diagnostik',Scrubs:'kostuem-kleidung',Reanimationspuppe:'stunts-requisiten'}))assert.ok(marketplaceSearchCategories(query).includes(id),query);
  assert.deepEqual(marketplaceCategory('ambulance'),{department:'fahrzeuge',subcategory:'fahrzeuge-bild'});
  assert.deepEqual(marketplaceCategory('medical-props'),{department:'requisiten',subcategory:'requisiten-historisch'});
  assert.equal(marketplaceCategory('my own medical equipment'),null);
});

test('operating/vacant/built-set details are voluntary, survive edits, and make no clinical qualification claim',()=>{
  for(const setting_status of ['active','vacant','film_set']) {
    const patch={setting_status}; assert.equal(productionDetailsError(patch,'location'),false);
    const merged=mergeProductionDetails({floor:'1',future:{retain:true}},patch);
    assert.deepEqual(publicProductionDetails(merged,'location'),{setting_status,floor:'1'});
    assert.deepEqual(mergeProductionDetails(merged,{}),merged);
    assert.deepEqual(mergeProductionDetails(merged,{setting_status:''}),{floor:'1',future:{retain:true}});
    assert.equal(productionDetailsError(patch,'equipment'),true);
  }
  assert.equal(productionDetailsError({},'location'),false);
  assert.equal(productionDetailsError({setting_status:'certified'},'location'),true);
});

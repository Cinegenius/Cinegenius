import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTION_FIELDS, productionContext, productionFields, productionDetailsError, productionDetailsDraft, publicProductionDetails, mergeProductionDetails } from './listing-production-details.ts';
import { marketplaceDraft, marketplaceMetadataPatch } from './marketplace-offer.ts';

test('context-specific optional facts distinguish sale, rental and services without making any mandatory', () => {
  assert.equal(productionContext('location'), 'location');
  assert.equal(productionContext('prop', 'dienstleistungen-stunts', 'rent'), 'service');
  assert.equal(productionContext('vehicle', 'fahrzeuge-bild', 'sale'), 'sale');
  assert.equal(productionContext('prop', 'kamera-kameras', 'both'), 'equipment');
  assert.equal(productionContext('job'), null);
  assert.equal(new Set(PRODUCTION_FIELDS.map(field => field.id)).size, PRODUCTION_FIELDS.length);
  for (const context of ['location', 'equipment', 'sale', 'service']) {
    assert.equal(productionDetailsError(undefined, context), false);
    assert.equal(productionDetailsError({}, context), false);
    assert.deepEqual(publicProductionDetails({}, context), {});
  }
  assert.equal(productionFields('sale').some(field => field.id === 'operator'), false);
  assert.equal(productionFields('service').some(field => field.id === 'compatibility'), false);
});

test('unknown, absent, no and by arrangement retain distinct public meanings', () => {
  assert.deepEqual(publicProductionDetails({truck_access:'no', generator_space:'unknown', ventilation_switchable:'arrangement', floor:'  ', door_width:' 95 cm '}, 'location'), {door_width:'95 cm',truck_access:'no',generator_space:'unknown',ventilation_switchable:'arrangement'});
  assert.deepEqual(productionDetailsDraft({floor:''}, 'location'), {floor:''});
  for (const value of [null, [], false, 'yes', {truck_access:true}, {truck_access:'maybe'}, {floor:'a'.repeat(401)}, {secret:'x'}, JSON.parse('{"__proto__":"x"}')]) assert.equal(productionDetailsError(value, 'location'), true);
  assert.equal(productionDetailsError({operator:'included'}, 'sale'), true);
  assert.equal(productionDetailsError({}, null), true);
  assert.deepEqual(publicProductionDetails({floor:'first', secret:'never expose', operator:'included', truck_access:true}, 'location'), {floor:'first'});
});

test('older editors, omitted fields and explicit removals preserve unrelated stored facts', () => {
  const old = {floor:'second', truck_access:'no', future_fact:{retain:true}};
  assert.deepEqual(mergeProductionDetails(old, undefined), old);
  assert.deepEqual(mergeProductionDetails(old, {}), old);
  assert.deepEqual(mergeProductionDetails(old, {floor:'', generator_space:' unknown '.trim()}), {truck_access:'no',future_fact:{retain:true},generator_space:'unknown'});
  assert.equal(old.floor, 'second');
  assert.deepEqual(publicProductionDetails(old, 'location'), {floor:'second',truck_access:'no'});
});

test('switching offer mode preserves private draft facts and serializes only the selected context', () => {
  const draft = marketplaceDraft('kamera-kameras',0,{production_details:{operator:'extra', compatibility:'PL', cancellation:'48 h', secret:'private'}});
  draft.values.mode = 'sale';
  assert.deepEqual(marketplaceMetadataPatch(draft).production_details, {compatibility:'PL'});
  const restored = marketplaceDraft('kamera-kameras',0,{marketplace:{mode:'sale'}, production_details:draft.productionDetails});
  restored.values.mode = 'rent';
  assert.deepEqual(marketplaceMetadataPatch(restored).production_details,{operator:'extra',compatibility:'PL',cancellation:'48 h'});
  assert.equal('secret' in restored.productionDetails, false);
  const legacy = {...draft}; delete legacy.productionDetails;
  assert.equal('production_details' in marketplaceMetadataPatch(legacy),false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { profileLocationRows } from './profile-location-display.ts';
import { publicLocationFields } from './profile-locations-server.ts';
import { profilePlaceWriteFields } from './places/catalog.ts';
import { SUPPORTED_LOCALES } from './i18n/locales.ts';

const munich = profilePlaceWriteFields('München, DE', 'geonames:2867714');
const berlin = profilePlaceWriteFields('Berlin, DE', 'geonames:2950159');
const budapest = profilePlaceWriteFields('Budapest, HU', 'geonames:3054643');
const extra = (place, id = 'extra', kind = 'base', label = '') => ({ ...place, id, kind, label });
const rows = (main = munich, additional = []) => ({ ...main, additional_locations: additional });

test('a main city alone does not create an additional location', () => {
  const result = profileLocationRows(rows(), 'de');
  assert.equal(result.length, 1); assert.equal(result.some(p => !p.primary), false);
});
for (const kind of ['base', 'branch', 'work_area']) test(`same main city is not repeated for ${kind}`, () => {
  const row = rows(munich, [extra(munich, 'copy', kind, 'Another label')]);
  const before = JSON.stringify(row); const result = profileLocationRows(row, 'de');
  assert.equal(result.length, 1); assert.equal(result[0].primary, true);
  assert.equal(JSON.stringify(row), before);
});
for (const locale of SUPPORTED_LOCALES) test(`canonical main and additional cities remain distinct in ${locale}`, () => {
  const result = profileLocationRows(rows(munich, [extra(munich, 'copy'), extra(berlin, 'berlin'), extra(budapest, 'budapest', 'branch', 'Office')]), locale);
  assert.deepEqual(result.map(p => p.place.place_city_id), [munich.place_city_id, berlin.place_city_id, budapest.place_city_id]);
  assert.deepEqual(result.map(p => p.primary), [true, false, false]);
});
test('same additional city appears once while another city remains', () => {
  const result = profileLocationRows(rows(munich, [extra(berlin, 'a'), extra(berlin, 'b', 'work_area'), extra(budapest, 'c', 'branch')]), 'de');
  assert.equal(result.length, 3); assert.equal(result[1].place.id, 'a');
});
test('legacy text, accents and known translated aliases match the same country', () => {
  for (const location of ['Munich, Germany', 'MÜNCHEN, Deutschland', '  München , de  ', 'Munique, Alemanha']) {
    assert.equal(profileLocationRows(rows({ location }, [extra(munich)]), 'de').length, 1, location);
  }
});
test('same city name in different countries is retained', () => {
  const result = profileLocationRows(rows({ location: 'Paris, FR' }, [{ location: 'Paris, US', id: 'texas', kind: 'base' }]), 'de');
  assert.equal(result.length, 2);
});
test('different city identities are never collapsed by equal labels or coordinates', () => {
  const a = { ...munich, lat: 1, lng: 2 }, b = { ...munich, place_city_id: 'geonames:other', lat: 1, lng: 2 };
  assert.equal(profileLocationRows(rows(a, [extra(b)]), 'de').length, 2);
});
test('same-named towns with different regions remain distinct', () => {
  for (const fields of [
    [{ place_region_id: 'US-IL' }, { place_region_id: 'US-MA' }],
    [{ place_region_name: 'Illinois' }, { place_region_name: 'Massachusetts' }],
  ]) {
    const a = { location: 'Springfield, US', ...fields[0] }, b = { location: 'Springfield, US', ...fields[1] };
    assert.equal(profileLocationRows(rows(a, [extra(b)]), 'de').length, 2);
  }
});
test('an unknown country is not guessed from a familiar city name', () => {
  assert.equal(profileLocationRows(rows({ location: 'Paris' }, [{ location: 'Paris, FR', kind: 'base' }]), 'de').length, 2);
});
test('blank and country-only extra rows do not create a section', () => {
  const result = profileLocationRows(rows(munich, [{ id: 'blank' }, { location: 'Germany' }, { location: 'DE' }]), 'de');
  assert.equal(result.length, 1);
});
test('an extra city never becomes the main city when the main place is empty', () => {
  const result = profileLocationRows(rows({}, [extra(berlin)]), 'de');
  assert.equal(result.length, 1); assert.equal(result[0].primary, false);
});
test('hidden or unprojected saved places cannot be revealed by presentation', () => {
  const raw = { location_settings: { version: 1, primary: { label: '', mapVisible: true }, additional: [{ location: 'München, DE', selectedCityId: munich.place_city_id }] }, crew: { location_settings: { additional: [munich] } } };
  assert.deepEqual(profileLocationRows(raw, 'de'), []);
});
test('saved duplicate branches and their independent map choices remain unchanged', () => {
  const raw = { ...munich, location_settings: { version: 1, primary: { label: 'Headquarters', mapVisible: false }, additional: [{ id: 'branch', label: 'Office', kind: 'branch', location: 'München, DE', selectedCityId: munich.place_city_id, mapVisible: true }] } };
  const before = JSON.stringify(raw); const projected = { ...raw, ...publicLocationFields(raw, 'de', true) };
  assert.equal(projected.additional_locations.length, 1); assert.equal(projected.lat, null);
  assert.equal(typeof projected.additional_locations[0].lat, 'number');
  assert.equal(profileLocationRows(projected, 'de').length, 1);
  assert.equal(JSON.stringify(raw), before);
});

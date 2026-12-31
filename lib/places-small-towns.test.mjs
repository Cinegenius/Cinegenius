import test from 'node:test';
import assert from 'node:assert/strict';
import { discoveryCityOptions } from './discovery-place-options.ts';
import { placeCandidatesForLabel, placeFieldsForId, placeWriteFields } from './places/catalog.ts';
import { publicMapPoint } from './places/public-map-point.ts';

// Search spelling, country, GeoNames city and region IDs, public town centre.
const towns = [
  ['Rosenbach', 'AT', 2767210, 2774686, 46.53333, 14.03333],
  ['RiedimTraunkreis', 'AT', 2767468, 2769848, 48.02581, 14.07452],
  ['Matrei in Osttirol', 'AT', 2771828, 2763586, 47, 12.53333],
  ['Korneuburg', 'AT', 2773698, 2770542, 48.35, 16.33333],
  ['Biglen', 'CH', 2661506, 2661551, 46.92629, 7.62508],
  ['Altstätten', 'CH', 2661766, 2658821, 47.37766, 9.54746],
  ['Oberaegeri', 'CH', 8029943, 2657907, 47.13614, 8.6144],
  ['Čerčany', 'CZ', 3078122, 3339576, 49.85293, 14.70299],
  ['Oberammergau', 'DE', 2861422, 2951839, 47.59812, 11.06692],
  ['Nordkirchen', 'DE', 2861923, 2861876, 51.73827, 7.52197],
  ['Kappeln', 'DE', 2893023, 2838632, 54.66122, 9.9313],
  ['Johanniskirchen', 'DE', 2894771, 2951839, 48.53333, 12.95],
  ['Bernried am Starnberger See', 'DE', 2949976, 2951839, 47.86604, 11.29386],
  ['Guagnano', 'IT', 3175735, 3169778, 40.40123, 17.94902],
  ['Onnason', 'JP', 1854037, 1854345, 26.49543, 127.85098],
  ['Santana da Serra', 'PT', 2263561, 2270984, 37.50075, -8.30108],
  ['CostaAzul', 'UY', 3442867, 3443411, -34.76524, -55.6588],
  ['Balneario Argentino', 'UY', 3443785, 3443411, -34.79268, -55.45435],
  ['Solymar', 'UY', 7838845, 3443411, -34.82906, -55.9637],
];

for (const [query, country, city, region, lat, lng] of towns) {
  test(`${query} (${country}) is searchable and requires explicit selection for verification`, () => {
    const id = `geonames:${city}`;
    const regionId = `${country}:geonames:${region}`;
    assert.ok(placeCandidatesForLabel(query, country).some(candidate => candidate.id === id));
    const option = discoveryCityOptions(query, 'de', country).find(candidate => candidate.id === id);
    assert.ok(option);
    assert.equal(option.regionId, regionId);
    assert.ok(option.region);
    assert.deepEqual(option.center, { lat, lng });

    const raw = [query, option.region, country].join(', ');
    const pending = placeWriteFields(raw);
    assert.equal(pending.place_status, 'pending');
    assert.equal(pending.place_city_id, null);
    assert.deepEqual(publicMapPoint({ ...pending, location: raw }), { lat: null, lng: null });

    const selected = placeFieldsForId(id, [option.name, option.region, country].join(', '));
    assert.equal(selected?.place_status, 'verified');
    assert.equal(selected.place_city_id, id);
    assert.equal(selected.place_region_id, regionId);
    assert.equal(selected.place_country_code, country);
    assert.deepEqual(publicMapPoint(selected), { lat, lng });
    assert.deepEqual(publicMapPoint({ ...selected, map_visible: false }), { lat: null, lng: null });
  });
}

import test from "node:test";
import assert from "node:assert/strict";
import { marketplacePinFields, groupMarketplacePins } from "./marketplace-company-pins.ts";
import { directoryEntityCounts } from "./directory-location-items.ts";
import { aggregateHomeMapPoints } from "./home-map.ts";
import { marketplaceCardData } from "./marketplace-browse.ts";

const company = { catalog_source: "company_catalog", catalog_map_visible: true, company_slug: "studio-a",
  vendor_name: "Studio", city: "Berlin", lat: 52.52, lng: 13.4 };
function offer(id, opts = {}) {
  const card = marketplaceCardData({ ...company, id: String(id), title: "Camera " + id, ...opts });
  return Object.freeze({ id: card.id, title: card.title, city: card.location, href: card.href, ...marketplacePinFields(card) });
}

test("one public company marker represents 50 offers without changing their order, URLs or totals", () => {
  const items = Object.freeze(Array.from({ length: 50 }, (_, i) => offer(i)));
  const pins = groupMarketplacePins(items);
  assert.equal(pins.length, 1);
  assert.equal(pins[0].title, "Studio");
  assert.equal(pins[0].id, "0");
  assert.deepEqual(pins[0].offers, items);
  assert.equal(items[0].title, "Camera 0");
  assert.equal(pins[0].offers.at(-1).href, "/companies/studio-a/catalog/49");
  assert.equal(directoryEntityCounts(items, null).visible, 50);
  const filtered = groupMarketplacePins([items[20], items[17]]);
  assert.deepEqual(filtered[0].offers.map(row => row.id), ["20", "17"]);
  assert.equal(groupMarketplacePins([items[8]])[0].offers.length, 1);
});

test("identical vendor names, other cities and private advertisements stay distinct", () => {
  const privateRow = offer(4, { catalog_source: "listing", provider_kind: "private", catalog_map_visible: null });
  const items = [offer(1), offer(2, { company_slug: "studio-b" }), offer(3, { lat: 48, lng: 2 }), privateRow, offer(5)];
  const pins = groupMarketplacePins(items);
  assert.deepEqual(pins.map(pin => pin.offers?.length), [2, 1, 1, undefined]);
  assert.equal(pins[3], privateRow);
  assert.deepEqual([pins[2].lat, pins[2].lng], [48, 2]);
});

test("no marker or inferred city point without explicit catalog visibility, company identity and valid coordinates", () => {
  const invalid = [{ catalog_map_visible: false }, { catalog_map_visible: null }, { catalog_map_visible: undefined },
    { catalog_map_visible: "true" }, { company_slug: "  " }, { company_slug: undefined }, { lat: NaN }, { lng: -181 }, { lat: null }];
  const items = invalid.map((options, i) => offer(i, options));
  assert.ok(groupMarketplacePins(items).every(pin => !pin.offers && !pin.catalogCompany && pin.lat === null && pin.lng === null));
  assert.equal(directoryEntityCounts(items, null).unmapped, items.length);
  assert.equal(groupMarketplacePins([...items, offer(42)]).at(-1).offers.length, 1);
});

test("the anonymous home overview counts the same company once per city without identifiers", () => {
  const a = { id: "studio-a", lat: 52.52, lng: 13.4, area: "companies" };
  const same = Array.from({ length: 50 }, () => a);
  assert.deepEqual(aggregateHomeMapPoints([...same, { ...a, id: "studio-b" }]),
    [{ lat: 52.52, lng: 13.4, area: "companies", count: 2 }]);
});

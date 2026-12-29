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

import { publicCompanyOfferPoints } from "./marketplace-company-locations.ts";
import { publicMapPoint } from "./places/public-map-point.ts";
import { profilePlaceWriteFields } from "./places/catalog.ts";

test("service, catalogue product and standalone service share a pin but keep separate destinations", () => {
  const service = { ...company, company_slug: "studio + 1", id: "animation", category: "dienstleistungen-animation",
    title: "Animation", marketplace: { mode: "service" } };
  const entries = [
    service,
    { ...service, id: "camera", marketplace: { mode: "rent" } },
    { ...service, id: "ad", catalog_source: "listing", provider_kind: "company", company_map_visible: true },
  ].map(row => ({ ...marketplaceCardData(row), ...marketplacePinFields(row) }));
  const [pin] = groupMarketplacePins(entries);
  assert.deepEqual(pin.offers.map(item => [item.companyService, item.href]), [
    [true, "/companies/studio%20%2B%201#service-animation"],
    [false, "/companies/studio%20%2B%201/catalog/camera"],
    [false, undefined],
  ]);
  const hidden = { ...service, catalog_map_visible: false };
  assert.deepEqual(marketplacePinFields(hidden), { lat: null, lng: null });
  assert.deepEqual(publicMapPoint(hidden), { lat: null, lng: null });
  for (const company_slug of [null, ".", "..", " "])
    assert.equal(marketplaceCardData({ ...service, company_slug }).href, "/companies");
});

test("mix independent company advertisements and catalog products only at published headquarters and branches", async () => {
  const berlin = profilePlaceWriteFields("Berlin, DE", "geonames:2950159");
  const venue = { ...berlin, slug: "studio-a", city: "Berlin, DE", location_settings: {
    version: 1, primary: { label: "", mapVisible: true },
    additional: [{ id: "munich", kind: "branch", location: "München, DE", selectedCityId: "geonames:2867714", mapVisible: true, label: "" }],
  } };
  const regular = { ...company, ...publicMapPoint(berlin), provider_kind: "company", catalog_source: "listing", catalog_map_visible: null };
  const branch = { ...regular, ...publicMapPoint(profilePlaceWriteFields("München, DE", "geonames:2867714")) };
  const rows = [
    regular, regular, branch, { ...regular, lat: 12 }, { ...regular, company_slug: "absent" },
    { ...company, ...publicMapPoint(berlin) }, { ...regular, provider_kind: "private" },
  ];
  let calls = 0;
  const projected = await publicCompanyOfferPoints(rows, async slugs => {
    calls++; assert.deepEqual(slugs, ["studio-a", "absent"]); return [venue];
  });
  assert.equal(calls, 1);
  assert.deepEqual(projected.map(r => r.company_map_visible), [true, true, true, false, false, undefined, undefined]);
  assert.deepEqual(projected.slice(3, 5).map(r => [r.lat, r.lng]), [[null, null], [null, null]]);
  const pins = groupMarketplacePins(projected.map((r, i) => offer(i, r)));
  assert.equal(pins[0].offers.length, 3);
  assert.equal(pins[1].offers.length, 1);
  assert.equal(pins[0].offers[0].catalogCompany.standalone, true);
  assert.equal(pins[0].offers[2].catalogCompany.standalone, false);
  assert.equal(projected[6], rows[6]);
});

test("hidden company locations, malformed permissions and missing publication never create a company point", async () => {
  const berlin = profilePlaceWriteFields("Berlin, DE", "geonames:2950159");
  const row = { ...company, ...publicMapPoint(berlin), provider_kind: "company", catalog_source: "listing" };
  for (const location_settings of [{ version: 1, primary: { mapVisible: false, label: "" }, additional: [] }, { version: 9 }]) {
    const [hidden] = await publicCompanyOfferPoints([row], async () => [{ ...berlin, slug: "studio-a", location_settings }]);
    assert.deepEqual([hidden.lat, hidden.lng, hidden.company_map_visible], [null, null, false]);
  }
  for (const company_map_visible of [false, undefined, "true"]) {
    assert.deepEqual(marketplacePinFields({ ...row, company_map_visible }), { lat: null, lng: null });
  }
  const onlyCatalog = [company, { ...row, provider_kind: "private" }];
  assert.deepEqual(await publicCompanyOfferPoints(onlyCatalog, () => assert.fail("no company lookup needed")), onlyCatalog);
});

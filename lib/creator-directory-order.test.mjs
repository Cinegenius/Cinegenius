import assert from "node:assert/strict";
import test from "node:test";

import { compareCreatorNames, creatorMixEpoch, CREATOR_MIX_PERIOD_MS, mixCreatorDirectory } from "./creator-directory-order.ts";

test("explizite alphabetische Sortierung bleibt unabhängig von der Verifizierung", () => {
  const entries = [
    { id: "verified-z", name: "Zora", verified: true },
    { id: "unverified-a", name: "Anna", verified: false },
    { id: "verified-b", name: "Björn", verified: true },
    { id: "unverified-a-2", name: "Álvaro", verified: false },
  ];

  const sorted = [...entries].sort((left, right) => compareCreatorNames(left, right, "de"));

  assert.deepEqual(sorted.map((entry) => entry.name), ["Álvaro", "Anna", "Björn", "Zora"]);
});

const profiles = Array.from({ length: 360 }, (_, index) => ({
  id: `member-${String(index).padStart(4, '0')}`,
  name: `${index < 96 ? 'A' : 'Z'} Member ${index}`,
  country: index % 3 === 0 ? 'DE' : index % 3 === 1 ? 'BR' : 'MA',
  verified: index % 2 === 0,
}));
const ids = rows => rows.map(row => row.id);

test('a period is exactly three days and changes only at its boundary', () => {
  assert.equal(CREATOR_MIX_PERIOD_MS, 259200000);
  const epoch = 6930, start = epoch * CREATOR_MIX_PERIOD_MS;
  assert.equal(creatorMixEpoch(start), epoch);
  assert.equal(creatorMixEpoch(start + CREATOR_MIX_PERIOD_MS - 1), epoch);
  assert.equal(creatorMixEpoch(start + CREATOR_MIX_PERIOD_MS), epoch + 1);
});

test('mixing retains every supplied entry once and never edits profile data', () => {
  const rows = Object.freeze(profiles.map(row => Object.freeze({ ...row })));
  const mixed = mixCreatorDirectory(rows, 6930);
  assert.equal(mixed.length, rows.length);
  assert.deepEqual(new Set(ids(mixed)), new Set(ids(rows)));
  assert.ok(mixed.every(row => rows.includes(row)));
  assert.notDeepEqual(ids(mixed), ids(rows));
  assert.deepEqual(mixCreatorDirectory([], 6930), []);
  assert.deepEqual(mixCreatorDirectory(rows.slice(0, 1), 6930), rows.slice(0, 1));
});

test('input order, names, place and verification do not influence the worldwide mix', () => {
  const expected = ids(mixCreatorDirectory(profiles, 6930));
  const changed = profiles.toReversed().map(row => ({ ...row, name: 'Another name', country: 'JP', verified: !row.verified }));
  assert.deepEqual(ids(mixCreatorDirectory(changed, 6930)), expected);
  assert.deepEqual(ids(mixCreatorDirectory(profiles, 6930)), expected);
});

test('new periods change exposure and include profiles beyond the first alphabetical API page', () => {
  const first = ids(mixCreatorDirectory(profiles, 6930).slice(0, 24));
  for (let epoch = 6930; epoch < 6940; epoch++) {
    const page = mixCreatorDirectory(profiles, epoch).slice(0, 24);
    assert.ok(page.some(row => row.name.startsWith('A')));
    assert.ok(page.some(row => row.name.startsWith('Z')));
    assert.equal(new Set(page.map(row => row.country)).size, 3);
    if (epoch !== 6930) assert.notDeepEqual(ids(page), first);
  }
});

test('filters preserve relative order; visible pagination never repeats or drops entries', () => {
  const mixed = mixCreatorDirectory(profiles, 6930);
  const selected = profiles.filter(row => row.country === 'MA');
  assert.deepEqual(ids(mixCreatorDirectory(selected, 6930)), ids(mixed.filter(row => row.country === 'MA')));
  const pages = Array.from({ length: 15 }, (_, page) => mixed.slice(page * 24, (page + 1) * 24));
  assert.deepEqual(ids(pages.flat()), ids(mixed));
  assert.equal(new Set(ids(pages.flat())).size, 360);
});

test("gleichnamige Einträge behalten durch ihre ID eine stabile Reihenfolge", () => {
  const entries = [
    { id: "profile-20", name: "Alex" },
    { id: "profile-3", name: "Alex" },
  ];

  const sorted = [...entries].sort((left, right) => compareCreatorNames(left, right, "de"));

  assert.deepEqual(sorted.map((entry) => entry.id), ["profile-3", "profile-20"]);
});

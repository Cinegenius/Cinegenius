import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import ts from 'typescript';
import * as core from './places/core.ts';
import * as catalog from './places/catalog.ts';

const require = createRequire(import.meta.url);
const { NextRequest } = require('next/server');
const source = ts.transpileModule(readFileSync(new URL('../app/api/admin/places/route.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture(table, raw, original, proposed, cityId) {
  const stored = { ...catalog.placeWriteFields(raw), place_original: original };
  const body = { table, raw, proposed, cityId, id: 'fixture', expected: structuredClone(stored) };
  const calls = [], writes = [];
  const db = {
    async rpc(name, params) {
      assert.equal(name, 'apply_place_mapping');
      calls.push(params);
      // Mirror the two locked source comparisons in apply_place_mapping.
      if (params.p_expected_raw !== raw || !isDeepStrictEqual(params.p_expected, stored)) {
        return { data: 'conflict' };
      }
      writes.push(params.p_fields);
      return { data: 'applied' };
    },
  };
  const deps = {
    '@/lib/db': { db },
    '@/lib/auth': { requireAdmin: async () => ({ userId: 'fixture-admin' }) },
    '@/lib/places/core': core,
    '@/lib/places/catalog': catalog,
    'next-intl/server': { getTranslations: async () => key => key },
    'next/cache': { revalidatePath() {}, revalidateTag() {} },
  };
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => deps[name] ?? require(name), mod, mod.exports);
  const post = () => mod.exports.POST(new NextRequest('https://fixture.invalid/api/admin/places', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }));
  return { post, body, calls, writes };
}

for (const [table, raw, original, proposed, cityId, country] of [
  ['companies', 'Phoenix', 'Phoenix, Arizona, US', 'Phoenix, US', 'geonames:5308655', 'US'],
  ['listings', 'NEW DELHI', 'NEW DELHI, INDIA', 'New Delhi, IN', 'geonames:1261481', 'IN'],
  ['companies', 'Podgorica', 'Podgorica, , ME', 'Podgorica, ME', 'geonames:3193044', 'ME'],
  ['organization_entries', 'London', null, 'London, GB', 'geonames:2643743', 'GB'],
]) {
  test(table + ' preserves the exact source on confirming ' + raw, async () => {
    const f = fixture(table, raw, original, proposed, cityId);
    assert.equal((await f.post()).status, 200);
    assert.equal(f.calls[0].p_expected_raw, raw);
    assert.deepEqual(f.calls[0].p_expected, f.body.expected);
    assert.equal(f.writes.length, 1);
    assert.equal(f.writes[0].place_original, original ?? raw);
    assert.equal(f.writes[0].place_city_id, cityId);
    assert.equal(f.writes[0].place_country_code, country);
    assert.equal(f.writes[0].place_status, 'verified');
  });
}

test('a stale or substituted original conflicts even when the short city still matches', async () => {
  const f = fixture('companies', 'Phoenix', 'Phoenix, Arizona, US', 'Phoenix, US', 'geonames:5308655');
  f.body.expected.place_original = 'replacement';
  assert.equal((await f.post()).status, 409);
  assert.equal(f.calls.length, 1);
  assert.equal(f.writes.length, 0);
});

test('an absent or malformed original cannot replace the saved path', async () => {
  for (const invalid of [undefined, [], 123]) {
    const f = fixture('companies', 'Phoenix', 'Phoenix, Arizona, US', 'Phoenix, US', 'geonames:5308655');
    f.body.expected.place_original = invalid;
    assert.equal((await f.post()).status, 409);
    assert.equal(f.calls.length, 0);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { homeCompanyLogo, selectHomeCompanies, HOME_COMPANY_ROTATION_MS as interval } from './home-company-selection.ts';
import { homeCompaniesFixture } from './home-companies-fixture.mjs';

const preference = country => ({ country, region: '', city: '' });
const companies = (country, count) => Array.from({ length: count }, (_, index) => ({
  id: `${country ?? 'unknown'}-${String(index).padStart(3, '0')}`, place_country_code: country, published: true, logo_url: `/logo-${index}.svg`,
}));

test('four domestic and two international companies remain visible even with a large domestic pool', () => {
  const rows = [...companies('DE', 301), ...companies('IT', 1), ...companies('MA', 1), ...companies(null, 50)];
  const selected = selectHomeCompanies(rows, interval * 39, preference('DE'));
  assert.equal(selected.length, 6);
  assert.equal(selected.filter(row => row.place_country_code === 'DE').length, 4);
  assert.deepEqual(new Set(selected.slice(4).map(row => row.place_country_code)), new Set(['IT', 'MA']));
});

test('rotation is stable inside a period, independent of database order, dates, city and region', () => {
  const rows = [...companies('DE', 14), ...companies('IT', 4), ...companies('MA', 4)];
  const original = structuredClone(rows);
  const ids = rows => rows.map(row => row.id);
  const now = interval * 31;
  const expected = ids(selectHomeCompanies(rows, now, preference('DE')));
  assert.deepEqual(ids(selectHomeCompanies(rows.toReversed(), now + interval - 1, { country: 'DE', city: 'other', region: 'other' })), expected);
  assert.deepEqual(ids(selectHomeCompanies(rows.map((row, i) => ({ ...row, created_at: new Date(i * interval).toISOString() })), now, preference('DE'))), expected);
  assert.notDeepEqual(ids(selectHomeCompanies(rows, now + interval, preference('DE'))), expected);
  const shown = new Set(Array.from({ length: 14 }, (_, i) => ids(selectHomeCompanies(rows, now + i * interval, preference('DE')))).flat());
  assert.equal(shown.size, rows.length, 'every company, including older companies, gets a turn');
  assert.deepEqual(rows, original);
});

test('every pool size fills spare slots without duplicates and preserves the four/two allocation when possible', () => {
  for (let domestic = 0; domestic <= 8; domestic++) for (let foreign = 0; foreign <= 8; foreign++) for (const unknown of [0, 2, 7]) {
    const rows = [...companies('DE', domestic), ...companies('IT', foreign), ...companies(null, unknown)];
    const selected = selectHomeCompanies(rows, interval * 17, preference('DE'));
    assert.equal(selected.length, Math.min(6, rows.length));
    assert.equal(new Set(selected.map(row => row.id)).size, selected.length);
    assert.ok(selected.filter(row => row.place_country_code === 'DE').length >= Math.min(4, domestic));
    assert.ok(selected.filter(row => row.place_country_code === 'IT').length >= Math.min(2, foreign));
    if (domestic >= 4 && foreign >= 2) {
      assert.equal(selected.filter(row => row.place_country_code === 'DE').length, 4);
      assert.equal(selected.filter(row => row.place_country_code === 'IT').length, 2);
    }
    assert.equal(selected.filter(row => !row.place_country_code).length, Math.min(unknown, Math.max(0, 6 - domestic - foreign)));
  }
});

test('unknown countries never displace known international slots; absent country rotates globally', () => {
  const rows = [...companies(null, 12), ...companies('invalid', 3), ...companies('DE', 5), ...companies('IT', 2)];
  assert.deepEqual(selectHomeCompanies(rows, 0, preference('DE')).map(row => row.place_country_code), ['DE', 'DE', 'DE', 'DE', 'IT', 'IT']);
  const shown = new Set(Array.from({ length: rows.length }, (_, i) => selectHomeCompanies(rows, i * interval)).flat().map(row => row.id));
  assert.equal(shown.size, rows.length);
  assert.deepEqual(selectHomeCompanies(rows, 0, preference('invalid')), selectHomeCompanies(rows, 0));
  assert.deepEqual(selectHomeCompanies([], 0), []);
  assert.deepEqual(selectHomeCompanies([rows[0], rows[0], { id: '' }], 0), [rows[0]]);
});

function database(rows, { withdraw, failAt } = {}) {
  const calls = [];
  const db = { from(table) {
    assert.equal(table, 'companies');
    const predicates = [];
    let fields, from = 0, to = Infinity, ids;
    const q = {
      select(value) { fields = value; return q; },
      eq(key, value) { assert.equal(key, 'published'); assert.equal(value, true); predicates.push(row => row[key] === value); return q; },
      in(key, values) { assert.equal(key, 'id'); ids = values; predicates.push(row => values.includes(row[key])); return q; },
      order(key) { assert.equal(key, 'id'); return q; },
      range(a, b) { from = a; to = b; return q; },
      abortSignal(signal) { assert.ok(signal instanceof AbortSignal); return q; },
      then(resolve, reject) {
        calls.push({ fields, ids, from, to });
        if (calls.length === failAt) return Promise.resolve({ data: null, error: { code: 'unavailable' } }).then(resolve, reject);
        if (ids && withdraw) rows.find(row => row.id === withdraw).published = false;
        const data = rows.filter(row => predicates.every(predicate => predicate(row)))
          .sort((a, b) => a.id < b.id ? -1 : 1).slice(from, to + 1)
          .map(row => Object.fromEntries(fields.split(',').map(key => [key, row[key]])));
        return Promise.resolve({ data: ids ? data.toReversed() : data, error: null }).then(resolve, reject);
      },
    };
    return q;
  } };
  return { db, calls };
}

test('loader exhausts thin published pages and fetches at most six cards and six reserves, preserving selected order', async () => {
  const rows = [...companies('DE', 301), ...companies('IT', 1), ...companies('MA', 1), { id: 'private', published: false, place_country_code: 'IT' }];
  const { db, calls } = database(rows);
  const result = await homeCompaniesFixture(db).homeCompanies(0, preference('DE'));
  assert.equal(result.error, null);
  assert.deepEqual(result.data.map(row => row.id), selectHomeCompanies(rows.filter(row => row.published), 0, preference('DE'), 12).map(row => row.id));
  assert.deepEqual(calls.slice(0, 2).map(call => [call.fields, call.from, call.to]), [['id,place_country_code,logo_url', 0, 249], ['id,place_country_code,logo_url', 250, 499]]);
  assert.equal(calls.length, 3);
  assert.equal(calls[2].ids.length, 12);
  assert.equal(calls[2].fields, 'id,slug,name,logo_url,logo_background,city,categories');
  assert.ok(!calls[2].ids.includes('private'));
  assert.ok(result.data.every(row => !('place_country_code' in row)));
});

test('publication is rechecked; an empty pool and read failures never expose stale cards', async () => {
  const rows = [...companies('DE', 5), ...companies('IT', 3)];
  const withdraw = selectHomeCompanies(rows, 0, preference('DE'))[4].id;
  const { db } = database(rows, { withdraw });
  const result = await homeCompaniesFixture(db).homeCompanies(0, preference('DE'));
  assert.ok(!result.data.some(row => row.id === withdraw));
  const empty = database([]);
  assert.deepEqual(await homeCompaniesFixture(empty.db).homeCompanies(0), { data: [], error: null });
  assert.equal(empty.calls.length, 1);
  await assert.rejects(homeCompaniesFixture(database(companies('DE', 251), { failAt: 2 }).db).homeCompanies(0));
  const failed = await homeCompaniesFixture(database(companies('DE', 8), { failAt: 2 }).db).homeCompanies(0);
  assert.ok(failed.error);
  assert.deepEqual(failed.data, []);
});

test('homepage card projection retains each company logo preference',async()=>{
 const rows=['auto','light','dark','none'].map((choice,i)=>({...companies('DE',4)[i],logo_background:choice}));
 const result=await homeCompaniesFixture(database(rows).db).homeCompanies(0);
 assert.deepEqual(new Set(result.data.map(row=>row.logo_background)),new Set(['auto','light','dark','none']));
});

test('the logo check precedes rotation and the card limit, including pools larger than one page', async () => {
  const invalid = [null, undefined, '', '  ', 'javascript:void(0)', 'https://not-our-cdn.invalid/logo.png', '//invalid.dev/img.svg', '/api/account/name.png', '/api/media/invalid.webp'];
  for (const raw of invalid) assert.equal(homeCompanyLogo(raw), null);
  for (const logo of [`/api/media/owner/${'a'.repeat(32)}.webp`, '/company/logo.svg', 'https://project.supabase.co/storage/v1/object/public/avatars/logo.png']) {
    assert.equal(homeCompanyLogo(' ' + logo + ' '), logo);
  }
  const unusable = companies('DE', 260).map((row, i) => ({ ...row, logo_url: invalid[i % invalid.length] }));
  const eligible = companies('IT', 8);
  const { db, calls } = database([...unusable, ...eligible]);
  const result = await homeCompaniesFixture(db).homeCompanies(0, preference('DE'));
  assert.deepEqual(calls.at(-1).ids, eligible.map(row => row.id));
  assert.deepEqual(result.data.map(row => row.id), eligible.map(row => row.id));
  const none = database(unusable);
  assert.deepEqual(await homeCompaniesFixture(none.db).homeCompanies(0), { data: [], error: null });
  assert.ok(none.calls.every(call => !call.ids));
});

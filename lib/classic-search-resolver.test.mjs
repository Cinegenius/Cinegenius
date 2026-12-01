import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';
import * as resolver from './classic-search-resolver.ts';
import * as transport from './search-request-body.ts';
import * as access from './unified-search-access.ts';
import * as origin from './request-origin.ts';
import { wishSearchTerms, wishMarketplaceCategories, containsLiteral } from './unified-search-matching.ts';
import { SUPPORTED_LOCALES } from './i18n/locales.ts';

const corpus = JSON.parse(readFileSync(new URL('../docs/test-fixtures/smart-classic-20261201.json', import.meta.url)));
const valid = { version: 1, mode: 'catalogue', text: 'Beleuchter Kostüm in München' };
const taxonomy = locale => {
  const root = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url))).Taxonomy;
  return key => key.split('.').reduce((v, k) => v?.[k], root) ?? key;
};
function fixture(options = {}) {
  const events = [];
  const state = { userId: 'user_testBeta', locale: 'de', allowed: true, ...options };
  // Unknown imports and configuration reads fail: no provider/key/quota available.
  const env = new Proxy({ NODE_ENV: 'production', VERCEL_URL: undefined, ADMIN_USER_IDS: 'user_testAdmin', GENIE_BETA_USER_IDS: 'user_testBeta' }, {
    get(target, key) { assert.ok(key in target, 'Unexpected configuration: ' + String(key)); return target[key]; },
  });
  const mocks = {
    'next/server': { NextRequest, NextResponse },
    'next-intl/server': { getLocale: async () => state.locale, getTranslations: async ({ locale, namespace }) => {
      assert.equal(namespace, 'Taxonomy'); events.push('taxonomy'); return taxonomy(locale);
    } },
    '@/lib/auth': { getCurrentUser: async () => { events.push('auth'); if (state.authError) throw Error('private'); return state.userId ? { userId: state.userId } : null; } },
    '@/lib/request-origin': origin,
    '@/lib/unified-search-access': access,
    '@/lib/rateLimit': { rateLimit: async (key, limit, seconds) => {
      events.push('rate'); assert.equal(key, 'smart-resolve:' + state.userId); assert.equal(limit, 40); assert.equal(seconds, 60);
      return { allowed: state.allowed };
    } },
    '@/lib/search-request-body': { ...transport, readSearchBody: (...args) => { events.push('body'); return transport.readSearchBody(...args); } },
    '@/lib/classic-search-resolver': resolver,
  };
  const source = ts.transpileModule(readFileSync(new URL('../app/api/search/resolve/route.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', 'process', 'fetch', source)(key => {
    assert.ok(Object.hasOwn(mocks, key), 'Unexpected dependency: ' + key); return mocks[key];
  }, module, module.exports, { env }, () => assert.fail('No network/provider call allowed'));
  return { post: module.exports.POST, state, events };
}
function request(body = valid, headers = {}, signal) {
  return new NextRequest('https://www.cinegenius.co/api/search/resolve', {
    method: 'POST', headers: { origin: 'https://www.cinegenius.co', 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body), signal,
  });
}

for (const sample of corpus.cases) {
  test('fixed synthetic resolver corpus: ' + sample.id, async () => {
    const f = fixture({ locale: sample.locale });
    const response = await f.post(request(sample.request));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('cdn-cache-control'), 'no-store');
    assert.equal(response.headers.get('vercel-cdn-cache-control'), 'no-store');
    const data = await response.json();
    assert.equal(data.status, sample.expected); assert.equal(data.version, 1);
    assert.equal(data.locale, sample.locale); assert.equal(data.accountId, f.state.userId);
    assert.deepEqual(data.input, sample.request);
    if (data.status === 'needs_selection') { assert.equal(data.plan, undefined); assert.equal(data.reason, 'choose_terms'); }
    if (sample.id.startsWith('locale-')) assert.equal(data.plan.searches[0].query, 'Kostüm');
    assert.deepEqual(f.events, ['auth', 'rate', 'body', 'taxonomy']);
  });
}
test('the frozen corpus covers all supported languages exactly once', () => {
  assert.deepEqual(corpus.cases.filter(c => c.id.startsWith('locale-')).map(c => c.locale).sort(), [...SUPPORTED_LOCALES].sort());
});
test('shared place and distinct wishes survive; exact model terms do not broaden to lamps', async () => {
  const result = await (await fixture().post(request())).json();
  assert.equal(result.plan.searches.length, 2);
  assert.deepEqual(result.plan.searches.map(w => [w.area, w.query, w.department]), [['crew', 'Beleuchter', ''], ['crew', '', 'kostuem']]);
  for (const wish of result.plan.searches) assert.deepEqual(wish.places, [{ city: 'München', country: '', continent: '', radiusKm: 0 }]);
  const model = await (await fixture().post(request({ version: 1, mode: 'terms', text: 'Godox F800R', area: 'marketplace' }))).json();
  assert.deepEqual(wishSearchTerms(model.plan.searches[0]), ['Godox F800R']);
  assert.deepEqual(wishMarketplaceCategories('Godox F800R', key => key), []);
});
test('explicit terms are data and retain the whole phrase; percent and underscore are escaped for queries', () => {
  const input = { version: 1, mode: 'terms', text: 'NAME%_ OR private=true', area: 'marketplace' };
  const data = resolver.resolveClassicSearch(resolver.readClassicSearchRequest(input), 'de', taxonomy('de'));
  assert.equal(data.plan.searches[0].query, input.text);
  assert.equal(containsLiteral(input.text), JSON.stringify('%NAME\\%\\_ OR private=true%'));
});
test('inferred production scope and ambiguous places require explicit selection', () => {
  assert.deepEqual(resolver.resolveClassicSearch({ ...valid, text: 'Ich drehe in München' }, 'de', taxonomy('de')), { status: 'needs_selection', reason: 'choose_scope' });
  assert.deepEqual(resolver.resolveClassicSearch({ ...valid, text: 'Kostüm in Nūrābād' }, 'de', taxonomy('de')), { status: 'needs_selection', reason: 'choose_place' });
});
test('invalid input cannot add permissions, unsupported conditions, context or an implicit area', async () => {
  const cases = [null, [], {}, { ...valid, version: 2 }, { ...valid, mode: 'ai' }, { ...valid, mode: ['catalogue'] }, { ...valid, mode: { toString: 'catalogue' } },
    { ...valid, area: 'all' }, { ...valid, text: ' ' }, { ...valid, text: 'x'.repeat(501) },
    { ...valid, text: '<admin>' }, { ...valid, text: 'Kostüm\nBerlin' }, { ...valid, userId: 'user_testAdmin' },
    { ...valid, budget: 500 }, { ...valid, date: '2026-12-02' }, { ...valid, searchContext: { plan: {} } },
    { ...valid, mode: 'terms' }, { ...valid, mode: 'terms', area: 'admin' }, { ...valid, mode: 'terms', area: 'crew', text: 'x'.repeat(121) }];
  for (const input of cases) {
    const response = await fixture().post(request(input));
    assert.equal(response.status, 400, JSON.stringify(input));
    assert.deepEqual(await response.json(), { error: 'invalid_request' });
  }
});
test('current account and beta rights are checked afresh before body parsing', async () => {
  const f = fixture();
  for (const [userId, status] of [['user_testBeta', 200], ['user_unlisted', 403], [null, 401], ['user_testAdmin', 200]]) {
    f.state.userId = userId; f.events.length = 0;
    const response = await f.post(request()); assert.equal(response.status, status);
    if (status !== 200) assert.deepEqual(f.events, ['auth']);
    else assert.equal((await response.json()).accountId, userId);
  }
});
test('hostile origins and quota denial do not parse or interpret input', async () => {
  const f = fixture();
  assert.equal((await f.post(request(valid, { origin: 'https://evil.invalid', referer: 'https://www.cinegenius.co/search' }))).status, 403);
  assert.deepEqual(f.events, []);
  f.state.allowed = false;
  assert.equal((await f.post(request())).status, 429);
  assert.deepEqual(f.events, ['auth', 'rate']);
});
test('authentication failures and cancelled requests fail without leaking internal details or a plan', async () => {
  const response = await fixture({ authError: true }).post(request());
  assert.equal(response.status, 503); assert.deepEqual(await response.json(), { error: 'unavailable' });
  const control = new AbortController(); control.abort();
  const cancelled = await fixture().post(request(valid, {}, control.signal));
  assert.equal(cancelled.status, 408); assert.deepEqual(await cancelled.json(), { error: 'timeout' });
});
test('transport accepts split UTF-8, bounds actual bytes and rejects malformed input', async () => {
  const encoder = new TextEncoder();
  const raw = encoder.encode(JSON.stringify(valid));
  const streamed = chunks => new Request('https://www.cinegenius.co', { method: 'POST', duplex: 'half',
    headers: { 'content-type': 'application/json', 'content-length': '1' },
    body: new ReadableStream({ start(c) { chunks.forEach(chunk => c.enqueue(chunk)); c.close(); } }),
  });
  assert.deepEqual(await transport.readSearchBody(streamed([...raw].map(b => new Uint8Array([b])))), valid);
  await assert.rejects(transport.readSearchBody(streamed([raw]), 20), { code: 'invalid_request', status: 413 });
  for (const bytes of [new Uint8Array([0xff]), encoder.encode('{'), new Uint8Array()]) {
    await assert.rejects(transport.readSearchBody(streamed([bytes])), { code: 'invalid_request', status: 400 });
  }
  await assert.rejects(transport.readSearchBody(request(valid, { 'content-type': 'text/plain' })), { code: 'invalid_request', status: 400 });
});
test('stalled reads and stalled cancellation hooks cannot hold the response open', async () => {
  // Keep a referenced timer so Node's unref-ed AbortSignal timer can fire.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    for (const abort of [false, true]) {
      const controller = new AbortController(); let cancelled = false;
      const body = new ReadableStream({ cancel() { cancelled = true; return new Promise(() => {}); } });
      const req = new Request('https://www.cinegenius.co', { method: 'POST', duplex: 'half', headers: { 'content-type': 'application/json' }, body, signal: controller.signal });
      const start = performance.now();
      const pending = transport.readSearchBody(req, 100, abort ? 500 : 20);
      if (abort) setTimeout(() => controller.abort(), 10);
      await assert.rejects(pending, { code: 'timeout', status: 408 });
      assert.ok(cancelled); assert.ok(performance.now() - start < 450);
    }
  } finally { clearInterval(keepAlive); }
});

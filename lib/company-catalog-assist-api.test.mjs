import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as crypto from 'node:crypto';
import * as net from 'node:net';
import ts from 'typescript';
import { NextResponse } from 'next/server.js';
import { GenieError } from './genie-error.ts';
import { trustedMutationOrigin } from './request-origin.ts';
import * as access from './genie-access.ts';
import * as search from './unified-search-access.ts';
import * as policy from './company-catalog-assist-policy.ts';

const origin = 'https://www.cinegenius.co';
const company = '20000000-0000-4000-8000-000000000001';
const account = 'user_fixtureCatalogOwner';
const input = { account, company_id: company, consent: true, kind: 'header', labels: ['Libellé', 'Famille'] };
const matches = [{ index: 0, target: 'name' }, { index: 1, target: 'category' }];
const success = (result = { suggestions: matches }) => ({
  status: 'completed', output: [{ type: 'message', role: 'assistant', status: 'completed',
    content: [{ type: 'output_text', text: JSON.stringify(result) }] }],
});

function compile(path) {
  const script = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const run = new Function('require', 'module', 'exports', 'process', 'fetch', 'AbortSignal', script);
  return (mocks, globals) => {
    const mod = { exports: {} };
    run(name => { assert.ok(Object.hasOwn(mocks, name), name); return mocks[name]; },
      mod, mod.exports, globals.process, globals.fetch, globals.AbortSignal);
    return mod.exports;
  };
}
const bounded = compile('./bounded-request.ts');
const genie = compile('./genie-server.ts');
const assist = compile('./company-catalog-assist-server.ts');
const handler = compile('../app/api/company-catalog/assist/route.ts');

function fixture(options = {}) {
  const calls = [], rates = [], capabilities = [], timeout = new AbortController();
  const globals = {
    process: { env: { NODE_ENV: 'production', OPENAI_API_KEY: 'fake-provider-key', ...options.env } },
    AbortSignal: { any: AbortSignal.any.bind(AbortSignal), timeout(ms) { assert.equal(ms, 20000); return timeout.signal; } },
    fetch: async (url, init) => {
      calls.push({ url, init });
      return options.provider ? options.provider(timeout) : Response.json(success());
    },
  };
  const common = {
    'server-only': {}, 'node:crypto': crypto, 'node:net': net, '@/lib/genie-error': { GenieError },
    'next-intl/server': {}, '@/lib/genie': {}, '@/lib/genie-access': access, '@/lib/unified-search-access': search,
    '@/lib/genie-search-server': {}, '@/lib/unified-search': {}, '@/lib/unified-search-plan-server': {},
    '@/lib/rateLimit': { rateLimit: async (key, limit, window) => {
      rates.push({ key, limit, window });
      if (options.rate) return options.rate(rates.length);
      return { allowed: true };
    } },
  };
  const shared = genie({ ...common, '@/lib/bounded-request': bounded(common, globals) }, globals);
  const server = assist({ ...common, '@/lib/genie-server': shared, '@/lib/company-catalog-assist-policy': policy }, globals);
  const route = handler({
    'next/server': { NextResponse }, '@/lib/request-origin': { trustedMutationOrigin },
    '@/lib/genie-server': shared, '@/lib/company-catalog-assist-server': server,
    '@/lib/auth': { requireAuth: async () => options.guest ? NextResponse.json({ error: 'private' }, { status: 401 }) : { userId: account } },
    '@/lib/company-access': { hasCompanyCapability: async (...args) => { capabilities.push(args); return !options.readOnly; } },
  }, globals);
  async function post(body = input, { headers = {}, raw, signal } = {}) {
    const response = await route.POST(new Request(origin + '/api/company-catalog/assist', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      body: raw ?? JSON.stringify(body), signal,
    }));
    assert.match(response.headers.get('cache-control'), /private.*no-store/);
    assert.equal(response.headers.get('cdn-cache-control'), 'no-store');
    assert.equal(response.headers.get('vercel-cdn-cache-control'), 'no-store');
    return { status: response.status, body: await response.json() };
  }
  return { post, calls, rates, capabilities };
}

test('assistance requires the matching authenticated editor and trusted origin before any paid request', async () => {
  for (const [options, body, headers, status] of [
    [{ guest: true }, input, {}, 401], [{}, { ...input, account: 'someone-else' }, {}, 403],
    [{ readOnly: true }, input, {}, 403], [{}, input, { Origin: 'https://example.org', Referer: origin }, 403],
  ]) {
    const h = fixture(options);
    assert.equal((await h.post(body, { headers })).status, status);
    assert.equal(h.calls.length + h.rates.length, 0);
  }
});

test('labels only, affirmative consent, exact request fields and bounded JSON even without a declared length', async () => {
  const h = fixture();
  for (const changes of [
    { account: null }, { company_id: 'not-a-company' }, { consent: false }, { consent: 'true' },
    { consent: undefined }, { kind: 'item' }, { labels: [] }, { labels: [''] }, { labels: [12] },
    { labels: ['A', 'A'] }, { labels: ['Colonne\n145'] }, { labels: ['me@example.org'] }, { labels: ['a'.repeat(81)] },
    { labels: Array.from({ length: 21 }, (_, i) => 'Item ' + i) }, { csv: 'raw data' }, { rows: [] }, { targets: [] },
  ]) assert.deepEqual(await h.post({ ...input, ...changes }), { status: 400, body: { error: 'invalid' } });
  assert.equal((await h.post(input, { raw: '{' })).status, 400);
  assert.equal((await h.post(input, { headers: { 'Content-Type': 'text/plain' } })).status, 400);
  assert.equal((await h.post(input, { headers: { 'Content-Length': '99999' } })).status, 413);
  assert.equal((await h.post(input, { raw: ' '.repeat(12289) + JSON.stringify(input) })).status, 413);
  assert.equal(h.capabilities.length + h.calls.length + h.rates.length, 0);
});

test('only supplied labels and approved targets reach the bounded provider call', async () => {
  const h = fixture();
  assert.deepEqual(await h.post(), { status: 200, body: { suggestions: matches } });
  assert.deepEqual(h.capabilities, [[company, account, 'edit_offers']]);
  assert.deepEqual(h.rates.map(r => [r.limit, r.window]), [[4, 60], [20, 86400], [400, 86400]]);
  assert.ok(h.rates.every(r => !r.key.includes(account)));
  assert.equal(h.calls.length, 1);
  const { url, init } = h.calls[0], body = JSON.parse(init.body);
  assert.equal(url, 'https://api.openai.com/v1/responses');
  assert.equal(init.redirect, 'error');
  assert.equal(init.cache, 'no-store');
  assert.equal(body.model, 'gpt-5.4-mini');
  assert.deepEqual(body.reasoning, { effort: 'none' });
  assert.ok(!Object.hasOwn(body, 'temperature'));
  assert.equal(body.store, false);
  assert.equal(body.max_output_tokens, 800);
  assert.equal(body.text.format.strict, true);
  assert.equal(body.text.format.schema.properties.suggestions.maxItems, 2);
  assert.deepEqual(JSON.parse(body.input), {
    targets: policy.catalogAssistTargets('header'), labels: input.labels.map((label, index) => ({ index, label })),
  });
  assert.ok(!init.body.includes(company) && !init.body.includes(account));
});

test('off switch, missing configuration, failed reservations and cancellation prevent provider access', async () => {
  for (const env of [{ OPENAI_API_KEY: '' }, { GENIE_ENABLED: 'false' }]) {
    const h = fixture({ env });
    assert.deepEqual(await h.post(), { status: 503, body: { error: 'unavailable' } });
    assert.equal(h.calls.length + h.rates.length, 0);
  }
  for (const n of [1, 2, 3]) {
    const h = fixture({ rate: i => ({ allowed: i === n ? 'true' : true }) });
    assert.deepEqual(await h.post(), { status: 429, body: { error: 'limited' } });
    assert.equal(h.rates.length, n);
    assert.equal(h.calls.length, 0);
  }
  const h = fixture({ rate: () => { throw new Error('private'); } });
  assert.equal((await h.post()).status, 503);
  assert.equal((await h.post(input, { signal: AbortSignal.abort() })).status, 503);
  assert.equal(h.calls.length, 0);
});

test('ambiguity can yield an empty list and categories can match more than once', async () => {
  for (const suggestions of [[], [{ index: 0, target: 'kamera-kameras' }, { index: 1, target: 'kamera-kameras' }]]) {
    const h = fixture({ provider: () => Response.json(success({ suggestions })) });
    const result = await h.post({ ...input, kind: 'category', labels: ['Boîtiers', 'Caméras'] });
    assert.deepEqual(result, { status: 200, body: { suggestions } });
    const body = JSON.parse(h.calls[0].init.body);
    assert.deepEqual(JSON.parse(body.input).targets, policy.catalogAssistTargets('category'));
    assert.ok(!JSON.parse(body.input).targets.some(t => t.id === 'dienstleistungen'));
  }
});

test('only the single completed message is actionable alongside reasoning metadata', async () => {
  const response = success();
  response.output.unshift({ type: 'reasoning', summary: ['private'] });
  const h = fixture({ provider: () => Response.json(response) });
  assert.deepEqual(await h.post(), { status: 200, body: { suggestions: matches } });
  for (const extra of [{ type: 'function_call' }, success().output[0]]) {
    const bad = fixture({ provider: () => Response.json({ ...response, output: [...response.output, extra] }) });
    assert.deepEqual(await bad.post(), { status: 503, body: { error: 'unavailable' } });
  }
});

test('untrusted model output cannot supply arbitrary text, extra fields or ambiguous header assignments', async () => {
  for (const result of [
    { suggestions: matches, user: 'private' }, { suggestions: [null] }, { suggestions: [{ ...matches[0], value: 'private' }] },
    { suggestions: [{ index: 0.5, target: 'name' }] }, { suggestions: [{ index: 2, target: 'name' }] },
    { suggestions: [{ index: 0, target: 'kamera-kameras' }] }, { suggestions: [{ index: 0, target: '__proto__' }] },
    { suggestions: [matches[0], { index: 0, target: 'category' }] }, { suggestions: [matches[0], { index: 1, target: 'name' }] },
  ]) {
    const h = fixture({ provider: () => Response.json(success(result)) });
    assert.deepEqual(await h.post(), { status: 503, body: { error: 'unavailable' } });
  }
});

test('provider failure, refusal, timeouts, partial, malformed and oversized responses are never exposed', async () => {
  const partial = success(); partial.output[0].status = 'incomplete';
  const missingStatus = success(); delete missingStatus.output[0].status;
  const refusal = success(); refusal.output[0].content = [{ type: 'refusal', refusal: 'private' }];
  for (const provider of [
    () => new Response('private', { status: 500 }), () => { throw new Error('private'); },
    () => Response.json({ ...success(), status: 'incomplete' }), () => Response.json(partial), () => Response.json(refusal),
    () => Response.json({ ...success(), error: 'private' }), () => Response.json(missingStatus), () => new Response('bad json'),
    () => new Response(' '.repeat(32769) + JSON.stringify(success())),
    timeout => { timeout.abort(); return Response.json(success()); },
  ]) {
    const h = fixture({ provider });
    assert.deepEqual(await h.post(), { status: 503, body: { error: 'unavailable' } });
  }
});

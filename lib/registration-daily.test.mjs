import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as daily from './registration-daily.ts';
import * as origin from './request-origin.ts';

const { NextResponse } = createRequire(import.meta.url)('next/server');
const [today, yesterday] = daily.registrationDays();
const sample = { day: today, started: 17, input: 8, requested: 13, verified: 11, completed: 10 };
const compile = path => {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const evaluate = new Function('exports', 'require', 'window', 'fetch', outputText);
  return (deps, window, fetch) => {
    const exports = {};
    evaluate(exports, name => { assert.ok(name in deps, name); return deps[name]; }, window, fetch);
    return exports;
  };
};
const client = compile('./use-registration-daily.ts');
const write = compile('../app/api/registration/metrics/route.ts');
const read = compile('../app/api/admin/registration-daily/route.ts');

test('Berlin days stay consecutive at both DST transitions and over New Year', () => {
  for (const [instant, first, second] of [
    ['2026-03-29T22:01Z', '2026-03-30', '2026-03-29'],
    ['2026-10-25T22:55Z', '2026-10-25', '2026-10-24'],
    ['2026-12-31T23:00Z', '2027-01-01', '2026-12-31'],
  ]) {
    const days = daily.registrationDays(new Date(instant));
    assert.equal(new Set(days).size, 7);
    assert.deepEqual(days.slice(0, 2), [first, second]);
  }
});

test('daily counts reject duplicates, missing fields, invalid days and invalid counts', () => {
  for (const rows of [null, [null], [sample, sample], [{...sample, day: '2020-01-01'}],
    ...[undefined, '0', 1.5, -1, NaN].map(input => [{...sample, input}])]) {
    assert.throws(() => daily.parseRegistrationDays(rows, daily.registrationDays()));
  }
  assert.deepEqual(daily.parseRegistrationDays([], [today]), []);
  assert.deepEqual(daily.parseRegistrationDays([{...sample, private: true}], [today]), [sample]);
});

function browser({ path = '/sign-up', choice = 'accepted', send } = {}) {
  const calls = [];
  const { createRegistrationCounter } = client({
    react: {}, '@/lib/registration-daily': daily,
    '@/lib/analytics-consent': { readSetupConsent: () => choice, readAnalyticsConsent: () => choice === 'accepted' ? 'rejected' : 'accepted' },
  }, {location: {pathname: path, search: '?private=unused'}}, send ?? (async (...args) => calls.push(args)));
  return {calls, mark: createRegistrationCounter(), consent: value => { choice = value; }};
}

test('one count per submitted form step, without account, URL, input or cookie data', () => {
  const {calls, mark} = browser();
  for (const step of ['input', 'verified', 'completed']) mark(step);
  assert.equal(calls.length, 0);
  for (const step of ['started', 'input', 'started', 'input', 'requested', 'requested', 'verified', 'completed', 'completed']) mark(step);
  assert.deepEqual(calls, daily.REGISTRATION_STEPS.map(step => ['/api/registration/metrics', {
    method: 'POST', credentials: 'omit', mode: 'same-origin', cache: 'no-store', redirect: 'error',
    referrerPolicy: 'origin', keepalive: true,
    headers: {'X-Analytics-Consent': 'accepted', 'X-Registration-Day': today, 'X-Registration-Step': step},
  }]));
});

test('only opted-in email signups count, and withdrawal immediately stops reporting', () => {
  for (const options of [{choice: null}, {choice: 'rejected'}, {path: '/sign-in'}, {path: '/sign-up/other'}]) {
    const b = browser(options);
    b.mark('started'); b.consent('accepted'); b.mark('requested');
    assert.equal(b.calls.length, 0);
  }
  const b = browser();
  b.mark('started'); b.consent('rejected'); b.mark('input'); b.mark('requested');
  assert.equal(b.calls.length, 1);
});

test('measurement errors never block a form submission', async () => {
  for (const send of [() => {throw Error('offline')}, async () => {throw Error('offline')}]) {
    const {mark} = browser({send});
    assert.doesNotThrow(() => mark('started'));
  }
  await new Promise(resolve => setImmediate(resolve));
});

const site = 'https://www.cinegenius.co';
function request(changes = {}, query = '', body) {
  return new Request(site + '/api/registration/metrics' + query, {
    method: 'POST', headers: { origin: site, 'x-analytics-consent': 'accepted',
      'x-registration-day': today, 'x-registration-step': 'started', ...changes }, body,
  });
}
function server({ admin = true, allowed = true, data = [sample], error = null } = {}) {
  const writes = [], reads = [], limits = [];
  const deps = {
    'next/server': {NextResponse},
    '@/lib/registration-daily': daily, '@/lib/request-origin': origin,
    '@/lib/auth': {requireAdmin: async () => admin ? {userId: 'staff'} : NextResponse.json({}, {status: 403})},
    '@/lib/rateLimit': {rateLimit: async (...args) => { limits.push(args); return {allowed}; }},
    '@/lib/db': {db: {
      rpc(...args) { writes.push(args); return {abortSignal: async () => ({error})}; },
      from(table) { return {select: columns => ({in: (key, days) => {
        reads.push({table, columns, key, days});
        return {abortSignal: async () => ({data, error})};
      }})}; },
    }},
  };
  return {writes, reads, limits, post: write(deps).POST, get: () => read(deps).GET(new Request(site + '/api/admin/registration-daily'))};
}

test('public route accepts only a bounded, same-site, opted-in increment', async () => {
  const s = server();
  for (const req of [request({origin: 'https://other.invalid'}), request({origin: 'null'}),
    request({'x-analytics-consent': 'rejected'}), request({'x-registration-day': '2020-01-01'}),
    request({'x-registration-step': 'arbitrary'}), request({}, '?count=100'), request({}, '', 'payload'),
    request({'content-length': '1000'}), request({'transfer-encoding': 'chunked'})]) {
    assert.ok([403, 400].includes((await s.post(req)).status));
  }
  const absent = request(); absent.headers.delete('origin'); absent.headers.set('referer', site);
  assert.equal((await s.post(absent)).status, 403);
  assert.deepEqual(s.writes, []); assert.deepEqual(s.limits, []);
  for (const step of daily.REGISTRATION_STEPS) {
    const response = await s.post(request({'x-registration-step': step, 'x-registration-day': yesterday}));
    assert.equal(response.status, 204); assert.equal(await response.text(), '');
    assert.deepEqual(s.writes.at(-1), ['increment_registration_daily', {p_day: yesterday, p_step: step}]);
    assert.equal(s.limits.at(-1)[0], 'registration-daily');
  }
  assert.deepEqual(s.reads, []);
});

test('admin route returns just the seven-day aggregate projection, with no shared caching', async () => {
  const s = server({data: [{...sample, extra: 'private'}]});
  const response = await s.get();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.equal(response.headers.get('vercel-cdn-cache-control'), 'no-store');
  const result = await response.json();
  assert.ok(Number.isSafeInteger(result.checkedAt));
  assert.deepEqual(result, {checkedAt: result.checkedAt, rows: [sample]});
  assert.deepEqual(s.reads, [{table: 'registration_daily_counts', columns: 'day,started,input,requested,verified,completed',
    key: 'day', days: daily.registrationDays()}]);
  assert.deepEqual(s.writes, []);
});

test('access, quotas and unavailable data fail closed, without leaking backend diagnostics', async () => {
  const guest = server({admin: false});
  assert.equal((await guest.get()).status, 403);
  assert.deepEqual(guest.reads, []); assert.deepEqual(guest.limits, []);
  const blocked = server({allowed: false});
  assert.equal((await blocked.get()).status, 429); assert.equal((await blocked.post(request())).status, 429);
  assert.deepEqual(blocked.reads, []); assert.deepEqual(blocked.writes, []);
  const unavailable = server({error: {message: 'private'}});
  for (const res of [await unavailable.get(), await unavailable.post(request()), await server({data: [{}]}).get()]) {
    assert.equal(res.status, 503); assert.equal(await res.text(), '');
  }
  assert.deepEqual((await (await server({data: []}).get()).json()).rows, []);
});

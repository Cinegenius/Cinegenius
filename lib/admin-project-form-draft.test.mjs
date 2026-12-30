import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NextRequest, NextResponse } from 'next/server.js';
import ts from 'typescript';
import * as validation from './form-draft.ts';
import * as adminPolicy from './admin-policy.ts';

const id = '40000000-0000-4000-8000-000000000001';
const key = 'project:' + id;
const compile = path => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const authSource = compile('./auth/index.ts');
const accessSource = compile('./form-draft-access.ts');
const routeSource = compile('../app/api/form-drafts/route.ts');

function fixture() {
  const state = {
    actor: 'admin', unlocked: true, project: { created_by: 'owner' }, failure: false,
    projectReads: 0, checks: 0, reads: [], writes: [],
  };
  const db = {
    from(table) {
      const where = {};
      return {
        select() { return this; },
        eq(name, value) { where[name] = value; return this; },
        abortSignal() { return this; },
        async maybeSingle() {
          if (table === 'projects') {
            state.projectReads++;
            assert.deepEqual(where, { id });
            return { data: state.project, error: state.failure ? { code: 'unavailable' } : null };
          }
          assert.equal(table, 'private_form_drafts');
          state.reads.push(where);
          return { data: { draft_data: { title: where.user_id }, revision: 1 } };
        },
      };
    },
    rpc(name, args) {
      assert.equal(name, 'save_private_form_draft');
      state.writes.push(args);
      return { abortSignal: async () => ({ data: { revision: 2 } }) };
    },
  };
  const deps = {
    'server-only': {}, 'next/server': { NextRequest, NextResponse },
    'next-intl/server': { getTranslations: async () => k => k },
    '../../messages/de.json': {}, '@/lib/admin-policy': adminPolicy,
    '@clerk/nextjs/server': { auth: async () => ({ userId: state.actor }) },
    '@/lib/admin-password-server': { requireAdminPassword: async () => {
      state.checks++;
      return state.unlocked ? null : NextResponse.json({ code: 'locked' }, { status: 403 });
    } },
    '@/lib/db': { db }, '@/lib/organization-access': {}, '@/lib/listing-access': {},
    '@/lib/company-access': {}, './workspace-browser-access': {}, './form-draft': validation,
    '@/lib/form-draft': validation, '@/lib/places/personal-draft': {},
    '@/lib/rateLimit': { rateLimit: async () => ({ allowed: true }) },
  };
  function load(source) {
    const mod = { exports: {} };
    const resolve = name => { assert.ok(Object.hasOwn(deps, name), name); return deps[name]; };
    new Function('require', 'module', 'exports', 'process', source)(
      resolve, mod, mod.exports, { env: { ADMIN_USER_IDS: 'admin,second-admin' } },
    );
    return mod.exports;
  }
  deps['@/lib/auth'] = load(authSource);
  deps['@/lib/form-draft-access'] = load(accessSource);
  const route = load(routeSource);
  const url = 'https://fixture.invalid/api/form-drafts';
  const get = (account = state.actor, draftKey = key) => route.GET(new NextRequest(url + '?key=' + encodeURIComponent(draftKey), {
    headers: { 'X-Draft-Account': account ?? '' },
  }));
  const put = (account = state.actor, draftKey = key) => route.PUT(new NextRequest(url, {
    method: 'PUT', body: JSON.stringify({ account, key: draftKey, revision: 1, data: { title: 'Private' } }),
  }));
  return { state, get, put, access: deps['@/lib/form-draft-access'].canUseFormDraft };
}

test('the project owner keeps access without an admin check', async () => {
  const { state, get, put } = fixture();
  state.actor = 'owner';
  state.unlocked = false;
  assert.equal((await get()).status, 200);
  assert.equal((await put()).status, 200);
  assert.equal(state.checks, 0);
  assert.equal(state.writes[0].p_user, 'owner');
});

test('an unlocked global admin may only read and write their own recovery copy', async () => {
  const { state, get, put } = fixture();
  assert.deepEqual((await (await get()).json()).data, { title: 'admin' });
  assert.deepEqual(state.reads, [{ user_id: 'admin', form_key: key }]);
  assert.equal((await put()).status, 200);
  assert.deepEqual(state.writes, [{ p_user: 'admin', p_key: key, p_expected: 1, p_data: { title: 'Private' } }]);
  assert.equal(state.checks, 2);
  state.unlocked = false;
  assert.equal((await put()).status, 403);
  assert.equal(state.writes.length, 1);
});

test('an unlocked admin session cannot be used for another actor or account', async () => {
  const { state, get, put, access } = fixture();
  assert.equal((await get('owner')).status, 403);
  assert.equal((await put('owner')).status, 403);
  assert.equal(state.projectReads, 0);
  assert.equal(await access('second-admin', key), false);
  assert.equal(await access('member', key), false);
  assert.deepEqual([state.reads, state.writes], [[], []]);
});

for (const [name, changes, status] of [
  ['guest', { actor: null }, 401],
  ['ordinary member', { actor: 'member' }, 403],
  ['locked global admin', { unlocked: false }, 403],
  ['missing project', { project: null }, 403],
  ['failed project lookup', { failure: true }, 503],
]) {
  test(name + ' cannot read or write a project recovery copy', async () => {
    const { state, get, put } = fixture();
    Object.assign(state, changes);
    assert.equal((await get()).status, status);
    assert.equal((await put()).status, status);
    assert.deepEqual([state.reads, state.writes], [[], []]);
  });
}

test('pseudo IDs and extra segments never obtain project access', async () => {
  const { state, access, get, put } = fixture();
  for (const suffix of ['', 'other', 'a'.repeat(36), '-'.repeat(36), id + ':more', 'new:extra']) {
    const forged = 'project:' + suffix;
    assert.equal(await access('admin', forged), false);
    assert.ok([400, 403].includes((await get('admin', forged)).status));
    assert.ok([400, 403].includes((await put('admin', forged)).status));
  }
  assert.equal(state.projectReads, 0);
  assert.equal(state.checks, 0);
  assert.deepEqual([state.reads, state.writes], [[], []]);
});

test('new and quick project drafts remain private member forms', async () => {
  const { state, access } = fixture();
  state.actor = 'member';
  for (const draftKey of ['project:new', 'project:quick']) assert.equal(await access('member', draftKey), true);
  assert.equal(state.projectReads, 0);
  assert.equal(state.checks, 0);
});

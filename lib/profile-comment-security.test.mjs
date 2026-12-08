import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import * as media from './protected-media.ts';
import {profileAccess} from './profile-privacy.ts';
import {intlServerFor} from './i18n-test-fixture.mjs';

const require = createRequire(import.meta.url);
const image = `/api/media/owner/${'a'.repeat(32)}.webp`;
const legacy = 'https://storage.example.test/storage/v1/object/public/listing-images/owner/photo.jpg';
function fixture(options = {}) {
  const state = {viewer: 'visitor', visible: true, blocked: false, readable: true, ghost: false, friend: false, ...options};
  const calls = [];
  const profile = {user_id: 'owner', profile_images: [{url: image}], portfolio_images: [], ...options.profile};
  const comments = [
    {id: 'public-comment', author_id: 'public-author', text: 'Public reply', created_at: '2026-01-01', profiles: {display_name: 'Public author', avatar_url: '/public.webp'}},
    {id: 'private-comment', author_id: 'private-author', text: 'Private author reply', created_at: '2026-01-01', profiles: {display_name: 'SECRET NAME', avatar_url: '/secret.webp'}},
  ];
  class NextResponse extends Response {
    static json(body, init = {}) { return new NextResponse(JSON.stringify(body), {...init, headers: {'content-type': 'application/json', ...init.headers}}); }
  }
  const db = {from(table) {
    const call = {table, operations: []}; calls.push(call);
    const query = {};
    for (const op of ['select', 'eq', 'order', 'limit', 'insert', 'in']) query[op] = (...args) => {call.operations.push({op, args}); return query;};
    const result = () => {
      if (state.databaseError) return {data: null, error: {code: 'offline'}};
      const inserting = call.operations.find(item => item.op === 'insert');
      const authors = call.operations.some(item => item.op === 'in');
      return {data: table === 'profiles' ? authors ? [{user_id: 'public-author', display_name: 'Public author', avatar_url: '/public.webp'}] : profile : inserting ? {id: 'new-comment', ...inserting.args[0]} : comments, error: null};
    };
    query.maybeSingle = query.single = async () => result();
    query.then = (yes, no) => Promise.resolve(result()).then(yes, no);
    return query;
  }};
  const auth = async () => ({userId: state.viewer});
  const deps = {
    'server-only': {}, 'next/server': {NextResponse}, 'next-intl/server': intlServerFor(options.locale ?? 'en'),
    '@clerk/nextjs/server': {auth}, '@/lib/db': {db}, '@/lib/protected-media': media,
    '@/lib/auth': {requireAuth: async () => state.viewer ? {userId: state.viewer} : NextResponse.json({}, {status: 401})},
    '@/lib/trust': {canViewProfile: async (owner, viewer) => profileAccess({ghost_mode: state.ghost, profile_visibility: state.visible ? 'public' : 'private'}, owner, viewer, state.friend, state.blocked).profile},
    '@/lib/linked-profile-access': {visibleLinkedProfileIds: async ids => new Set(ids.filter(id => id !== 'private-author' || state.viewer === id))},
    '@/lib/protected-media-server': {readableProtectedMedia: async () => {if (state.permissionError) throw Error('permission unavailable'); return state.readable ? {storage_path: media.protectedMediaKey(image)} : null;}},
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const mod = {exports: {}};
    const source = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
    new Function('require', 'module', 'exports', source)(name => {
      if (name === '@/lib/profile-comment-access') return load('./profile-comment-access.ts');
      if (Object.hasOwn(deps, name)) return deps[name];
      return require(name);
    }, mod, mod.exports);
    cache.set(file, mod.exports);
    return mod.exports;
  }
  const route = load('../app/api/profile-image-comments/route.ts');
  const request = (method, url = image, text = 'New reply') => ({
    nextUrl: new URL(`https://www.cinegenius.co/api/profile-image-comments?${new URLSearchParams({profile_id: 'owner', image_url: url})}`),
    json: async () => ({profile_id: 'owner', image_url: url, text}),
    method,
  });
  const run = (method, url, text) => route[method](request(method, url, text));
  return {state, calls, profile, run};
}

test('privacy withdrawal and either-direction blocking reject comment reads and writes before the comment table', async () => {
  for (const method of ['GET', 'POST']) {
    for (const options of [{visible: false}, {blocked: true}]) {
      const api = fixture(options);
      assert.equal((await api.run(method)).status, 404);
      assert.equal(api.calls.some(call => call.table === 'profile_image_comments'), false);
    }
  }
});

test('private image flags, unassociated URLs and unreadable canonical sources cannot acquire comment access', async () => {
  for (const method of ['GET', 'POST']) {
    for (const options of [
      {profile: {profile_images: [{url: image, visibility: 'private'}]}},
      {profile: {profile_images: [{url: image, public: false}], portfolio_images: [image]}},
      {readable: false}, {profile: {profile_images: [], portfolio_images: []}},
    ]) {
      const api = fixture(options);
      assert.equal((await api.run(method)).status, 404);
      assert.equal(api.calls.some(call => call.table === 'profile_image_comments'), false);
    }
  }
});

test('private-photo owners and authorized friends retain reads and writes without leaking private authors', async () => {
  for (const options of [{viewer: 'owner', visible: false, profile: {profile_images: [{url: image, visibility: 'private'}]}}, {visible: true}]) {
    const api = fixture(options);
    const response = await api.run('GET');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control'), /private.*no-store/);
    assert.equal(response.headers.get('vercel-cdn-cache-control'), 'no-store');
    const body = await response.json();
    assert.deepEqual(body.comments.map(row => row.id), ['public-comment']);
    assert.equal(JSON.stringify(body).includes('SECRET'), false);
    const saved = await api.run('POST');
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).comment.author_id, options.viewer ?? 'visitor');
  }
});

test('legacy portfolio photos remain supported while private flags always take precedence', async () => {
  const api = fixture({profile: {profile_images: [], portfolio_images: [legacy]}});
  assert.equal((await api.run('GET', legacy)).status, 200);
  assert.equal((await api.run('POST', legacy)).status, 200);
});

test('permissions are fresh across calls and failures never produce comment data or writes', async () => {
  const api = fixture();
  assert.equal((await api.run('GET')).status, 200);
  api.state.visible = false;
  assert.equal((await api.run('GET')).status, 404);
  assert.equal((await api.run('POST')).status, 404);
  for (const options of [{databaseError: true}, {permissionError: true}]) {
    for (const method of ['GET', 'POST']) {
      const failed = fixture(options);
      assert.equal((await failed.run(method)).status, 503);
      assert.equal(failed.calls.some(call => call.table === 'profile_image_comments'), false);
    }
  }
});

test('signed-out calls and alternate target representations cannot bypass access checks', async () => {
  for (const method of ['GET', 'POST']) {
    const guest = fixture({viewer: null});
    assert.equal((await guest.run(method)).status, 401);
    assert.equal(guest.calls.length, 0);
    for (const url of [`${image}?size=thumbnail`, encodeURIComponent(image), `https://www.cinegenius.co${image}`, `/api/media/owner/../${'a'.repeat(32)}.webp`]) {
      const api = fixture();
      assert.equal((await api.run(method, url)).status, 404);
      assert.equal(api.calls.some(call => call.table === 'profile_image_comments'), false);
    }
  }
});

test('a stored absolute protected-media alias cannot replace its canonical permission check', async () => {
  for (const alias of [`https://www.cinegenius.co${image}`, `https://www.cinegenius.co${image.replace('/api/', '/API/')}`, encodeURIComponent(image)]) {
    for (const method of ['GET', 'POST']) {
      const api = fixture({readable: false, profile: {profile_images: [{url: alias}]}});
      assert.equal((await api.run(method, alias)).status, 404);
    }
  }
});

// Current main has Ghost and members-only audiences; retain their real shared semantics.
test('Ghost overrides friendship while the owner retains access; accepted friends retain private-profile access', async () => {
  for (const method of ['GET', 'POST']) {
    assert.equal((await fixture({ghost: true, friend: true}).run(method)).status, 404);
    assert.equal((await fixture({ghost: true, viewer: 'owner'}).run(method)).status, 200);
    assert.equal((await fixture({visible: false, friend: true}).run(method)).status, 200);
  }
});

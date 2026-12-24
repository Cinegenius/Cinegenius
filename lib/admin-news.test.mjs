import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import ts from 'typescript';
import { NextResponse } from 'next/server.js';
import { PGlite } from '@electric-sql/pglite';
import * as newsEditions from './news-editions.ts';
import * as placeCatalog from './places/catalog.ts';
import * as countries from './places/countries.ts';
import { organizationTestBootstrap } from './test-fixtures/organization-database.mjs';

// Real API, admin allowlist/unlock gate, media/access helpers and SQL triggers.
// Only Clerk, password-cookie validation and the PostgREST transport are replaced.
const require = createRequire(import.meta.url);
let pg, actor = 'admin-one', unlocked = true, reads = 0, unlockChecks = 0;
let failQuery, beforeWrite, providerCap = 500;
const priorAdmins = process.env.ADMIN_USER_IDS;
function load(file, mocks) {
  const source = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => Object.hasOwn(mocks, name) ? mocks[name] : require(name), mod, mod.exports);
  return mod.exports;
}
const identifier = value => { assert.match(value, /^[a-z_]+$/); return `"${value}"`; };
class Query {
  constructor(table) { this.table = table; this.columns = '*'; this.filters = []; this.orders = []; this.values = []; }
  select(columns) { this.columns = columns; return this; }
  insert(payload) { this.operation = 'insert'; this.payload = payload; return this; }
  update(payload) { this.operation = 'update'; this.payload = payload; return this; }
  parameter(value) { this.values.push(value && typeof value === 'object' ? JSON.stringify(value) : value); return `$${this.values.length}`; }
  eq(key, value) { this.filters.push(`t.${identifier(key)}=${this.parameter(value)}`); return this; }
  gt(key, value) { this.filters.push(`t.${identifier(key)}>${this.parameter(value)}`); return this; }
  in(key, values) { this.filters.push(values.length ? `t.${identifier(key)} in (${values.map(value => this.parameter(value)).join(',')})` : 'false'); return this; }
  order(key) { this.orders.push(`t.${identifier(key)} asc`); return this; }
  limit(take) { this.take = take; return this; }
  maybeSingle() { this.singleRow = true; return this; }
  single() { this.singleRow = true; this.required = true; return this; }
  then(resolve, reject) { return this.run().then(resolve, reject); }
  async run() {
    reads++;
    if (failQuery?.(this)) return { data: null, error: { code: 'TEST_FAILURE', message: 'private database detail' } };
    if (this.operation && beforeWrite) { const hook = beforeWrite; beforeWrite = null; await hook(); }
    const columns = this.columns === '*' ? 't.*' : this.columns.split(',').map(key => `t.${identifier(key)}`).join(',');
    const where = this.filters.length ? ` where ${this.filters.join(' and ')}` : '';
    let sql;
    if (this.operation) {
      const keys = Object.keys(this.payload), values = keys.map(key => this.parameter(this.payload[key]));
      sql = this.operation === 'insert'
        ? `insert into ${identifier(this.table)} as t (${keys.map(identifier).join(',')}) values (${values.join(',')}) returning ${columns}`
        : `update ${identifier(this.table)} t set ${keys.map((key, i) => `${identifier(key)}=${values[i]}`).join(',')}${where} returning ${columns}`;
      sql = `with changed as (${sql}) select row_to_json(changed) as row from changed`;
    } else {
      sql = `select ${columns} from ${identifier(this.table)} t${where}`;
      if (this.orders.length) sql += ` order by ${this.orders.join(',')}`;
      if (this.take !== undefined) sql += ` limit ${Math.min(this.take, providerCap)}`;
      sql = `select row_to_json(result) as row from (${sql}) result`;
    }
    await pg.exec('savepoint transport');
    try {
      const rows = (await pg.query(sql, this.values)).rows.map(item => item.row);
      await pg.exec('release savepoint transport');
      if (this.singleRow && (rows.length > 1 || (this.required && !rows.length))) return { data: null, error: { code: 'PGRST116' } };
      return { data: this.singleRow ? rows[0] ?? null : rows, error: null };
    } catch (error) {
      await pg.exec('rollback to savepoint transport');
      await pg.exec('release savepoint transport');
      return { data: null, error };
    }
  }
}
const db = { from: table => new Query(table) };
const mocks = {
  '@/lib/news-editions': newsEditions,
  'server-only': {}, 'next/server': { NextResponse }, '@/lib/db': { db },
  '@/lib/places/catalog': placeCatalog, '@/lib/places/countries': countries,
  '@clerk/nextjs/server': { auth: async () => ({ userId: actor }) },
  'next-intl/server': { getTranslations: async () => key => key },
  '../../messages/de.json': { System: {} },
  '@/lib/admin-password-server': { requireAdminPassword: async () => {
    unlockChecks++;
    return unlocked ? null : NextResponse.json({ code: 'admin_password_required' }, { status: 403 });
  } },
};
for (const [name, file] of [
  ['admin-policy', './admin-policy.ts'], ['auth', './auth/index.ts'],
  ['protected-media', './protected-media.ts'], ['news-gallery', './news-gallery.ts'],
  ['organization-media', './organization-media.ts'], ['organization-access', './organization-access.ts'],
  ['organization-taxonomy', './organization-taxonomy.ts'], ['organization-entry-browser', './organization-entry-browser.ts'],
  ['organization-entry-browser-server', './organization-entry-browser-server.ts'], ['admin-news', './admin-news.ts'],
]) mocks[`@/lib/${name}`] = load(file, mocks);
const { ADMIN_NEWS_PUBLISHER_ID: publisherId, getAdminNewsPublisher, AdminNewsError } = mocks['@/lib/admin-news'];
const route = load('../app/api/admin/news/route.ts', mocks);
before(async () => {
  process.env.ADMIN_USER_IDS = 'admin-one,admin-two';
  pg = new PGlite();
  await pg.exec(organizationTestBootstrap);
  await pg.exec('alter table listings add column published boolean, add column type text');
  for (const file of ['20261103170000_organizations_and_news.sql', '20261109170000_canonical_places.sql', '20261120152314_delegated_editorial_publication.sql', '20261120230314_news_gallery_and_legacy_expiry.sql', '20261224141000_news_language_editions.sql']) {
    await pg.exec(readFileSync(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8'));
  }
});
after(async () => {
  if (priorAdmins === undefined) delete process.env.ADMIN_USER_IDS; else process.env.ADMIN_USER_IDS = priorAdmins;
  await pg?.close();
});
async function tx(fn) {
  actor = 'admin-one'; unlocked = true; reads = 0; unlockChecks = 0; failQuery = null; beforeWrite = null; providerCap = 500;
  await pg.exec('begin');
  try { await fn(); } finally { await pg.exec('rollback'); }
}
const req = (method = 'GET', body, query = '') => new Request('https://cinegenius.test/api/admin/news' + query, {
  method, ...(method !== 'GET' ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
});
const document = (patch = {}) => ({ organizationId: publisherId, entryType: 'news', title: 'New studio', summary: 'Studio opens', description: 'Details', topic: 'industry', format: 'onsite', city: '', imageUrl: '', externalUrl: '', submit: false, ...patch });
async function organization(id = publisherId, slug = 'cinegenius-redaktion') {
  return (await pg.query("insert into organizations(id,owner_user_id,last_actor_user_id,responsible_user_id,slug,name,moderation_status) values($1,'publisher-owner','publisher-owner','publisher-owner',$2,'CineGenius Redaktion','approved') returning id", [id, slug])).rows[0];
}
async function entry(patch = {}) {
  const values = { id: randomUUID(), organization_id: publisherId, author_user_id: 'original-editor', last_actor_user_id: 'original-editor', slug: 'news-' + randomUUID(), entry_type: 'news', title: 'Existing article', topic: 'industry', format: 'online', moderation_status: 'draft', ...patch };
  const keys = Object.keys(values);
  await pg.query(`insert into organization_entries(${keys.map(identifier).join(',')}) values(${keys.map((_, i) => '$' + (i + 1)).join(',')})`, Object.values(values).map(value => value && typeof value === 'object' ? JSON.stringify(value) : value));
  return getEntry(values.id);
}
async function getEntry(id) { return (await pg.query('select row_to_json(e) value from organization_entries e where id=$1', [id])).rows[0]?.value; }
async function media(owner = actor, assignment = null, kind = 'organization_entry') {
  const key = `${owner}/${randomUUID().replaceAll('-', '')}.jpg`, url = '/api/media/' + key;
  await pg.query('insert into media_assets(storage_path,reference_url,owner_user_id,source_type,source_id,mime_type) values($1,$2,$3,$4,$5,$6)', [key, url, owner, assignment ? kind : null, assignment, 'image/jpeg']);
  return url;
}
const photo = url => ({ url, altText: 'Studio', creator: 'Photographer', sourceUrl: 'https://example.org/photo', licenseName: 'Own permission', licenseUrl: '', changes: 'None' });
async function update(item, patch = {}) { return route.PATCH(req('PATCH', document({ id: item.id, expectedUpdatedAt: item.updated_at, ...patch }))); }
async function errorIs(response, status, error) { assert.equal(response.status, status); assert.equal((await response.json()).error, error); }

for (const method of ['GET', 'POST', 'PATCH']) {
  for (const state of ['anonymous', 'ordinary', 'locked']) {
    test(`${method}: ${state} is rejected before any publisher or article query`, () => tx(async () => {
      actor = state === 'anonymous' ? null : state === 'ordinary' ? 'member' : 'admin-one'; unlocked = false;
      const response = await route[method](req(method, document(), '?summary=1'));
      assert.equal(response.status, state === 'anonymous' ? 401 : 403);
      if (state === 'locked') assert.equal((await response.json()).code, 'admin_password_required');
      assert.equal(reads, 0); assert.equal(unlockChecks, state === 'locked' ? 1 : 0);
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    }));
  }
}
test('fixed publisher matches existing operator configuration and never resolves a claimable slug', () => tx(async () => {
  const configured = readFileSync(new URL('../scripts/editorial/publisher.py', import.meta.url), 'utf8').match(/^PUBLISHER_ID = '([^']+)'$/m)[1];
  assert.equal(publisherId, configured);
  await organization(randomUUID());
  await errorIs(await route.GET(req('GET', undefined, '?summary=1')), 503, 'publisher');
  await assert.rejects(getAdminNewsPublisher(), error => error instanceof AdminNewsError && error.code === 'publisher' && error.status === 503);
  assert.equal((await pg.query('select count(*)::int n from organizations')).rows[0].n, 1);
}));
test('summary exposes only the fixed publisher even after a harmless rename, without an entry scan or grant mutation', () => tx(async () => {
  await organization(publisherId, 'renamed-newsroom'); await organization(randomUUID(), 'cinegenius-redaktion'); await entry();
  failQuery = query => query.table !== 'organizations';
  const response = await route.GET(req('GET', undefined, '?summary=1&organizationId=foreign'));
  assert.equal(response.status, 200);
  const { workspace } = await response.json(); assert.equal(workspace.organizations.length, 1); assert.equal(workspace.organizations[0].id, publisherId); assert.deepEqual(workspace.entries, []);
  assert.equal((await pg.query('select count(*)::int n from organization_editorial_grants')).rows[0].n, 0);
}));
test('publisher read errors fail closed for all operations and disclose no database detail', () => tx(async () => {
  failQuery = query => query.table === 'organizations';
  for (const method of ['GET', 'POST', 'PATCH']) await errorIs(await route[method](req(method, document())), 503, 'publisher');
}));
test('detail is news-only and fixed-publisher-only, including private drafts', () => tx(async () => {
  await organization(); const other = await organization(randomUUID(), 'company');
  const own = await entry(), foreign = await entry({ organization_id: other.id }), event = await entry({ entry_type: 'event' });
  const response = await route.GET(req('GET', undefined, `?id=${own.id}`)); assert.equal(response.status, 200);
  const loaded = (await response.json()).entry; assert.equal(loaded.id, own.id); assert.equal(loaded.organization.id, publisherId);
  for (const id of [foreign.id, event.id, randomUUID(), '', 'invalid']) await errorIs(await route.GET(req('GET', undefined, '?id=' + id)), 404, 'not_found');
}));
test('browse exhausts capped pages and keeps filters, facets, pagination and publishers within CG news', () => tx(async () => {
  await organization(); const other = await organization(randomUUID(), 'other');
  for (let i = 0; i < 27; i++) await entry({ title: `Lighting ${i}`, topic: 'technology', place_country_code: 'DE', external_url: 'https://www.example.org/news', created_at: `2026-11-${String(i + 1).padStart(2, '0')}T00:00:00Z` });
  await entry({ entry_type: 'event' }); await entry({ organization_id: other.id });
  providerCap = 3;
  const response = await route.GET(req('GET', undefined, '?country=DE&topic=technology&source=example.org&status=draft&search=Lighting&page=2&sort=oldest'));
  assert.equal(response.status, 200); const result = await response.json();
  assert.equal(result.total, 27); assert.equal(result.available, 27); assert.equal(result.pages, 2); assert.equal(result.entries.length, 3);
  assert.deepEqual(result.entries.map(item => item.title), ['Lighting 24', 'Lighting 25', 'Lighting 26']);
  assert.equal(result.facets.countries.DE, 27); assert.equal(result.publishers.length, 1); assert.equal(result.publishers[0].id, publisherId);
  const denied = await (await route.GET(req('GET', undefined, '?publisher=' + other.id))).json(); assert.equal(denied.total, 0);
}));
test('POST fixes human author, publisher, news type and draft/submission state; no client moderation or actor fields are honored', () => tx(async () => {
  await organization();
  for (const submit of [false, true]) {
    const response = await route.POST(req('POST', document({ submit, id: randomUUID(), author_user_id: 'cinegenius-editorial', last_actor_user_id: 'forged', moderation_status: 'approved', reviewed_by: 'forged', publication_authority: 'admin', startsAt: '2026-12-12', venue: 'ignored' })));
    assert.equal(response.status, 201); const saved = (await response.json()).entry, stored = await getEntry(saved.id);
    assert.deepEqual(Object.keys(saved).sort(), ['id', 'moderation_status', 'slug', 'updated_at']);
    assert.equal(stored.organization_id, publisherId); assert.equal(stored.author_user_id, actor); assert.equal(stored.last_actor_user_id, actor);
    assert.equal(stored.moderation_status, submit ? 'submitted' : 'draft'); assert.equal(stored.reviewed_by, null); assert.equal(stored.published_at, null);
    assert.equal(stored.starts_at, null); assert.equal(stored.venue, ''); assert.equal(stored.updated_at, saved.updated_at);
    const history = await pg.query('select actor_user_id,action from organization_moderation_events where entry_id=$1', [stored.id]);
    assert.deepEqual(history.rows, [{ actor_user_id: actor, action: submit ? 'submitted' : 'draft' }]);
  }
  assert.equal((await pg.query('select count(distinct slug)::int n from organization_entries')).rows[0].n, 2);
}));
test('POST rejects foreign/missing publishers, non-news, malformed fields and unsafe URLs without rows', () => tx(async () => {
  await organization();
  for (const patch of [{ organizationId: randomUUID() }, { organizationId: undefined }]) await errorIs(await route.POST(req('POST', document(patch))), 403, 'forbidden');
  for (const patch of [{ entryType: 'event' }, { title: '' }, { format: 'invented' }, { topic: 'invented' }]) await errorIs(await route.POST(req('POST', document(patch))), 400, 'required');
  await errorIs(await route.POST(req('POST', document({ externalUrl: 'javascript:alert(1)' }))), 400, 'url');
  for (const body of [null, [], 'news']) await errorIs(await route.POST(req('POST', body)), 400, 'required');
  const malformed = new Request('https://cinegenius.test/api/admin/news', { method: 'POST', body: '{' });
  await errorIs(await route.POST(malformed), 400, 'required');
  assert.equal((await pg.query('select count(*)::int n from organization_entries')).rows[0].n, 0);
}));
test('PATCH rejects foreign articles, other entry types and publisher reassignment before media access', () => tx(async () => {
  await organization(); const other = await organization(randomUUID(), 'foreign'); const own = await entry();
  for (const item of [await entry({ organization_id: other.id }), await entry({ entry_type: 'training' })]) await errorIs(await update(item), 404, 'not_found');
  await errorIs(await update(own, { organizationId: other.id }), 403, 'forbidden');
  await errorIs(await update(own, { entryType: 'event' }), 400, 'required');
  assert.deepEqual(await getEntry(own.id), own);
}));
test('stale or missing revisions cannot change content, history or media', () => tx(async () => {
  await organization(); const own = await entry();
  const before = (await pg.query('select count(*)::int n from organization_moderation_events')).rows[0].n;
  for (const revision of [undefined, '2020-01-01T00:00:00Z']) await errorIs(await update(own, { expectedUpdatedAt: revision }), 409, 'conflict');
  assert.deepEqual(await getEntry(own.id), own);
  assert.equal((await pg.query('select count(*)::int n from organization_moderation_events')).rows[0].n, before);
}));
test('an intervening update wins the final compare-and-swap and never binds the losing upload', () => tx(async () => {
  await organization(); const own = await entry({ author_user_id: actor }); const url = await media();
  beforeWrite = () => pg.query("update organization_entries set title='Concurrent winner',last_actor_user_id='admin-two' where id=$1", [own.id]);
  await errorIs(await update(own, { imageUrl: url }), 409, 'conflict');
  const stored = await getEntry(own.id); assert.equal(stored.title, 'Concurrent winner'); assert.equal(stored.last_actor_user_id, 'admin-two');
  assert.equal((await pg.query('select source_id from media_assets where reference_url=$1', [url])).rows[0].source_id, null);
}));
test('another admin edits approved news as themselves, keeps original author/slug/country and resubmits for normal moderation', () => tx(async () => {
  await organization(); const own = await entry({ author_user_id: 'cinegenius-editorial', last_actor_user_id: 'cinegenius-editorial', moderation_status: 'approved', place_country_code: 'DE', publication_authority: 'editorial' });
  actor = 'admin-two'; const response = await update(own, { title: 'Human correction', author_user_id: actor, moderation_status: 'approved' }); assert.equal(response.status, 200);
  const stored = await getEntry(own.id);
  assert.equal(stored.author_user_id, 'cinegenius-editorial'); assert.equal(stored.last_actor_user_id, actor); assert.equal(stored.slug, own.slug); assert.equal(stored.place_country_code, 'DE');
  assert.equal(stored.moderation_status, 'submitted'); assert.ok(stored.submitted_at); assert.notEqual(stored.updated_at, own.updated_at);
  assert.equal(stored.publication_authority, own.publication_authority);
  assert.equal((await pg.query('select count(*)::int n from organization_members where user_id=$1', [actor])).rows[0].n, 0);
}));
test('saving a moderation hold retains it; only explicit submission requests a new review', () => tx(async () => {
  await organization(); const own = await entry({ moderation_status: 'changes_requested', moderation_reason: 'Check source' });
  assert.equal((await update(own)).status, 200); const held = await getEntry(own.id);
  assert.equal(held.moderation_status, 'changes_requested'); assert.equal(held.moderation_reason, 'Check source');
  assert.equal((await update(held, { submit: true })).status, 200); const submitted = await getEntry(own.id);
  assert.equal(submitted.moderation_status, 'submitted'); assert.equal(submitted.moderation_reason, '');
}));
test('new human uploads become canonical protected cover/gallery assignments on a new article', () => tx(async () => {
  await organization(); const url = await media();
  const response = await route.POST(req('POST', document({ imageUrl: url, imageGallery: [photo(url)] }))); assert.equal(response.status, 201);
  const saved = (await response.json()).entry, stored = await getEntry(saved.id);
  assert.equal(stored.image_url, url); assert.equal(stored.image_gallery[0].creator, 'Photographer');
  assert.deepEqual((await pg.query('select source_type,source_id from media_assets where reference_url=$1', [url])).rows[0], { source_type: 'organization_entry', source_id: saved.id });
}));
test('existing CG article media is reusable by another admin without ownership reassignment', () => tx(async () => {
  await organization(); const id = randomUUID(), url = await media('original-editor', id);
  const own = await entry({ id, image_url: url, image_gallery: [photo(url)] });
  assert.equal((await update(own, { imageUrl: url, imageGallery: [photo(url)] })).status, 200);
  const stored = await getEntry(own.id); assert.equal(stored.image_url, url); assert.equal(stored.author_user_id, own.author_user_id);
  assert.deepEqual((await pg.query('select owner_user_id,source_type,source_id from media_assets where reference_url=$1', [url])).rows[0], { owner_user_id: 'original-editor', source_type: 'organization_entry', source_id: id });
}));
test('another article, organization logo, foreign upload and external URL cannot be attached as cover or gallery', () => tx(async () => {
  await organization(); const own = await entry();
  const urls = [await media(actor, randomUUID()), await media(actor, publisherId, 'organization'), await media('foreign'), 'https://example.org/photo.jpg'];
  for (const url of urls) {
    await errorIs(await update(own, { imageUrl: url }), 400, 'media');
    await errorIs(await update(own, { imageGallery: [photo(url)] }), 400, 'media');
  }
  assert.deepEqual(await getEntry(own.id), own);
}));
test('existing SQL author/org-editor boundary rejects unbound uploads on somebody else’s article before mutation', () => tx(async () => {
  await organization(); const own = await entry(); const url = await media();
  for (const patch of [{ imageUrl: url }, { imageGallery: [photo(url)] }]) await errorIs(await update(own, patch), 400, 'media');
  assert.deepEqual(await getEntry(own.id), own);
  assert.equal((await pg.query('select source_id from media_assets where reference_url=$1', [url])).rows[0].source_id, null);
}));
test('an existing authorized org editor can add their own new gallery to an older CG article', () => tx(async () => {
  await organization(); await pg.query("insert into organization_members(organization_id,user_id,role,status) values($1,$2,'admin','active')", [publisherId, actor]);
  const own = await entry(), url = await media();
  assert.equal((await update(own, { imageUrl: url, imageGallery: [photo(url)] })).status, 200);
  assert.equal((await pg.query('select source_id from media_assets where reference_url=$1', [url])).rows[0].source_id, own.id);
}));
test('an original human author can add uploads without obtaining org membership', () => tx(async () => {
  await organization(); const own = await entry({ author_user_id: actor }), url = await media();
  assert.equal((await update(own, { imageGallery: [photo(url)] })).status, 200);
  assert.equal((await pg.query('select source_id from media_assets where reference_url=$1', [url])).rows[0].source_id, own.id);
}));
test('omitted galleries retain credits and count toward the eight-image cover limit', () => tx(async () => {
  await organization(); const id = randomUUID(), images = [];
  for (let i = 0; i < 8; i++) images.push(photo(await media('original-editor', id)));
  const own = await entry({ id, author_user_id: actor, image_gallery: images });
  const url = await media(); await errorIs(await update(own, { imageUrl: url }), 400, 'media');
  assert.deepEqual(await getEntry(own.id), own);
  assert.equal((await update(own)).status, 200); assert.deepEqual((await getEntry(own.id)).image_gallery, own.image_gallery);
}));
test('bad gallery credits and excess images are rejected before persistence', () => tx(async () => {
  await organization(); const url = await media();
  for (const gallery of [[{ ...photo(url), creator: '' }], Array(9).fill(photo(url)), [{ ...photo(url), sourceUrl: 'https://example.org/?token=secret' }]]) {
    await errorIs(await route.POST(req('POST', document({ imageGallery: gallery }))), 400, 'media');
  }
  assert.equal((await pg.query('select count(*)::int n from organization_entries')).rows[0].n, 0);
}));
test('database read/write failures remain retryable and cannot produce a success or partial mutation', () => tx(async () => {
  await organization(); const own = await entry();
  failQuery = query => query.table === 'organization_entries' && !query.operation;
  await errorIs(await route.GET(req()), 503, 'load'); await errorIs(await update(own), 503, 'load');
  failQuery = query => Boolean(query.operation);
  await errorIs(await route.POST(req('POST', document())), 503, 'save'); await errorIs(await update(own), 503, 'save');
  assert.deepEqual(await getEntry(own.id), own);
  assert.equal((await pg.query('select count(*)::int n from organization_entries')).rows[0].n, 1);
}));

test('detail upload capability matches the real SQL boundary for authors, owners and active/pending/ended org editors', async () => {
  for (const role of ['author', 'owner', 'active', 'pending', 'ended', 'unrelated']) await tx(async () => {
    await organization();
    if (role === 'owner') await pg.query('update organizations set owner_user_id=$1 where id=$2', [actor, publisherId]);
    if (['active', 'pending', 'ended'].includes(role)) await pg.query("insert into organization_members(organization_id,user_id,role,status) values($1,$2,'admin',$3)", [publisherId, actor, role]);
    const own = await entry({ author_user_id: role === 'author' ? actor : 'original-editor' });
    const response = await route.GET(req('GET', undefined, '?id=' + own.id)); assert.equal(response.status, 200);
    const result = await response.json();
    const expected = (await pg.query('select $1::text=$2::text or media_organization_editor($3,$1) allowed', [actor, own.author_user_id, publisherId])).rows[0].allowed;
    assert.equal(result.canUploadMedia, expected, role);
    const url = await media();
    const saved = await update(own, { imageUrl: url, imageGallery: [photo(url)] });
    assert.equal(saved.status, expected ? 200 : 400, role);
    const assignment = (await pg.query('select source_id from media_assets where reference_url=$1', [url])).rows[0].source_id;
    assert.equal(assignment, expected ? own.id : null, role);
  });
});
test('upload capability is rechecked after membership revocation and cannot be asserted by the client', () => tx(async () => {
  await organization();
  await pg.query("insert into organization_members(organization_id,user_id,role,status) values($1,$2,'admin','active')", [publisherId, actor]);
  const own = await entry();
  const granted = await (await route.GET(req('GET', undefined, '?id=' + own.id))).json(); assert.equal(granted.canUploadMedia, true);
  await pg.query("update organization_members set status='ended' where organization_id=$1 and user_id=$2", [publisherId, actor]);
  const revoked = await (await route.GET(req('GET', undefined, '?id=' + own.id))).json(); assert.equal(revoked.canUploadMedia, false);
  const url = await media();
  await errorIs(await update(own, { imageUrl: url, imageGallery: [photo(url)], canUploadMedia: true }), 400, 'media');
  assert.deepEqual(await getEntry(own.id), own);
}));

test('editorial versions share the original article, review and optimistic revision', () => tx(async () => {
  await organization();
  const copy = { title: 'Neues Studio', summary: 'Eröffnung im Mai', description: 'Das Studio öffnet im Mai.' };
  const languageEditions = { original: 'en', variants: { de: copy } };
  const response = await route.POST(req('POST', document({ languageEditions })));
  assert.equal(response.status, 201);
  const created = await getEntry((await response.json()).entry.id);
  assert.deepEqual(created.language_editions, languageEditions);
  assert.equal(created.title, 'New studio');
  assert.equal((await update(created, { submit: true })).status, 200);
  const submitted = await getEntry(created.id);
  assert.equal(submitted.moderation_status, 'submitted');
  assert.deepEqual(submitted.language_editions, languageEditions);
  assert.equal((await update(created, { languageEditions: {} })).status, 409);
  assert.equal((await update(submitted, { languageEditions: {} })).status, 200);
  assert.deepEqual((await getEntry(created.id)).language_editions, {});
  assert.equal((await pg.query('select count(*)::int n from organization_entries')).rows[0].n, 1);
}));
test('edition validation rejects invalid locales, incomplete bodies and conflicting originals before save', () => tx(async () => {
  await organization();
  const text = { title: 'Ein Titel', summary: 'Kurz', description: 'Lang' };
  for (const languageEditions of [null, [], {original: 'zz'}, {original: 'en', variants: {en: text}},
    {variants: {de: {...text, title: 'x'.repeat(181)}}}, {variants: {de: {...text, description: ''}}},
    {variants: {tr: {...text, published: true}}}, {variants: {invalid: text}}]) {
    await errorIs(await route.POST(req('POST', document({languageEditions}))), 400, 'required');
  }
  assert.equal((await pg.query('select count(*)::int n from organization_entries')).rows[0].n, 0);
}));

import * as newsEditions from './news-editions.ts';
import * as publicNewsEditions from './public-news-editions.ts';
import * as profileLinks from './profile-links.ts';
import * as browseFacets from './browse-facets.ts';
import * as placeCore from './places/core.ts';
import * as countries from './places/countries.ts';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { NextResponse } from 'next/server.js';
import { PGlite } from '@electric-sql/pglite';
import * as browseGeography from './browse-geography.ts';
import { organizationTestBootstrap } from './test-fixtures/organization-database.mjs';

// Real route handlers, access rules, public projections and SQL migration.
// Only the HTTP database transport and external identity/audit services are replaced.
const require = createRequire(import.meta.url);
let editionLanguage = 'de';
let pg, actor, auditAvailable = true, failWrite = false;
const audit = [];
function load(file, mocks) {
  const source = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => Object.hasOwn(mocks, name) ? mocks[name] : require(name), mod, mod.exports);
  return mod.exports;
}
const identifier = value => {
  assert.match(value, /^[a-z_]+$/);
  return `"${value}"`;
};
// A small parameterized PostgREST transport adapter. PostgreSQL performs all
// persistence, constraints, revision checks and triggers; no in-memory rows.
class Query {
  constructor(table) { this.table = identifier(table); this.columns = '*'; this.filters = []; this.orders = []; this.values = []; }
  select(columns) { this.columns = columns; return this; }
  insert(values) { this.operation = 'insert'; this.payload = values; return this; }
  update(values) { this.operation = 'update'; this.payload = values; return this; }
  parameter(value) { this.values.push(value); return `$${this.values.length}`; }
  column(name) {
    if (name === 'edition_original:language_editions->>original') return "t.language_editions->>'original' as edition_original";
    const edition = /^(?:([a-z_]+):)?language_editions->variants->([a-zA-Z-]+)->>(title|summary|description)$/.exec(name);
    if (edition) {
      const [, alias, locale, key] = edition;
      return `t.language_editions->'variants'->'${locale}'->>'${key}'` + (alias ? ` as ${identifier(alias)}` : '');
    }
    return name.startsWith('organization.') ? `o.${identifier(name.slice(13))}` : `t.${identifier(name)}`;
  }
  or(filter) {
    const clauses = [...filter.matchAll(/(?:^|,)(?:and\(language_editions->>original\.isdistinct\.([a-zA-Z-]+),language_editions->variants->\1->>title\.is\.null,)?([a-zA-Z_>-]+)\.ilike\.("(?:\\.|[^"\\])*")(\))?/g)];
    assert.equal(clauses.map(row => row[0]).join(''), filter);
    this.filters.push('(' + clauses.map(([, exact, field, value, close]) => {
      assert.equal(!!exact, !!close);
      const match = `${this.column(field)} ilike ${this.parameter(JSON.parse(value))}`;
      if (!exact) return match;
      const headline = this.column(`language_editions->variants->${exact}->>title`);
      return `(t.language_editions->>'original' is distinct from ${this.parameter(exact)} and ${headline} is null and ${match})`;
    }).join(' or ') + ')');
    return this;
  }
  eq(name, value) { this.filters.push(`${this.column(name)}=${this.parameter(value)}`); return this; }
  gt(name, value) { this.filters.push(`${this.column(name)}>${this.parameter(value)}`); return this; }
  neq(name, value) { this.filters.push(`${this.column(name)}<>${this.parameter(value)}`); return this; }
  in(name, values) { this.filters.push(values.length ? `${this.column(name)} in (${values.map(value => this.parameter(value)).join(',')})` : 'false'); return this; }
  ilike(name, value) { this.filters.push(`${this.column(name)} ilike ${this.parameter(value)}`); return this; }
  order(name, options = {}) { this.orders.push(`${this.column(name)} ${options.ascending === false ? 'desc' : 'asc'} nulls ${options.nullsFirst === true ? 'first' : 'last'}`); return this; }
  limit(count) { this.take = count; return this; }
  range(start, end) { this.offset = start; this.take = end - start + 1; return this; }
  maybeSingle() { this.singleRow = true; return this; }
  single() { this.singleRow = true; this.required = true; return this; }
  then(resolve, reject) { return this.run().then(resolve, reject); }
  async run() {
    if (failWrite && this.operation) return { data: null, error: { code: 'TEST_STORAGE_FAILURE' } };
    let sql;
    const joinMarker = ',organization:organizations!inner(';
    const [baseColumns, joined] = this.columns.split(joinMarker);
    const columns = baseColumns === '*' ? 't.*' : baseColumns.split(',').map(name => this.column(name)).join(',');
    const where = this.filters.length ? ` where ${this.filters.join(' and ')}` : '';
    if (this.operation) {
      const keys = Object.keys(this.payload);
      const values = keys.map(key => this.parameter(this.payload[key]));
      sql = this.operation === 'insert'
        ? `insert into ${this.table} as t (${keys.map(identifier).join(',')}) values (${values.join(',')}) returning ${columns}`
        : `update ${this.table} as t set ${keys.map((key, index) => `${identifier(key)}=${values[index]}`).join(',')}${where} returning ${columns}`;
      sql = `with changed as (${sql}) select row_to_json(changed) as row from changed`;
    } else {
      const relation = joined ? `,json_build_object(${joined.slice(0, -1).split(',').map(name => `'${name}',o.${identifier(name)}`).join(',')}) as organization` : '';
      const join = joined ? ' join organizations o on o.id=t.organization_id' : '';
      sql = `select ${columns}${relation} from ${this.table} t${join}${where}`;
      if (this.orders.length) sql += ` order by ${this.orders.join(',')}`;
      if (this.take !== undefined) sql += ` limit ${Number(this.take)}`;
      if (this.offset) sql += ` offset ${Number(this.offset)}`;
      sql = `select row_to_json(result) as row from (${sql}) result`;
    }
    try {
      const rows = (await pg.query(sql, this.values)).rows.map(row => row.row);
      if (this.singleRow && (rows.length > 1 || (this.required && !rows.length))) return { data: null, error: { code: 'PGRST116' } };
      return { data: this.singleRow ? rows[0] ?? null : rows, error: null };
    } catch (error) { return { data: null, error }; }
  }
}
const db = { from: table => new Query(table) };
const mocks = {'@/lib/profile-links':profileLinks,
  '@/lib/news-editions': newsEditions,
  '@/lib/public-news-editions': publicNewsEditions,
  '@/lib/news-language-server': { selectedNewsLocale: async () => editionLanguage },
  '@/lib/places/countries':countries,
  '@/lib/places/core':placeCore,
  '@/lib/browse-facets':browseFacets,
  "@/lib/browse-geography": browseGeography,
  'server-only': {}, 'next/server': { NextResponse }, '@/lib/db': { db },
  '@/lib/auth': {
    requireAuth: async () => actor ? { userId: actor } : NextResponse.json({ error: 'unauthorized' }, { status: 401 }),
    requireAdmin: async () => actor === 'admin' ? { userId: actor } : NextResponse.json({ error: 'forbidden' }, { status: 403 }),
  },
  '@/lib/admin-audit': {
    startAdminAudit: async event => { if (!auditAvailable) return null; audit.push(event); return `test-${audit.length}`; },
    finishAdminAudit: async () => true,
    validateAdminReason: value => typeof value === 'string' && value.trim().length >= 5 ? value.trim() : null,
  },
  '@/lib/responsible-person-server': {
    validateResponsiblePerson: async (_, userId) => ({ person: { userId, firstName: 'Test', lastName: 'Person', public: false } }),
  },
};
mocks['@/lib/organization-taxonomy'] = load('./organization-taxonomy.ts', mocks);
mocks['@/lib/news-region'] = load('./news-region.ts', mocks);
mocks['@/lib/news-discovery'] = load('./news-discovery.ts', mocks);
mocks['@/lib/protected-media'] = load('./protected-media.ts', mocks);
mocks['@/lib/organization-taxonomy'] = load('./organization-taxonomy.ts', mocks);
mocks['@/lib/organization-access'] = load('./organization-access.ts', mocks);
mocks['@/lib/news-gallery'] = load('./news-gallery.ts', mocks);
mocks['@/lib/organization-media'] = load('./organization-media.ts', mocks);
mocks['./company-logo-background'] = load('./company-logo-background.ts', mocks);
mocks['./school-subjects'] = load('./school-subjects.ts', mocks);
mocks['@/lib/schools'] = load('./schools.ts', mocks);
mocks['@/lib/school-video'] = load('./school-video.ts', mocks);
mocks['@/lib/schools-server'] = load('./schools-server.ts', mocks);
mocks['@/lib/organization-entry-browser'] = load('./organization-entry-browser.ts', mocks);
mocks['@/lib/organization-entry-browser-server'] = load('./organization-entry-browser-server.ts', mocks);
mocks['@/lib/public-organization-entries'] = load('./public-organization-entries.ts', mocks);
const publicEntryReader = load('./public-organization-entries-server.ts', mocks);
const data = mocks['@/lib/organization-data'] = load('./organization-data.ts', mocks);
const organizations = load('../app/api/organizations/route.ts', mocks);
const entries = load('../app/api/organizations/entries/route.ts', mocks);
const moderation = load('../app/api/admin/organizations/route.ts', mocks);
const workspace = load('../app/api/organizations/workspace/route.ts', mocks);
const entryBrowser = load('../app/api/organizations/entry-browser/route.ts', mocks);
const adminEntryBrowser = load('../app/api/admin/organizations/entry-browser/route.ts', mocks);

before(async () => {
  pg = new PGlite();
  await pg.exec(organizationTestBootstrap);
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261103170000_organizations_and_news.sql', import.meta.url), 'utf8'));
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261104150000_organization_collaboration.sql', import.meta.url), 'utf8'));
  await pg.exec('alter table listings add column published boolean, add column type text');
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261109170000_canonical_places.sql', import.meta.url), 'utf8'));
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261120152314_delegated_editorial_publication.sql', import.meta.url), 'utf8'));
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261120190134_newsroom_publisher_aliases.sql', import.meta.url), 'utf8'));
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261120230314_news_gallery_and_legacy_expiry.sql', import.meta.url), 'utf8'));
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261208104331_schools_and_academies.sql', import.meta.url), 'utf8'));
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261224141000_news_language_editions.sql', import.meta.url), 'utf8'));
  const linksSql=readFileSync(new URL('../supabase/migrations/20261216081419_profile_external_links.sql',import.meta.url),'utf8');
  await pg.exec(linksSql.slice(linksSql.indexOf('CREATE FUNCTION public.profile_links_valid'),linksSql.indexOf('ALTER TABLE public.profiles')));
  await pg.exec('ALTER TABLE organizations ADD COLUMN profile_links jsonb CHECK(public.profile_links_valid(profile_links))');
  await pg.exec(linksSql.slice(linksSql.indexOf('CREATE FUNCTION public.sync_profile_links'),linksSql.indexOf('CREATE TRIGGER a_profile_links_sync')));
  await pg.exec("CREATE TRIGGER a_profile_links_sync BEFORE INSERT OR UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION public.sync_profile_links('website_url')");
});
after(async () => pg?.close());
async function scenario(fn) {
  editionLanguage = 'de';
  actor = 'owner'; auditAvailable = true; failWrite = false; audit.length = 0;
  await pg.exec('begin');
  try { await fn(); } finally { await pg.exec('rollback'); }
}
const request = (body, method = 'POST') => new Request('https://test.invalid/api/organizations', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
async function call(handler, body, status = 200) {
  const response = await handler(request(body));
  const json = await response.json();
  assert.equal(response.status, status, JSON.stringify(json));
  return json;
}
const organizationBody = { name: 'Synthetic Film Academy', topics: ['education'], city: 'Test city' };
const entryBody = { title: 'Synthetic Workshop', entryType: 'workshop', topic: 'education', format: 'onsite', description: 'Synthetic description', startsAt: '2027-01-10T10:00:00Z', endsAt: '2027-01-10T12:00:00Z' };
async function createOrganization(extra = {}) { return (await call(organizations.POST, { ...organizationBody, ...extra }, 201)).organization; }
async function createEntry(parent, extra = {}) { return (await call(entries.POST, { ...entryBody, organizationId: parent.id, ...extra }, 201)).entry; }
async function approve(kind, item) {
  const previous = actor; actor = 'admin';
  try { return (await call(moderation.PATCH, { kind, id: item.id, status: 'approved', reviewed: true, expectedUpdatedAt: item.updated_at })).item; }
  finally { actor = previous; }
}

test('newsroom aliases preserve old links while current entry and parent approvals remain mandatory', () => scenario(async () => {
  const old = await createOrganization({name:'Former Mexico newsroom'}); await approve('organization',old);
  const central = await createOrganization({name:'Central newsroom'}); await approve('organization',central);
  const child = await createEntry(old,{entryType:'news',title:'Mexican production news',city:'Ciudad de México, MX'}); await approve('entry',child);
  await pg.query('insert into organization_route_aliases(slug,organization_id,original_organization_id) values($1,$2,$3)',[old.slug,central.id,old.id]);
  await pg.query('insert into organization_entry_route_aliases(organization_slug,entry_slug,entry_id,original_organization_id) values($1,$2,$3,$4)',[old.slug,child.slug,child.id,old.id]);
  await pg.query("update organization_entries set organization_id=$1,last_actor_user_id='newsroom-migration' where id=$2",[central.id,child.id]);
  await pg.query("update organizations set moderation_status='hidden',last_actor_user_id='newsroom-migration' where id=$1",[old.id]);
  const view=await data.approvedEntryBySlugs(old.slug,child.slug);
  assert.equal(view.entry.id,child.id);assert.equal(view.organization.id,central.id);
  assert.equal((await data.approvedOrganizationBySlug(old.slug)).organization.id,central.id);
  assert.equal((await data.approvedEntries({country:'MX'})).entries[0].id,child.id);
  assert.equal((await data.approvedEntries()).entries.length,1);
  await pg.query("update organization_entries set moderation_status='hidden' where id=$1",[child.id]);
  assert.equal(await data.approvedEntryBySlugs(old.slug,child.slug),null);
  assert.equal(await data.approvedEntryBySlugs(central.slug,child.slug),null);
  await pg.query("update organization_entries set moderation_status='approved' where id=$1",[child.id]);
  await pg.query("update organizations set moderation_status='hidden' where id=$1",[central.id]);
  assert.equal(await data.approvedOrganizationBySlug(old.slug),null);
  assert.equal(await data.approvedEntryBySlugs(old.slug,child.slug),null);
  assert.equal((await data.approvedEntries()).entries.length,0);
}));

test('newsroom route aliases and consolidation history cannot be read or changed by browser roles', () => scenario(async () => {
  for(const role of ['anon','authenticated']) for(const table of ['organization_route_aliases','organization_entry_route_aliases','newsroom_consolidation_events']) {
    for(const permission of ['SELECT','INSERT','UPDATE','DELETE']) assert.equal((await pg.query('select has_table_privilege($1,$2,$3) allowed',[role,table,permission])).rows[0].allowed,false);
  }
}));

test('API: private save, reload, submission, exact admin approval and public detail form one durable flow', () => scenario(async () => {
  const parent = await createOrganization(); const child = await createEntry(parent);
  assert.equal(await data.approvedEntryBySlugs(parent.slug, child.slug), null);
  const response = await workspace.GET(new Request("https://test.invalid/api/organizations/workspace"));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const saved = (await response.json()).workspace;
  assert.equal(saved.entries[0].description, entryBody.description);
  assert.equal(saved.organizations[0].owner_user_id, 'owner');
  actor = null; assert.equal((await workspace.GET(new Request("https://test.invalid/api/organizations/workspace"))).status, 401);
  actor = 'owner';
  const submittedParent = (await call(organizations.PATCH, { ...organizationBody, id: parent.id, expectedUpdatedAt: parent.updated_at, submit: true })).organization;
  const submittedChild = (await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: child.updated_at, submit: true })).entry;
  actor = 'admin';
  const review = await moderation.GET(new Request('https://test.invalid/api/admin/organizations?submittedOnly=true'));
  assert.equal((await review.json()).entries[0].id, child.id);
  await call(moderation.PATCH, { kind: 'entry', id: child.id, expectedUpdatedAt: submittedChild.updated_at, status: 'approved', reviewed: true }, 409);
  await approve('organization', submittedParent); await approve('entry', submittedChild);
  actor = null;
  const publicView = await data.approvedEntryBySlugs(parent.slug, child.slug);
  assert.equal(publicView.entry.id, child.id);
  assert.equal(publicView.entry.image_url, null); // Images are optional.
  assert.equal('responsible_person' in publicView.organization, false);
  assert.equal('owner_user_id' in publicView.organization, false);
  assert.equal((await data.approvedEntries()).entries.length, 1);
  actor = 'owner'; assert.equal((await data.organizationWorkspace(actor)).entries[0].moderation_status, 'approved');
  assert.equal(audit.length, 2);
}));

test('API: member cannot impersonate an owner, approve content or access another workspace', () => scenario(async () => {
  const parent = await createOrganization({ owner_user_id: 'stranger', moderation_status: 'approved' });
  assert.equal(parent.moderation_status, 'draft');
  actor = 'stranger';
  await call(entries.POST, { ...entryBody, organizationId: parent.id }, 403);
  await call(organizations.PATCH, { ...organizationBody, id: parent.id, expectedUpdatedAt: parent.updated_at }, 403);
  await call(moderation.PATCH, { kind: 'organization', id: parent.id, status: 'approved', reviewed: true, expectedUpdatedAt: parent.updated_at }, 403);
  assert.deepEqual(await data.organizationWorkspace(actor), { organizations: [], entries: [] });
  assert.equal((await db.from('organizations').select('owner_user_id').eq('id', parent.id).single()).data.owner_user_id, 'owner');
}));

test('API: stale approval and missing audit cannot publish; owner edits require another review', () => scenario(async () => {
  const parent = await createOrganization(); const child = await createEntry(parent);
  await approve('organization', parent);
  const edited = (await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: child.updated_at, title: 'New reviewed title' })).entry;
  actor = 'admin';
  await call(moderation.PATCH, { kind: 'entry', id: child.id, expectedUpdatedAt: child.updated_at, status: 'approved', reviewed: true }, 409);
  auditAvailable = false;
  await call(moderation.PATCH, { kind: 'entry', id: child.id, expectedUpdatedAt: edited.updated_at, status: 'approved', reviewed: true }, 503);
  assert.equal(await data.approvedEntryBySlugs(parent.slug, child.slug), null);
  auditAvailable = true;
  const approved = await approve('entry', edited);
  actor = 'owner';
  const resubmitted = (await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: approved.updated_at, description: 'Changed after approval' })).entry;
  assert.equal(resubmitted.moderation_status, 'submitted');
  assert.equal(await data.approvedEntryBySlugs(parent.slug, child.slug), null);
  assert.equal((await data.approvedEntries()).entries.length, 0);
  await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: approved.updated_at }, 409);
  assert.equal((await data.organizationWorkspace(actor)).entries[0].description, 'Changed after approval');
}));

test('API: rejection, correction and resubmission preserve the same entry and public address', () => scenario(async () => {
  const parent = await createOrganization(); const child = await createEntry(parent, { submit: true });
  actor = 'admin';
  const rejected = (await call(moderation.PATCH, { kind: 'entry', id: child.id, expectedUpdatedAt: child.updated_at, status: 'changes_requested', reason: 'Please clarify the venue.' })).item;
  actor = 'owner';
  const revised = (await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: rejected.updated_at, venue: 'Synthetic hall', submit: true })).entry;
  assert.equal(revised.id, child.id); assert.equal(revised.slug, child.slug); assert.equal(revised.moderation_status, 'submitted');
  const persisted = (await data.organizationWorkspace(actor)).entries[0];
  assert.equal(persisted.moderation_reason, ''); assert.equal(persisted.venue, 'Synthetic hall');
}));

test('API: media must belong to the authenticated uploader or the exact existing content', () => scenario(async () => {
  const key = `owner/${'a'.repeat(32)}.webp`; const foreignKey = `stranger/${'b'.repeat(32)}.webp`;
  await pg.query('insert into media_assets values ($1,$2,$3,null,null,$4),($5,$6,$7,null,null,$4)', [key, `/api/media/${key}`, 'owner', 'image/webp', foreignKey, `/api/media/${foreignKey}`, 'stranger']);
  await call(organizations.POST, { ...organizationBody, logoUrl: `/api/media/${foreignKey}` }, 400);
  await call(organizations.POST, { ...organizationBody, logoUrl: 'blob:https://test.invalid/local-preview' }, 400);
  const parent = await createOrganization({ logoUrl: `/api/media/${key}` });
  const child = await createEntry(parent);
  await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: child.updated_at, imageUrl: `/api/media/${key}` }, 400);
  assert.equal((await pg.query('select source_type,source_id from media_assets where storage_path=$1', [key])).rows[0].source_id, parent.id);
  const edited = (await call(organizations.PATCH, { ...organizationBody, id: parent.id, expectedUpdatedAt: parent.updated_at, logoUrl: `/api/media/${key}` })).organization;
  assert.equal(edited.id, parent.id);
}));

test('API: revoked organization administrators lose write and workspace access', () => scenario(async () => {
  const parent = await createOrganization(); const child = await createEntry(parent);
  await pg.query("insert into organization_members(organization_id,user_id,role) values ($1,'delegate','admin')", [parent.id]);
  actor = 'delegate'; assert.equal((await data.organizationWorkspace(actor)).entries.length, 1);
  const edited = (await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: child.updated_at })).entry;
  await pg.exec("update organization_members set status='ended' where user_id='delegate'");
  await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: edited.updated_at }, 403);
  assert.deepEqual(await data.organizationWorkspace(actor), { organizations: [], entries: [] });
}));

test('API: dates, unsafe links and failed writes never produce a successful save', () => scenario(async () => {
  const parent = await createOrganization();
  await call(entries.POST, { ...entryBody, organizationId: parent.id, endsAt: '2020-01-01' }, 400);
  await call(entries.POST, { ...entryBody, organizationId: parent.id, externalUrl: 'javascript:alert(1)' }, 400);
  failWrite = true;
  await call(entries.POST, { ...entryBody, organizationId: parent.id }, 503);
  assert.equal((await data.organizationWorkspace(actor)).entries.length, 0);
  failWrite = false;
  const child = await createEntry(parent);
  const changed = (await call(entries.PATCH, { ...entryBody, id: child.id, expectedUpdatedAt: child.updated_at, entryType: 'news' })).entry;
  const stored = (await data.organizationWorkspace(actor)).entries[0];
  assert.equal(stored.starts_at, null); assert.equal(stored.ends_at, null);
  assert.equal(changed.id, child.id); assert.equal(stored.description, entryBody.description);
}));

test('API: public search and pagination share approval rules; hiding the parent removes its entries', () => scenario(async () => {
  const parent = await approve('organization', await createOrganization());
  for (let index = 0; index < 26; index++) {
    await approve('entry', await createEntry(parent, { title: `Synthetic Workshop ${index}` }));
  }
  await createEntry(parent, { title: 'Private Workshop' });
  const first = await data.approvedEntries();
  const second = await data.approvedEntries({ page: 2 });
  assert.equal(first.entries.length, 24); assert.equal(first.hasMore, true);
  assert.equal(second.entries.length, 2); assert.equal(second.hasMore, false);
  assert.equal(new Set([...first.entries, ...second.entries].map(entry => entry.id)).size, 26);
  assert.equal((await data.approvedEntries({ type: 'news' })).entries.length, 0);
  assert.equal((await data.approvedEntries({ q: 'Private' })).entries.length, 0);
  assert.equal((await data.approvedEntries({ q: 'Workshop 25', type: 'workshop', topic: 'education' })).entries.length, 1);
  actor = 'admin';
  await call(moderation.PATCH, { kind: 'organization', id: parent.id, expectedUpdatedAt: parent.updated_at, status: 'hidden', reason: 'Synthetic visibility test.' });
  actor = null;
  assert.equal((await data.approvedEntries()).entries.length, 0);
  assert.equal(await data.approvedOrganizationBySlug(parent.slug), null);
  assert.equal(await data.approvedEntryBySlugs(parent.slug, first.entries[0].slug), null);
}));

test('API: legacy organization service areas survive place selection and omitted PATCH fields', () => scenario(async () => {
  const area = 'Deutschland · bundesweit';
  const parent = await createOrganization({ city: 'Köln, DE', selected_place_city_id: 'geonames:2886242', region: area });
  let stored = (await pg.query('select city,region,place_country_code,place_city_id,place_region_name from organizations where id=$1', [parent.id])).rows[0];
  assert.equal(stored.region, area); assert.equal(stored.place_city_id, 'geonames:2886242'); assert.equal(stored.place_country_code, 'DE');
  assert.notEqual(stored.place_region_name, area);
  const moved = (await call(organizations.PATCH, { ...organizationBody, id: parent.id, expectedUpdatedAt: parent.updated_at, city: 'Ashford, England, GB', selected_place_city_id: 'geonames:2656954' })).organization;
  stored = (await pg.query('select city,region,place_country_code,place_city_id from organizations where id=$1', [parent.id])).rows[0];
  assert.equal(stored.region, area); assert.equal(stored.place_city_id, 'geonames:2656954'); assert.equal(stored.place_country_code, 'GB');
  const unrelated = (await call(organizations.PATCH, { name: organizationBody.name, topics: ['education'], id: parent.id, expectedUpdatedAt: moved.updated_at, description: 'Only the description changed' })).organization;
  stored = (await pg.query('select city,region,place_country_code,place_city_id from organizations where id=$1', [parent.id])).rows[0];
  assert.equal(stored.region, area); assert.equal(stored.place_city_id, 'geonames:2656954');
  await call(organizations.PATCH, { name: organizationBody.name, topics: ['education'], id: parent.id, expectedUpdatedAt: unrelated.updated_at, region: 'Schweiz' });
  stored = (await pg.query('select region,place_country_code,place_city_id from organizations where id=$1', [parent.id])).rows[0];
  assert.equal(stored.region, 'Schweiz'); assert.equal(stored.place_country_code, 'GB'); assert.equal(stored.place_city_id, 'geonames:2656954');
}));

test('API: a legacy country-like service area is never a country hint for an unqualified city', () => scenario(async () => {
  const parent = await createOrganization({ city: 'Berlin', region: 'Schweiz' });
  const stored = (await pg.query('select city,region,place_country_code,place_city_id,place_status from organizations where id=$1', [parent.id])).rows[0];
  assert.equal(stored.city, 'Berlin'); assert.equal(stored.region, 'Schweiz');
  assert.equal(stored.place_country_code, null); assert.equal(stored.place_city_id, null); assert.equal(stored.place_status, 'pending');
}));

test('API: news keeps its own selected country through editing, publication and public country filters', () => scenario(async () => {
  const parent = await approve('organization', await createOrganization());
  let child = await createEntry(parent, { entryType: 'news', city: 'Köln, DE', selected_place_city_id: 'geonames:2886242' });
  let stored = (await data.organizationWorkspace(actor)).entries[0];
  assert.equal(stored.place_country_code, 'DE');
  assert.equal(stored.place_city_id, 'geonames:2886242');
  assert.equal(stored.starts_at, null);
  child = (await call(entries.PATCH, { ...entryBody, entryType: 'news', id: child.id, expectedUpdatedAt: child.updated_at, city: 'Ashford, England, GB', selected_place_city_id: 'geonames:2656954' })).entry;
  stored = (await data.organizationWorkspace(actor)).entries[0];
  assert.equal(stored.place_country_code, 'GB');
  assert.equal(stored.place_city_id, 'geonames:2656954');
  await approve('entry', child);
  actor = null;
  assert.deepEqual((await data.approvedEntries({ country: 'GB' })).entries.map(entry => entry.id), [child.id]);
  assert.equal((await data.approvedEntries({ country: 'DE' })).entries.length, 0);
  assert.equal((await data.approvedEntries()).entries.length, 1);
}));

test('regional news: source fallback, facets, search, missing locations and approval withdrawal agree', () => scenario(async () => {
  const parent = await approve('organization', await createOrganization({region:'Deutschland · bundesweit'}));
  const domestic = await approve('entry', await createEntry(parent, {entryType:'news', title:'Domestic funding', city:''}));
  const foreign = await approve('entry', await createEntry(parent, {entryType:'news', title:'Italian opportunity', city:'Roma, IT'}));
  const unknown = await approve('entry', await createEntry(parent, {entryType:'workshop', title:'Unknown venue', city:'Rome'}));
  await createEntry(parent, {entryType:'news', title:'Private draft'});
  assert.deepEqual((await data.approvedEntries({country:'DE'})).entries.map(row=>row.id),[domestic.id]);
  assert.deepEqual((await data.approvedEntries({country:'IT'})).entries.map(row=>row.id),[foreign.id]);
  assert.deepEqual((await data.approvedEntries({country:'unassigned'})).entries.map(row=>row.id),[unknown.id]);
  assert.equal((await data.approvedEntries({country:'DE',q:'Italian'})).count,0);
  assert.equal((await data.approvedEntries({country:'DE',q:'funding',type:'news'})).count,1);
  assert.deepEqual(new Set((await data.newsFacetRows()).map(row=>row.country)),new Set(['DE','IT','']));
  assert.deepEqual((await data.newsFacetRows('Italian')).map(row=>row.country),['IT']);
  assert.deepEqual(await data.newsFacetRows('Private draft'),[]);
  await pg.query("update organizations set moderation_status='hidden',last_actor_user_id='admin' where id=$1",[parent.id]);
  assert.equal((await data.approvedEntries({country:'DE'})).count,0);
  assert.deepEqual(await data.newsFacetRows(),[]);
}));

test('regional pagination counts all matches and keeps page boundaries stable', () => scenario(async () => {
  const parent = await approve('organization', await createOrganization({region:'Schweiz'}));
  for(let i=0;i<26;i++) await approve('entry',await createEntry(parent,{entryType:'news',title:`Swiss news ${i}`,city:''}));
  const first=await data.approvedEntries({country:'CH',page:1}),second=await data.approvedEntries({country:'CH',page:2});
  assert.equal(first.entries.length,24);assert.equal(first.count,26);assert.equal(first.hasMore,true);
  assert.equal(second.entries.length,2);assert.equal(second.count,26);assert.equal(second.hasMore,false);
  assert.equal(new Set([...first.entries,...second.entries].map(row=>row.id)).size,26);
  assert.equal((await data.approvedEntries({country:'IT'})).count,0);
}));

test('reviewed newsroom cutover is atomic, preserves identities, country and media, and never adopts a private draft',()=>scenario(async()=>{
 const slugs=['cinegenius-film-newsroom','cinegenius-czechia-newsroom','cinegenius-spain-newsroom','cinegenius-hungary-newsroom','cinegenius-italy-newsroom','cinegenius-mexico-newsroom','cinegenius-maske-kostum-redaktion','cinegenius-technik-redaktion'];
 const ids=[];
 for(const slug of slugs){const r=await pg.query("insert into organizations(owner_user_id,last_actor_user_id,responsible_user_id,slug,name,moderation_status) values('owner','owner','owner',$1,$1,'approved') returning id",[slug]);ids.push(r.rows[0].id);}
 for(let i=0;i<17;i++)await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,moderation_status,place_country_code,place_status) values($1,'owner','owner',$2,'news',$2,'approved','MX','verified')",[ids[i%8],`existing-${i}`]);
 const snap=async()=>({organizations:(await pg.query('select * from organizations where id=any($1)',[ids])).rows,entries:(await pg.query('select * from organization_entries where organization_id=any($1)',[ids])).rows});
 const before=await snap();
 await pg.exec('savepoint unexpected_draft');
 await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,moderation_status) values($1,'owner','owner','private','news','Private','draft')",[ids[0]]);
 await assert.rejects(()=>pg.query('select consolidate_own_newsrooms($1,$2)',[ids[0],JSON.stringify(before)]),/scope/);
 await pg.exec('rollback to savepoint unexpected_draft');
 await pg.exec('savepoint stale');
 await pg.query("update organizations set description='Concurrent update' where id=$1",[ids[1]]);
 await assert.rejects(()=>pg.query('select consolidate_own_newsrooms($1,$2)',[ids[0],JSON.stringify(before)]),/Stale organization/);
 await pg.exec('rollback to savepoint stale');
 const result=(await pg.query('select consolidate_own_newsrooms($1,$2) result',[ids[0],JSON.stringify(before)])).rows[0].result;
 assert.equal(result.entries,17);
 const after=await snap();assert.equal(after.entries.length,17);
 for(const e of after.entries){const original=before.entries.find(x=>x.id===e.id);for(const k of ['author_user_id','slug','title','description','moderation_status','reviewed_by','published_at','place_country_code','image_url'])assert.equal(e[k],original[k],k);assert.equal(e.organization_id,ids[0]);}
 assert.equal(after.organizations.filter(o=>o.moderation_status==='approved').length,1);
 assert.equal((await pg.query('select count(*)::int n from organization_entry_route_aliases')).rows[0].n,17);
 assert.equal((await data.approvedEntryBySlugs(slugs[1],'existing-1')).organization.slug,'cinegenius-redaktion');
 assert.equal((await data.approvedEntries({country:'MX'})).count,17);
 assert.equal((await pg.query('select count(*)::int n from newsroom_consolidation_events')).rows[0].n,1);
 assert.ok((await pg.query("select reason from organization_moderation_events where actor_user_id='cinegenius-newsroom-consolidation' and entry_id is not null")).rows.every(r=>r.reason.includes('existing approval preserved')));
 for(const role of ['anon','authenticated','service_role'])assert.equal((await pg.query("select has_function_privilege($1,'consolidate_own_newsrooms(uuid,jsonb)','EXECUTE') allowed",[role])).rows[0].allowed,false);
}));

const browseRequest = query => new Request(`https://test.invalid/api/organizations/entry-browser?${query}`);
test('editorial browser: only current owners/admin members see rows, detail and facets; no-cache denials', () => scenario(async () => {
  const own = await createOrganization({name:'Owned publisher'}), child = await createEntry(own, {title:'Owner private draft'});
  actor = 'other'; const other = await createOrganization({name:'Other publisher'}); await createEntry(other, {title:'Other private draft'});
  actor = 'owner';
  const result = await (await entryBrowser.GET(browseRequest(''))).json();
  assert.equal(result.total,1); assert.equal(result.entries[0].id,child.id); assert.equal(result.publishers.length,1);
  assert.equal('description' in result.entries[0],false); assert.equal('responsible_person' in result.publishers[0],false);
  actor='delegate';
  assert.equal((await (await entryBrowser.GET(browseRequest(''))).json()).total,0);
  assert.equal((await entryBrowser.GET(browseRequest('id='+child.id))).status,404);
  await pg.query("insert into organization_members(organization_id,user_id,role,status) values($1,'delegate','admin','pending')",[own.id]);
  assert.equal((await (await entryBrowser.GET(browseRequest(''))).json()).total,0);
  await pg.query("update organization_members set status='active' where user_id='delegate'");
  assert.equal((await (await entryBrowser.GET(browseRequest(''))).json()).total,1);
  assert.equal((await entryBrowser.GET(browseRequest('id='+child.id))).status,200);
  await pg.query("update organization_members set status='ended' where user_id='delegate'");
  assert.equal((await entryBrowser.GET(browseRequest('id='+child.id))).status,404);
  assert.equal((await (await entryBrowser.GET(browseRequest(''))).json()).total,0);
  assert.equal((await adminEntryBrowser.GET(browseRequest(''))).status,403);
  actor='admin'; assert.equal((await (await adminEntryBrowser.GET(browseRequest(''))).json()).total,2);
  actor=null; for(const route of [entryBrowser,adminEntryBrowser]) {const response=await route.GET(browseRequest(''));assert.ok([401,403].includes(response.status));assert.equal(response.headers.get('cache-control'),'private, no-store');}
}));

test('editorial browser: country, topic, original source, all statuses and totals share the same complete set', () => scenario(async () => {
  const parent=await createOrganization({name:'German publisher',city:'München, DE'}); await approve('organization',parent);
  const rows=[['MX','funding','https://www.imcine.gob.mx/a','approved','Mexican funding'],['MX','funding','https://imcine.gob.mx/b','hidden','Hidden funding'],['MX','technology','https://sony.com/update','draft','Camera update'],['IT','funding','https://imcine.gob.mx/c','submitted','Italian event'],[null,'industry','https://example.fr','draft','French headline no country']];
  for(const [country,topic,url,status,title]of rows)await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,topic,external_url,moderation_status,place_country_code) values($1,'owner','owner',$2,'news',$2,$3,$4,$5,$6)",[parent.id,title,topic,url,status,country]);
  const read=async query=>(await(await entryBrowser.GET(browseRequest(query))).json());
  let result=await read('country=MX&topic=funding&source=imcine.gob.mx');
  assert.equal(result.total,2);assert.equal(result.facets.statuses.approved,1);assert.equal(result.facets.statuses.hidden,1);
  result=await read('country=MX&topic=funding&source=imcine.gob.mx&status=hidden');assert.equal(result.total,1);assert.equal(result.entries[0].title,'Hidden funding');assert.equal(result.facets.statusTotal,2);
  result=await read('country=none');assert.equal(result.total,1);assert.equal(result.entries[0].title,'French headline no country');assert.equal(result.facets.countries.DE,undefined);assert.equal(result.facets.countries.FR,undefined);
  assert.equal((await read('search=IMCINE')).total,3);assert.equal((await read('search=funding%20Mexican')).total,1);assert.equal((await read('search=German')).total,0);
  result=await read('country=HU');assert.equal(result.total,0);assert.equal(result.available,5);
  result=await read('');assert.equal(result.total,5);assert.equal(result.facets.countries.none,1);
  // Neither filters nor detail reads write publication state, actor history or content.
  assert.equal((await pg.query("select count(*)::int n from organization_entries where moderation_status='hidden'")).rows[0].n,1);
}));

test('editorial browser: more than 1000 records are reachable with stable ties and correct page counts', () => scenario(async () => {
  const parent=await createOrganization();
  await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,topic,moderation_status,place_country_code,created_at) select $1,'owner','owner','page-'||n,'news','Page '||n,'technology','draft','MX','2026-11-01' from generate_series(1,1007) n",[parent.id]);
  const all=new Set();let pages=0;
  for(let page=1;page<=42;page++){
    const response=await entryBrowser.GET(browseRequest('country=MX&page='+page));assert.equal(response.status,200);
    const result=await response.json();assert.equal(result.total,1007);assert.equal(result.page,page);pages=result.pages;
    for(const item of result.entries){assert.equal(all.has(item.id),false);all.add(item.id);}
  }
  assert.equal(pages,42);assert.equal(all.size,1007);
  const last=await (await entryBrowser.GET(browseRequest('page=999'))).json();assert.equal(last.page,42);assert.equal(last.entries.length,23);
  const old=await (await entryBrowser.GET(browseRequest('sort=oldest'))).json();assert.equal(old.entries[0].id,[...all].at(-1));
  const summary=await (await workspace.GET(new Request('https://test.invalid/api/organizations/workspace?summary=1'))).json();assert.equal(summary.workspace.entries.length,0);assert.equal(summary.workspace.organizations.length,1);
  const newestId=[...all][0],oldestId=[...all].at(-1);
  await pg.query("update organization_entries set created_at=case when id=$1 then '2026-11-05'::timestamptz else '2026-10-01'::timestamptz end where id in ($1,$2)",[newestId,oldestId]);
  const legacy=await(await workspace.GET(new Request('https://test.invalid/api/organizations/workspace'))).json();
  assert.equal(legacy.workspace.entries.length,1007);
  assert.equal(legacy.workspace.entries[0].id,newestId);
  assert.equal(legacy.workspace.entries.at(-1).id,oldestId);
}));

test('editorial iterator handles provider caps and never turns a partial failure into an empty success',async()=>{
 const scan=mocks['@/lib/organization-entry-browser-server'].scanOrganizationRows;
 const source=Array.from({length:503},(_,i)=>({id:String(i).padStart(5,'0')}));
 assert.equal((await scan(async after=>({data:source.filter(x=>x.id>after).slice(0,17),error:null}))).length,503);
 await assert.rejects(()=>scan(async after=>after?{data:null,error:new Error('offline')}:{data:[{id:'1'}],error:null}));
 await assert.rejects(()=>scan(async()=>({data:[{id:'1'}],error:null})),/pagination_failed/);
});

test('editing a country-only article retains its country and original source until place actually changes',()=>scenario(async()=>{
 const parent=await createOrganization(),entry=await createEntry(parent,{entryType:'news',title:'Mexico funding',city:'',externalUrl:'https://imcine.gob.mx/original'});
 await pg.query("update organization_entries set place_country_code='MX',city='',place_city_id=null where id=$1",[entry.id]);
 let current=(await (await entryBrowser.GET(browseRequest('id='+entry.id))).json()).entry;
 await call(entries.PATCH,{...entryBody,id:entry.id,expectedUpdatedAt:current.updated_at.toISOString?.()??current.updated_at,entryType:'news',title:'Mexico funding updated',city:'',selected_place_city_id:'',externalUrl:'https://imcine.gob.mx/original'});
 current=(await (await entryBrowser.GET(browseRequest('id='+entry.id))).json()).entry;assert.equal(current.place_country_code,'MX');assert.equal(current.external_url,'https://imcine.gob.mx/original');
 await call(entries.PATCH,{...entryBody,id:entry.id,expectedUpdatedAt:current.updated_at.toISOString?.()??current.updated_at,entryType:'news',city:'München, DE',selected_place_city_id:'',externalUrl:'https://imcine.gob.mx/original'});
 assert.equal((await pg.query('select place_country_code from organization_entries where id=$1',[entry.id])).rows[0].place_country_code,'DE');
}));

const publicFilters = query => mocks['@/lib/public-organization-entries'].parsePublicEntryFilters(new URLSearchParams(query));
test('public newsroom: anonymous choices, totals and rows exclude unpublished entries and publishers', () => scenario(async () => {
 const parent=await createOrganization(); await approve('organization',parent);
 for(const status of ['approved','ended','hidden','draft','submitted','rejected','changes_requested']) await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,topic,external_url,moderation_status,place_country_code,description,moderation_reason) values($1,'owner','owner',$2,'news',$2,'industry',$3,$5,$4,'PRIVATE BODY','PRIVATE REASON')",[parent.id,status,`https://${status}.example/a`,['approved','ended'].includes(status)?'MX':'HU',status==='ended'?'approved':status]);
 await pg.query("update organization_entries set moderation_status='ended' where organization_id=$1 and title='ended'",[parent.id]);
 actor=null;
 const read=query=>publicEntryReader.publicOrganizationEntries(parent.id,publicFilters(query));
 let result=await read('status=draft&publisher=other');
 assert.equal(result.total,2); assert.equal(result.available,2); assert.equal(result.facets.country.MX,2); assert.equal(result.facets.country.HU,undefined);
 assert.deepEqual(result.entries.map(x=>x.title).sort(),['approved','ended']);
 for(const forbidden of ['moderation_status','moderation_reason','PRIVATE BODY','PRIVATE REASON','author_user_id','last_actor_user_id','image_gallery','draft.example']) assert.ok(!JSON.stringify(result).includes(forbidden),forbidden);
 await pg.query("update organization_entries set moderation_status='hidden' where title='approved' and organization_id=$1",[parent.id]);
 result=await read(''); assert.equal(result.total,1); assert.equal(result.facets.source['approved.example'],undefined);
 await pg.query("update organizations set moderation_status='hidden' where id=$1",[parent.id]);
 result=await read(''); assert.equal(result.total,0); assert.deepEqual(result.entries,[]); assert.equal(Object.keys(result.facets.country).length,0);
}));

test('public newsroom: combined facets use only stored country and actual original source',()=>scenario(async()=>{
 const parent=await createOrganization({city:'München, DE'}); await approve('organization',parent);
 const rows=[['MX','funding','news','https://www.imcine.gob.mx/a','Cámara México'],['MX','technology','workshop','https://sony.com/update','Camera workshop'],['IT','funding','news','https://imcine.gob.mx/b','Italian funding'],[null,'industry','news','https://example.fr/c','Unassigned country']];
 for(const [country,topic,type,url,title] of rows) await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,topic,external_url,moderation_status,place_country_code) values($1,'owner','owner',$2,$3,$2,$4,$5,'approved',$6)",[parent.id,title,type,topic,url,country]);
 const read=query=>publicEntryReader.publicOrganizationEntries(parent.id,publicFilters(query));
 let result=await read('country=MX&topic=funding&type=news&source=imcine.gob.mx');
 assert.equal(result.total,1);assert.equal(result.entries[0].title,'Cámara México');assert.equal(result.facets.country.IT,1);assert.equal(result.facets.country.MX,1);
 assert.equal((await read('search=CAMARA%20IMCINE')).total,1);
 result=await read('country=none');assert.equal(result.total,1);assert.equal(result.entries[0].title,'Unassigned country');
 assert.equal(result.facets.country.DE,undefined);assert.equal(result.facets.country.FR,undefined);
 result=await read('country=HU');assert.equal(result.total,0);assert.equal(result.available,4);assert.deepEqual(result.entries,[]);
}));

test('public newsroom: pages pass 1,000 entries without shipping article bodies',()=>scenario(async()=>{
 const parent=await createOrganization();await approve('organization',parent);
 await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,topic,moderation_status,place_country_code,created_at,description) select $1,'owner','owner','public-'||n,'news','News '||n,'industry','approved','MX','2026-01-01'::timestamptz+n*interval '1 minute',repeat('body',100) from generate_series(1,1007) n",[parent.id]);
 const result=await publicEntryReader.publicOrganizationEntries(parent.id,publicFilters('country=MX&page=999'));
 assert.equal(result.total,1007);assert.equal(result.pages,84);assert.equal(result.page,84);assert.equal(result.entries.length,11);assert.equal(result.entries.at(-1).title,'News 1');
 const oldest=await publicEntryReader.publicOrganizationEntries(parent.id,publicFilters('sort=oldest'));assert.equal(oldest.entries[0].title,'News 1');assert.equal(oldest.entries.length,12);
 assert.ok(!JSON.stringify(oldest).includes('bodybody'));
 const lightweight=await data.approvedOrganizationBySlug(parent.slug,false);assert.equal(lightweight.organization.id,parent.id);assert.deepEqual(lightweight.entries,[]);
}));

test('public newsroom: a concurrent withdrawal fails retryably instead of exposing stale cards/counts',()=>scenario(async()=>{
 const parent=await createOrganization();await approve('organization',parent);const child=await createEntry(parent,{entryType:'news'});await approve('entry',child);
 const original=Query.prototype.run;
 Query.prototype.run=async function(){
   if(this.table==='"organization_entries"'&&this.columns.includes(',summary,')) await pg.query("update organization_entries set moderation_status='hidden' where id=$1",[child.id]);
   return original.call(this);
 };
 try {await assert.rejects(()=>publicEntryReader.publicOrganizationEntries(parent.id,publicFilters('')),/public_organization_entries_changed/);}
 finally{Query.prototype.run=original;}
 assert.equal((await publicEntryReader.publicOrganizationEntries(parent.id,publicFilters(''))).total,0);
}));

test('public newsroom: transport failure never looks like an empty catalogue',()=>scenario(async()=>{
 const original=Query.prototype.run;Query.prototype.run=async function(){return {data:null,error:{code:'TEST_OFFLINE'}}};
 try {await assert.rejects(()=>publicEntryReader.publicOrganizationEntries('00000000-0000-0000-0000-000000000000',publicFilters('')),/read_failed/);}
 finally{Query.prototype.run=original;}
}));

const schoolDetails = {kind:'academy',subjects:'Camera · Sound',cover:'',images:[],showreel:'',courses:[{id:'camera',title:'Camera studies',kind:'degree',duration:'3 years',languages:'English',qualification:'BA',format:'onsite',applicationUrl:'https://example.com/apply'}]};
test('schools: explicit identity, private draft, exact review, member edits resubmit and old clients preserve courses', () => scenario(async () => {
 const ordinary = await createOrganization();
 assert.equal((await data.organizationWorkspace(actor)).organizations[0].school_details,null);
 const school=await createOrganization({schoolDetails});
 assert.equal(await data.approvedOrganizationBySlug(school.slug),null);
 const saved=(await data.organizationWorkspace(actor)).organizations.find(o=>o.id===school.id);
 assert.deepEqual(saved.school_details,schoolDetails);
 const approved=await approve('organization',school);
 assert.deepEqual((await data.approvedOrganizationBySlug(school.slug)).organization.school_details,schoolDetails);
 const next=(await call(organizations.PATCH,{...organizationBody,id:school.id,expectedUpdatedAt:approved.updated_at,description:'Older client edit'})).organization;
 assert.equal(next.moderation_status,'submitted');
 assert.equal(await data.approvedOrganizationBySlug(school.slug),null);
 assert.deepEqual((await data.organizationWorkspace(actor)).organizations.find(o=>o.id===school.id).school_details,schoolDetails);
 await call(organizations.PATCH,{...organizationBody,id:school.id,expectedUpdatedAt:approved.updated_at,schoolDetails:null},409);
 actor='stranger';await call(organizations.PATCH,{...organizationBody,id:school.id,expectedUpdatedAt:next.updated_at,schoolDetails:null},403);
 assert.equal((await data.organizationWorkspace(actor)).organizations.length,0);
 assert.ok(ordinary.id);
}));
test('schools: gallery follows protected-media assignment and current approval; foreign media and another institution are rejected', () => scenario(async () => {
 const key=`owner/${'e'.repeat(32)}.webp`,url=`/api/media/${key}`;
 await pg.query('insert into media_assets values ($1,$2,$3,null,null,$4)',[key,url,'owner','image/webp']);
 const school=await createOrganization({schoolDetails:{...schoolDetails,cover:url,images:[url]}});
 assert.equal((await pg.query('select source_id from media_assets where storage_path=$1',[key])).rows[0].source_id,school.id);
 assert.equal((await pg.query('select * from readable_media_asset($1,null)',[key])).rows.length,0);
 const approved=await approve('organization',school);
 assert.equal((await pg.query('select * from readable_media_asset($1,null)',[key])).rows.length,1);
 await call(organizations.POST,{...organizationBody,schoolDetails:{...schoolDetails,images:[url]}},400);
 await call(organizations.PATCH,{...organizationBody,id:school.id,expectedUpdatedAt:approved.updated_at,schoolDetails:{...schoolDetails,subjects:'Changed',cover:url,images:[url]}});
 assert.equal((await pg.query('select * from readable_media_asset($1,null)',[key])).rows.length,0);
 // The SQL guard also rejects bypassing HTTP validation.
 await pg.exec('savepoint invalid_school');
 await assert.rejects(pg.query('update organizations set school_details=$1 where id=$2',[{...schoolDetails,images:['/api/media/stranger/not-owned.webp']},school.id]));
 await pg.exec('rollback to savepoint invalid_school');
 assert.equal((await data.organizationWorkspace(actor)).organizations.find(o=>o.id===school.id).school_details.subjects,'Changed');
}));
test('schools: only the institutional image projector changes and browser roles gain no access', () => scenario(async () => {
 const urls=(await pg.query("select source_image_urls('organization',$1) urls",[{logo_url:'/logo',school_details:{cover:'/cover',images:['/cover','/gallery']}}])).rows[0].urls;
 assert.deepEqual([...urls].sort(),['/cover','/gallery','/logo']);
 assert.deepEqual((await pg.query("select source_image_urls('profile',$1) urls",[{avatar_url:'/avatar',cover_image_url:'/profile-cover'}])).rows[0].urls.sort(),['/avatar','/profile-cover']);
 for(const role of ['anon','authenticated']) for(const permission of ['SELECT','INSERT','UPDATE','DELETE'])
  assert.equal((await pg.query('select has_table_privilege($1,$2,$3) allowed',[role,'organizations',permission])).rows[0].allowed,false);
}));
test('schools: malformed courses and unsafe external URLs never persist; education topic does not confer institutional status', () => scenario(async () => {
 for(const invalid of [{...schoolDetails,showreel:'javascript:alert(1)'},{...schoolDetails,courses:[{...schoolDetails.courses[0],applicationUrl:'https://user:password@example.com'}]},{...schoolDetails,courses:Array(31).fill(schoolDetails.courses[0])},{...schoolDetails,kind:'approved'}])
  await call(organizations.POST,{...organizationBody,schoolDetails:invalid},400);
 assert.equal((await data.organizationWorkspace(actor)).organizations.length,0);
}));

test('school workspace limits entries and publisher choices to explicit schools, after checking personal membership', () => scenario(async()=>{
 const school=await createOrganization({schoolDetails});const other=await createOrganization();
 const schoolEntry=await createEntry(school);const otherEntry=await createEntry(other);
 const result=await mocks['@/lib/organization-entry-browser-server'].organizationEntryBrowse({userId:actor},new URLSearchParams('schools=1'));
 assert.deepEqual(result.publishers.map(item=>item.id),[school.id]);
 assert.equal(JSON.stringify(result).includes(otherEntry.id),false);assert.equal(JSON.stringify(result).includes(schoolEntry.id),true);
 assert.equal(await mocks['@/lib/organization-entry-browser-server'].organizationEntryBrowse({userId:actor},new URLSearchParams('schools=1&id='+otherEntry.id)),null);
 actor='stranger';const denied=await mocks['@/lib/organization-entry-browser-server'].organizationEntryBrowse({userId:actor},new URLSearchParams('schools=1'));
 assert.equal(denied.total,0);
}));
test('school discipline selections survive legacy edits; explicit removal and review remain authoritative', () => scenario(async () => {
 actor='owner';
 const details={...schoolDetails,subjectIds:['cinematography','television','film-music']};
 const school=await createOrganization({schoolDetails:details});
 const approved=await approve('organization',school);
 const legacy=await call(organizations.PATCH,{...organizationBody,id:school.id,expectedUpdatedAt:approved.updated_at,schoolDetails});
 assert.equal(legacy.organization.moderation_status,'submitted');
 let saved=(await data.organizationWorkspace(actor)).organizations.find(o=>o.id===school.id);
 assert.deepEqual(saved.school_details.subjectIds,details.subjectIds);
 await call(organizations.PATCH,{...organizationBody,id:school.id,expectedUpdatedAt:saved.updated_at,schoolDetails:{...schoolDetails,subjectIds:['camera-typo']}},400);
 await call(organizations.PATCH,{...organizationBody,id:school.id,expectedUpdatedAt:saved.updated_at,schoolDetails:{...schoolDetails,subjectIds:[]}});
 saved=(await data.organizationWorkspace(actor)).organizations.find(o=>o.id===school.id);
 assert.deepEqual(saved.school_details.subjectIds,[]);
}));


test('company news browser filters news before totals, facets and pagination', () => scenario(async () => {
  const parent = await createOrganization();
  const news = await createEntry(parent, {title: 'Our new studio', entryType: 'news'});
  await createEntry(parent, {title: 'Training date', entryType: 'workshop'});
  const normal = await (await entryBrowser.GET(browseRequest(''))).json();
  assert.equal(normal.total, 2);
  const result = await (await entryBrowser.GET(browseRequest('type=news&publisher=' + parent.id))).json();
  assert.equal(result.total, 1); assert.equal(result.available, 1); assert.equal(result.facets.statusTotal, 1);
  assert.equal(result.entries[0].id, news.id); assert.equal(result.publishers[0].count, 1);
  actor = 'stranger';
  assert.equal((await (await entryBrowser.GET(browseRequest('type=news&publisher=' + parent.id))).json()).total, 0);
}));

test('organization links survive owner save/admin review/public read; edits require review and foreign changes fail',()=>scenario(async()=>{
 const links=[{label:'School',url:'https://example.com/'},{label:'Seminars',url:'https://example.org/seminars'}];
 const org=await createOrganization({profileLinks:links,submit:true});
 assert.deepEqual((await data.organizationWorkspace(actor)).organizations[0].profile_links,links);
 actor='admin';const review=await moderation.GET(new Request('https://test.invalid/api/admin/organizations?submittedOnly=true'));assert.deepEqual((await review.json()).organizations[0].profile_links,links);actor='owner';
 const approved=await approve('organization',org);assert.deepEqual((await data.approvedOrganizationBySlug(org.slug)).organization.profile_links,links);
 actor='other';await call(organizations.PATCH,{...organizationBody,id:org.id,expectedUpdatedAt:approved.updated_at,profileLinks:[]},403);actor='owner';
 await call(organizations.PATCH,{...organizationBody,id:org.id,expectedUpdatedAt:approved.updated_at,profileLinks:[...links,links[0]]},400);
 const updated=(await call(organizations.PATCH,{...organizationBody,id:org.id,expectedUpdatedAt:approved.updated_at,profileLinks:[links[1]]})).organization;
 assert.equal(updated.moderation_status,'submitted');assert.equal(await data.approvedOrganizationBySlug(org.slug),null);
 assert.deepEqual((await data.organizationWorkspace(actor)).organizations[0].profile_links,[links[1]]);
}));

test('neutral news joins each country before pagination, search and final approval checks',()=>scenario(async()=>{
 const parent=await approve('organization',await createOrganization({city:'',region:''}));
 const globalIds=[];
 for(let i=0;i<25;i++) globalIds.push((await approve('entry',await createEntry(parent,{entryType:'news',topic:'technology',title:`Global technology ${i}`,city:''}))).id);
 const local=await approve('entry',await createEntry(parent,{entryType:'news',topic:'technology',title:'Regional technology',city:'Berlin, DE'}));
 await approve('entry',await createEntry(parent,{entryType:'workshop',topic:'technology',title:'Unknown venue',city:''}));
 await createEntry(parent,{entryType:'news',topic:'technology',title:'Private draft',city:''});
 for(const country of ['KE','JP','US']) {
  const first=await data.approvedEntries({country,topic:'technology'}),second=await data.approvedEntries({country,topic:'technology',page:2});
  assert.equal(first.count,25);assert.equal(first.entries.length,24);assert.equal(first.hasMore,true);
  assert.equal(second.entries.length,1);assert.equal(second.hasMore,false);
  assert.deepEqual(new Set([...first.entries,...second.entries].map(row=>row.id)),new Set(globalIds));
 }
 assert.equal((await data.approvedEntries({country:'DE',type:'news',topic:'technology'})).count,26);
 assert.equal((await data.approvedEntries({country:'KE',q:'Regional'})).count,0);
 assert.equal((await data.approvedEntries({country:'KE',q:'Global technology 24'})).count,1);
 assert.equal((await data.approvedEntries({country:'KE',type:'workshop'})).count,0);
 assert.equal((await data.approvedEntries({country:'unassigned',type:'news'})).count,25);
 assert.ok(!(await data.approvedEntries({country:'KE'})).entries.some(row=>row.id===local.id));
 await pg.query("update organizations set moderation_status='hidden',last_actor_user_id='admin' where id=$1",[parent.id]);
 assert.equal((await data.approvedEntries({country:'KE'})).count,0);
}));


test('one approved multilingual story serves the selected language in articles, publisher pages and regional and global search', () => scenario(async () => {
  const org = await createOrganization({name:'Film studio'});
  await approve('organization', org);
  const de = {title:'Kinopremiere', summary:'Premiere im Juni', description:'Die Premiere findet in Berlin statt.'};
  const nl = {title:'Filmpremière', summary:'Première in juni', description:'De première is in Berlijn.'};
  const story = {...entryBody, entryType:'news', title:'Film premiere', summary:'Premiere in June', description:'The premiere is in Berlin.', city:'Berlin, DE'};
  for (const invalid of [{title:de.title, description:de.description}, {title:de.title, summary:de.summary},
                         {...de, summary:''}, {...de, description:'  '}, {...de, summary:'X'.repeat(501)}, {...de, description:'X'.repeat(12001)}]) {
    await call(entries.POST, {...story, organizationId:org.id, languageEditions:{original:'en', variants:{de:invalid}}}, 400);
  }
  const entry = await createEntry(org, {...story, submit:true, languageEditions:{original:'en', variants:{de, nl}}});
  assert.equal(entry.moderation_status, 'submitted');
  assert.equal(await data.approvedEntryBySlugs(org.slug, entry.slug), null);
  actor = 'admin';
  const review = await moderation.GET(new Request('https://test.invalid/api/admin/organizations?submittedOnly=true'));
  assert.deepEqual((await review.json()).entries[0].language_editions.variants.de, de);
  actor = 'owner';
  const published = await approve('entry', entry);
  const read = () => data.approvedEntryBySlugs(org.slug, entry.slug);
  const article = await read();
  assert.equal(article.entry.id, entry.id);
  assert.equal(article.entryLocale, 'de');
  assert.equal(article.entry.title, de.title);
  assert.equal(article.entry.summary, de.summary);
  assert.equal(article.entry.description, de.description);
  assert.ok(!('language_editions' in article.entry));
  for (const country of ['', 'DE']) {
    const page = await data.approvedEntries({q:'Kinopremiere', country});
    assert.deepEqual(page.entries.map(row => row.title), [de.title]);
    assert.ok(!Object.keys(page.entries[0]).some(key => /^(edition_|base_|language_editions)/.test(key)));
  }
  assert.equal((await data.approvedEntries({q:'Kinopremiere', country:'IT'})).entries.length, 0);
  assert.equal((await data.newsFacetRows('Kinopremiere')).length, 1);
  const publisher = await publicEntryReader.publicOrganizationEntries(org.id, publicFilters('search=Kinopremiere'));
  assert.equal(publisher.entries[0].title, de.title);
  assert.equal(publisher.entries[0].summary, de.summary);
  const originalMatch = await publicEntryReader.publicOrganizationEntries(org.id, publicFilters('search=Film%20premiere'));
  assert.deepEqual(originalMatch, publisher);
  assert.ok(!JSON.stringify(publisher).includes(story.title));
  editionLanguage = 'nl-BE';
  assert.equal((await read()).entry.title, nl.title);
  assert.equal((await data.approvedEntries({q:'Filmpremière'})).entries[0].title, nl.title);
  editionLanguage = 'fr';
  const fallback = await read();
  assert.equal(fallback.entry.title, story.title);
  assert.equal(fallback.entryLocale, 'en');
  assert.equal((await data.approvedEntries({q:'Kinopremiere'})).entries.length, 0);
  // Editing just a language edition must also go back through moderation.
  editionLanguage = 'de';
  const update = {...story, id:entry.id, expectedUpdatedAt:published.updated_at, submit:true};
  await call(entries.PATCH, {...update, languageEditions:{variants:{de:{title:'Unvollständig'}}}}, 400);
  assert.equal((await read()).entry.title, de.title);
  await call(entries.PATCH, {...update, entryType:'workshop'}, 400);
  assert.equal((await read()).entry.title, de.title);
  const revised = {...de, title:'Kinopremiere im Sommer'};
  const pending = (await call(entries.PATCH, {...update, languageEditions:{original:'en', variants:{de:revised,nl}}})).entry;
  assert.equal(pending.moderation_status, 'submitted');
  assert.equal(await read(), null);
  await approve('entry', pending);
  assert.equal((await read()).entry.title, revised.title);
  await pg.query("update organization_entries set moderation_status='hidden',last_actor_user_id='admin' where id=$1", [entry.id]);
  assert.equal(await read(), null);
}));

test('Belgian Dutch searches only the original and the displayed edition, including for schools and country scopes', () => scenario(async () => {
  const org = await createOrganization({name:'Film school'});
  await approve('organization', org);
  const nl = {title:'Basistaal', summary:'Kort', description:'Een kort verhaal.'};
  const be = {...nl, title:'Belgische versie'};
  for (const [title, languageEditions] of [
    ['Belgisch origineel', {original:'nl-BE', variants:{nl}}],
    ['English original', {original:'en', variants:{nl, 'nl-BE':be}}],
    ['Unspecified original', {variants:{nl}}],
  ]) {
    await approve('entry', await createEntry(org, {entryType:'news', title, city:'Berlin, DE', languageEditions, submit:true}));
  }
  editionLanguage='nl-BE';
  for (const [q, found] of [['Basistaal','Basistaal'],['Belgische','Belgische versie'],['Belgisch origineel','Belgisch origineel'],['English original','Belgische versie']]) {
    for (const country of ['', 'DE']) {
      const result=await data.approvedEntries({q,country});
      assert.deepEqual(result.entries.map(row=>row.title),[found]);
    }
    const result=await publicEntryReader.publicOrganizationEntries(org.id,publicFilters('search='+encodeURIComponent(q)));
    assert.deepEqual(result.entries.map(row=>row.title),[found]);
    assert.ok(!('originalTitle' in result.entries[0]));
  }
}));

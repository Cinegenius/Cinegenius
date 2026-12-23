import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import {NextRequest, NextResponse} from 'next/server.js';
import * as editor from './listing-editor-fields.ts';

const id = '10000000-0000-4000-8000-000000000001';
const target = '/dashboard/fundus?item=' + id;
const params = {params: Promise.resolve({id, slug: id})};
const owner = 'fixture-owner';
const translate = Object.assign(key => key, {rich: key => key});
const compiled = new Map();
function load(file, mocks) {
  if (!compiled.has(file)) {
    const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const code = ts.transpileModule(source, {compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
    }}).outputText;
    compiled.set(file, new Function('require', 'module', 'exports', code));
  }
  const mod = {exports: {}};
  compiled.get(file)(name => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith('@/components/')) return {default: name.split('/').at(-1)};
    // No live dependencies. An unexpected call outside the fixture fails the test.
    return new Proxy({}, {get: (_, key) => () => {throw Error(name + '.' + String(key));}});
  }, mod, mod.exports);
  return mod.exports;
}

function fixture(isFundus, actor = owner) {
  const row = {
    ...Object.fromEntries(editor.LISTING_EDITOR_COLUMNS.split(',').map(key => [key, null])),
    id, type: 'prop', user_id: owner, company_id: null, title: 'Jacket', city: '', category: 'kostuem-kleidung',
    responsible_person: {userId: owner}, metadata: isFundus ? {fundus_item: true} : {}, published: false,
  };
  const writes = [];
  const db = {from(table) {
    let columns;
    const query = {
      select(value) { columns = value; return query; },
      eq() { return query; }, is() { return query; },
      delete() { writes.push('delete'); return query; },
      update() { writes.push('update'); return query; },
      async maybeSingle() {
        if (table === 'profiles') return {data: {user_id: owner, display_name: 'Fixture owner'}};
        assert.equal(table, 'listings');
        if (columns.includes('fundus_item:metadata->>fundus_item')) {
          return {data: {...row, fundus_item: isFundus ? 'true' : null}};
        }
        return {data: row};
      },
      async single() { return {data: row}; },
    };
    return query;
  }};
  const mocks = {
    'next/server': {NextResponse}, 'react/jsx-runtime': jsx,
    'next-intl/server': {getTranslations: async () => translate, getLocale: async () => 'en'},
    'next/cache': {revalidateTag() {}, revalidatePath() {}},
    '@/lib/auth': {requireAuth: async () => ({userId: actor})},
    '@/lib/db': {db}, '@/lib/listing-editor-fields': editor,
    '@/lib/listing-access': {canEditListing: async user => user === owner},
    '@/lib/offer-moderation': {attemptedApproval: () => false},
    '@/lib/rateLimit': {rateLimit: async () => ({allowed: true})},
    '@/lib/listing-price': {listingPriceMetadata: () => ({}), listingPriceLabel: () => '', listingStructuredOffers: () => undefined},
    '@/lib/listing-production-details': {productionContext: () => ({}), publicProductionDetails: () => ({}), productionDetailsError: () => null},
    '@/lib/responsible-person-server': {validateMarketplaceResponsiblePerson: async person => ({person})},
    '@/lib/managed-services-server': {getServiceListingProvider: async () => ({contactUserId: owner, name: 'Owner'})},
    '@/lib/listing-presentation-access': {canReadListingPresentation: async () => true, listingPresentationMode: async () => ({preview: true})},
    '@/lib/places/catalog': {placeReadFields: () => ({})}, '@/lib/places/core': {placeDisplay: () => ''},
    '@/lib/profile-links': {publicProfileLinks: () => []},
    '@/lib/production-credits': {parseProductionCredits: () => []},
    '@/lib/marketplace-offer': {marketplaceCategoryLabel: () => 'Costume', isMarketplaceService: () => false, validateMarketplaceOffer: () => null},
    '@clerk/nextjs': {useUser: () => ({user: {id: actor}})},
    react: {useState: initial => [initial, () => {}], useEffect() {}},
    'next-intl': {useTranslations: () => translate, useLocale: () => 'en'},
    'next/link': {default: 'a'},
  };
  const call = (route, method, body) => load('app/api/listings/' + route + 'route.ts', mocks)[method](
    new NextRequest('https://fixture.test/api/listings?id=' + id, {
      method, body: body && JSON.stringify(body), headers: {'X-Listing-Account': actor},
    }), params);
  return {mocks, writes, call, row};
}

test('the regular listing editor cannot mark existing or new listings as inventory', async () => {
  const h = fixture(false);
  for (const value of [true, false, null, 'true']) {
    const body = {title: 'Coat', type: 'prop', city: 'Berlin', metadata: {fundus_item: value}};
    assert.equal((await h.call('', 'POST', body)).status, 400);
    assert.equal((await h.call('[id]/', 'PATCH', body)).status, 400);
  }
  assert.deepEqual(h.writes, []);
});

test('the ordinary editor, publication route and both deletion paths respect inventory ownership', async () => {
  for (const actor of [owner, 'other']) {
    const h = fixture(true, actor);
    for (const [path, method, body] of [
      ['[id]/', 'GET'], ['[id]/', 'PATCH', {title: 'Updated'}], ['[id]/publish/', 'POST', {}],
      ['[id]/', 'DELETE'], ['', 'DELETE'],
    ]) {
      const res = await h.call(path, method, body);
      assert.equal(res.status, actor === owner ? 409 : 404, path + method);
      assert.equal((await res.json()).code, actor === owner ? 'fundus_editor_required' : undefined);
    }
    assert.deepEqual(h.writes, []);
  }
});

test('ordinary listings remain editable and removable through both legacy entry points', async () => {
  const h = fixture(false);
  assert.equal((await h.call('[id]/', 'GET')).status, 200);
  assert.equal((await h.call('[id]/', 'PATCH', {title: 'New title'})).status, 200);
  assert.equal((await h.call('[id]/', 'DELETE')).status, 200);
  assert.equal((await h.call('', 'DELETE')).status, 200);
  assert.deepEqual(h.writes, ['update', 'delete', 'delete']);
});

const nodes = el => !el || typeof el !== 'object' ? [] : Array.isArray(el) ? el.flatMap(nodes) : [el, ...nodes(el.props?.children)];
for (const inventory of [true, false]) {
  const expectedEditor = inventory ? target : '/dashboard?tab=listings&editListing=' + id;
  test((inventory ? 'fundus' : 'ordinary') + ' item: preview, owner action and support point to the right editor', async () => {
    const {mocks} = fixture(inventory);
    const page = await load('app/props/[slug]/page.tsx', mocks).default(params);
    const notice = await load('components/ListingPreviewNotice.tsx', mocks).default(nodes(page).find(n => n.type === 'ListingPreviewNotice').props);
    assert.equal(nodes(notice).find(n => n.type === 'a').props.href, expectedEditor);
    const card = nodes(page).find(n => n.type === 'PropDetail').props;
    const action = load('components/PropDetail.tsx', mocks).default(card);
    assert.equal(nodes(action).find(n => n.type === 'a').props.href, inventory ? target : '/dashboard?tab=listings');
    const guest = load('components/PropDetail.tsx', fixture(inventory, 'other').mocks).default(card);
    assert.equal(nodes(guest).some(n => n.type === 'a' && n.props.href.startsWith('/dashboard')), false);
    const support = await load('lib/admin-support.ts', mocks).resolveAdminSupportTarget('listing', id, 'admin');
    assert.equal(support.editUrl, expectedEditor);
    assert.equal(support.missingFields.includes('fields.location'), !inventory);
  });

  test((inventory ? 'fundus' : 'ordinary') + ' item: moderation notice links to its management area', async () => {
    const {mocks, row} = fixture(inventory);
    const revision = 'a'.repeat(64);
    const calls = [];
    mocks['@/lib/db'].db.rpc = async (_, args) => { calls.push(args); return {data: 'saved'}; };
    mocks['@/lib/admin-review'] = {adminReviewReason: () => 'Fixture reason'};
    mocks['@/lib/admin-review-server'] = {ReviewError: Error, loadAdminReview: async () => ({
      admin: {userId: 'admin'}, record: row, dto: {title: row.title, revision, issues: []},
    })};
    mocks['@/lib/i18n/notification-copy'] = {localizedNotification: () => ({})};
    const res = await load('lib/admin-review-release.ts', mocks).releaseReviewedListing(id, {action: 'hide', revision});
    assert.equal(res.status, 200);
    assert.equal(calls[0].p_notification.href, inventory ? target : '/dashboard?tab=listings');
  });
}

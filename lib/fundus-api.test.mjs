import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as fundus from './fundus.ts';
import {cityWriteFields} from './places/catalog.ts';
import {validMarketplaceLocation} from './places/marketplace.ts';
import {validateListingPublication} from './listing-publication.ts';

const owner = 'fixture-owner';
const id = '20000000-0000-4000-a000-000000000001';
const requestId = '30000000-0000-4000-b000-000000000002';
const item = {
  ...fundus.newFundusDraft('costume', id), category:'kostuem-jacken', title: 'Wool jacket', collection: 'Period costumes',
  storage: 'Private shelf 3', specs: {size: 'L', color: 'blue'},
  images: ['a', 'b'].map(char => `/api/media/${owner}/${char.repeat(32)}.webp`),
};
const offer = {visibility: 'marketplace', mode: 'rent', city: 'Berlin, DE', rent: '12,50'};
const profile = {label: 'Fixture member', slug: 'fixture-member'};
const person = {userId: owner, profileName: profile.label};
const code = ts.transpileModule(readFileSync(new URL('../app/api/fundus/route.ts', import.meta.url), 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText;

class Reply extends Response {
  static json(body, options) { return new Reply(JSON.stringify(body), options); }
}

// Keep the real request handlers, draft parser, pricing and publication rules.
// Authentication, account data, mutations and cache invalidations are local fakes.
function fixture({
  actor = owner, identity = profile, readError = false, deniedLimit, responsible = {person}, publishedPlace = null,
  provider = {kind: 'person', name: profile.label, contactUserId: owner}, receipt, error = null,
} = {}) {
  const calls = {reads: [], limits: [], contacts: [], providers: [], writes: [], cache: []};
  const dependencies = {
    'next/server': {NextResponse: Reply},
    'next/cache': {
      revalidateTag: tag => calls.cache.push(tag),
      revalidatePath: path => calls.cache.push(path),
    },
    '@/lib/auth': {requireAuth: async () => actor ? {userId: actor} : Reply.json({}, {status: 401})},
    '@/lib/fundus': fundus,
    '@/lib/fundus-server': {
      ownedFundus: async user => {
        calls.reads.push(['items', user]);
        if (readError) throw Error('fixture read error');
        return [item];
      },
      fundusIdentity: async user => { calls.reads.push(['profile', user]); return identity; },
      publishedFundusPlace: async (...params) => {
        calls.reads.push(['place', ...params]);
        if (readError) throw Error('fixture read error');
        return publishedPlace;
      },
    },
    '@/lib/rateLimit': {rateLimit: async key => {
      calls.limits.push(key);
      return {allowed: key !== deniedLimit};
    }},
    '@/lib/places/catalog': {cityWriteFields},
    '@/lib/places/marketplace': {validMarketplaceLocation},
    '@/lib/responsible-person-server': {validateMarketplaceResponsiblePerson: async (...args) => {
      calls.contacts.push(args);
      return responsible;
    }},
    '@/lib/listing-provider': {getListingProvider: async (...args) => {
      calls.providers.push(args);
      return provider;
    }},
    '@/lib/listing-publication': {validateListingPublication},
    '@/lib/db': {db: {rpc: async (name, args) => {
      calls.writes.push([name, args]);
      return {data: receipt === undefined ? (name === 'delete_personal_fundus' ? true : 'saved') : receipt, error};
    }}},
  };
  const mod = {exports: {}};
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unmocked dependency: ${name}`);
    return dependencies[name];
  }, mod, mod.exports);
  const request = (method, body, headers) => mod.exports[method](new Request('https://fixture.test/api/fundus', {
    method, body: JSON.stringify(body), headers,
  }));
  return {
    calls,
    get: () => mod.exports.GET(new Request('https://fixture.test/api/fundus?account=other')),
    post: (patch, envelope, headers) => request('POST', {account: owner, requestId, item: {...item, ...patch}, ...envelope}, headers),
    remove: patch => request('DELETE', {account: owner, id, revision: 3, ...patch}),
  };
}

async function check(response, status, body) {
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  assert.deepEqual(data, body);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
}

test('anonymous requests stop before any reads, limits, writes or cache changes', async () => {
  const h = fixture({actor: null});
  for (const request of [h.get, h.post, h.remove]) assert.equal((await request()).status, 401);
  assert.deepEqual(Object.values(h.calls).flat(), []);
});

test('GET scopes both reads to the logged-in owner, ignores the query and never caches private notes', async () => {
  const h = fixture();
  await check(await h.get(), 200, {account: owner, items: [item], profile});
  assert.deepEqual(h.calls.reads, [['items', owner], ['profile', owner]]);
  assert.deepEqual(h.calls.writes, []);
  await check(await fixture({readError: true}).get(), 503, {code: 'failed'});
});

test('an account switch prevents edits and deletion before any database access', async () => {
  const h = fixture({actor: 'different-member'});
  assert.equal((await h.post()).status, 403);
  assert.ok([400, 403].includes((await h.remove()).status));
  assert.deepEqual(Object.values(h.calls).flat(), []);
});

test('invalid references, foreign photos and invalid listing modes never reach a write', async () => {
  const h = fixture();
  for (const patch of [
    {id: 'bad'}, {revision: -1}, {images: []}, {images: [item.images[0].replace(owner, 'someone-else')]},
    {images: [item.images[0], item.images[0]]}, {specs: {storage: 'shelf'}}, {kind: 'equipment'},
    {...offer, city: ''}, {...offer, mode: 'display'}, {...offer, mode: 'crew'}, {...offer, rent: '-1'},
  ]) await check(await h.post(patch), 400, {code: 'invalid'});
  await check(await h.post({}, {requestId: 'bad'}), 400, {code: 'invalid'});
  await check(await h.post({}, {}, {'content-length': '32769'}), 413, {code: 'invalid'});
  await check(await h.remove({id: 'bad'}), 400, {code: 'invalid'});
  await check(await h.remove({revision: 1.5}), 400, {code: 'invalid'});
  assert.deepEqual(h.calls.writes, []);
});

test('a private item needs no completed profile and carries neither client publication flags nor contacts', async () => {
  const h = fixture({identity: null});
  await check(await h.post({published: true, company_id: 'other', responsible_person: {userId: 'other'},
    owner_id: 'other', city: 'Hidden city', metadata: {admin: true}}), 200, {id});
  assert.deepEqual(h.calls.reads.concat(h.calls.providers, h.calls.contacts, h.calls.cache), []);
  assert.deepEqual(h.calls.limits, ['fundus:' + owner]);
  assert.equal(h.calls.writes.length, 1);
  const [[name, args]] = h.calls.writes;
  assert.equal(name, 'save_personal_fundus');
  const {p_data: data, ...envelope} = args;
  assert.deepEqual(envelope, {p_owner: owner, p_id: id, p_revision: 0, p_request: requestId});
  assert.equal(data.storage, item.storage);
  assert.equal(data.visibility, 'private');
  assert.equal(data.listing.responsible_person, null);
  assert.equal(data.listing.city, '');
  assert.equal(data.listing.image_url, item.images[0]);
  assert.deepEqual(data.listing.extra_images, item.images.slice(1));
  assert.equal(data.listing.metadata.fundus_item, true);
  assert.equal(data.listing.metadata.admin, undefined);
  assert.equal(data.listing.published, undefined);
  assert.equal(data.listing.company_id, undefined);
  assert.ok(!JSON.stringify(data.listing).includes(item.storage));
});

test('a catalogue selection saves the verified place and never trusts supplied country or region fields', async () => {
  const h = fixture();
  await check(await h.post({...offer, city:'Berlin, Berlin, DE', selectedCityId:'geonames:2950159',
    place_country_code:'FR', place_region_id:'other', place_city_id:'other'}), 200, {id});
  const listing = h.calls.writes[0][1].p_data.listing;
  assert.equal(listing.place_status,'verified');
  assert.equal(listing.place_city_id,'geonames:2950159');
  assert.equal(listing.place_region_id,'DE:geonames:2950157');
  assert.equal(listing.place_country_code,'DE');
  assert.equal(listing.city,'Berlin');
  assert.equal(listing.place_original,'Berlin, Berlin, DE');
});

test('new and changed marketplace places need a city and country, including edits from private stock', async () => {
  for (const patch of [{city:'Berlin'}, {city:'Bayern, DE'}, {city:', , DE'}, {city:'Berlin, XX'},
    {city:'Berlin, DE',selectedCityId:'geonames:2867714'}, {city:'Berlin, DE',selectedCityId:'missing'},
    {city:'Berlin',published:true,revision:1}]) {
    const h = fixture();
    await check(await h.post({...offer,...patch}), 400, {code:'Places.marketplaceRequired'});
    assert.deepEqual(h.calls.writes,[]);
  }
  const manual = fixture();
  await check(await manual.post({...offer, city:'Testdorf, , DE'}), 200, {id});
  const place = manual.calls.writes[0][1].p_data.listing;
  assert.equal(place.city,'Testdorf');
  assert.equal(place.place_country_code,'DE');
  assert.equal(place.place_city_id,null);
  assert.equal(place.place_status,'pending');
});

test('a legacy offer keeps its exact stored place only when unchanged and already public', async () => {
  const publishedPlace = cityWriteFields('Berlin');
  const h = fixture({publishedPlace});
  await check(await h.post({...offer,city:'Berlin',revision:3}), 200, {id});
  assert.deepEqual(h.calls.reads[0],['place',owner,id,3,requestId]);
  const listing = h.calls.writes[0][1].p_data.listing;
  for (const [key,value] of Object.entries(publishedPlace)) assert.equal(listing[key],value);
  await check(await h.post({...offer,city:'Hamburg',revision:3}), 400, {code:'Places.marketplaceRequired'});
  await check(await h.post({...offer,city:'Berlin',revision:3,selectedCityId:'geonames:2867714'}), 400, {code:'Places.marketplaceRequired'});
  assert.equal(h.calls.writes.length,1);
  const unavailable = fixture({readError:true});
  await check(await unavailable.post({...offer,city:'Berlin',revision:3}), 503, {code:'failed'});
  assert.deepEqual(unavailable.calls.writes,[]);
});

test('older clients retain an unchanged verified ID, while a new location replaces it', async () => {
  const publishedPlace = cityWriteFields('Berlin, DE','geonames:2950159');
  const h = fixture({publishedPlace});
  await check(await h.post({...offer, revision:3}),200,{id});
  assert.equal(h.calls.writes[0][1].p_data.listing.place_city_id,publishedPlace.place_city_id);
  await check(await h.post({...offer, revision:4, city:'München, DE',selectedCityId:'geonames:2867714'}),200,{id});
  assert.equal(h.calls.writes[1][1].p_data.listing.place_city_id,'geonames:2867714');
});

test('profile-only publication can accompany crew work without a marketplace submission', async () => {
  const h = fixture();
  await check(await h.post({visibility: 'profile', mode: 'crew', city:'Berlin', selectedCityId:'geonames:2950159'}), 200, {id});
  assert.deepEqual(h.calls.reads, [['profile', owner]]);
  assert.deepEqual(h.calls.contacts.concat(h.calls.providers), []);
  assert.deepEqual(h.calls.limits, ['fundus:' + owner]);
  const data = h.calls.writes[0][1].p_data;
  assert.equal(data.mode, 'crew');
  assert.equal(data.visibility, 'profile');
  assert.equal(data.listing.place_city_id, null);
  assert.equal(data.listing.place_country_code, null);
  assert.equal(data.listing.city, '');
  assert.equal(data.listing.responsible_person, null);
  assert.ok(h.calls.cache.includes('profiles'));
});

test('both public choices require a completed identity, and a marketplace listing needs a contact', async () => {
  for (const [options, patch] of [
    [{identity: null}, {visibility: 'profile'}], [{identity: null}, offer],
    [{responsible: {response: Reply.json({}, {status: 403})}}, offer],
    [{responsible: {person: {...person, profileName: ''}}}, offer],
  ]) {
    const h = fixture(options);
    await check(await h.post(patch), 409, {code: 'profileNeeded'});
    assert.deepEqual(h.calls.writes.concat(h.calls.cache), []);
  }
});

test('unassigned and unreachable marketplace providers cannot publish', async () => {
  for (const kind of ['unassigned', 'person']) {
    const h = fixture({provider: {kind, contactUserId: null}});
    const response = await h.post(offer);
    assert.ok([400, 403, 409].includes(response.status));
    assert.equal(h.calls.providers.length, 1);
    assert.deepEqual(h.calls.writes.concat(h.calls.cache), []);
  }
});

test('marketplace uses the signed-in person, validated prices, owner limits and public invalidation', async () => {
  for (const [patch, price] of [[{}, 12.5], [{mode: 'sale', sale: '99'}, 99], [{mode: 'both', sale: '40'}, 12.5], [{rent: ''}, 0]]) {
    const h = fixture();
    await check(await h.post({...offer, ...patch}), 200, {id});
    assert.deepEqual(h.calls.limits, ['fundus:' + owner, 'listing:' + owner]);
    assert.deepEqual(h.calls.contacts, [[undefined, owner, true]]);
    assert.equal(h.calls.providers.length, 1);
    const [[userId, companyId, viewerId]] = h.calls.providers;
    assert.equal(userId, owner);
    assert.ok(companyId == null && viewerId == null);
    const data = h.calls.writes[0][1].p_data;
    assert.equal(data.visibility, 'marketplace');
    assert.equal(data.listing.city, 'Berlin');
    assert.equal(data.listing.price, price);
    assert.deepEqual(data.listing.responsible_person, person);
    assert.ok(!JSON.stringify(data.listing).includes(item.storage));
    assert.ok(h.calls.cache.includes('profiles') && h.calls.cache.includes('listings') && h.calls.cache.includes('/props'));
  }
});

test('the collection and listing limits are independent and enforced before storage', async () => {
  for (const deniedLimit of ['fundus:' + owner, 'listing:' + owner]) {
    const h = fixture({deniedLimit});
    await check(await h.post(offer), 429, {code: 'limit'});
    if (deniedLimit.startsWith('fundus:')) await check(await h.remove(), 429, {code: 'limit'});
    assert.deepEqual(h.calls.writes.concat(h.calls.cache), []);
  }
});

test('moderation, conflicts and incomplete write receipts cannot be reported as success', async () => {
  for (const [options, status, reason] of [
    [{receipt: 'restricted'}, 409, 'restricted'], [{receipt: 'conflict'}, 409, 'conflict'],
    [{receipt: 'profile_required'}, 409, 'profileNeeded'], [{error: {code: 'PT409'}}, 409, 'conflict'],
    [{receipt: null}, 503, 'failed'], [{error: {code: 'failure'}}, 503, 'failed'],
  ]) {
    const h = fixture(options);
    await check(await h.post({revision: 3}), status, {code: reason});
    assert.deepEqual(h.calls.cache, []);
  }
  const retry = fixture({receipt: 'unchanged'});
  await check(await retry.post({revision: 3}), 200, {id});
  assert.equal(retry.calls.writes[0][1].p_revision, 3);
  assert.ok(retry.calls.cache.includes('listings'));
});

test('DELETE is scoped to the owner and revision and invalidates only after a confirmed deletion', async () => {
  const h = fixture();
  await check(await h.remove({owner_id: 'other'}), 200, {ok: true});
  assert.deepEqual(h.calls.writes, [['delete_personal_fundus', {p_owner: owner, p_id: id, p_revision: 3}]]);
  assert.ok(h.calls.cache.includes('profiles') && h.calls.cache.includes('listings'));
  const conflict = fixture({receipt: false});
  await check(await conflict.remove(), 409, {code: 'conflict'});
  const failed = fixture({error: {code: 'failure'}});
  await check(await failed.remove(), 503, {code: 'failed'});
  assert.deepEqual(conflict.calls.cache.concat(failed.calls.cache), []);
});

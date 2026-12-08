import test from 'node:test';
import assert from 'node:assert/strict';
import { adminReturnPath, adminReviewBack, countryReviewSignInPath, serviceNavigationAccess } from './admin-navigation.ts';
import { mergeViewRecord } from './navigation-context.ts';

test('review back uses the same account history and leaves the saved list controls untouched', () => {
  const state = mergeViewRecord({ __NA: true }, '/services/review/company/example', 'staff', { from: '/services/admin' });
  const copy = structuredClone(state);
  assert.deepEqual(adminReviewBack(state, '/services/review/company/example', 'staff', true), { back: true, href: '/services/admin' });
  assert.deepEqual(state, copy);
  for (const owner of ['other', null, undefined]) assert.equal(adminReviewBack(state, '/services/review/company/example', owner, true).back, false);
  assert.equal(adminReviewBack(state, '/services/review/listing/other', 'staff', true).back, false);
});

test('direct country review returns to the country workplace; global review to the admin overview', () => {
  assert.deepEqual(adminReviewBack({}, '/services/review/profile/person', 'staff', true), { back: false, href: '/services/admin' });
  assert.deepEqual(adminReviewBack({}, '/admin/review/profile/person', 'root', false), { back: false, href: '/admin' });
});

test('public and global-only origins cannot send a country reviewer out of the workplace', () => {
  for (const from of ['/dashboard', '/companies/test', '/admin', '/administrator', '//outside.example', '/services/../../sign-in', 'https://outside.example/services']) {
    const path = '/services/review/company/test';
    const state = mergeViewRecord({}, path, 'staff', { from });
    assert.equal(adminReviewBack(state, path, 'staff', true).back, false, from);
  }
});

test('navigation accepts only internal admin/service paths, including harmless query values', () => {
  for (const path of ['/admin', '/admin?tab=reports', '/admin/team', '/services/admin?country=MX', '/services#team', '/mitgestalten/koordination']) assert.equal(adminReturnPath(path), path);
  for (const path of ['', null, {}, '//host/admin', '/\\host/admin', '/admin\n', '/administrator', '/services-other', '/mitgestalten', '/mitgestalten/other', '/services/%2e%2e/sign-in', '/admin/'+'x'.repeat(2100)]) assert.equal(adminReturnPath(path), null);
});

test('sign-in preserves the concrete review and encodes untrusted path segments', () => {
  const destination = countryReviewSignInPath('company', 'a-b-c');
  assert.equal(new URL(destination, 'https://site.test').searchParams.get('redirect_url'), '/services/review/company/a-b-c');
  const encoded = new URL(countryReviewSignInPath('//other', 'a?redirect_url=https://other#x'), 'https://site.test');
  assert.equal(encoded.searchParams.size, 1);
  assert.ok(encoded.searchParams.get('redirect_url').startsWith('/services/review/%2F%2Fother/'));
});

test('navigation separates service membership, country review and app review', () => {
  assert.deepEqual(serviceNavigationAccess({ admin: false, scopes: [], reviewCountries: [{ country: 'MX', rights: [{ kind: 'apps', canDecide: false }] }] }), { admin: false, offers: false, countries: false, apps: true });
  assert.deepEqual(serviceNavigationAccess({ admin: false, scopes: [{ id: 'scope' }], reviewCountries: [] }), { admin: false, offers: true, countries: false, apps: false });
  assert.deepEqual(serviceNavigationAccess({ admin: false, reviewCountries: [{ country: 'DE', rights: [{ kind: 'company', canDecide: false }] }] }), { admin: false, offers: false, countries: true, apps: false });
  assert.equal(serviceNavigationAccess({ admin: 'true' }).admin, false);
  assert.equal(serviceNavigationAccess(null).admin, false);
});

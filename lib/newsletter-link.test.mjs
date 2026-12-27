import test from 'node:test';
import assert from 'node:assert/strict';
import { newsletterLink, readNewsletterLink } from './newsletter-link.ts';

const base = 'https://newsletter.example.test';
const token = 'a-b_'.repeat(10) + 'abc';
const id = '00000000-0000-4000-8000-000000000001';
const proof = 'ab'.repeat(32);
for (const action of [{ mode: 'confirm', token }, { mode: 'unsubscribe', id, proof }]) {
  test(`${action.mode}: the generated link has no HTTP query and the original query form remains readable`, () => {
    const url = new URL(newsletterLink(base + '/other?source=old#old', action));
    assert.equal(url.origin, base);
    assert.equal(url.pathname, '/newsletter/' + action.mode);
    assert.equal(url.search, '');
    assert.deepEqual(readNewsletterLink(action.mode, url), action);
    const original = new URL(url.pathname + '?' + url.hash.slice(1) + '&source=mail#section', base);
    assert.deepEqual(readNewsletterLink(action.mode, original), action);
    url.search = '?utm_source=mail';
    assert.deepEqual(readNewsletterLink(action.mode, url), action);
    assert.equal(readNewsletterLink(action.mode === 'confirm' ? 'unsubscribe' : 'confirm', url), null);
  });
}
test('empty, malformed, duplicate or ambiguous action parameters never select a subscription', () => {
  for (const input of ['', '#token=', '#token=short', '#token=' + 'a'.repeat(129), '#token=' + token + '%20',
    '?token=' + token + '#token=' + token, '#token=' + token + '&token=' + token, '#token=' + token + '&proof=' + proof,
    '#id=' + id, '#proof=' + proof, '#id=' + id + '&proof=' + proof + '&id=' + id,
    '?id=' + id + '#proof=' + proof, '#id=' + id + '&proof=' + proof.slice(1), '#id=invalid&proof=' + proof]) {
    const url = new URL('/' + input, base);
    for (const mode of ['confirm', 'unsubscribe']) assert.equal(readNewsletterLink(mode, url), null);
  }
});

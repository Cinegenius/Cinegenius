import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/basemap/[...path]/route.ts';

const base = 'https://www.cinegenius.co/api/basemap/';
const provider = 'https://tiles.openfreemap.org/';
const version = '20261220_080001_pt';
const template = 'planet/' + version + '/{z}/{x}/{y}.pbf';
const tile = 'planet/' + version + '/5/16/10.pbf';
const font = 'fonts/Noto%20Sans%20Regular/0-255.pbf';
const vector = 'application/vnd.mapbox-vector-tile';
const meta = { minzoom: 0, maxzoom: 14, tiles: [provider + template] };
function load(path, headers) {
  return GET(new Request(base + path, { headers }));
}

test('public map sends only fixed server headers and publishes only same-origin templates', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, provider + 'planet');
    assert.deepEqual(Object.keys(options.headers).sort(), ['Accept', 'User-Agent']);
    assert.equal(options.headers.Accept, 'application/json');
    assert.match(options.headers['User-Agent'], /^CineGenius\//);
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    return Response.json({ ...meta, attribution: '<script>', data: 'untrusted' }, {
      headers: { 'Cache-Control': 'public, max-age=1200', Age: '373', 'Set-Cookie': 'test=1', Location: provider }
    });
  });
  const result = await load('planet', {
    'sec-fetch-site': 'same-origin', cookie: 'private=1', 'x-forwarded-for': '192.0.2.1',
    referer: 'https://www.cinegenius.co/props', authorization: 'Bearer test', 'user-agent': 'browser'
  });
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), {
    tilejson: '3.0.0', minzoom: 0, maxzoom: 14, tiles: ['/api/basemap/' + template]
  });
  assert.equal(result.headers.get('cache-control'), 'public, max-age=827, s-maxage=827');
  assert.equal(result.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.equal(result.headers.get('set-cookie'), null);
  assert.equal(result.headers.get('location'), null);
});

test('invalid coordinates, fonts, queries and third party embedding never reach the provider', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected request'); });
  for (const path of ['planet?q=1', 'https://example.org', 'planet%2F', tile.replace(version, 'latest'),
    tile.replace('/5/', '/15/'), tile.replace('/16/', '/32/'), tile.replace('/10.', '/32.'),
    font.replace('0-255', '1-256'), font.replace('0-255', '65536-65791'), font.replace('Noto', 'Other')]) {
    assert.equal((await load(path)).status, 404, path);
  }
  for (const site of ['cross-site', 'same-site']) assert.equal((await load(tile, { 'sec-fetch-site': site })).status, 403);
  assert.equal(fetch.mock.callCount(), 0);
});

test('only published tile and font formats are returned, with bounded caches', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    const glyph = url === provider + font;
    assert.ok(glyph || url === provider + tile);
    return new Response(new Uint8Array([1, 2, 3]), { headers: {
      'Content-Type': glyph ? 'application/x-protobuf' : vector,
      'Cache-Control': glyph ? 'private, max-age=600' : 'public, max-age=864000'
    } });
  });
  for (const path of [font, tile]) {
    const result = await load(path);
    assert.equal(result.status, 200);
    assert.deepEqual([...new Uint8Array(await result.arrayBuffer())], [1, 2, 3]);
    assert.equal(result.headers.get('cache-control'), path === font ? 'no-store' : 'public, max-age=86400, s-maxage=86400');
  }
});

test('unexpected provider data fails closed and is not cached', async t => {
  const bad = [
    () => Response.redirect('https://example.org'),
    () => Response.json({ ...meta, tiles: ['https://example.org/' + template] }),
    () => Response.json({ ...meta, tiles: [...meta.tiles, 'another'] }),
    () => Response.json({ ...meta, maxzoom: 99 }),
    () => new Response('<html>'),
    () => new Response('bad JSON', { headers: { 'Content-Type': 'application/json' } }),
    () => Response.json({ ...meta, padding: 'x'.repeat(131072) }),
    () => { throw new Error('timeout'); }
  ];
  t.mock.method(globalThis, 'fetch', async () => bad.shift()());
  while (bad.length) {
    const result = await load('planet');
    assert.equal(result.status, 502);
    assert.match(result.headers.get('cache-control'), /no-store/);
    assert.equal(await result.text(), '');
  }
});

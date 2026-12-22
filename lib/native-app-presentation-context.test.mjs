import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { nativeAppPresentationContextSnapshot as snapshot, nativeAppPresentationContextServerSnapshot,
  subscribeNativeAppPresentationContext as subscribe } from './native-app-presentation-context.ts';
import { nativeSimpleAppSnapshot, nativeFilmjournalSnapshot } from './native-simple-app.ts';

const simpleMarker = 'data-cg-native-simple-app', journalMarker = 'data-cg-native-filmjournal';
const simpleEvent = 'cinegenius:native-simple-app-ready', journalEvent = 'cinegenius:native-filmjournal-ready';
const original = readFileSync(new URL('./fixtures/native-app-start/native-simple-app.js', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('./fixtures/native-app-start/manifest.safe.json', import.meta.url), 'utf8'));
const simpleValue = () => Object.freeze({ version: 1, workVisible: false });
const journalValue = () => Object.freeze({ version: 1 });

function scope(t) {
  const prior = new Map(['window', 'document', 'location', 'MutationObserver'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  t.after(() => { for (const [k, value] of prior) { if (value) Object.defineProperty(globalThis, k, value); else delete globalThis[k]; } });
  return function fresh() {
    const attrs = new Map(), observers = [], host = new EventTarget(); host.top = host.self = host;
    const root = { getAttribute: k => attrs.get(k) ?? null, setAttribute: (k, value) => attrs.set(k, value) };
    globalThis.window = host;
    globalThis.document = { documentElement: root, addEventListener() {} };
    globalThis.location = { protocol: 'https:', origin: 'https://www.cinegenius.co' };
    globalThis.MutationObserver = class {
      constructor(callback) { this.callback = callback; this.closed = false; observers.push(this); }
      observe(node, options) { assert.equal(node, root); this.options = options; }
      disconnect() { this.closed = true; }
    };
    return { attrs, host, observers, root,
      define(simple = { value: simpleValue() }, journal) {
        Object.defineProperty(host, '__cgNativeSimpleApp', simple);
        if (journal) Object.defineProperty(host, '__cgNativeFilmjournal', journal);
      },
      install(filmjournalVersion = 1) {
        new Function('window', 'document', 'location', original.replace('null /* CINEGENIUS_SIMPLE_APP_CONFIG */',
          JSON.stringify({ origin: location.origin, filmjournalVersion })))(host, document, location);
      },
      change() { for (const observer of observers) if (!observer.closed) observer.callback(); },
    };
  };
}

test('frozen original script opts in without Work or route-specific appearance, preserving existing UI snapshots', t => {
  assert.equal(createHash('sha256').update(original).digest('hex'), manifest.files['native-simple-app.js']);
  const fresh = scope(t);
  for (const version of [0, 1]) {
    const f = fresh(); f.install(version);
    assert.equal(snapshot(), true);
    assert.equal(f.attrs.has('data-cg-native-workspace-ready'), false);
    assert.equal(f.attrs.has('data-cg-native-community-appearance'), false);
    assert.equal(f.host.webkit, undefined, 'No Workplace or other mock native bridge');
    assert.equal(nativeSimpleAppSnapshot(), false); assert.equal(nativeFilmjournalSnapshot(), false);
    f.attrs.set('data-cg-native-community-appearance', 'app');
    assert.equal(nativeSimpleAppSnapshot(), true); assert.equal(nativeFilmjournalSnapshot(), version === 1);
  }
});

test('SSR, ordinary browser, marker-only, HTTP and embedded documents do not opt in', t => {
  const fresh = scope(t); let f = fresh();
  assert.equal(snapshot(), false); f.attrs.set(simpleMarker, 'v1'); f.attrs.set(journalMarker, 'v1');
  assert.equal(snapshot(), false);
  f = fresh(); f.install(); location.protocol = 'http:'; assert.equal(snapshot(), false);
  location.protocol = 'https:'; f.host.top = {}; assert.equal(snapshot(), false);
  delete globalThis.window; delete globalThis.document; delete globalThis.location; delete globalThis.MutationObserver;
  assert.equal(snapshot(), false); assert.equal(nativeAppPresentationContextServerSnapshot(), false);
  assert.doesNotThrow(() => subscribe(() => assert.fail('SSR callback'))());
});

test('malformed, mutable, inherited and getter capabilities fail closed without invoking getters', t => {
  const fresh = scope(t);
  const getter = () => assert.fail('accessor must not execute');
  const invalid = [
    { value: null }, { value: simpleValue(), writable: true }, { value: simpleValue(), configurable: true },
    { value: simpleValue(), enumerable: true }, { get: getter },
    ...[{ version: 1, workVisible: false }, Object.freeze({ version: 2, workVisible: false }),
      Object.freeze({ version: 1, workVisible: true }), Object.freeze({ version: 1 }),
      Object.freeze({ version: 1, workVisible: false, extra: true }),
      Object.freeze({ version: 1, workVisible: false, [Symbol('extra')]: true }),
      Object.freeze({ get version() { return getter(); }, workVisible: false }),
      Object.freeze(Object.create({ version: 1, workVisible: false }))].map(value => ({ value })),
  ];
  for (const descriptor of invalid) {
    const f = fresh(); f.attrs.set(simpleMarker, 'v1'); f.define(descriptor); assert.equal(snapshot(), false);
  }
  const f = fresh(); f.attrs.set(simpleMarker, 'v1');
  Object.defineProperty(Object.getPrototypeOf(f.host), '__cgNativeSimpleApp', { configurable: true, get: getter });
  try { assert.equal(snapshot(), false); } finally { delete Object.getPrototypeOf(f.host).__cgNativeSimpleApp; }
});

test('partial, unknown or mutable Filmjournal never silently falls back to Simple', t => {
  const fresh = scope(t);
  for (const marker of [undefined, 'v1', 'v2', '']) {
    for (const descriptor of [undefined, { value: journalValue() }, { value: { version: 1 } },
      { value: journalValue(), writable: true }, { value: journalValue(), configurable: true },
      { value: journalValue(), enumerable: true }, { value: Object.freeze({ version: 2 }) },
      { value: Object.freeze({ version: 1, extra: true }) }, { get() { assert.fail('Filmjournal accessor'); } }]) {
      const f = fresh(); f.attrs.set(simpleMarker, 'v1'); if (marker !== undefined) f.attrs.set(journalMarker, marker);
      f.define({ value: simpleValue() }, descriptor);
      const expected = marker === undefined && descriptor === undefined
        || marker === 'v1' && descriptor?.value?.version === 1 && Object.isFrozen(descriptor.value)
          && Reflect.ownKeys(descriptor.value).length === 1 && !descriptor.writable && !descriptor.configurable && !descriptor.enumerable;
      assert.equal(snapshot(), expected);
    }
  }
});

test('late installation, marker loss, restoration and cleanup notify only actual capability changes', t => {
  const f = scope(t)(); let changes = 0;
  const stop = subscribe(() => changes++);
  assert.equal(changes, 0); f.install(); assert.equal(changes, 1);
  assert.deepEqual(f.observers[0].options.attributeFilter, [simpleMarker, journalMarker]);
  f.change(); window.dispatchEvent(new Event(simpleEvent)); window.dispatchEvent(new Event(journalEvent));
  assert.equal(changes, 1);
  f.attrs.delete(simpleMarker); f.change(); assert.equal(changes, 2); assert.equal(snapshot(), false);
  f.attrs.set(simpleMarker, 'v1'); f.change(); assert.equal(changes, 3);
  f.attrs.delete(journalMarker); f.change(); assert.equal(changes, 4);
  f.attrs.set(journalMarker, 'v1'); f.change(); assert.equal(changes, 5);
  stop(); assert.ok(f.observers.every(o => o.closed));
  f.attrs.delete(simpleMarker); window.dispatchEvent(new Event(simpleEvent)); window.dispatchEvent(new Event(journalEvent)); f.change();
  assert.equal(changes, 5, 'No listener remains after cleanup');
  const stopAgain = subscribe(() => changes++); f.attrs.set(simpleMarker, 'v1'); f.change(); assert.equal(changes, 6); stopAgain();
});

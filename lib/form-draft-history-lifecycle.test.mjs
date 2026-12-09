import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = ts.transpileModule(readFileSync(new URL('../contexts/FormDraftContext.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;

// Mount the actual provider's effects against a browser history and a router
// subscriber. The production Next integration is additionally exercised in a
// built browser fixture, including the real AuthSessionBoundary remount.
function fixture(run) {
  const keys = ['history', 'window', 'document'];
  const originals = keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  const entries = [{ url: '/messages', state: { routerTree: 'retained' } }];
  const listeners = new Set();
  let index = 0;
  const history = {
    get state() { return entries[index].state; },
    pushState(state, _title, url) { entries.splice(index + 1); entries.push({ state, url: url ?? entries[index].url }); index++; },
    replaceState(state, _title, url) { entries[index] = { state, url: url ?? entries[index].url }; },
    go(delta) {
      const next = index + delta;
      if (next < 0 || next >= entries.length) return;
      index = next;
      const event = { state: history.state, stopped: false, stopImmediatePropagation() { this.stopped = true; } };
      for (const listener of listeners) { listener(event); if (event.stopped) break; }
    },
  };
  Object.assign(globalThis, {
    history,
    window: { addEventListener(type, fn) { if (type === 'popstate') listeners.add(fn); }, removeEventListener(type, fn) { if (type === 'popstate') listeners.delete(fn); } },
    document: { addEventListener() {}, removeEventListener() {}, body: {} },
  });
  const mounts = [];
  function mount() {
    const effects = [];
    const mocks = {
      react: { ...React, useRef: current => ({ current }), useState: initial => [initial, () => {}], useCallback: fn => fn, useMemo: fn => fn(), useEffect: fn => effects.push(fn) },
      'next/navigation': { useRouter: () => ({ push() {} }) },
      'next-intl': { useTranslations: () => key => key },
      'react-dom': { createPortal: node => node },
      'lucide-react': { Loader2: () => null },
      '@/lib/form-navigation-events': { announceFormNavigation() {} },
      '@/lib/body-scroll-lock': { lockBodyScroll: () => () => {} },
    };
    const module = { exports: {} };
    new Function('require', 'module', 'exports', source)(id => mocks[id] ?? require(id), module, module.exports);
    const context = module.exports.default({ children: null }).props.value;
    const cleanups = effects.map(effect => effect()).filter(Boolean);
    let active = true;
    const unmount = () => { if (active) { active = false; cleanups.forEach(cleanup => cleanup()); } };
    mounts.push(unmount);
    return { unmount, context };
  }
  function router() {
    const push = history.pushState, replace = history.replaceState;
    const changes = [];
    history.pushState = function (data, title, url) {
      push.call(this, { ...data, routerTree: 'retained' }, title, url);
      changes.push(url);
    };
    history.replaceState = function (data, title, url) {
      replace.call(this, { ...data, routerTree: 'retained' }, title, url);
      if (url !== undefined) changes.push(url);
    };
    return { changes, push: history.pushState, replace: history.replaceState };
  }
  try { return run({ history, entries, listeners, mount, router, url: () => entries[index].url }); }
  finally {
    mounts.reverse().forEach(unmount => unmount());
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test('session remount preserves a router installed after the draft guard', () => fixture(f => {
  const first = f.mount(), router = f.router();
  first.unmount();
  f.mount();
  f.history.pushState({ conversation: 'support' }, '', '/messages?conv=support');
  assert.deepEqual(router.changes, ['/messages?conv=support']);
  assert.equal(f.history.state.conversation, 'support');
  assert.equal(f.history.state.routerTree, 'retained');
  assert.equal(f.entries.length, 2);
  assert.equal(f.listeners.size, 1);
}));

test('retired guards cannot restamp positions during repeated session changes', () => fixture(f => {
  let guard = f.mount();
  const router = f.router();
  for (let n = 1; n <= 6; n++) {
    guard.unmount(); guard = f.mount();
    f.history.pushState({ conversation: n }, '', `/messages?conv=${n}`);
    assert.equal(f.history.state.cgDraftNavigation.index, n);
  }
  assert.equal(router.changes.length, 6);
  assert.equal(f.entries.length, 7);
  assert.equal(f.listeners.size, 1);
  f.history.go(-2);
  assert.equal(f.url(), '/messages?conv=4');
  f.history.pushState(null, '', '/messages?conv=new');
  assert.equal(f.history.state.cgDraftNavigation.index, 5);
  assert.equal(f.entries.length, 6);
}));

test('replace remains observable after session remount and adds no back entry', () => fixture(f => {
  const first = f.mount(), router = f.router(); first.unmount(); f.mount();
  f.history.replaceState({ selection: 'contacts' }, '', '/messages?view=contacts');
  assert.deepEqual(router.changes, ['/messages?view=contacts']);
  assert.equal(f.entries.length, 1);
  assert.equal(f.history.state.cgDraftNavigation.index, 0);
  assert.equal(f.history.state.selection, 'contacts');
}));

test('cleanup restores a router that was already installed before the guard', () => fixture(f => {
  const router = f.router(), guard = f.mount(); guard.unmount();
  assert.equal(f.history.pushState, router.push);
  assert.equal(f.history.replaceState, router.replace);
  assert.equal(f.listeners.size, 0);
  f.history.pushState(null, '', '/messages?conv=direct');
  assert.deepEqual(router.changes, ['/messages?conv=direct']);
}));

test('a retained outer wrapper delegates without the unmounted guard changing payloads', () => fixture(f => {
  const guard = f.mount(), router = f.router(); guard.unmount();
  f.history.pushState({ own: 'new-owner' }, '', '/messages?conv=group');
  assert.deepEqual(f.history.state, { own: 'new-owner', routerTree: 'retained' });
  f.history.replaceState({ own: 'replaced' }, '', '/messages');
  assert.deepEqual(f.history.state, { own: 'replaced', routerTree: 'retained' });
  assert.deepEqual(router.changes, ['/messages?conv=group', '/messages']);
}));

test('unsafe back after a session remount restores the current entry without adding a sentinel', () => fixture(f => {
  const first = f.mount(); f.router(); first.unmount(); const next = f.mount();
  f.history.pushState(null, '', '/messages?conv=one');
  f.history.pushState(null, '', '/messages?conv=two');
  const remove = next.context.register(Symbol('compose'), { unsafe: () => true });
  f.history.go(-1);
  assert.equal(f.url(), '/messages?conv=two');
  assert.equal(f.entries.length, 3);
  remove();
  f.history.go(-1);
  assert.equal(f.url(), '/messages?conv=one');
  f.history.go(-1);
  assert.equal(f.url(), '/messages');
}));

test('clean provider cleanup restores the original native methods', () => fixture(f => {
  const push = f.history.pushState, replace = f.history.replaceState;
  const guard = f.mount(); guard.unmount();
  assert.equal(f.history.pushState, push);
  assert.equal(f.history.replaceState, replace);
  assert.equal(f.listeners.size, 0);
}));

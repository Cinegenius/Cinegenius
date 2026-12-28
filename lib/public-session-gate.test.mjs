import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function load(file, deps) {
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const out = {};
  new Function('exports', 'require', code)(out, name => deps[name] ?? require(name));
  return out;
}

test('only checked pages skip Clerk for a new visitor, including on a direct visit', () => {
  let path = '/', native = false, bridge = false;
  const Gate = load('../components/PublicSessionGate.tsx', {
    'next/navigation': { usePathname: () => path },
    '@/lib/use-native-app-appearance': { useNativeAppAppearance: () => native },
    '@/lib/use-native-capability': { useNativeCapability: () => bridge },
  }).default;
  const render = (needsSession = false) => renderToStaticMarkup(
    React.createElement(Gate, { needsSession, connected: 'connected' }, 'guest')
  );
  for (path of ['/', '/search', '/creators', '/locations', '/props', '/jobs', '/companies', '/news', '/projects', '/spotlight',
                '/about', '/melden', '/newsletter/confirm', '/newsletter/unsubscribe',
                '/datenschutz', '/impressum', '/agb', '/bildrechte', '/ki-transparenz']) {
    assert.equal(render(), 'guest', path);
    assert.equal(render(true), 'connected', path);
  }
  for (path of ['/sign-in', '/sign-up', '/dashboard', '/search/other', '/profile-setup', '/support', '/spotlight/einreichen', '/spotlight/meine-beitraege', '/admin/spotlight', '/newsletter/confirm/other', '/melden/other']) {
    assert.equal(render(), 'connected', path);
  }
  path = '/'; native = true;
  assert.equal(render(), 'connected');
  native = false; bridge = true;
  assert.equal(render(), 'connected');
});

test('guest state cannot supply a token and connected components use the actual Clerk context', async () => {
  let calls = 0, auth;
  const session = load('./public-session.tsx', {
    '@clerk/nextjs': {
      useAuth() { calls++; return { userId: 'member' }; },
      useUser() { calls++; return { user: { id: 'member' } }; },
      useSession() { calls++; return { session: { id: 'session' } }; },
      useClerk() { calls++; return { loaded: true }; },
    },
  });
  function Read() {
    auth = session.useAuth();
    return [auth.userId, session.useUser().user?.id, session.useSession().session?.id, session.useClerk().loaded].join('|');
  }
  const child = React.createElement(Read);
  assert.equal(renderToStaticMarkup(child), '|||true');
  assert.equal(calls, 0);
  assert.equal(await auth.getToken(), null);
  assert.equal(renderToStaticMarkup(React.createElement(session.ConnectedSession, null, child)), 'member|member|session|true');
  assert.equal(calls, 4);
});

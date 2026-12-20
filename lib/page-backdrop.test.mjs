import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);

function load(file, mocks) {
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => Object.hasOwn(mocks, name) ? mocks[name] : require(name), mod, mod.exports);
  return mod.exports;
}

let filmjournal = false;
const NativeDecorativeBackdrop = load('../components/app/NativeDecorativeBackdrop.tsx', {
  '@/lib/use-native-simple-app': {useNativeFilmjournal: () => filmjournal},
}).default;
const { default: PageHeader, SiteBackdrop } = load('../components/PageHeader.tsx', {
  './PageHeader.module.css': { default: {hero:'header-hero', brandBackdrop:'brand-surface'} },
  'next/link': {default: 'a'},
  '@/components/app/NativeDecorativeBackdrop': {default: NativeDecorativeBackdrop},
});

test('shared headers never request background photographs, even with stale props', () => {
  for (const props of [{}, {image:'/photo-bg.jpg'}, {withBackdrop:false}]) {
    const html = renderToStaticMarkup(React.createElement(PageHeader, {
      badge:'CineGenius', title:'Schools', description:'Directory', ...props,
    }));
    assert.match(html, /<h1[^>]*>.*Schools/);
    assert.doesNotMatch(html, /<img|as="image"|photo-bg|unsplash/);
  }
});

test('the photo-free directory surface retains its positioning and decorative semantics', () => {
  const html = renderToStaticMarkup(React.createElement(SiteBackdrop, {className:'directory-page-backdrop fixed inset-0'}));
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /brand-surface directory-page-backdrop fixed inset-0/);
  assert.doesNotMatch(html, /<img|as="image"|url\(/);
});

test('standalone gallery pages keep their content photos without a stock image backdrop', () => {
  for (const name of ['bts', 'social-media']) {
    const source = readFileSync(new URL(`../app/${name}/page.tsx`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /images\.unsplash\.com/);
    assert.match(source, /<Image\s/);
  }
  assert.doesNotMatch(readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8'), /url\(['"]?\/hero-bg/);
});

test('only the validated Filmjournal gate hides the remaining photo-free directory surface', () => {
  try {
    filmjournal = true;
    assert.equal(renderToStaticMarkup(React.createElement(SiteBackdrop)), '');
    filmjournal = false;
    assert.match(renderToStaticMarkup(React.createElement(SiteBackdrop)), /brand-surface/);
  } finally {
    filmjournal = false;
  }
});

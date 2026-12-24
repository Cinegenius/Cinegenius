import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { createTranslator } from 'next-intl';
import ts from 'typescript';
import { LANGUAGE_OPTIONS, SUPPORTED_LOCALES } from './i18n/locales.ts';
import { mergeFormDraft } from './form-draft.ts';

const source = readFileSync(new URL('../components/organizations/NewsEditionEditor.tsx', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
}}).outputText;
const article = {title: 'Original <title>', summary: 'Short & sweet', description: 'Complete article'};

function fixture(locale = 'de', initial = {}) {
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'));
  const translate = namespace => createTranslator({locale, messages, namespace, onError(error) { throw error; }});
  let value = initial, selected = '', confirmed = false;
  const mocks = {
    'react/jsx-runtime': jsx,
    react: {useState: () => [selected, next => { selected = next; }], useRef: current => ({current})},
    'next-intl': {useTranslations: translate},
    '@/lib/i18n/locales': { LANGUAGE_OPTIONS },
    '@/lib/native-dialog': {confirmDialog: async () => confirmed},
  };
  const exports = {};
  new Function('require', 'exports', code)(name => {
    assert.ok(Object.hasOwn(mocks, name), name);
    return mocks[name];
  }, exports);
  const editor = () => exports.default({value, onChange: next => { value = next; }});
  function nodes(tag) {
    const results = [];
    function walk(node) {
      if (!React.isValidElement(node)) return;
      if (node.type === tag) results.push(node.props);
      React.Children.forEach(node.props.children, walk);
    }
    walk(editor());
    return results;
  }
  return {
    value: () => value, confirm: () => { confirmed = true; }, nodes,
    editor: () => renderToStaticMarkup(editor()),
    review: () => renderToStaticMarkup(exports.NewsEditionReview({value})),
  };
}

for (const locale of SUPPORTED_LOCALES) test(`${locale}: editor and moderator show all submitted editions as text`, () => {
  const f = fixture(locale, {original: 'de', variants: {en: article, ar: {...article, title: 'عنوان'}}});
  const html = f.editor(), review = f.review();
  assert.equal(f.nodes('details').length, 2);
  assert.equal((review.match(/<details/g) ?? []).length, 2);
  assert.match(html, /lang="ar" dir="auto"/);
  assert.match(review, /Original &lt;title&gt;/);
  assert.match(review, /عنوان/);
  assert.match(review, /Short &amp; sweet/);
  assert.match(review, /Complete article/);
  assert.doesNotMatch(review, /<(?:input|button|textarea|select)\b/);
  assert.doesNotMatch(html + review, /MISSING_MESSAGE|undefined/);
});

const change = (input, value) => input.onChange({target: {value}});
test('legacy news, distinct language choices, blank new edition and a complete manual edit', () => {
  const f = fixture();
  assert.equal(f.review(), '');
  assert.equal(f.nodes('select')[0].value, '');
  change(f.nodes('select')[0], 'de');
  change(f.nodes('select')[1], 'de');
  assert.equal(f.nodes('button').at(-1).disabled, true);
  change(f.nodes('select')[1], 'en');
  f.nodes('button').at(-1).onClick();
  assert.deepEqual(f.value(), {original: 'de', variants: {en: {title: '', summary: '', description: ''}}});
  assert.equal(f.nodes('option').filter(o => o.value === 'en').length, 0);
  assert.equal(f.nodes('option').filter(o => o.value === 'de').length, 1);
  change(f.nodes('input')[0], article.title);
  change(f.nodes('textarea')[0], article.summary);
  change(f.nodes('textarea')[1], article.description);
  assert.deepEqual(f.value(), {original: 'de', variants: {en: article}});
  change(f.nodes('select')[0], 'en');
  assert.equal(f.value().original, 'de');
});

test('removing a version requires confirmation and preserves the rest, clearing the last version sends {}', async () => {
  const f = fixture('en', {variants: {de: article, fr: article}});
  const remove = async () => { f.nodes('button')[0].onClick(); await Promise.resolve(); };
  await remove();
  assert.deepEqual(Object.keys(f.value().variants), ['de', 'fr']);
  f.confirm();
  await remove();
  assert.deepEqual(f.value(), {variants: {fr: article}});
  await remove();
  assert.deepEqual(f.value(), {});
});

test('private drafts recover incomplete editions and validate trimmed text before submission', () => {
  const defaults = {languageEditions: null};
  assert.deepEqual(mergeFormDraft(defaults, {}), defaults);
  const saved = {languageEditions: {original: 'en', variants: {fr: {...article, title: ' '}}}};
  const restored = mergeFormDraft(defaults, saved);
  assert.deepEqual(restored, saved);
  const f = fixture('fr', restored.languageEditions);
  const fields = [...f.nodes('input'), ...f.nodes('textarea')];
  assert.deepEqual(fields.map(field => [field.required, field.minLength, field.maxLength]), [[true, 2, 180], [true, 1, 500], [true, 1, 12000]]);
  for (const field of fields) {
    let error;
    field.ref({...field, setCustomValidity: text => { error = text; }});
    assert.equal(Boolean(error), field.value === ' ');
  }
});

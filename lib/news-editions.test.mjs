import assert from 'node:assert/strict';
import test from 'node:test';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {localizedNewsEntry, newsEditionLocale, parseNewsEditions} from './news-editions.ts';

const original = {entry_type:'news', title:'An evening of short films', summary:'Three films', description:'Meet the filmmakers.', slug:'short-films'};
const copy = {title:'Kurzfilmabend', summary:'Drei Filme', description:'Im Gespräch mit den Filmteams.'};

test('every website locale selects a complete edition on the same URL without exposing other copies', () => {
  for (const code of SUPPORTED_LOCALES) {
    const source = code === 'en' ? 'de' : 'en';
    const language_editions = {original:source, variants:{[code]:copy}};
    const entry = {...original, language_editions};
    assert.deepEqual(localizedNewsEntry(entry, code), {...original, ...copy});
    assert.equal(newsEditionLocale(language_editions, code), code);
    assert.deepEqual(localizedNewsEntry(entry, source), original);
    assert.deepEqual(localizedNewsEntry({...entry, entry_type:'training'}, code), {...original, entry_type:'training'});
    assert.equal(entry.language_editions.variants[code], copy);
  }
});

test('regional selection respects the original and the distinction between Portuguese editions', () => {
  const language_editions = {original:'nl-BE', variants:{nl:copy, 'pt-PT':copy}};
  for (const code of ['pt-BR', 'nl-BE', 'unsupported']) {
    assert.deepEqual(localizedNewsEntry({...original, language_editions}, code), original);
    assert.equal(newsEditionLocale(language_editions, code), 'nl-BE');
  }
  assert.equal(newsEditionLocale({...language_editions, original:'en'}, 'nl-BE'), 'nl');
  assert.deepEqual(localizedNewsEntry(original, 'hi'), original);
});

test('only complete text editions are accepted, with explicit removal and no silent truncation', () => {
  assert.deepEqual(parseNewsEditions({}), {});
  for (const value of [null, [], {other:{}}, {original:'xx'}, {variants:null}, {original:'de',variants:{de:copy}},
    {variants:{xx:copy}}, ...[{title:'x'}, {title:'x'.repeat(181)}, {title:'\u0000a'}, {summary:' '},
      {summary:'x'.repeat(501)}, {description:'x'.repeat(12001)}, {description:null}, {image:'private'}]
      .map(change => ({variants:{de:{...copy,...change}}}))]) {
    assert.equal(parseNewsEditions(value), null);
    assert.deepEqual(localizedNewsEntry({...original, language_editions:value}, 'de'), original);
  }
});

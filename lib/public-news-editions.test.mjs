import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { SUPPORTED_LOCALES } from './i18n/locales.ts';
import { newsEditionColumns, newsSearchFilter, newsTitleFilter, publicNewsCopy } from './public-news-editions.ts';

test('PostgREST projections read only the current language and its allowed fallback, with quoted search terms', async () => {
  const queries = [];
  const db = createClient('https://fixture.invalid', 'fixture-key', {
    auth: { persistSession: false },
    global: { fetch: async url => { queries.push(new URL(url)); return Response.json([]); } },
  });
  for (const locale of SUPPORTED_LOCALES) {
    const q = 'New, film "Festival" (50%)';
    const {error} = await db.from('organization_entries').select('id,title' + newsEditionColumns(locale, 'title')).or(newsTitleFilter(q, locale));
    assert.equal(error, null);
    const request = queries.at(-1).searchParams;
    const path = 'language_editions->variants->'+locale+'->>title';
    const expected = 'id,title,'+(locale==='nl-BE'?'edition_original:language_editions->>original,':'')+'edition_title:'+path+(locale==='nl-BE'?',base_title:language_editions->variants->nl->>title':'');
    assert.equal(request.get('select'), expected);
    assert.ok(request.get('or').includes(path+'.ilike.'+JSON.stringify('%New, film "Festival" (50\\%)%')));
  }
  assert.equal(queries.length, SUPPORTED_LOCALES.length);
});

test('an exact approved edition takes precedence over a fallback language, including an exact original', () => {
  const row = {entry_type:'news',title:'Original',summary:'Original summary',edition_title:'BE',edition_summary:'BE summary',base_title:'NL',base_summary:'NL summary'};
  assert.deepEqual(publicNewsCopy(row, 'nl-BE'),{entry_type:'news',title:'BE',summary:'BE summary'});
  assert.deepEqual(publicNewsCopy({...row,edition_title:null}, 'nl-BE'),{entry_type:'news',title:'NL',summary:'NL summary'});
  assert.deepEqual(publicNewsCopy({...row,edition_original:'nl-BE',edition_title:null}, 'nl-BE'),{entry_type:'news',title:'Original',summary:'Original summary'});
  assert.deepEqual(publicNewsCopy({...row,entry_type:'training'}, 'nl-BE'),{entry_type:'training',title:'Original',summary:'Original summary'});
});

test('full-text search applies the Belgian fallback guard to the entire Dutch edition', () => {
  const search = newsSearchFilter('Film, festival', 'nl-BE', 'article');
  const fields = ['title','summary','description'];
  const matching = prefix => fields.map(key => prefix + key + '.ilike."%Film, festival%"').join(',');
  assert.equal(search, [
    matching(''),
    matching('language_editions->variants->nl-BE->>'),
    'and(language_editions->>original.isdistinct.nl-BE,language_editions->variants->nl-BE->>title.is.null,or(' + matching('language_editions->variants->nl->>') + '))',
  ].join(','));
  assert.equal(newsSearchFilter('Film, festival','unsupported','article'), matching(''));
});

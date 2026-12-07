import test from 'node:test';
import assert from 'node:assert/strict';
import { companyDirectorySections, companyDirectoryMatchesCategory, companyDirectoryServiceIds } from './company-directory-sections.ts';

const company = (id, categories = [], services = []) => ({ id, categories, services });

test('multi-service companies appear once on overview, but in every matching category', () => {
  const rows = [company('both', ['kameraverleih', 'lichtverleih']), company('light', ['lichtverleih']), company('film', ['filmproduktion'])];
  const snapshot = structuredClone(rows);
  const sections = companyDirectorySections(rows);
  assert.deepEqual(sections.map(s => [s.id,s.rows.map(r=>r.id)]), [['kameraverleih',['both']],['lichtverleih',['light']],['filmproduktion',['film']]]);
  assert.deepEqual(rows.filter(r=>companyDirectoryMatchesCategory(r,'lichtverleih')).map(r=>r.id), ['both','light']);
  assert.deepEqual(rows.filter(r=>companyDirectoryMatchesCategory(r,'kameraverleih')).map(r=>r.id), ['both']);
  assert.deepEqual(rows,snapshot);
});
test('primary stored category survives changes in sort, geography and other companies', () => {
  const both=company('both',['lichtverleih','kameraverleih']);
  for(const rows of [[both],[company('camera',['kameraverleih']),both],[both,company('light',['lichtverleih'])]]) {
    assert.equal(companyDirectorySections(rows).find(s=>s.rows.some(r=>r.id==='both')).id,'lichtverleih');
  }
});
test('duplicate IDs do not repeat; different companies with the same name remain', () => {
  const a={...company('a',['kameraverleih']),name:'Rental'};
  const b={...company('b',['kameraverleih']),name:'Rental'};
  assert.deepEqual(companyDirectorySections([a,a,b]).flatMap(s=>s.rows).map(r=>r.id),['a','b']);
});
test('previews are bounded to six without excluding later companies from category results', () => {
  const rows=Array.from({length:30},(_,i)=>company(String(i),['kameraverleih','lichtverleih']));
  assert.equal(companyDirectorySections(rows)[0].rows.length,6);
  assert.equal(companyDirectorySections(rows).length,1);
  assert.equal(rows.filter(r=>companyDirectoryMatchesCategory(r,'lichtverleih')).length,30);
});
test('uncategorized and unknown legacy rows stay reachable through Other', () => {
  const rows=[company('empty'),company('old',['legacy-unknown']),company('free',[],['camera rental']),company('other',['sonstiges'])];
  assert.deepEqual(companyDirectorySections(rows).map(s=>s.id),['sonstiges']);
  assert.equal(rows.filter(r=>companyDirectoryMatchesCategory(r,'sonstiges')).length,4);
  assert.equal(rows.filter(r=>companyDirectoryMatchesCategory(r,'kameraverleih')).length,0);
});
test('exact legacy labels participate without guessing free-text services', () => {
  const legacy=company('legacy',[],['Kameraverleih','Lichtverleih','anything else']);
  assert.deepEqual(companyDirectoryServiceIds(legacy),['kameraverleih','lichtverleih']);
  assert.equal(companyDirectorySections([legacy])[0].id,'kameraverleih');
  assert.equal(companyDirectoryMatchesCategory(legacy,'lichtverleih'),true);
});
test('empty catalogs have no empty sections; input order inside each category is retained', () => {
  assert.deepEqual(companyDirectorySections([]),[]);
  const rows=[company('z',['filmproduktion']),company('a',['filmproduktion'])];
  assert.deepEqual(companyDirectorySections(rows).flatMap(s=>s.rows).map(r=>r.id),['z','a']);
});

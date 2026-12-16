import test from 'node:test';
import assert from 'node:assert/strict';
import {companyCardDescription} from './company-card-description.ts';
import {companyCategoryMatchesQuery} from './companyCategories.ts';
import {companyDirectorySections, companyDirectoryMatchesCategory} from './company-directory-sections.ts';

test('card preview preserves existing text without adding claims or placeholders', () => {
  assert.equal(companyCardDescription(null), '');
  assert.equal(companyCardDescription('  '), '');
  assert.equal(companyCardDescription('Concept art\n  pour le cinéma.'), 'Concept art pour le cinéma.');
  assert.equal(companyCardDescription('**Concept Art** · [Portfolio](https://example.invalid) <b>Illustration</b>'), 'Concept Art · Portfolio Illustration');
});
test('long descriptions and emoji remain bounded and do not damage the original', () => {
  const original = '🎬 Art & design for production. '.repeat(80);
  const preview = companyCardDescription(original);
  assert.ok(Array.from(preview).length <= 180);
  assert.ok(preview.endsWith('…'));
  assert.ok(!preview.includes('\ufffd'));
  assert.equal(original.length, ('🎬 Art & design for production. '.length * 80));
  assert.equal(Array.from(companyCardDescription('画'.repeat(500))).length, 180);
});
test('concept specialisms stay explicit: searchable aliases do not classify unrelated companies', () => {
  for (const [id, terms] of Object.entries({
    'concept-art':['CONCEPT ART','conceptart','Konzeptkunst','arte conceptual','préproduction'],
    'concept-design':['Concept Design','Konzeptdesign','diseño conceptual'],
    'concept-illustration':['concept illustration','illustration','ilustración'],
  })) for (const term of terms) assert.equal(companyCategoryMatchesQuery(id,term),true,term);
  const both={id:'concept',categories:['concept-art','concept-design','concept-illustration'],services:[]};
  const other={id:'other',categories:['onlinemedien'],services:['concept art']};
  assert.equal(companyDirectorySections([both]).length,1);
  for (const id of both.categories) {
    assert.equal(companyDirectoryMatchesCategory(both,id),true);
    assert.equal(companyDirectoryMatchesCategory(other,id),false);
  }
});

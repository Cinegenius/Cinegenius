import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogAssistTargets, eligibleCatalogLabel} from './company-catalog-assist-policy.ts';
import {catalogCategoryIds, CATALOG_COLUMNS} from './company-catalog.ts';

test('only short labels, excluding obvious contact data, identifiers, control characters and formulas',()=>{
  for(const label of ['Libellé', 'Désignation du produit', 'Caméras & objectifs', 'Objektive 35 mm', '照明器材', 'معدات التصوير', 'Vente > Torches LED']){
    assert.ok(eligibleCatalogLabel(label),label);
  }
  for(const label of ['',' ',null,{},'a'.repeat(81),' Contact','id-94376129','Phone 00 49 555','www.example.org',
    'contact@example.org','https://example.com','ABC\u202edef','libellé\ntexte','ABC;DEF','token','secret key','=NOW()','+123','123.00']){
    assert.equal(eligibleCatalogLabel(label),false);
  }
});

test('suggestion destinations use only existing catalog columns and non-service group IDs',()=>{
  const headers=catalogAssistTargets('header').map(t=>t.id);
  const groups=catalogAssistTargets('category').map(t=>t.id);
  assert.deepEqual(headers,CATALOG_COLUMNS);
  assert.equal(new Set(groups).size,groups.length);
  assert.deepEqual(new Set(groups),catalogCategoryIds);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEPARTMENTS, groupValues, isProductionVehicle, marketplaceCategory, marketplaceOptionSections,
  marketplaceMatches, marketplaceSearchCategories } from './marketplaceCategories.ts';
import { marketplaceSubsections } from './marketplace-browse.ts';
import { catalogCategoryIds, parseCatalogCsv, resolveCatalogCategory } from './company-catalog.ts';
import { isServiceCsv, parseServiceCsv } from './company-service-import.ts';
import { inspectCatalogMapping, applyCatalogMapping } from './company-catalog-mapping.ts';
import { fundusKind } from './fundus.ts';
import { translatorFor } from './i18n-test-fixture.mjs';
import { SUPPORTED_LOCALES } from './i18n/locales.ts';

for (const department of DEPARTMENTS) test(department.id + ': one selectable path per item across editors and filters', () => {
  const ids = department.groups.map(g => g.id);
  const options = marketplaceOptionSections(department).flatMap(section => section.groups.map(group => group.id));
  assert.deepEqual(options.sort(), ids.sort());
  assert.ok(department.groups.some(g => g.family));
  for (const group of department.groups) {
    if (group.family) assert.ok(ids.includes(group.family));
    assert.equal(catalogCategoryIds.has(group.id), department.id !== 'dienstleistungen');
    assert.equal(fundusKind(group.id), ['dienstleistungen','fahrzeuge'].includes(department.id) ? null
      : department.id === 'kostuem' ? 'costume' : department.id === 'requisiten' ? 'props' : 'equipment');
    for (const value of groupValues(group)) {
      assert.ok(marketplaceMatches(value, department.id, group.id), value);
    }
  }
});

for (const locale of SUPPORTED_LOCALES) test(locale + ': localized headings and item names have valid distinct IDs', () => {
  const t = translatorFor(locale, 'MarketplaceCatalog');
  for (const dept of DEPARTMENTS) {
    const labels = dept.groups.map(group => t('subcategories.' + group.id).trim());
    assert.ok(labels.every(Boolean));
    assert.equal(new Set(labels).size, labels.length, dept.id);
    for (const group of dept.groups) {
      if (!catalogCategoryIds.has(group.id)) continue;
      const label = t('subcategories.' + group.id);
      const mapped = resolveCatalogCategory(label, 'Example');
      assert.ok(mapped === null || mapped === group.id, label + ' mapped to ' + mapped);
    }
  }
  for (const id of ['requisiten-sofas','requisiten-stuehle','fahrzeuge-oldtimer','fahrzeuge-motorraeder']) {
    assert.ok(marketplaceSearchCategories(t('subcategories.' + id), t).includes(id), id);
  }
});

test('specific old labels group with new offers, broad and unknown labels are retained once', () => {
  const rows = ['sofa','tisch','requisiten-sofas','requisiten-moebel','stuhl','old-prop'].map(category => ({category}));
  const sections = marketplaceSubsections(rows,'requisiten');
  assert.deepEqual(sections.map(s => s.id), ['requisiten-stuehle','requisiten-sofas','requisiten-tische','requisiten-moebel','__other']);
  assert.deepEqual(sections[1].rows, [rows[0],rows[2]]);
  assert.equal(new Set(sections.flatMap(s => s.rows)).size,rows.length);
  assert.equal(marketplaceCategory('oldtimer','prop'),null);
  assert.equal(isProductionVehicle('fahrzeuge-oldtimer'),false);
  assert.equal(isProductionVehicle('fahrzeuge-pkw'),false);
  assert.equal(isProductionVehicle('fahrzeuge-garderobe'),true);
  assert.equal(isProductionVehicle('Produktionsfahrzeug'),true);
});

test('broad keywords cover children without treating siblings as synonyms', () => {
  const matches = (word,id) => marketplaceSearchCategories(word).includes(id);
  for(const id of ['requisiten-sofas','requisiten-stuehle','requisiten-schraenke'])assert.ok(matches('Möbel',id));
  assert.ok(!matches('Möbel','requisiten-telefone'));
  assert.ok(matches('Tisch','requisiten-tische') && !matches('Tisch','sfx-wetter'));
  assert.ok(matches('Auto','fahrzeuge-oldtimer') && !matches('Auto','fahrzeuge-motorraeder'));
  assert.ok(matches('Feuerwehr','fahrzeuge-feuerwehr') && !matches('Feuerwehr','fahrzeuge-polizei'));
  assert.ok(matches('Sessel','requisiten-sessel') && !matches('Sessel','requisiten-sofas'));
  assert.ok(matches('Filter','kamera-filter') && !matches('Filter','kamera-matteboxen'));
});

for (const delimiter of [';',',','\t']) test('CSV round trip of every equipment category with ' + JSON.stringify(delimiter), () => {
  const columns = ['reference','name','category','mode','currency','rent_price','description'];
  const ids = [...catalogCategoryIds];
  const input = '\uFEFF'+[columns.join(delimiter), ...ids.map((id,index) =>
    ['000'+index,'"Object, ""A"""',id,'rent','EUR','"12,50"','"Two lines;\r\nsecond line"'].join(delimiter))].join('\r\n');
  assert.equal(isServiceCsv(input),false);
  const result=parseCatalogCsv(input);
  assert.deepEqual(result.issues,[]);
  assert.deepEqual(result.rows.map(row => row.category),ids);
  assert.ok(result.rows.every(row => row.price_day===12.5 && row.name==='Object, "A"' && row.description==='Two lines;\r\nsecond line'));
});

test('CSV export breadcrumbs distinguish articles, accessories and explicit sale decisions', () => {
  for (const [source,name,category] of [
    ['Accessoire de scène - Property > Chaises','A','requisiten-stuehle'],
    ['Möbel > Tische','B','requisiten-tische'],
    ['Cars > Classic cars','C','fahrzeuge-oldtimer'],
    ['Drones > Filtres 4x4 et 4x6','ND','kamera-filter'],
    ['Drones','Batterie DJI','strom-akkus'],
    ['Drones > Batterie Sony','Batterie Sony','strom-akkus'],
    ['Cars','Car mounting system','grip-fahrzeugrigs'],
    ['Vente > fahrzeuge-pkw','Car mounting system','fahrzeuge-pkw'],
    ['Chaises, Vestes','Mixed',null], ['Cars, Sofas','Mixed',null],
    ['Drones > Unmapped accessory','Unknown',null],
  ]) assert.equal(resolveCatalogCategory(source,name),category,source);
  const csv='UGS;Titre du produit;Catégories\r\n001;A;Vente > Chaises, Vestes\r\n002;B;Drones > Filtres 4x4 et 4x6';
  assert.deepEqual(inspectCatalogMapping(csv).categories,['Vente > Chaises, Vestes']);
  const reviewed=applyCatalogMapping(csv,'category',[{index:0,target:'requisiten-stuehle'}]);
  const result=parseCatalogCsv(reviewed,undefined,{mode:'rent',currency:'EUR'});
  assert.deepEqual(result.issues,[]);
  assert.deepEqual(result.rows.map(row => [row.catalog_reference,row.category,row.catalog_mode]),
    [['001','requisiten-stuehle','sale'],['002','kamera-filter','rent']]);
});

test('studio projects remain separate from equipment even after adding service categories to the marketplace', () => {
  const csv='reference;name;category;currency;project_price\n' +
    ['Animation Production','Creative Development','Post-Production','Collaborations']
      .map((category,i) => [i,'Studio',category,'ZAR',i===3?'':'3500,25'].join(';')).join('\n');
  assert.ok(isServiceCsv(csv));
  const service = parseServiceCsv(csv);
  assert.deepEqual(service.issues,[]);
  assert.deepEqual(service.rows.map(row=>row.amount),[3500.25,3500.25,3500.25,null]);
  assert.equal(parseCatalogCsv(csv).rows.length,0);
  assert.equal(parseServiceCsv(csv+'\n0;Other;Animation Production;ZAR;10').rows.length,0);
});

test('CSV headings containing commas stay broad and invalid offer modes require review', () => {
  assert.equal(resolveCatalogCategory('Vente > Schuhe, Hüte und Accessoires','A'), 'kostuem-accessoires');
  assert.equal(resolveCatalogCategory('Clamps, pipes and rigging hardware','B'), 'grip-hardware');
  const invalid = parseCatalogCsv('reference,name,category,mode,currency\n01,A,kamera-filter,constructor,EUR');
  assert.equal(invalid.rows.length,0);
  assert.ok(invalid.issues.some(issue => issue.field === 'mode' && issue.code === 'invalid'));
});

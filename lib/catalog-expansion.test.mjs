import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPANY_CATEGORIES, companyCategoryMatchesQuery } from './companyCategories.ts';
import { COMPANY_DIRECTION_GROUPS, ADDITIONAL_COMPANY_DIRECTIONS } from './company-directions.ts';
import { canonicalCompanyServiceIds } from './company-service-filter.ts';
import { DEPARTMENTS, marketplaceCategory, marketplaceSearchCategories } from './marketplaceCategories.ts';
import { marketplaceCategoryOptions, searchMarketplaceCategoryOptions } from './marketplace-category-search.ts';
import { isMarketplaceService, marketplaceDraft, serializeMarketplaceDraft, validateMarketplaceOffer } from './marketplace-offer.ts';
import { LOCATION_CATEGORIES } from './location-categories.ts';
import { locationCategoryLabel } from './location-category-labels.ts';
import { locationRooms, locationRoomLabel } from './location-rooms.ts';
import { readSearchBrowseFilters, matchesBrowseFilters } from './browse-filters.ts';
import { QUICK_START_CATEGORIES } from './quick-start-flow.ts';
import { taxonomyLabel, getDepartmentRoleLabel, departments, getDepartmentRoleSearchTerms, resolveDepartmentRole } from './departments.ts';
import { readPrimaryOccupation, occupationId } from './primary-occupation.ts';
import { translatorFor } from './i18n-test-fixture.mjs';
import { SUPPORTED_LOCALES } from './i18n/locales.ts';

test('all company categories remain selectable exactly once; headings never become stored IDs', () => {
  const ids = COMPANY_CATEGORIES.map(c => c.id), grouped = COMPANY_DIRECTION_GROUPS.flatMap(g => g.categories);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(grouped).size, grouped.length);
  assert.deepEqual([...grouped].sort(), [...ids].sort());
  assert.equal(ids.length, 140);
  for (const group of COMPANY_DIRECTION_GROUPS) assert.ok(!ids.includes(group.id));
  const preserved = ['requisite', 'kostumfundus', 'postproduktion', 'lichtverleih', 'sonstiges'];
  const selected = [...preserved, ...ADDITIONAL_COMPANY_DIRECTIONS.map(([id]) => id)];
  assert.deepEqual(canonicalCompanyServiceIds({categories:selected}), selected.sort());
  assert.deepEqual(canonicalCompanyServiceIds({services:['prop rental', 'fixer', 'cascades']}), []);
});

for (const locale of SUPPORTED_LOCALES) test(`${locale}: new categories work in creation, display, search and exact filters`, () => {
  const t = translatorFor(locale), menu = translatorFor(locale, 'menu'), market = translatorFor(locale, 'MarketplaceCatalog');
  for (const [id, label] of ADDITIONAL_COMPANY_DIRECTIONS) {
    const display = taxonomyLabel(label, t);
    assert.equal(display, t(`CompanyDirections.categories.${id}`));
    assert.ok(companyCategoryMatchesQuery(id, display, display));
    assert.ok(QUICK_START_CATEGORIES.company.some(item => item.value === id));
    const filter = readSearchBrowseFilters({version:1, companyCategories:[id]});
    assert.ok(filter); assert.ok(matchesBrowseFilters('companies', {categories:[id]}, filter));
    assert.ok(!matchesBrowseFilters('companies', {categories:['sonstiges']}, filter));
  }
  const options = marketplaceCategoryOptions(market, locale);
  for (const group of DEPARTMENTS.find(d => d.id === 'stunts').groups) {
    assert.ok(options.some(item => item.value === group.id));
    assert.ok(searchMarketplaceCategoryOptions(market(`subcategories.${group.id}`), market, locale).some(item => item.value === group.id));
    assert.equal(marketplaceCategory(group.id, 'vehicle'), null);
    assert.equal(marketplaceCategory(group.id, 'prop').department, 'stunts');
    const filter = readSearchBrowseFilters({version:1, marketplace:[group.id]});
    assert.ok(matchesBrowseFilters('marketplace', {type:'prop',category:group.id}, filter));
    assert.ok(!matchesBrowseFilters('marketplace', {type:'prop',category:'licht-quellen'}, filter));
  }
  for (const item of LOCATION_CATEGORIES) {
    assert.equal(locationCategoryLabel(item.value, menu), menu(item.messageKey));
    assert.equal(taxonomyLabel(QUICK_START_CATEGORIES.location.find(c => c.value === item.value).label,t), menu(item.messageKey));
    const filter = readSearchBrowseFilters({version:1, locationTypes:[item.value]});
    assert.ok(matchesBrowseFilters('locations', {category:item.value}, filter));
    assert.ok(locationRooms(item.value).length);
    for (const [id] of locationRooms(item.value)) assert.ok(locationRoomLabel(id,item.value,t));
  }
});

test('equipment and service drafts remain different and retain existing price/specification values', () => {
  for (const category of ['stunts-matten','stunts-rigging','dienstleistungen-stunts','dienstleistungen-sfx','dienstleistungen-locations','dienstleistungen-transport','dienstleistungen-barrierefreiheit']) {
    const draft = marketplaceDraft(category, 120, {});
    draft.values.currency = 'MXN';
    const serialized = serializeMarketplaceDraft(draft);
    assert.equal(validateMarketplaceOffer(category,'prop',serialized,true), null,category);
    assert.equal(isMarketplaceService(category),category.startsWith('dienstleistungen-'));
  }
  assert.deepEqual(marketplaceCategory('stunt-car'),{department:'fahrzeuge',subcategory:'fahrzeuge-stunt'});
  assert.deepEqual(marketplaceCategory('stunt-kostuem'),{department:'kostuem',subcategory:'kostuem-kleidung'});
  for (const query of ['crashmat', 'airbag', 'dublês', 'cascades', 'dobles']) assert.ok(marketplaceSearchCategories(query).length,query);
});

test('regional company terms find existing IDs without altering saved custom text', () => {
  for (const [id,terms] of Object.entries({requisite:['Requisitenverleih','Fundus','utilería','utileria','locação de objetos','accessoires'], kostumfundus:['renta de vestuario','acervo de figurinos'], 'stunt-service':['dobles de acción','dublês','cascades']})) for(const term of terms) assert.ok(companyCategoryMatchesQuery(id,term),term);
  assert.equal(locationCategoryLabel('Privater Drehort X', translatorFor('fr','menu')),'Privater Drehort X');
  assert.equal(readSearchBrowseFilters({version:1,locationTypes:['Filmstudio']}).locationTypes[0],'Studio');
});

test('rigging schools, services and rental remain separate selectable company specialisms', () => {
  for (const query of ['rigging', 'Riggingschule', 'rigging schule', 'rigging training', 'formación rigging']) {
    assert.ok(companyCategoryMatchesQuery('rigging-schulung', query), query);
  }
  assert.equal(companyCategoryMatchesQuery('grip-verleih', 'Riggingschule'), false);
  assert.equal(companyCategoryMatchesQuery('rigging-service', 'rigging training'), false);
  assert.deepEqual(canonicalCompanyServiceIds({categories:['rigging-schulung','rigging-service']}), ['rigging-schulung','rigging-service']);
  assert.deepEqual(canonicalCompanyServiceIds({categories:['grip-verleih','sonstiges']}), ['grip-verleih','sonstiges']);
  assert.deepEqual(canonicalCompanyServiceIds({services:['Grip & Rigging']}), ['grip-verleih']);
  const filter = readSearchBrowseFilters({version:1,companyCategories:['rigging-schulung']});
  assert.ok(matchesBrowseFilters('companies',{categories:['rigging-schulung']},filter));
  assert.equal(matchesBrowseFilters('companies',{categories:['grip-verleih']},filter),false);
});

test('Setkostüm uses the requested German display for every form, preserving all three old IDs', () => {
  const taxonomy = translatorFor('de', 'Taxonomy');
  for (const canonical of ['Set Costumer / Garderobier','Setkostüm (Garderobier*e)','Garderobier/in']) {
    const reference = {departmentId:'kostuem',roleId:occupationId('kostuem',canonical)};
    assert.equal(readPrimaryOccupation(reference).roleId,reference.roleId);
    for (const form of ['standard','masculine','feminine','neutral']) assert.equal(getDepartmentRoleLabel('kostuem',canonical,'de',undefined,taxonomy,form),'Setkostüm');
  }
});

test('new regional costume terms have one explicit catalogue target, without introducing new occupations', () => {
  const aliases = {
    'Set Costumer / Garderobier': ['Camareiro','Camareira','Guarda-roupeiro','Guarda-roupeira','Encargado de vestuario en set','Encargada de vestuario en set'],
    'Setkostüm (Garderobier*e)': ['Habilleur plateau','Habilleuse plateau'],
    'Garderobier/in': ['Garderober','Garderoberin'],
  };
  for(const [role, terms] of Object.entries(aliases)) for(const term of terms) {
    const matches=departments.flatMap(department=>department.roles.filter(candidate=>getDepartmentRoleSearchTerms(department,candidate).includes(term)).map(candidate=>({department:department.id,role:candidate})));
    assert.deepEqual(matches,[{department:'kostuem',role}],term);
    assert.equal(resolveDepartmentRole('kostuem',term),role);
  }
});

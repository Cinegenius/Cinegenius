import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTranslator} from 'next-intl';
import {COMPANY_CATEGORIES,companyCategoryMatchesQuery} from './companyCategories.ts';
import {COMPANY_DIRECTION_GROUPS} from './company-directions.ts';
import {COMPANY_SPECIALISMS} from './company-specialisms.ts';
import {taxonomyLabel} from './departments.ts';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {normalizeQuickStartDraft,START_QUICK_START_DRAFT,createQuickStartIntentData} from './quick-start-flow.ts';

test('all selectable company specialisms have one group and no duplicate stored IDs',()=>{
 const ids=COMPANY_CATEGORIES.map(c=>c.id),grouped=COMPANY_DIRECTION_GROUPS.flatMap(g=>g.categories);
 assert.equal(ids.length,new Set(ids).size);
 assert.equal(grouped.length,new Set(grouped).size);
 assert.deepEqual([...grouped].sort(),[...ids].sort());
 for(const id of ['spielfilmproduktion','dokumentarfilmproduktion','tv-produktion','komparsenagentur','modelagentur','kameraagentur','kostuemherstellung','set-kommunikation','kinderbetreuung-set','filmversicherung'])assert.ok(ids.includes(id),id);
});

test('firms can persist combinations across new production, agency and service groups',()=>{
 const categories=['dokumentarfilmproduktion','tv-produktion','kameraagentur','set-kommunikation','filmversicherung'];
 const normalized=normalizeQuickStartDraft({...structuredClone(START_QUICK_START_DRAFT),intents:['company'],sections:{company:{...createQuickStartIntentData(),categoryIds:[...categories,categories[0],'not-a-category']}}});
 assert.deepEqual(normalized.sections.company.categoryIds,categories);
});

for(const [query,id] of [['Modelagentru','modelagentur'],['Dokumetarfilm','dokumentarfilmproduktion'],['Kostuemherstellung','kostuemherstellung'],['Schauspiel Agentur','schauspielagentur'],['walkie-talkies','set-kommunikation'],['production music','musikverlag'],['Unterwasser','unterwasseraufnahmen'],['Talent Agency','talent-agentur']])test(`company discovery: ${query}`,()=>assert.equal(companyCategoryMatchesQuery(id,query),true));
test('unrelated search never becomes a category match',()=>{
 for(const query of ['qzxv987unknown','unrelated meadow theorem'])assert.equal(COMPANY_CATEGORIES.some(c=>companyCategoryMatchesQuery(c.id,query)),false);
 assert.equal(companyCategoryMatchesQuery('filmversicherung','modelagentur'),false);
});
for(const locale of SUPPORTED_LOCALES)test(`${locale}: every new label resolves through real shared taxonomy and is searchable`,()=>{
 const messages=JSON.parse(readFileSync(new URL(`../messages/${locale}.json`,import.meta.url)));
 const t=createTranslator({locale,messages,onError:e=>{throw e}});
 for(const category of COMPANY_SPECIALISMS){
  const expected=messages.CompanyDirections.categories[category.id];
  assert.ok(expected,category.id);
  assert.equal(taxonomyLabel(category.label,t),expected,category.id);
  assert.equal(companyCategoryMatchesQuery(category.id,expected,expected),true);
 }
});

test('grading remains a single selectable post-production category across setup and editing',()=>{
 const id='color-grading';
 assert.deepEqual(COMPANY_DIRECTION_GROUPS.filter(group=>group.categories.includes(id)).map(group=>group.id),['post']);
 assert.deepEqual(COMPANY_CATEGORIES.filter(category=>category.id===id).map(category=>category.label),['Color Grading & Finishing']);
 const draft=normalizeQuickStartDraft({...structuredClone(START_QUICK_START_DRAFT),intents:['company'],
   sections:{company:{...createQuickStartIntentData(),categoryIds:[id,'postproduktion',id]}}});
 assert.deepEqual(draft.sections.company.categoryIds,[id,'postproduktion']);
 for(const query of ['Color Grading','Colour Grading','Colourist','Colorist','Farbkorrektur','Digital Intermediate',
   'DI Studio','D.I.','DI','Finishing','Color correction','Colour correction','Colour grading & finishing']){
   assert.ok(companyCategoryMatchesQuery(id,query),query);
 }
 assert.deepEqual(COMPANY_CATEGORIES.filter(c=>companyCategoryMatchesQuery(c.id,'DI')).map(c=>c.id),[id]);
 assert.equal(companyCategoryMatchesQuery('tonstudio','DI Studio'),false);
 assert.equal(companyCategoryMatchesQuery(id,'equipment rental'),false);
});

for(const locale of SUPPORTED_LOCALES)test(`${locale}: old and current grading labels resolve to the same translated category`,()=>{
 const messages=JSON.parse(readFileSync(new URL(`../messages/${locale}.json`,import.meta.url)));
 const t=createTranslator({locale,messages,onError:e=>{throw e}});
 const expected=messages.CompanyDirections.categories['color-grading'];
 assert.ok(expected);
 for(const label of ['Color Grading','Color Grading & Finishing'])assert.equal(taxonomyLabel(label,t),expected);
 assert.ok(companyCategoryMatchesQuery('color-grading',expected,expected));
});

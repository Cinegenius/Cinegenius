import * as cardDescription from './company-card-description.ts';
import * as locationItems from './directory-location-items.ts';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import ts from 'typescript';import React from 'react';
import {canonicalCompanyServiceIds,companyMatchesService} from './company-service-filter.ts';
import * as catalogue from './companyCategories.ts';import * as animal from './animal-taxonomy.ts';import * as safety from './safety-medical-taxonomy.ts';import * as catering from './catering-taxonomy.ts';import * as departments from './departments.ts';import * as places from './places/core.ts';import * as geography from './browse-geography.ts';import * as radius from './browse-radius.ts';import {translatorFor} from './i18n-test-fixture.mjs';
import * as companySections from './company-directory-sections.ts';
const require=createRequire(import.meta.url);
test('company service filtering accepts only stable IDs/exact catalogue labels and preserves unknown free text for separate search',()=>{
 assert.deepEqual(canonicalCompanyServiceIds({categories:['kameraverleih'],services:['lichtverleih','Lichtverleih','Unknown bespoke service','constructor','__proto__']}),['kameraverleih','lichtverleih']);
 assert.equal(companyMatchesService({categories:[],services:['Lichtverleih']},'lichtverleih'),true);
 assert.equal(companyMatchesService({categories:[],services:['Lighting but not a saved category']},'lichtverleih'),false);
 assert.equal(companyMatchesService({categories:['legacy-custom'],services:[]},'legacy-custom'),true);
 assert.equal(companyMatchesService({categories:[],services:['Sanitätsdienst & Brandwache']},'sanitaetsdienst-brandschutz'),true);
 assert.equal(companyMatchesService({categories:[],services:['Medical Team']},'sanitaetsdienst-brandschutz'),false,'A search alias never classifies an unselected service');
});
const row=(id,extra={})=>({id,slug:id,name:id,city:'',description:'',categories:[],services:[],verified:false,created_at:'2026-01-01T00:00:00Z',lat:null,lng:null,...extra});
function companyBrowser(rows) {
 const state={};
 const Mobile=()=>null,Empty=()=>null;
 const url=new URL('https://example.invalid/companies?source=test#results');
 const navigation={usePathname:()=>url.pathname,useSearchParams:()=>url.searchParams,
   useRouter:()=>({replace(href,options){assert.deepEqual(options,{scroll:false});url.href=new URL(href,url).href}})};

 const hooks={...React,useEffect(){},useCallback:fn=>fn,useMemo:fn=>fn(),useOptimistic:value=>[value,()=>{}],useRef:value=>({current:value})};
 const mocks={'@/lib/company-card-description':cardDescription,'@/lib/directory-location-items':locationItems,'@/lib/company-directory-sections':companySections,'@/components/DirectoryCategorySections':{default:Empty},'@/lib/use-discovery-place-labels':{useDiscoveryPlaceLabels:()=> (_kind,_id,fallback)=>fallback},react:hooks,'next-intl':{useLocale:()=> 'de',useTranslations:namespace=>translatorFor('de',namespace)},'lucide-react':require('lucide-react'),'next/link':{default:Empty},'@/components/app/NativeBrowsePlaceFilters':{default:Empty},'@/lib/browse-radius':radius,'@/lib/use-native-browse-radius':{useNativeBrowseRadius:()=>[null,()=>{}]},'@/lib/company-service-filter':{companyMatchesService,canonicalCompanyServiceIds},'@/components/BrowseGeography':{default:Empty},'@/lib/browse-geography':geography,'@/lib/use-browse-geography':{useBrowseGeography:()=>({preferred:null,key:'fixture',setEnabled(){}})},'@/components/DirectoryMap':{default:Empty},'@/components/DirectoryResults':{default:Empty},'@/components/DirectoryViewControls':{default:Empty},'@/components/FloatingMapToggle':{default:Empty},'@/components/PlaceFilters':{default:Empty},'@/components/CityPlaceFilter':{default:Empty},'@/lib/use-directory-map':{useDirectoryMap:(_scope,_key,rows)=>({rows,bounds:null,setBounds(){}})},'@/lib/animal-taxonomy':animal,'@/lib/places/core':places,'@/lib/use-view-state':{useViewState:(key,initial)=>{if(!Object.hasOwn(state,key))state[key]=typeof initial==='function'?initial():initial;return[state[key],value=>{state[key]=typeof value==='function'?value(state[key]):value}] }},'@/components/CompanyLogo':{default:Empty},'@/components/MobileBrowseControls':{default:Mobile},'@/lib/catering-taxonomy':catering,'@/lib/companyCategories':catalogue,'@/lib/departments':departments,'@/lib/safety-medical-taxonomy':safety};
 Object.assign(mocks,{
   'next/navigation':navigation,
   '@/components/companies/CompanyCategoryIcon':{CompanyCategoryIcon:Empty},
   '@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>false},
   '@/lib/use-native-simple-app':{useNativeFilmjournal:()=>false},
   '@/components/app/NativeDirectorySelection':{default:Empty,useNativeDirectorySelection:()=>({})},
 });
 const source=ts.transpileModule(readFileSync(new URL('../app/companies/CompaniesContent.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,m={exports:{}};
 new Function('require','module','exports','window',source)(id=>{if(id==='react/jsx-runtime')return require(id);assert.ok(Object.hasOwn(mocks,id),id);const v=mocks[id];return v&&typeof v==='object'&&'default'in v?{__esModule:true,...v}:v},m,m.exports,{location:url});
 const walk=node=>!node||typeof node!=='object'?[]:Array.isArray(node)?node.flatMap(walk):[node,...walk(node.props?.children)];let tree;const render=()=>{tree=m.exports.default({initialCompanies:rows});return walk(tree).find(node=>node.type===Mobile).props};const ids=()=>walk(tree).filter(node=>node.type?.name==='CompanyCard').map(node=>node.props.company.id);
 return {render,ids,url};
}

test('actual CompaniesContent offers and filters a service-only company, retains free-text search, and resets without fake service inference',()=>{
 const rows=[row('only-service-id',{services:['lichtverleih']}),row('only-service-label',{services:['Lichtverleih']}),row('category',{categories:['lichtverleih']}),row('bespoke',{services:['Bespoke service']}),row('camera',{categories:['kameraverleih']})];
 const {render,ids,url}=companyBrowser(rows);
 let controls=render();assert.ok(controls.categories.some(option=>option.value==='lichtverleih'));controls.onCategoryChange('lichtverleih');controls=render();assert.equal(controls.resultCount,3);assert.deepEqual(ids(),['only-service-id','only-service-label','category']);
 controls.onCategoryValuesChange(['lichtverleih','kameraverleih']);controls=render();
 assert.deepEqual(controls.categoryValues,['lichtverleih','kameraverleih']);
 assert.equal(url.searchParams.get('category'),'lichtverleih,kameraverleih');
 assert.deepEqual(ids(),['only-service-id','only-service-label','category','camera']);
 controls.chips.find(chip=>chip.id==='category:lichtverleih').onRemove();controls=render();
 assert.deepEqual(ids(),['camera']);
 assert.equal(url.searchParams.get('category'),'kameraverleih');
 controls.onCategoryChange('');controls.onQueryChange('Bespoke');controls=render();assert.equal(controls.resultCount,1);assert.deepEqual(ids(),['bespoke']);
 controls.onReset();controls=render();assert.equal(controls.resultCount,5);assert.equal(controls.categoryValue,'');assert.equal(controls.query,'');
 rows.push(row('grade',{categories:['postproduktion','color-grading']}),row('legacy',{services:['Color Grading']}),
   row('custom',{name:'Nature Studio',services:['Bespoke presets']}),row('alias',{services:['Colourist']}));
 url.searchParams.set('category','color-grading');
 controls=render();
 assert.equal(controls.categoryValue,'color-grading');
 assert.equal(controls.categories.find(o=>o.value==='color-grading').label,'Color Grading & Finishing');
 assert.deepEqual(ids(),['grade','legacy']);
 controls.onCategoryChange('kameraverleih');controls=render();
 assert.equal(url.searchParams.get('category'),'kameraverleih');
 assert.deepEqual(ids(),['camera']);
 controls.onReset();controls=render();
 assert.equal(url.pathname+url.search+url.hash,'/companies?source=test#results');
 for(const query of ['DI','D.I.','Finishing','Digital Intermediate']){
   controls.onQueryChange(query);controls=render();assert.deepEqual(ids(),['grade','legacy'],query);
 }
 controls.onQueryChange('Colourist');controls=render();assert.deepEqual(ids(),['grade','legacy','alias']);
 controls.onReset();url.searchParams.set('category','__proto__');controls=render();
 assert.equal(controls.categoryValue,'');
 assert.equal(controls.resultCount,rows.length);
 controls.onReset();assert.equal(url.searchParams.has('category'),false);
});

test('company options respect country, branches, search and verification before paging, while keeping active choices removable', () => {
  const rows = [
    ...Array.from({length: 26}, (_, i) => row('camera-' + i, {categories: ['kameraverleih'], place_country_code: 'DE'})),
    row('light', {services: ['Lichtverleih'], verified: true, place_country_code: 'AT', additional_locations: [{place_country_code: 'DE'}]}),
    row('light-only', {categories: ['lichtverleih'], place_country_code: 'CH'}),
    row('audio', {categories: ['tonverleih'], verified: true, place_country_code: 'AT'}),
    row('unknown', {services: ['Bespoke'], place_country_code: 'FR'}),
  ];
  const {render} = companyBrowser(rows);
  const categories = controls => controls.categories.map(option => option.value).sort();
  const countries = controls => controls.primaryFilters(null).props.availableCountryCodes.sort();
  let controls = render();
  controls.placeFilters.props.onChange({country: 'DE', region: '', city: ''});
  controls = render();
  assert.equal(controls.resultCount, 27);
  assert.deepEqual(categories(controls), ['kameraverleih','lichtverleih']);
  assert.deepEqual(countries(controls), ['AT','CH','DE','FR']);
  controls.onCategoryChange('kameraverleih');
  controls = render();
  assert.equal(controls.resultCount, 26);
  assert.deepEqual(categories(controls), ['kameraverleih','lichtverleih']);
  assert.deepEqual(countries(controls), ['DE']);
  assert.equal(controls.children, false, 'no verified company matches this category and country');
  controls.onCategoryValuesChange(['kameraverleih','lichtverleih']);
  controls = render();
  assert.equal(controls.resultCount, 27);
  assert.deepEqual(countries(controls), ['AT','CH','DE']);
  controls.children.props.children[0].props.onChange({target:{checked:true}});
  controls = render();
  assert.equal(controls.resultCount, 1);
  assert.deepEqual(controls.placeFilters.props.rows.map(company => company.id), ['light']);
  assert.deepEqual(countries(controls), ['AT','DE']);
  controls.onQueryChange('nothing matches this');
  controls = render();
  assert.equal(controls.resultCount, 0);
  assert.deepEqual(categories(controls), ['kameraverleih','lichtverleih']);
  assert.deepEqual(countries(controls), ['DE']);
  assert.ok(controls.children.props.children[0].props.checked);
  controls.chips.find(chip => chip.id === 'category:kameraverleih').onRemove();
  controls = render();
  assert.deepEqual(categories(controls), ['lichtverleih']);
  controls.onReset();
  controls = render();
  controls.onQueryChange('Bespoke');
  controls = render();
  assert.deepEqual(categories(controls), ['sonstiges']);
  assert.deepEqual(countries(controls), ['FR']);
});

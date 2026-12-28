import {keywordSearchPlan} from './unified-search-intent.ts';
import {searchQueryTitle} from './unified-search-areas.ts';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {hasCoordinates,inMapBounds} from './location-map.ts';
import * as mapOrder from './discovery-map-order.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {translatorFor} from './i18n-test-fixture.mjs';
import * as controls from './native-smart-controls.ts';
import * as discovery from './smart-discovery.ts';
import * as unified from './unified-search.ts';
import * as browse from './browse-filter-controls.ts';
import * as nativeColors from './native-smart-colors.ts';
import * as nativeViewport from './native-smart-viewport.ts';
import {nativeDiscoveryPlan} from './native-smart-discovery.ts';

const require=createRequire(import.meta.url);
const styles=new Proxy({},{get:(_target,key)=>String(key)});
function load(file,mocks){
 const output=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',output)(id=>{
  const value=Object.hasOwn(mocks,id)?mocks[id]:require(id);
  return value&&'default'in value?{__esModule:true,...value}:value;
 },mod,mod.exports);
 return mod.exports;
}
const intl={useLocale:()=> 'en',useTranslations:namespace=>translatorFor('en',namespace)};
const plan=nativeDiscoveryPlan();
const groups=plan.searches.map((wish,wishIndex)=>({area:wish.area,wishIndex,label:wish.query,nextOffset:null,results:Array.from({length:wish.area==='crew'?5:1},(_,index)=>({id:wish.area+index,type:wish.area==='crew'?'profile':wish.area==='marketplace'?'prop':wish.area==='companies'?'company':wish.area==='locations'?'location':wish.area==='projects'?'project':'job',title:wish.area+index,subtitle:'',price:0,image:null,available:null,mapPoint:{lat:52.52,lng:13.4},
 ...(wish.area==='crew'?{facets:{departments:[index===1?'kamera':'licht']}}:wish.area==='marketplace'?{facets:{marketplace:'licht'}}:{})}))}));

function explorer({filmjournal=false,locale='en',native=false,view='map',hidden=[],departments=[],marketplace=[],inputGroups=groups,browseFilters,hiddenWishes=[],inputPlan=plan}={}){
 const records=[];
 const intl={useLocale:()=>locale,useTranslations:namespace=>translatorFor(locale,namespace)};
 const Areas=load('components/app/NativeSmartAreas.tsx',{'next-intl':intl,'@/lib/native-smart-colors':nativeColors,'@/lib/native-smart-controls':controls,'@/lib/use-native-segment-drag':{useNativeSegmentDrag:()=>({})},'./NativeSmartAreas.module.css':{default:styles}}).default;
 const Explorer=load('components/SmartSearchExplorer.tsx',{
  '@/components/ContentTranslation':{ContentTranslationNotice:()=>React.createElement('div',{'data-translation-choice':'true'})},
  'next/dynamic':{default:()=>()=>null},'next-intl':intl,
  '@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>native},'@/lib/native-smart-controls':controls,
  '@/lib/native-smart-colors':nativeColors,
  '@/lib/native-smart-viewport':nativeViewport,
  '@/lib/browse-filter-controls':browse,
  './app/NativeSmartFilters':{default:props=>{records.push({kind:'toolbar',...props});return React.createElement('div',{'data-native-browse-toolbar':'v1'},props.views)}},
  './app/NativeSmartAreas':{default:Areas},'./app/NativeSmartAreas.module.css':{default:styles},
  './SmartSearchResults.module.css':{default:styles},
  './SmartSearchMapInfo':{default:()=>null},
  './app/NativeBrowseToolbar':{
   default:props=>{records.push({kind:'toolbar',...props});return React.createElement('div',{'data-native-browse-toolbar':'v1'},props.filters,props.moreAction,props.viewControls)},
   NativeBrowseQuickFilter:props=>{records.push({...props,filterKind:props.kind,kind:'quick'});return React.createElement('button',{'data-native-quick':props.label},props.label)},
  },
  './BrowseResultCount':{default:({count})=>React.createElement('span',{'data-count':count})},
  './BrowseSelect':{default:()=>React.createElement('div',{'data-web-area-select':'true'})},
  './DirectoryViewControls':{default:props=>{records.push({kind:'views',...props});return React.createElement('div',{'data-views':props.views.join(',')})}},
  './SearchResultCard':{default:props=>{records.push({kind:'card',...props});return React.createElement('a',{'data-result-id':props.result.id,href:'/fixture/'+props.result.id},props.result.title)}},
  '@/lib/discovery-map-order': mapOrder, '@/lib/unified-search':unified,'@/lib/smart-search-map':{SMART_MAP_COLORS:{},NATIVE_SMART_MAP_COLORS:{}},'@/lib/unified-search-areas':{searchQueryTitle},'@/lib/smart-discovery':discovery,
 }).default;
 let stored={scope:JSON.stringify(inputPlan),filters:{...discovery.emptyDiscoveryFilters(),hiddenAreas:hidden,departments,marketplace,browse:browseFilters,hiddenWishes},mapOpen:view==='map',view,limits:{}};
 const html=renderToStaticMarkup(React.createElement(Explorer,{filmjournal,plan:inputPlan,initialGroups:inputGroups,initialMapGroups:inputGroups,onUnavailable(){},stored,setStored(action){stored=typeof action==='function'?action(stored):action}}));
 return{html,records,get stored(){return stored}};
}


const twoWishPlan=keywordSearchPlan('Kameramann und Tonmeister in Berlin');
const twoWishGroups=twoWishPlan.searches.map((wish,wishIndex)=>({area:'crew',wishIndex,label:wish.query,nextOffset:null,results:[{id:'shared-profile',type:'profile',title:'Synthetic crew',subtitle:'Berlin',price:0,image:null,available:null,mapPoint:{lat:52,lng:13}},{id:'crew-'+wishIndex,type:'profile',title:'Synthetic '+wishIndex,subtitle:'Berlin',price:0,image:null,available:null,mapPoint:{lat:52,lng:13}}]}));
for(const locale of SUPPORTED_LOCALES) test(`${locale}: Native43 shows separately labelled wishes without changing the projected rows`,()=>{
 const before=JSON.stringify(twoWishGroups);
 const f=explorer({native:true,filmjournal:true,locale,view:'list',inputPlan:twoWishPlan,inputGroups:twoWishGroups});
 assert.equal((f.html.match(/data-native-smart-result-area="crew"/g)||[]).length,2);
 assert.match(f.html,/Kameramann/);assert.match(f.html,/Tonmeister/);assert.match(f.html,/Berlin/);
 assert.deepEqual(f.records.filter(r=>r.kind==='card').map(r=>r.result.id),['shared-profile','crew-0','shared-profile','crew-1']);
 assert.equal(JSON.stringify(twoWishGroups),before);
});
test('Native42 and website keep area grouping; Native43 hidden wishes and retained controls remain independent',()=>{
 for(const native of [false,true]) {
  const f=explorer({native,view:'list',inputPlan:twoWishPlan,inputGroups:twoWishGroups});
  assert.equal(f.records.filter(r=>r.kind==='card'&&r.result.id==='shared-profile').length,1);
 }
 const f=explorer({native:true,filmjournal:true,view:'grid',hiddenWishes:[0],inputPlan:twoWishPlan,inputGroups:twoWishGroups});
 assert.doesNotMatch(f.html,/Kameramann/);assert.match(f.html,/Tonmeister/);
 assert.ok(f.records.filter(r=>r.kind==='card').every(r=>!r.compact));
 const views=f.records.find(r=>r.kind==='views');views.onChange('map');
 assert.deepEqual(f.stored.filters.hiddenWishes,[0]);assert.equal(f.stored.view,'map');
});
test('Native43 unmapped rows keep wish headings and never become artificial map points',()=>{
 const input=twoWishGroups.map(g=>({...g,results:g.results.map(r=>({...r,mapPoint:null}))}));
 const f=explorer({native:true,filmjournal:true,view:'map',inputPlan:twoWishPlan,inputGroups:input});
 assert.match(f.html,/Kameramann/);assert.match(f.html,/Tonmeister/);
 assert.ok(f.records.filter(r=>r.kind==='card').every(r=>r.result.mapPoint===null));
});
test('directory selection uses real point and entity IDs, rejects missing coordinates, and restores a valid branch',()=>{
 let enabled=true,saved=null,api,rows=[{id:'person',lat:null,lng:null},{id:'company',entityId:'company',lat:52,lng:13},{id:'company:place:branch',entityId:'company',lat:53,lng:14},{id:'invalid',lat:999,lng:13}],bounds=null;
 const module=load('components/app/NativeDirectorySelection.tsx',{
  '@/lib/use-native-simple-app':{useNativeFilmjournal:()=>enabled},
  '@/lib/use-view-state':{useViewState:()=>[saved,id=>{saved=id}]},
  '@/lib/location-map':{hasCoordinates,inMapBounds},'../DirectoryResults.module.css':{default:styles},'next-intl':intl,
 });
 function Read(){api=module.useNativeDirectorySelection('test',rows,bounds);return null;}
 const render=()=>renderToStaticMarkup(React.createElement(Read));render();
 api.select('person');assert.equal(saved,null);api.select('invalid');assert.equal(saved,null);api.select('invented');assert.equal(saved,null);
 api.select('company:place:branch');render();assert.equal(api.activeId,'company:place:branch');assert.equal(api.entityId,'company');
 bounds={south:51,north:52.5,west:12,east:13.5};render();assert.equal(api.activeId,null);assert.equal(api.pointFor('company'),'company');
 bounds=null;render();assert.equal(api.activeId,'company:place:branch','Back can restore the exact branch');
 const html=renderToStaticMarkup(React.createElement(module.default,{id:'company',title:'Company',selection:api,map:true},React.createElement('a',{href:'/companies/existing'},'Company')));
 assert.match(html,/aria-pressed="true"/);assert.match(html,/href="\/companies\/existing"/);
 assert.ok(html.indexOf('</a>')<html.indexOf('<button'),'Map action must be separate from the original detail link');
 rows=rows.filter(r=>r.id!=='company:place:branch');render();assert.equal(api.activeId,null,'withdrawn points do not survive');
 enabled=false;render();api.select('company');assert.equal(saved,'company:place:branch');
 const legacy=renderToStaticMarkup(React.createElement(module.default,{id:'company',title:'Company',selection:api,map:true},React.createElement('a',{href:'/companies/existing'},'Company')));
 assert.equal(legacy,'<a href="/companies/existing">Company</a>');
});
test('the exact toolbar opt-in adds two rows without duplicating inputs; old toolbar markup remains identical',()=>{
 const common={'@/components/BrowseResultCount':{default:({count})=>React.createElement('span',null,count)},'@/components/BrowseSelect':{default:()=>null},'./NativeBrowseToolbar.module.css':{default:styles},'@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>true}};
 const props={count:2,countLabel:'Results',filters:[React.createElement('button',{key:'place'},'Place'),React.createElement('button',{key:'role'},'Role')],moreAction:React.createElement('button',null,'Filters'),viewControls:React.createElement('div',null,'Views')};
 const render=(enabled,search)=>renderToStaticMarkup(React.createElement(load('components/app/NativeBrowseToolbar.tsx',{...common,'@/lib/use-native-simple-app':{useNativeFilmjournal:()=>enabled}}).default,{...props,search}));
 assert.equal(render(false),render(true),'Native43 callers without the new search slot retain their existing toolbar');
 const html=render(true,React.createElement('input',{type:'search'}));assert.equal((html.match(/type="search"/g)||[]).length,1);assert.match(html,/data-filmjournal-browse="true"/);assert.match(html,/searchRow/);assert.match(html,/placeRow/);
 assert.doesNotMatch(render(false,React.createElement('input',{type:'search'})),/data-filmjournal-browse/);
});

test('the shared Projects controls use the same compact43 search slot while jobs and42 retain their existing layout',()=>{
 let journal=true;const slots=[];
 const Controls=load('components/MobileBrowseControls.tsx',{
  '@/components/DirectoryChoices':{default:()=>assert.fail('web category row mounted in native shell')},
  '@/lib/browse-filter-controls':{directoryFilterChips:()=>assert.fail('web chips used in native shell')},
  'next-intl':intl,'@/components/BrowseSelect':{default:()=>null},'@/components/BrowseResultCount':{default:()=>null},
  '@/components/app/NativeBrowseToolbar':{default:p=>{slots.push(p);return React.createElement('div',{'data-toolbar':true},p.search)},NativeBrowseQuickFilter:()=>null},
  '@/lib/use-native-simple-app':{useNativeFilmjournal:()=>journal},'@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>true},
  '@/lib/use-swipe-dismiss':{useSwipeDismiss:()=>{}},'@/lib/gripTaxonomy':{normalizeOccupation:v=>v},
  './app/NativeBrowseFilterPanel':{default:()=>null,NativeFilterChoices:()=>null,NativeFilterTrigger:()=>null},
 }).default;
 const props={query:'Film',onQueryChange:()=>{},searchPlaceholder:'Search productions',sortValue:'',sortOptions:[],onSortChange:()=>{},categoryLabel:'Type',allCategoryLabel:'All',categories:[],categoryValue:'',onCategoryChange:()=>{},resultSummary:'3',resultCount:3,filterCount:0,onReset:()=>{},resetLabel:'Reset',showResultsLabel:'Show'};
 for(const area of ['crew','locations','marketplace','companies','projects']){slots.length=0;const html=renderToStaticMarkup(React.createElement(Controls,{...props,nativeFilterArea:area}));assert.match(html,/data-filmjournal-controls="true"/);assert.ok(slots[0].search);assert.equal((html.match(/type="search"/g)||[]).length,1);}
 for(const [enabled,area] of [[false,'projects'],[false,'crew'],[true,'jobs']]){journal=enabled;slots.length=0;const html=renderToStaticMarkup(React.createElement(Controls,{...props,nativeFilterArea:area}));assert.doesNotMatch(html,/data-filmjournal-controls/);assert.equal(slots[0].search,undefined);assert.equal((html.match(/type="search"/g)||[]).length,1);}
});

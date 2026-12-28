import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import ts from 'typescript';
import * as catalog from './app-catalog.ts';
import * as sections from './directory-sections.ts';

const require = createRequire(import.meta.url);
function load(file, mocks) {
  const source = process.env.CG_APP_DISCOVERY_BASELINE
    ? execFileSync('git', ['show', `${process.env.CG_APP_DISCOVERY_BASELINE}:${file}`], {encoding:'utf8'})
    : readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const module = {exports:{}};
  const compiled = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  new Function('require','module','exports',compiled)(name => Object.hasOwn(mocks,name) ? mocks[name] : require(name),module,module.exports);
  return module.exports;
}

function fixture({country='DE', failure=false}={}) {
  const calls = [];
  let preferenceCalls = 0;
  const rows = ['DE','BR','MA','MX'].map((country,index) => ({
    id:`b0063000-0000-4000-8000-00000000000${index+1}`,
    content:{...catalog.emptyAppContent(),name:`App ${country}`,category:'camera',worldwide:false,countries:[country]},
  }));
  const db = {rpc:async(name,args) => {
    calls.push({name,args});
    const filtered = rows.filter(row => !args.p.country || row.content.countries.includes(args.p.country));
    return {data:{rows:filtered.slice(0,args.p.limit ?? 24),total:filtered.length},error:failure?{code:'unavailable'}:null};
  }};
  const server = load('lib/app-catalog-server.ts', {'server-only':{},'./db':{db},'./directory-sections':sections,'./app-catalog':catalog,'./places/countries':require('./places/countries.ts')});
  const mocks = {
    '@/lib/app-catalog-server':server,
    '@/lib/public-page-metadata':{publicPageMetadata: (path,title,description)=>({path,title,description})},
    '@/lib/browse-preference-server':{preferredBrowsePlace:async()=>{preferenceCalls++;return {place:country?{country}:null};}},
    'next-intl/server':{getTranslations:async()=>key=>key},
    '@/components/DirectoryPage':()=>null,
    '@/components/PageHeader':()=>null,
    '@/components/apps/AppBrowse':()=>null,
    './HomeAppsSection':()=>null,
  };
  return {calls,rows,preferenceCalls:()=>preferenceCalls,home:load('components/apps/HomeApps.tsx',mocks).default,page:load('app/apps/page.tsx',mocks).default};
}
async function pageProps(f,params={}) {
  const element = await f.page({searchParams:Promise.resolve(params)});
  return element.props.children[1].props.children.props;
}

test('home app preview includes different availability countries without consulting visitor geography',async()=>{
  for(const country of ['DE','BR','MA','']) {
    const f=fixture({country}), result=await f.home();
    assert.deepEqual(result.props.rows.map(row=>row.content.name),['App DE','App BR','App MA']);
    assert.equal(f.preferenceCalls(),0);
    assert.equal(f.calls.length,1);
    assert.equal(f.calls[0].name,'app_catalog_browse');
    assert.equal(f.calls[0].args.p.limit,3);
  }
});
test('plain app directory starts worldwide for domestic and foreign visitors',async()=>{
  for(const country of ['DE','BR','MA','']) {
    const f=fixture({country}), result=await pageProps(f);
    assert.equal(result.total,4);
    assert.equal(result.filters.country,'');
    assert.equal(result.sections.length,1);
    assert.deepEqual(result.sections[0].rows.map(row=>row.content.name),['App DE','App BR','App MA']);
    assert.equal(f.preferenceCalls(),0);
  }
});
test('an explicit country remains an availability filter including an empty result',async()=>{
  for(const country of ['DE','BR','MX','JP']) {
    const f=fixture(), result=await pageProps(f,{country});
    assert.equal(result.filters.country,country);
    assert.equal(result.total,country==='JP'?0:1);
    assert.ok(result.rows.every(row=>row.content.countries.includes(country)));
  }
});
test('all, empty and invalid country values do not reintroduce geography',async()=>{
  for(const country of ['all','','XX',['DE','BR']]) {
    const f=fixture(), result=await pageProps(f,{country});
    assert.equal(result.filters.country,'');
    assert.equal(result.total,4);
    assert.equal(f.preferenceCalls(),0);
  }
});
test('search and other explicit catalog filters survive the worldwide default',async()=>{
  const f=fixture(), params={q:'Camera',category:'camera',platform:'android',language:'pt',pricing:'free',sort:'name',page:'2'};
  const result=await pageProps(f,params);
  assert.deepEqual(result.filters,{...params,page:2,country:''});
  assert.deepEqual(f.calls[0].args.p,result.filters);
  assert.equal(result.sections,null);
});
test('catalog failure retains its retry state rather than claiming an empty worldwide catalog',async()=>{
  const f=fixture({failure:true}), result=await pageProps(f);
  assert.equal(result.failed,true);
  assert.deepEqual(result.rows,[]);
  assert.equal(result.filters.country,'');
});
test('home keeps the submission section available when its public read fails',async()=>{
  const f=fixture({failure:true}), result=await f.home();
  assert.deepEqual(result.props.rows,[]);
  assert.equal(f.calls.length,1);
});

test('public app controls show only contextual choices and keep selected options removable, without limiting the app editor',()=>{
 const urls=[];
 const app=load('components/apps/AppBrowse.tsx',{
  react:{useOptimistic:value=>[value,()=>{}],useState:value=>[value,()=>{}],useTransition:()=>[false,run=>run()]},
  'next/navigation':{useRouter:()=>({push:url=>urls.push(url)})},
  'next-intl':{useLocale:()=> 'de',useTranslations:()=>key=>key},
  '@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>false},
  '@/lib/app-catalog':catalog,'@/lib/places/countries':require('./places/countries.ts'),
  '@/components/MobileBrowseControls':{default:'test-browse',MobileFilterField:'test-field'},
  '@/components/BrowseSelect':{default:'test-select'},'@/components/DirectoryCategorySections':{default:'section'},
  './AppCard':{default:'test-card'},'./AppBrowse.module.css':{default:{}},
 });
 const render=(filters,facets)=>app.default({rows:[],total:0,failed:false,facets,filters:{q:'',category:'',platform:'',country:'',language:'',pricing:'',sort:'newest',page:0,...filters}}).props.children[0].props;
 const values=items=>items.map(item=>item.value).filter(Boolean);
 const facets={category:['camera'],platform:['web'],country:['DE'],language:['de','pt-BR'],pricing:[],worldwide:false};
 let controls=render({},facets);
 assert.deepEqual(values(controls.categories),['camera']);
 assert.deepEqual(controls.children.map(field=>values(field.props.children.props.options)),[['web'],['DE'],['de','pt-BR']]);
 controls=render({category:'lighting,camera',country:'TR',pricing:'paid'},facets);
 assert.deepEqual(values(controls.categories),['camera','lighting']);
 assert.deepEqual(controls.children.map(field=>values(field.props.children.props.options)),[['web'],['DE','TR'],['de','pt-BR'],['paid']]);
 controls.chips.find(chip=>chip.id==='category:lighting').onRemove();
 assert.equal(new URL(urls.at(-1),'https://example.invalid').searchParams.get('category'),'camera');
 controls=render({category:'camera',country:'DE'},null);
 assert.deepEqual(values(controls.categories),['camera']);
 assert.deepEqual(controls.children.map(field=>values(field.props.children.props.options)),[['DE']]);
 assert.ok(app.appCountryOptions('de').length>200);
 assert.ok(app.appLanguageOptions('de').some(option=>option.value==='en'));
});

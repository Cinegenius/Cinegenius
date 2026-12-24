import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {intlClientFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import * as protectedMedia from './protected-media.ts';
import {marketplaceCategory} from './marketplaceCategories.ts';
const require=createRequire(import.meta.url);
const compile=file=>ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
const load=(source,mocks)=>{const mod={exports:{}};new Function('require','module','exports',source)(name=>mocks[name]??require(name),mod,mod.exports);return mod.exports.default;};
const MediaImage=load(compile('../components/MediaImage.tsx'),{'@/lib/protected-media':protectedMedia});
const source=compile('../components/ListingImage.tsx');
const src='/api/media/fixture-owner/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp';
for(const locale of ['de','en','es','it','cs','hu','nl','nl-BE','sv'])test(`${locale}: offer previews preserve checked thumbnails, retry once and explain permanent failure`,()=>{
 let failures=0;const ListingImage=load(source,{react:{...React,useRef:()=>({current:null}),useState:()=>[failures,value=>{failures=typeof value==='function'?value(failures):value;}]},'next-intl':intlClientFor(locale),'@/components/MediaImage':MediaImage});
 const props={src,alt:'Original member title',width:96,height:64,mediaSize:'thumbnail',className:'rounded',style:{objectPosition:'25% 70%'}};
 const outer=ListingImage(props);let image=outer.type(outer.props);
 let html=renderToStaticMarkup(image);assert.match(html,/src="\/api\/media\/fixture-owner\/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp\?size=thumbnail"/);assert.doesNotMatch(html,/_next\/image|srcSet=/);assert.ok(html.includes('Original member title'));assert.ok(html.includes('25% 70%'));
 image.props.onError();image=outer.type(outer.props);assert.equal(image.type,MediaImage);assert.equal(image.props.src,src,'retry never switches to a public or alternate original');assert.equal(image.props.mediaSize,'thumbnail');
 image.props.onError();image=outer.type(outer.props);assert.equal(image.props.role,'img');assert.ok(image.props['aria-label'].includes('Original member title'));assert.equal(image.props.onError,undefined,'persistent failures cannot trigger an unbounded retry');assert.equal(image.props.style.width,96);assert.equal(image.props.style.height,64);
 const changed=ListingImage({...props,src:'/api/media/fixture-owner/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.webp'});assert.notEqual(changed.key,outer.key,'a different source mounts a fresh recovery state');
});
test('fill preview failure reserves its existing frame and does not invent a photo',()=>{
 const ListingImage=load(source,{react:{...React,useRef:()=>({current:null}),useState:()=>[2,()=>{}]},'next-intl':intlClientFor('de'),'@/components/MediaImage':MediaImage});const outer=ListingImage({src,alt:'',fill:true,mediaSize:'thumbnail',sizes:'48px'});const fallback=outer.type(outer.props);assert.equal(fallback.props.role,'img');assert.match(fallback.props.className,/absolute inset-0/);assert.equal(fallback.props.style.width,undefined);assert.equal(fallback.props.src,undefined);
});

test('ambient fill reuses the checked photo, clears on error and disappears with permanent failure',()=>{
 let failures=0,loaded=0;const draws=[],clears=[];
 const context={fillRect(){},drawImage(...args){draws.push(args)},clearRect(...args){clears.push(args)}};
 const canvas={width:96,height:72,getContext:()=>context};
 const ListingImage=load(source,{react:{...React,useRef:()=>({current:canvas}),useState:()=>[failures,update=>failures=update(failures)]},'next-intl':intlClientFor('de'),'@/components/MediaImage':MediaImage});
 const outer=ListingImage({src,alt:'',fill:true,mediaSize:'thumbnail',ambient:true,onLoad:()=>loaded++});
 let result=outer.type(outer.props);const [background,image]=React.Children.toArray(result.props.children);
 assert.equal(background.type,'canvas');assert.equal(background.props['aria-hidden'],'true');assert.equal(image.type,MediaImage);assert.equal(image.props.src,src);
 const original={naturalWidth:800,naturalHeight:1200};image.props.onLoad({currentTarget:original});
 assert.equal(loaded,1);assert.equal(draws.length,1);assert.equal(draws[0][0],original);assert.deepEqual(draws[0].slice(1),[0,-36,96,144]);
 image.props.onError();assert.equal(clears.length,1);
 result=outer.type(outer.props);React.Children.toArray(result.props.children)[1].props.onError();
 assert.equal(outer.type(outer.props).props.role,'img');assert.equal(clears.length,2);
});

test('all public profile offer types render the saved percentage crop without multiplying it',()=>{
 const file=readFileSync(new URL('../app/profile/[slug]/ProfileView.tsx',import.meta.url),'utf8');
 const start=file.indexOf('function ListingsSection('),end=file.indexOf('// ─── Lightbox',start);
 const sectionSource=ts.transpileModule(file.slice(start,end)+'\nexport default ListingsSection;',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const intl=intlClientFor('de');
 const Link=({children,prefetch,...props})=>React.createElement('a',props,children);
 const ListingImage=load(source,{'next-intl':intl,'@/components/MediaImage':MediaImage});
 const ProfileLocationGallery=load(compile('../components/ProfileLocationGallery.tsx'),{
  'next-intl':intl,'next/link':Link,'./ProfileLocationGallery.module.css':{},
  './ListingImage':ListingImage,
  './ContentTranslation':{TranslatedText:({children})=>children},'@/lib/listing-price':{listingPriceLabel:()=>''},
 });
 const deps={
  useTranslations:intl.useTranslations,useLocale:intl.useLocale,getLocalizedLISTING_TYPE_META:()=>({}),
  Divider:()=>null,SectionLabel:({children})=>React.createElement('h2',null,children),
  Link,ListingImage,ProfileLocationGallery,marketplaceCategoryLabel:value=>value,listingPriceLabel:()=>null,
 };
 const createSection=new Function('require','module','exports','useNativeAppAppearance',...Object.keys(deps),sectionSource);
 for(const [type,native] of [['vehicle',false],['prop',false],['location',false],['location',true],['animal',false]]){
  const mod={exports:{}};
  createSection(require,mod,mod.exports,()=>native,...Object.values(deps));
  const listing={id:type,type,title:'Own sample',category:null,price:null,city:'',image_url:src,focal_point:{x:50,y:33}};
  const html=renderToStaticMarkup(React.createElement(mod.exports.default,{listings:[listing]}));
  assert.match(html,/object-position:50% 33%/);assert.doesNotMatch(html,/5000%|3300%/);
  assert.match(html,type==='location'&&!native?/size=detail/:/size=thumbnail/);
  const edge=renderToStaticMarkup(React.createElement(mod.exports.default,{listings:[{...listing,focal_point:{x:0,y:100}}]}));assert.match(edge,/object-position:0% 100%/);
  const noImage=renderToStaticMarkup(React.createElement(mod.exports.default,{listings:[{...listing,image_url:null}]}));assert.doesNotMatch(noImage,/<img/);assert.match(noImage,/Own sample/);
 }
});

const catalogSource=compile('../components/companies/CompanyCatalog.tsx');
function renderCatalog(initial,locale='de'){
 const intl=intlClientFor(locale);
 const ListingImage=load(source,{'next-intl':intl,'@/components/MediaImage':MediaImage});
 const Catalog=load(catalogSource,{
  '@/lib/use-view-state':{useViewState:(_,value)=>React.useState(value)},
  'next-intl':intl,'next/link':({children,...props})=>React.createElement('a',props,children),
  '@/components/ListingImage':ListingImage,'@/components/CurrencySelect':()=>null,
  '@/lib/marketplaceCategories':{marketplaceCategory},'@/components/ContentTranslation':{TranslatedText:({children})=>children},
  '@/lib/marketplace-offer':{marketplaceCategoryLabel:id=>id},'@/lib/listing-price':{listingPriceLabel:()=>''},
  '@/lib/company-catalog':{catalogItemHref:(slug,id)=>'/companies/'+slug+'/catalog/'+id,catalogPriceMetadata:()=>({})},
 });
 return renderToStaticMarkup(React.createElement(Catalog,{slug:'test',initial}));
}

test('company catalog cards fit the complete original within the frame and keep the protected thumbnail route',()=>{
 const item={id:'camera',name:'Camera',catalog_mode:'rent',images:[src]};
 const initial={data:[item,{...item,id:'case',name:'Case',images:[]}],categories:[],count:2,total:2};
 const html=renderCatalog(initial);
 assert.match(html,/<img [^>]+class="[^"]*object-contain/);
 assert.match(html,/size=thumbnail/);
 assert.equal(html.match(/<img /g)?.length,1);
 assert.match(html,/href="\/companies\/test\/catalog\/case"/);
});

test('profiles without published items have no catalog panel',()=>{
 assert.equal(renderCatalog({data:[],categories:[],total:0,count:0}), '');
});

test('wardrobe uses a portrait frame with contained images, technical items retain the landscape frame',()=>{
 const data=['kostuem-kleidung','licht-quellen'].map(category=>({id:category,name:category,category,catalog_mode:'rent',images:[src]}));
 const html=renderCatalog({data,categories:data.map(item=>item.category),count:2,total:2});
 assert.equal(html.match(/aspect-\[4\/5\]/g)?.length,1);
 assert.equal(html.match(/aspect-\[4\/3\]/g)?.length,1);
 assert.equal(html.match(/<img [^>]+class="[^"]*object-contain/g)?.length,2);
});

test('catalog preview prioritizes different categories with available photos, retaining every link and the original sort',()=>{
 const ids=['no-picture','unavailable','battery','camera','camera-2','lens'];
 const data=ids.map((id,i)=>Object.freeze({id,name:id,images:i?[src]:[],available:i!==1,category:id.split('-')[0],catalog_mode:'rent'}));
 const html=renderCatalog({data:Object.freeze(data),categories:[],total:6,count:6});
 const order=[...html.matchAll(/href="\/companies\/test\/catalog\/([^"]+)"/g)].map(match=>match[1]);
 assert.deepEqual(order,['camera','battery','lens','no-picture','unavailable','camera-2']);
 assert.deepEqual(data.map(item=>item.id),ids);
 assert.match(html,/Nicht verfügbar/);
});

test('the localized company catalog starts with direct product links ahead of filters',()=>{
 const data=[{id:'camera',name:'Camera',images:[src],category:'camera',catalog_mode:'rent'}];
 for(const locale of SUPPORTED_LOCALES){
  const html=renderCatalog({data,categories:[],total:208,count:208},locale);
  assert.match(html,/id="catalog"/);
  assert.match(html,/aria-expanded="false" aria-controls="catalog-items"/);
  assert.ok(html.includes(intlClientFor(locale).useTranslations('CompanyCatalog')('showAll')),locale);
  assert.match(html,/href="\/companies\/test\/catalog\/camera"/);
  assert.doesNotMatch(html,/<select|type="search"/);
 }
});

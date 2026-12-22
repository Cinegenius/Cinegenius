import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {intlClientFor} from './i18n-test-fixture.mjs';
import * as protectedMedia from './protected-media.ts';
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
 const source=ts.transpileModule(file.slice(start,end)+'\nexport default ListingsSection;',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const mod={exports:{}};const intl=intlClientFor('de');
 new Function('require','module','exports','useTranslations','useLocale','getLocalizedLISTING_TYPE_META','Divider','SectionLabel','Link','ListingImage','marketplaceCategoryLabel','listingPriceLabel',source)(require,mod,mod.exports,intl.useTranslations,intl.useLocale,()=>({}),()=>null,({children})=>React.createElement('h2',null,children),({children,...props})=>React.createElement('a',props,children),MediaImage,value=>value,()=>null);
 for(const type of ['vehicle','prop','location','animal']){
  const listing={id:type,type,title:'Own sample',category:null,price:null,city:'',image_url:src,focal_point:{x:50,y:33}};
  const html=renderToStaticMarkup(React.createElement(mod.exports.default,{listings:[listing]}));
  assert.match(html,/object-position:50% 33%/);assert.doesNotMatch(html,/5000%|3300%/);assert.match(html,/size=thumbnail/);
  const edge=renderToStaticMarkup(React.createElement(mod.exports.default,{listings:[{...listing,focal_point:{x:0,y:100}}]}));assert.match(edge,/object-position:0% 100%/);
  const noImage=renderToStaticMarkup(React.createElement(mod.exports.default,{listings:[{...listing,image_url:null}]}));assert.doesNotMatch(noImage,/<img/);assert.match(noImage,/Own sample/);
 }
});

test('company catalog cards fit the complete original within the frame and keep the protected thumbnail route',()=>{
 const intl=intlClientFor('de');
 const ListingImage=load(source,{'next-intl':intl,'@/components/MediaImage':MediaImage});
 const Catalog=load(compile('../components/companies/CompanyCatalog.tsx'),{
  'next-intl':intl,'next/link':({children,...props})=>React.createElement('a',props,children),
  '@/components/ListingImage':ListingImage,'@/components/CurrencySelect':()=>null,
  '@/lib/marketplace-offer':{marketplaceCategoryLabel:id=>id},'@/lib/listing-price':{listingPriceLabel:()=>''},
  '@/lib/company-catalog':{catalogItemHref:(slug,id)=>'/companies/'+slug+'/catalog/'+id,catalogPriceMetadata:()=>({})},
 });
 const item={id:'camera',name:'Camera',catalog_mode:'rent',images:[src]};
 const initial={data:[item,{...item,id:'case',name:'Case',images:[]}],categories:[],count:2,total:2};
 const html=renderToStaticMarkup(React.createElement(Catalog,{slug:'test',initial}));
 assert.match(html,/<img [^>]+class="[^"]*object-contain/);
 assert.match(html,/size=thumbnail/);
 assert.equal(html.match(/<img /g)?.length,1);
 assert.match(html,/href="\/companies\/test\/catalog\/case"/);
});

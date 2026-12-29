import { SUPPORTED_LOCALES } from './i18n/locales.ts';
import * as ownedVideos from './owned-news-videos.ts';
import {countryCode} from './places/core.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {intlServerFor,translatorFor} from './i18n-test-fixture.mjs';
import * as protectedMedia from './protected-media.ts';
import * as icons from 'lucide-react';
import * as taxonomy from './organization-taxonomy.ts';
import * as newsGallery from './news-gallery.ts';
import * as layout from './home-news-layout.ts';

const picture='/api/media/own-fixture/0123456789abcdef0123456789abcdef.webp';
const logo='/api/media/own-fixture/fedcba9876543210fedcba9876543210.webp';
const organizations=Array.from({length:6},(_,index)=>({id:`org-${index}`,slug:`fixture-org-${index}`,name:index===0?'Fixture & Friends <Team>':`Fixture organization ${index}`,city:index===1?null:'Fixture city',logo_url:index%2?null:logo,private_contact:'PRIVATE_CONTACT_CANARY'}));
const entries=Array.from({length:3},(_,index)=>({id:`entry-${index}`,slug:`fixture-entry-${index}`,title:index===0?'Fixture <script>title</script> & "quoted"':`Fixture title ${index}`,summary:index===2?null:'Fixture public summary',entry_type:index===1?'event':'news',image_url:index===0?picture:null,created_at:'2026-11-10T12:00:00.000Z',starts_at:index===1?'2026-12-01T12:00:00.000Z':null,organization:index===1?[organizations[index]]:organizations[index],private_note:'PRIVATE_ENTRY_CANARY'}));
function compile(relative,mocks){
 const code=ts.transpileModule(readFileSync(new URL(relative,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const loaded={exports:{}};new Function('require','module','exports',code)(name=>{assert.ok(Object.hasOwn(mocks,name),`Unmocked editorial dependency ${name}`);return mocks[name];},loaded,loaded.exports);return loaded.exports;
}
function fixture({locale='de',orgs=organizations,posts=entries,orgResult,postResult,topic='all',country=''}={}){
 const calls=[],images=[],rails=[];
 const MediaImage=compile('../components/MediaImage.tsx',{
  'react/jsx-runtime':jsxRuntime,'@/lib/protected-media':protectedMedia,
  'next/image':{default:props=>{images.push(props);return React.createElement('img',{src:props.src,alt:props.alt,width:props.width,height:props.height,className:props.className});}},
 }).default;
 const editorial=compile('../components/organizations/NewsEditorial.tsx',{
  './NewsTopicLinks':{default:()=>{throw new Error('Homepage uses HomeNewsRegion instead of the article topic list')}},
  'react/jsx-runtime':jsxRuntime, 'next/link':{default:({href,children,...props})=>React.createElement('a',{href,...props},children)},
  'lucide-react':icons, '@/components/ListingImage':{default:MediaImage}, '@/components/ContentTranslation':{TranslatedText:({children})=>children},
  '@/lib/owned-news-videos':ownedVideos,'./NewsVideoPreview':{default:()=>{throw new Error('ordinary news must not acquire a video')}},'./NewsBookmarks':{default:()=>null},'./NewsObservation':{default:()=>null}, '@/lib/news-gallery':newsGallery, './NewsEditorial.module.css':{default:new Proxy({},{get:(_,key)=>String(key)})},
 });
 const component=compile('../components/organizations/HomeOrganizations.tsx',{
  '@/components/organizations/NewsObservation':{default:()=>null},'@/components/ContentTranslation':{TranslatedText:({children})=>children},
  'react/jsx-runtime':jsxRuntime,'next-intl/server':{...intlServerFor(locale),getNow:async()=>new Date('2026-12-20T10:00:00Z')},
  'next/font/local':{default:()=>({className:'fixture-font'})},
  './HomeOrganizations.module.css':{default:new Proxy({},{get:(_,key)=>String(key)})},
  '@/lib/home-news-layout':layout, './NewsEditorial':editorial,
  'lucide-react':icons,
  '@/lib/places/core':{countryCode},
  '@/lib/news-region-server':{newsRegion:async()=>({selection:'auto',country,cookieName:'cg_news_country_guest'})},
  '@/lib/news-discovery':{homeNewsFacets:async()=>({codes:['DE','CH'],topics:['education','technology']})},
  '@/lib/organization-taxonomy':taxonomy,
  '@/lib/news-topic-server':{homeNewsTopic:async()=>({selection:topic,cookieName:'cg_news_topic_guest'})},
  './HomeNewsRegion':{default:({empty,failed,topics})=>React.createElement('div',{'data-facets':topics.join(','),'data-region-empty':empty,'data-region-failed':failed})},
  'next/link':{default:({href,children,...props})=>React.createElement('a',{href,...props},children)},
  '@/components/MediaImage':{default:MediaImage},
  '@/components/ListingImage':{default:MediaImage},
  '@/lib/news-gallery':newsGallery,
  '@/components/HomeCardRail':{default:({children,...props})=>{rails.push({...props,pages:React.Children.toArray(children)});return React.createElement('div',{'data-news-rail':props.id},children);}},
  '@/lib/organization-discovery':{
   organizationDiscovery:async(...args)=>{calls.push({kind:'organizations',args});return orgResult??{organizations:orgs,hasMore:false,page:1};},
   latestOrganizationEntries:async(...args)=>{calls.push({kind:'entries',args});return postResult??posts;},
  },
 }).default;
 return{component,calls,images,rails,render:async()=>{const tree=await component();return tree?renderToStaticMarkup(tree):'';}};
}
const escaped=value=>renderToStaticMarkup(React.createElement(React.Fragment,null,value));
for(const locale of SUPPORTED_LOCALES)test(`editorial organization footer ${locale}: native headings/dates, all approved preview links and safe optional media`,async()=>{
 const f=fixture({locale}),html=await f.render(),t=translatorFor(locale,'OrganizationDiscovery'),entryT=translatorFor(locale,'Organizations');
 for(const key of ['eyebrow','organizations','allOrganizations'])assert.ok(html.includes(escaped(t(key))),`${locale}/${key}`);
 assert.ok(html.includes(escaped(entryT('entryType.news'))));assert.ok(html.includes(escaped(entryT('entryType.event'))));
 for(const entry of entries){const org=Array.isArray(entry.organization)?entry.organization[0]:entry.organization;assert.ok(html.includes(`href="/news/${org.slug}/${entry.slug}"`));}
 for(const org of organizations)assert.ok(html.includes(`href="/organizations/${org.slug}"`));
 const format=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'Europe/Berlin'});
 assert.ok(html.includes(escaped(format.format(new Date(entries[0].created_at)))));assert.ok(html.includes(escaped(format.format(new Date(entries[1].starts_at)))));
 assert.deepEqual(f.calls,[{kind:'organizations',args:[1,6,'',null]},{kind:'entries',args:['','',6]},{kind:'entries',args:['','',6,true]}]);
 assert.equal((html.match(/<article\b/g)??[]).length,3);assert.equal((html.match(/<li\b/g)??[]).length,6);
 assert.doesNotMatch(html,/PRIVATE_CONTACT_CANARY|PRIVATE_ENTRY_CANARY|<script>|src=""|src="null"/);
 for(const[,attributes]of html.matchAll(/<a\b([^>]*)>/g))assert.match(attributes,/min-h-11/);
 assert.equal(f.images.length,4);
 for(const image of f.images){assert.equal(image.unoptimized,true);assert.match(image.src,/\?size=thumbnail$/);}
 const section=/<section\b([^>]*)>/.exec(html)?.[1]??'';assert.doesNotMatch(section,/bg-bg-primary|border-b/);
 assert.match(html,/data-home-news/);
 assert.ok(html.includes(escaped(translatorFor(locale,'HomeNews')('nameplate'))));
 assert.ok(html.includes(escaped(translatorFor(locale,'HomeNews')('filmWorld'))));
 assert.ok(html.includes(escaped(translatorFor(locale,'HomeNews')('allNews'))));
 const masthead=html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1]??'';
 assert.equal((html.match(/href="\/organization-dashboard"/g)??[]).length,1);
 const group=masthead.match(/<div[^>]*data-home-news-actions=""[^>]*>([\s\S]*?)<\/div>/)?.[1]??'';
 const actions=[...group.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];
 assert.equal(actions.length,2);
 assert.match(actions[0][1],/href="\/organization-dashboard"/);
 assert.match(actions[0][1],/id="home-news-submit"/);
 for(const key of ['publishPrompt','submitNews'])assert.ok(actions[0][2].includes(escaped(translatorFor(locale,'HomeNews')(key))),locale+' '+key);
 assert.match(actions[1][1],/id="home-news-all"/);
 assert.match(actions[1][1],/href="\/news\?country=auto&amp;topic=/);
});
test('image-free news and organizations retain their links without invented media or empty source attributes',async()=>{
 const f=fixture({orgs:organizations.map(org=>({...org,logo_url:null})),posts:entries.map(entry=>({...entry,image_url:null,organization:{...(Array.isArray(entry.organization)?entry.organization[0]:entry.organization),logo_url:null}}))});
 const html=await f.render();assert.equal(f.images.length,0);assert.doesNotMatch(html,/<img\b/);
 for(const entry of entries)assert.ok(html.includes(entry.slug));for(const org of organizations)assert.ok(html.includes(org.slug));
});
test('empty discovery stays absent while either available source still renders without a blank paired column',async()=>{
 assert.match(await fixture({orgs:[],posts:[]}).render(), /data-region-empty="true"/);
 for(const options of [{orgs:[],posts:entries},{orgs:organizations,posts:[]}]){
  const html=await fixture(options).render();assert.ok(html.includes('home-industry-title'));assert.doesNotMatch(html,/lg:grid-cols-\[minmax\(0,2fr\)_minmax\(0,1fr\)\]/);
 }
});
test('discovery requests stay parallel and retain the bounded existing helper contracts',async()=>{
 let releaseOrgs,releasePosts;
 const orgResult=new Promise(resolve=>{releaseOrgs=resolve;}),postResult=new Promise(resolve=>{releasePosts=resolve;});
 const f=fixture({orgResult,postResult}),render=f.render();
 for(let i=0;i<16;i++)await Promise.resolve();assert.deepEqual(f.calls,[{kind:'organizations',args:[1,6,'',null]},{kind:'entries',args:['','',6]},{kind:'entries',args:['','',6,true]}]);
 releaseOrgs({organizations,hasMore:false,page:1});releasePosts(entries);assert.ok((await render).includes('fixture-entry-0'));
});
test('query failures preserve the existing empty fallback and never print provider/private error details',async context=>{
 const logs=[];context.mock.method(console,'error',(...args)=>logs.push(args));
 const failed=Promise.reject(new Error('PRIVATE_DATABASE_ERROR'));const f=fixture({orgResult:failed});
 assert.match(await f.render(),/data-region-failed="true"/);assert.deepEqual(logs,[['homepage_organization_discovery_unavailable']]);
});

test('news photos remain visible at mobile sizes without a reserved publisher-logo column',async()=>{
 const f=fixture(),html=await f.render();
 const articles=[...html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/g)];assert.equal(articles.length,3);
 for(const [index,[,attributes,body]]of articles.entries()){
  assert.doesNotMatch(attributes,/grid-cols/);
  assert.equal((body.match(/<a\b/g)??[]).length,1,'one full-card article target');
  const org=Array.isArray(entries[index].organization)?entries[index].organization[0]:entries[index].organization;
  if(index===0)assert.ok(body.includes(escaped(org.name)));
  assert.ok(!body.includes(logo),'publisher logos never masquerade as article photos');
  if(index>0)assert.doesNotMatch(body,/<img\b/,'no image means compact text without a placeholder');
 }
 const thumbnail=f.images.find(image=>image.src.startsWith(picture));assert.ok(thumbnail);assert.doesNotMatch(thumbnail.className,/hidden|sm:block/);assert.equal(thumbnail.width,1280);assert.equal(thumbnail.height,960);
});

test('home forwards the selected topic to discovery and the full news destination',async()=>{
 const f=fixture({topic:'technology',country:'DE'}),html=await f.render();
 assert.ok(f.calls.some(call=>call.kind==='entries'&&call.args[0]==='DE'&&call.args[1]==='technology'));
 assert.match(html,/href="\/news\?country=auto&amp;topic=technology"/);
});


test('compact preview retains the full filtered destination without hidden carousel pages', async()=>{
 const posts=Array.from({length:10},(_,index)=>({...entries[index%entries.length],id:`extended-${index}`,slug:`extended-${index}`}));
 const f=fixture({posts}),html=await f.render();
 assert.equal(f.rails.length,0);
 assert.equal((html.match(/<article\b/g)??[]).length,4);
 assert.match(html,/href="\/news\?country=auto&amp;topic=all"/);
 assert.doesNotMatch(html,/overflow-y-auto|max-h-/);
});

test('homepage uses the Journal topic order and keeps a selection with no matches visible', async () => {
 const html = await fixture({topic:'industry',posts:[]}).render();
 assert.match(html, /data-facets="industry,technology,education"/);
});

test('briefs with the same topic stay together without displacing the illustrated lead', async () => {
 const posts = ['education','industry','networking','industry'].map((topic,index) => ({
  ...entries[index === 0 ? 0 : 2], id:`post-${index}`, slug:`post-${index}`, topic,
 }));
 const html = await fixture({posts}).render();
 assert.deepEqual([...html.matchAll(/href="\/news\/[^"]+\/(post-\d)"/g)].map(match => match[1]),
  ['post-0','post-3','post-1','post-2']);
});

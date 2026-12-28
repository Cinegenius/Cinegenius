import { SUPPORTED_LOCALES } from './i18n/locales.ts';
import * as ownedVideos from './owned-news-videos.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import * as icons from 'lucide-react';
import * as gallery from './news-gallery.ts';
import * as taxonomy from './organization-taxonomy.ts';
import * as protectedMedia from './protected-media.ts';
import {intlServerFor, translatorFor} from './i18n-test-fixture.mjs';
const css={default:new Proxy({},{get:(_,key)=>String(key)})};
function compile(file,mocks){const module={exports:{}};const code=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;new Function('require','module','exports',code)(name=>{assert.ok(Object.hasOwn(mocks,name),name);return mocks[name]},module,module.exports);return module.exports;}
const photo='/api/media/fixture/0123456789abcdef0123456789abcdef.webp';
const org={name:'Public source',slug:'public-source',logo_url:photo,private_contact:'PRIVATE_CONTACT_CANARY'};
const rows=Array.from({length:24},(_,i)=>({id:`entry-${i}`,slug:`entry-${i}`,title:`Public title ${i}`,summary:'Public summary',entry_type:i===7?'event':'news',topic:i===7?'education':'technology',starts_at:i===7?'2026-12-01T12:00:00Z':null,ends_at:i===7?'2026-12-01T14:00:00Z':null,created_at:'2026-12-18T12:00:00Z',image_url:[2,4,7,11].includes(i)?photo:null,image_gallery:null,moderation_status:'approved',city:null,organization:i%2?[org]:org,private_note:'PRIVATE_ENTRY_CANARY'}));
function fixture(locale='de'){
 const images=[];
 const MediaImage=compile('../components/MediaImage.tsx',{'react/jsx-runtime':jsx,'@/lib/protected-media':protectedMedia,'next/image':{default:p=>{images.push(p);return React.createElement('img',{src:p.src,alt:p.alt})}}}).default;
 const editorial=compile('../components/organizations/NewsEditorial.tsx',{'react/jsx-runtime':jsx,'next/link':{default:({children,...p})=>React.createElement('a',p,children)},'lucide-react':icons,'@/components/ListingImage':{default:MediaImage},'@/components/ContentTranslation':{TranslatedText:({children})=>children},'@/lib/owned-news-videos':ownedVideos,'./NewsVideoPreview':{default:()=>{throw new Error('ordinary news must not acquire a video')}},'./NewsBookmarks':{default:()=>null},'./NewsObservation':{default:()=>null},'@/lib/news-gallery':gallery,'./NewsTopicLinks':{default:()=>null},'./NewsEditorial.module.css':css});
 const Content=compile('../components/organizations/NewsDirectoryContent.tsx',{'react/jsx-runtime':jsx,'next/link':{default:({children,...p})=>React.createElement('a',p,children)},'next-intl/server':intlServerFor(locale),'@/lib/organization-taxonomy':taxonomy,'@/lib/news-gallery':gallery,'./NewsEditorial':editorial,'./NewsMemberInvitation':{default:()=>React.createElement('aside',{'data-member-invitation':true})},'./NewsDirectoryContent.module.css':css}).default;
 return {images,render:async(entries=rows, firstPage=false,sections=[])=>renderToStaticMarkup(await Content({entries,sections,now:new Date('2026-12-18T12:00:00Z'),previousHref:firstPage?null:'/news?country=DE&topic=technology&page=1',nextHref:'/news?country=DE&topic=technology&page=3'}))};
}
for(const locale of SUPPORTED_LOCALES)test(`${locale}: illustrated opening keeps all 24 approved entries exactly once, real dates, pagination and distinct publishers`,async()=>{
 const f=fixture(locale),html=await f.render();const ids=[...html.matchAll(/data-editorial-story="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,24);assert.equal(new Set(ids).size,24);assert.deepEqual(ids.slice(0,4),['entry-2','entry-0','entry-1','entry-3']);
 for(const r of rows)assert.ok(html.includes(`/news/public-source/${r.slug}`));assert.equal((html.match(/href="\/organizations\/public-source"/g)||[]).length,1);
 assert.match(html,/country=DE&amp;topic=technology&amp;page=1/);assert.match(html,/country=DE&amp;topic=technology&amp;page=3/);
 assert.ok(html.includes(renderToStaticMarkup(React.createElement(React.Fragment,null,translatorFor(locale,'Organizations')('status.ended')))));
 assert.doesNotMatch(html,/PRIVATE_CONTACT_CANARY|PRIVATE_ENTRY_CANARY/);assert.equal(f.images.length,5);assert.ok(f.images.every(i=>i.unoptimized&&i.src.endsWith('?size=thumbnail')));
});
test('empty and text-only pages have no invented photographs or placeholder sections',async()=>{const f=fixture(),empty=await f.render([]);assert.doesNotMatch(empty,/<article|<img/);assert.match(empty,/href="\/organizations"/);const html=await f.render(rows.map(r=>({...r,image_url:null,organization:{...org,logo_url:null}})));assert.equal((html.match(/data-editorial-story=/g)||[]).length,24);assert.doesNotMatch(html,/<img|class="placeholder/);});
test('credits retain original source, license and changes outside the article link without claiming a preview crop',async()=>{
 const r={...rows[0],image_url:photo,image_gallery:[{url:photo,creator:'Public creator',sourceUrl:'https://example.org/original',licenseName:'CC BY-SA 3.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',changes:'Orientation normalized',altText:'Entire poster'}]};
 const html=await fixture().render([r]);assert.match(html,/<details/);assert.match(html,/Public creator/);assert.match(html,/https:\/\/example.org\/original/);assert.match(html,/CC BY-SA 3.0/);assert.match(html,/Orientation normalized/);assert.doesNotMatch(html,/Vorschaubild zugeschnitten|cropped preview/);assert.match(html,/alt="Entire poster"/);
});
test('short pages and duplicate publisher rows preserve every result without extra reads',async()=>{for(const length of [1,2,3,4]){const html=await fixture().render(rows.slice(0,length));assert.equal((html.match(/data-editorial-story=/g)||[]).length,length);assert.equal((html.match(/href="\/organizations\/public-source"/g)||[]).length,1);}});

test('member invitation follows the lead once, only on a populated first page', async () => {
 const {render} = fixture();
 const first = await render(rows, true);
 assert.equal(first.match(/data-member-invitation/g)?.length, 1);
 assert.ok(first.indexOf('data-member-invitation') > first.indexOf('data-editorial-story="entry-3"'));
 assert.ok(first.indexOf('data-member-invitation') < first.indexOf('id="news-more-title"'));
 assert.doesNotMatch(await render(rows), /data-member-invitation/);
 assert.doesNotMatch(await render([], true), /data-member-invitation/);
});

test("all Journal topics stay grouped beyond the lead, with a separate fallback and no self-link", async () => {
 const order = taxonomy.JOURNAL_TOPICS;
 assert.deepEqual([...order].sort(), [...taxonomy.ORGANIZATION_TOPICS].sort());
 const mixed = rows.map((entry, index) => ({
  ...entry, topic: index === 23 ? null : order[index % order.length],
 }));
 const sections = order.map(value => ({ value, href: "/news?q=film&topic=" + value, active:value === "industry" }));
 const html = await fixture().render(mixed, true, sections);
 const groups = [...html.matchAll(/data-news-section="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
 assert.deepEqual(groups.map(match => match[1]), [...order, "latest"]);
 assert.equal(new Set([...html.matchAll(/data-editorial-story="([^"]+)"/g)].map(match => match[1])).size, rows.length);
 for (const [, topic, content] of groups) {
  for (const [, id] of content.matchAll(/data-editorial-story="([^"]+)"/g)) {
   assert.equal(mixed.find(row => row.id === id).topic ?? "latest",topic);
  }
  assert.equal(content.includes("/news?q=film&amp;topic=" + topic), !["latest","industry"].includes(topic));
 }
});

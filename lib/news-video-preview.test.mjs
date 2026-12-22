import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import * as icons from 'lucide-react';
import * as gallery from './news-gallery.ts';
import * as model from './owned-news-videos.ts';
import {translatorFor} from './i18n-test-fixture.mjs';
const css={default:new Proxy({},{get:(_,k)=>String(k)})},translation={TranslatedText:({children})=>children};
const publisher='1ee54b7e-58d8-4b7a-bc8d-598059034fdf';
const ids=['3af449b7-8c0c-5625-b5cf-82414704f96b','eaa21d8b-2cfb-5a07-9b1e-3f5e8ea2bc0a','cfa12df1-2533-5345-9943-1975e6d5285e'];
function compile(file,mocks){const m={exports:{}};const code=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;new Function('require','module','exports',code)(n=>{assert.ok(Object.hasOwn(mocks,n),n);return mocks[n]},m,m.exports);return m.exports;}
function render({id=ids[0],org=publisher,locale='de',variant='secondary',image='/api/media/fixture/0123456789abcdef0123456789abcdef.webp'}={}){
 const player=compile('../components/organizations/OwnedNewsVideo.tsx',{'react/jsx-runtime':jsx,'@/components/ContentTranslation':translation,'@/lib/owned-news-videos':model});
 const preview=compile('../components/organizations/NewsVideoPreview.tsx',{'react/jsx-runtime':jsx,'react':React,'next-intl':{useTranslations:ns=>translatorFor(locale,ns)},'lucide-react':icons,'./OwnedNewsVideo':player,'./NewsVideoPreview.module.css':css});
 const editorial=compile('../components/organizations/NewsEditorial.tsx',{'react/jsx-runtime':jsx,'next/link':{default:({children,...p})=>React.createElement('a',p,children)},'lucide-react':icons,'@/components/ListingImage':{default:({mediaSize,ambient,...p})=>React.createElement('img',p)},'@/components/ContentTranslation':translation,'./NewsBookmarks':{default:()=>null},'./NewsObservation':{default:()=>null},'@/lib/news-gallery':gallery,'@/lib/owned-news-videos':model,'./NewsVideoPreview':preview,'./NewsTopicLinks':{default:()=>null},'./NewsEditorial.module.css':css});
 return renderToStaticMarkup(React.createElement(editorial.NewsStory,{entry:{id,slug:id,title:'Own title',summary:'Own summary',image_url:image,organization:{id:org,name:'Publisher',slug:'publisher'}},variant,labels:{type:'News',read:'Open article',creator:'Creator',source:'Source',changes:'Changes'}}));
}
for(const id of ids)for(const variant of ['lead','brief','compact','secondary'])test(`${id}/${variant}: cover plays separately while text keeps its article link`,()=>{
 const html=render({id,variant});assert.match(html,/data-news-video-play/);assert.match(html,/data-news-video-inline="ready"/);assert.match(html,/<span class="play"/);assert.match(html,/Video · 0:/);assert.match(html,/<button[^>]+aria-label="Video abspielen: Own title"/);assert.match(html,new RegExp(`href="/news/publisher/${id}"`));assert.doesNotMatch(html,/<a\b[^>]*>(?:(?!<\/a>)[\s\S])*<button\b/);assert.doesNotMatch(html,/<dialog|aria-haspopup="dialog"|autoplay/i);assert.match(html,/preload="none"/);assert.ok(html.includes(model.ownedNewsVideo(publisher,id).src));
});
for(const options of [{id:'ordinary'},{org:'wrong-publisher'},{org:''}])test(`ordinary or mismatched publisher stays an ordinary article: ${JSON.stringify(options)}`,()=>{const html=render(options);assert.doesNotMatch(html,/data-news-video-play|<video/);assert.match(html,/<a/);});
test('missing cover still offers play and an accessible player without an empty image',()=>{const html=render({image:null});assert.match(html,/data-news-video-play/);assert.doesNotMatch(html,/<img|src=""/);});
for(const locale of ['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk','ar','sw'])test(`${locale}: play and format labels use current catalog`,()=>{const html=render({locale});const t=translatorFor(locale,'HomeNews');assert.ok(html.includes(t('playVideo')));assert.ok(html.includes(t('video')));});

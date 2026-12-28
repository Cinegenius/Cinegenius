import * as schoolSubjects from './school-subjects.ts';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import ts from 'typescript';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {createTranslator} from 'next-intl';import * as schools from './schools.ts';import {countryName} from './places/core.ts';
const require=createRequire(import.meta.url),messages=JSON.parse(readFileSync(new URL('../messages/de.json',import.meta.url),'utf8'));
const rows=Array.from({length:80},(_,i)=>({id:String(i),slug:'school-'+i,name:'School '+i,kind:i<60?'academy':'university',city:i%2?'Mexico City':'Berlin',place_country_code:i%2?'MX':'DE',logo_url:null,cover:'',subjects:'',subjectIds:i%2?['film-music','television']:['cinematography']}));
function load(schoolsShown=rows,withCourses=true){const mocks={'@/components/MediaImage':{default:({src})=>React.createElement('img',{src,alt:''})},'@/lib/public-page-metadata':{},'@/components/schools/SchoolFollowing':{default:()=>null},'./Schools.module.css':{},'react/jsx-runtime':require('react/jsx-runtime'),'next/link':{default:({children,...p})=>React.createElement('a',p,children)},'next-intl/server':{getLocale:async()=> 'de',getTranslations:async namespace=>createTranslator({locale:'de',messages,namespace})},'lucide-react':require('lucide-react'),'@/components/CompanyLogo':{default:()=>null},'@/components/PageHeader':{default:({title,children})=>React.createElement('header',{},title,children)},'@/lib/school-directory':{schoolDirectory:async()=>schoolsShown,schoolAgenda:async cards=>withCourses&&cards.length?[{school:cards[0],title:'Licht im Studio',start:'2030-01-16',kind:'workshop',id:'licht'}]:[]},'@/lib/schools':schools,'@/lib/school-subjects':schoolSubjects,'@/lib/places/core':{countryName}};
 function compile(file){const source=ts.transpileModule(readFileSync(new URL('../app/schools/'+file+(file==='school-filters'?'.ts':'.tsx'),import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,mod={exports:{}};new Function('require','module','exports',source)(n=>{const v=mocks[n];if(v&&typeof v==='object'&&v.default)return{__esModule:true,...v};return v??require(n)},mod,mod.exports);return mod.exports;}
 mocks['next/navigation']={useRouter:()=>({})};
 mocks['@/components/DirectoryChoices']=compile('../../components/DirectoryChoices');
 mocks['./school-filters']=compile('school-filters');
 mocks['./SchoolFilterToggle']=compile('SchoolFilterToggle');
 return compile('page').default;
}
const page=load(),html=async params=>renderToStaticMarkup(await page({searchParams:Promise.resolve(params)})),links=h=>[...h.matchAll(/href="\/schools\/(school-\d+)"/g)].map(m=>m[1]);
test('school landing page is worldwide, displays each school once, and omits empty institutional types',async()=>{
 const h=await html({});const ids=links(h);assert.equal(ids.length,12);assert.equal(new Set(ids).size,12);assert.ok(h.includes('Mexiko'));assert.ok(h.includes('Deutschland'));assert.ok(!h.includes('value="vocational"'));assert.ok(!h.includes('value="training"'));
});
test('country and type are explicit filters, and next-page links retain choices',async()=>{
 const h=await html({country:'MX',kind:'academy'});assert.equal(links(h).length,30);assert.ok(links(h).every(id=>Number(id.replace('school-',''))%2===1));
 const first=await html({kind:'academy'}),second=await html({kind:'academy',page:'2'});assert.equal(links(first).length,36);assert.equal(links(second).length,24);assert.equal(links(first).filter(id=>links(second).includes(id)).length,0);assert.ok(first.includes('kind=academy&amp;page=2'));
});
test('invalid or stale pages are bounded; no-results never shows unrelated schools',async()=>{
 assert.equal(links(await html({q:'no matching institution'})).length,0);
 assert.equal(links(await html({country:'JP'})).length,0);
 assert.deepEqual(links(await html({kind:'academy',page:'999999'})),links(await html({kind:'academy',page:'2'})));
});

test('subject filters use saved facets, include multi-discipline schools once, and keep choices on pagination',async()=>{
 const music=links(await html({subject:'film-music'}));assert.equal(music.length,36);assert.ok(music.every(id=>Number(id.replace('school-',''))%2===1));
 assert.equal(links(await html({subject:'film-music',page:'2'})).length,4);
 assert.ok((await html({subject:'film-music'})).includes('subject=film-music&amp;page=2'));
 assert.equal(links(await html({subject:'stunts'})).length,0);
 assert.ok(!(await html({})).includes('value="stunts"'));
 const camera=links(await html({q:'KammEra',country:'DE'}));assert.equal(camera.length,36);assert.ok(camera.every(id=>Number(id.replace('school-',''))%2===0));
 assert.equal(links(await html({subject:'film-music',q:'camera'})).length,0);
});

test('agenda links to the matching public school course and respects the narrowed directory', async () => {
 const page=await html({});
 assert.match(page,/Licht im Studio/);
 assert.match(page,/href="\/schools\/school-\d+#courses\/licht"/);
 assert.match(page,/datetime="2030-01-16"/i);
 assert.doesNotMatch(await html({country:'JP'}),/Licht im Studio|#courses\//);
});


test('grouped schools share one programme after all visible categories', async () => {
  const h = await html({});
  assert.equal((h.match(/data-school-group=/g) ?? []).length, 2);
  assert.equal((h.match(/data-school-agenda=/g) ?? []).length, 1);
  assert.ok(h.lastIndexOf('data-school-card=') < h.indexOf('data-school-agenda='));
  assert.match(h, /Akademien/);
  assert.match(h, /Hochschulen/);
  assert.doesNotMatch(h, /data-solo=|Berufsfachschulen/);
});

for (const count of [1, 2, 4, 5, 6, 7]) {
  test(`school category with ${count} entries keeps the alphabetical preview and course links`, async () => {
    const demo = rows.slice(0, count).reverse();
    const render = load(demo);
    const h = renderToStaticMarkup(await render({searchParams: Promise.resolve({})}));
    assert.equal(h.includes('data-solo='), count === 1);
    assert.equal((h.match(/data-school-group=/g) ?? []).length, 1);
    assert.equal((h.match(/data-school-heading=/g) ?? []).length, 2);
    assert.equal(h.includes('href="/schools?kind=academy"'), count > 6);
    assert.deepEqual(links(h), rows.slice(0, Math.min(count,6)).map(row => row.slug));
    assert.match(h, /href="\/schools\/school-0#courses\/licht"/);
  });
}

test('a single school without courses has no empty course section', async () => {
  const render = load([{...rows[0], cover:'/studio.jpg', name:'Hochschule für Filmgestaltung und Medienproduktion'}], false);
  const h = renderToStaticMarkup(await render({searchParams: Promise.resolve({})}));
  assert.match(h, /data-solo=/);
  assert.match(h, /src="\/studio.jpg"/);
  assert.match(h, /Hochschule für Filmgestaltung und Medienproduktion/);
  assert.doesNotMatch(h, /data-school-agenda=|#courses\//);
});

test('an empty directory renders no school groups or stale course links', async () => {
  const render = load([]);
  const h = renderToStaticMarkup(await render({searchParams: Promise.resolve({})}));
  assert.ok(h.includes(messages.Schools.empty));
  assert.doesNotMatch(h, /data-school-results=|data-school-agenda=|data-school-group=|#courses\//);
});

test('school filter disclosure counts only active selects and keeps them in the search form', async () => {
  const h = await html({q:'School',subject:'cinematography',kind:'academy',country:'DE'});
  const form = h.match(/<form[^>]*>(.*?)<\/form>/s)[1];
  assert.match(h, /type="button"[^>]*aria-controls="school-options" aria-expanded="false"/);
  assert.match(h, /<b>3<\/b>/);
  assert.equal((form.match(/type="search"/g) ?? []).length, 1);
  for (const name of ['subject','kind','country']) assert.equal(form.split('name="'+name+'"').length, 2);
  for (const label of [messages.Schools.disciplines.cinematography,messages.Schools.kinds.academy,'Deutschland']) {
    assert.ok(h.includes(renderToStaticMarkup(React.createElement('span',null,label))));
  }
  assert.match(h, /href="\/schools\?q=School&amp;country=DE&amp;kind=academy"/);
  assert.match(h, /href="\/schools\?q=School&amp;subject=cinematography&amp;country=DE"/);
  assert.match(h, /href="\/schools\?q=School&amp;subject=cinematography&amp;kind=academy"/);
  assert.match(h, /href="\/schools"/);
  assert.doesNotMatch(await html({q:'School'}), /<b>1<\/b>/);
  const empty = renderToStaticMarkup(await load([])({searchParams:Promise.resolve({})}));
  assert.doesNotMatch(empty, /aria-controls="school-options"/);
});

test('school subjects and types select either value once, preserving both selections on the next page', async () => {
  const h = await html({subject:['cinematography','film-music','unknown','cinematography'],kind:['academy','university']});
  assert.equal(links(h).length,36);
  assert.equal(new Set(links(h)).size,36);
  assert.match(h, /subject=cinematography&amp;subject=film-music&amp;kind=university&amp;kind=academy&amp;page=2/);
  assert.match(h, /type="hidden" name="subject" value="film-music"/);
  assert.match(h, /<b>4<\/b>/);
  assert.equal(links(await html({subject:['cinematography','film-music'],kind:'academy',country:'MX'})).length,30);
  const one = await html({subject:['television','film-music']});
  assert.equal(links(one).length,36);
  assert.equal(links(await html({subject:['television','film-music'],page:'2'})).length,4);
});
test('the full school list supplies only reachable subjects and countries and keeps a stale selection removable',async()=>{
 const mx=await html({country:'MX'});
 assert.match(mx,/value="film-music"/);assert.doesNotMatch(mx,/value="cinematography"/);
 const camera=await html({subject:'cinematography'});
 assert.match(camera,/value="DE"/);assert.doesNotMatch(camera,/value="MX"/);
 const empty=await html({subject:'cinematography',country:'MX'});
 assert.equal(links(empty).length,0);
 for(const option of ['DE','MX','cinematography','television']) assert.ok(empty.includes('value="'+option+'"'));
});

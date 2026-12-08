import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import ts from 'typescript';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {createTranslator} from 'next-intl';import * as schools from './schools.ts';import {countryName} from './places/core.ts';
const require=createRequire(import.meta.url),messages=JSON.parse(readFileSync(new URL('../messages/de.json',import.meta.url),'utf8'));
const rows=Array.from({length:80},(_,i)=>({id:String(i),slug:'school-'+i,name:'School '+i,kind:i<60?'academy':'university',city:i%2?'Mexico City':'Berlin',place_country_code:i%2?'MX':'DE',logo_url:null,cover:'',subjects:'Camera'}));
function load(){const mocks={'react/jsx-runtime':require('react/jsx-runtime'),'next/link':{default:({children,...p})=>React.createElement('a',p,children)},'next-intl/server':{getLocale:async()=> 'de',getTranslations:async namespace=>createTranslator({locale:'de',messages,namespace})},'lucide-react':{GraduationCap:()=>null,ArrowRight:()=>null},'@/components/CompanyLogo':{default:()=>null},'@/components/PageHeader':{default:({title,children})=>React.createElement('header',{},title,children)},'@/lib/school-directory':{schoolDirectory:async()=>rows},'@/lib/schools':schools,'@/lib/places/core':{countryName}};const source=ts.transpileModule(readFileSync(new URL('../app/schools/page.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,mod={exports:{}};new Function('require','module','exports',source)(n=>{const v=mocks[n];if(v&&typeof v==='object'&&v.default)return{__esModule:true,...v};return v??require(n)},mod,mod.exports);return mod.exports.default;}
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

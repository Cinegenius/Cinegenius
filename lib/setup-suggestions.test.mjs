import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NextIntlClientProvider} from 'next-intl';
import ts from 'typescript';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {messagesFor} from './i18n-test-fixture.mjs';
import * as plans from './setup-recommendations.ts';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../components/SetupSuggestions.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {compilerOptions:{
  target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX,
}}).outputText;
const mocks = {
  'next/link':{default:({href,children})=>React.createElement('a',{href},children)},
  '@/lib/setup-recommendations':plans,
};
const components = {};
new Function('require','exports',compiled)(name=>mocks[name] ?? require(name),components);
function render(props, locale='de') {
  const view = props.categories ? components.CompanySetupSuggestions : components.default;
  return renderToStaticMarkup(React.createElement(NextIntlClientProvider, {
    locale, messages: messagesFor(locale), timeZone:'UTC', onError(error){ throw error; },
  },React.createElement(view,props)));
}
function links(props) {
  return [...render(props).matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;', '&'));
}

test('company links open the intended studio, catalogue and service forms without losing the selected company', ()=>{
  const companyId='a&other=b';
  const company=(category,hasLocation=false)=>links({categories:[category],companyId,hasLocation});
  assert.deepEqual(company('fotostudio'),['/inserat?group=drehorte&company_id=a%26other%3Db','/spotlight/einreichen']);
  assert.deepEqual(company('fotostudio',true),['/spotlight/einreichen']);
  assert.deepEqual(company('animationsstudio'),['/company-dashboard?tab=services&company_id=a%26other%3Db','/spotlight/einreichen']);
  assert.deepEqual(company('lichtverleih'),['/inserat?group=marktplatz&department=licht&company_id=a%26other%3Db','/company-dashboard?tab=catalog&company_id=a%26other%3Db&department=licht']);
  assert.deepEqual(company('filmproduktion'),['/projects/neu','/inserat?group=jobs&company_id=a%26other%3Db']);
  assert.deepEqual(company('unbekannt'),[]);
});

test('personal actions preserve the chosen area, keep services separate and do not force a collection',()=>{
  assert.deepEqual(links({items:[{id:'fundus',area:'props'},{id:'marketplace',department:'requisiten'}]}),
    ['/dashboard/fundus?area=props','/inserat?group=marktplatz&department=requisiten']);
  assert.deepEqual(links({items:[{id:'animals'},{id:'spotlight'}]}),['/inserat?animal=1','/spotlight/einreichen']);
  assert.deepEqual(links({items:[{id:'services'}]}),['/inserat?group=marktplatz&department=dienstleistungen']);
  assert.deepEqual(links({items:[{id:'location'}]}),['/inserat?group=drehorte']);
  assert.deepEqual(links({items:[]}),[]);
});

for (const locale of SUPPORTED_LOCALES) {
  test(locale + ': every suggestion has a translated heading, description, action and skip option',()=>{
    for (const item of [
      ...['spotlight','projects','postJob','jobs','locations','location','services','animals','schools','news'].map(id=>({id})),
      {id:'spotlight',writer:true},{id:'location',studio:true},{id:'marketplace',department:'kamera'},
      {id:'fundus',area:'costume'},{id:'catalog',department:'licht'},
    ]) {
      const html=render({items:[item]},locale);
      assert.ok(html.includes('data-setup-suggestion="'+item.id+'"'));
      assert.match(html,/<h2 .*?<span>[^<]+<\/span>/);
      assert.match(html,/<p [^>]*>[^<]+<\/p>/);
      assert.match(html,/<a href="\/[^"]+"><span>[^<]+<\/span>/);
      assert.match(html,/<button type="button" class="min-h-11 text-text-secondary hover:underline">[^<]+<\/button>/);
    }
  });
}

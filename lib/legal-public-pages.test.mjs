import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createTranslator} from 'next-intl';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
import {REGISTRATION_TERMS_VERSION} from './registration-terms.ts';

const require=createRequire(import.meta.url);
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=new Map();
const Link=({href,children,...rest})=>React.createElement('a',{href,...rest},children);
const original=JSON.parse(read('messages/de.json')).LegalAuditOriginal;

async function render(route,locale,messages) {
  if(!source.has(route))source.set(route,ts.transpileModule(read('app/'+route+'/page.tsx'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},
  }).outputText);
  const translate=namespace=>createTranslator({namespace,locale,messages,onError:err=>{throw err}});
  const dependencies={
    'next-intl/server':{getTranslations:async namespace=>translate(namespace)},
    'next-intl':{useTranslations:translate},
    'next/link':Link,
    '@/components/PageHeader':()=>null,
    '@/components/SupportServiceNotice':{SupportServiceNotice:()=>null},
    '@/components/AnalyticsSettingsButton':()=>React.createElement('button',null,translate('AnalyticsPrivacy')('settings')),
    'react/jsx-runtime':require('react/jsx-runtime'),
  };
  const mod={exports:{}};
  new Function('require','exports','module',source.get(route))(name=>{
    assert.ok(Object.hasOwn(dependencies,name),name);return dependencies[name];
  },mod.exports,mod);
  return renderToStaticMarkup(await mod.exports.default());
}

for(const locale of SUPPORTED_LOCALES)test(locale+' keeps the published scope, contacts and optional consent separate',async()=>{
  const messages=JSON.parse(read('messages/'+locale+'.json'));
  assert.deepEqual(messages.LegalAuditOriginal,original);
  const [terms,privacy,rights,imprint]=await Promise.all(['agb','datenschutz','bildrechte','impressum'].map(route=>render(route,locale,messages)));
  if (locale === 'de') {
    assert.match(privacy, /Wir erfassen keine personenbezogenen Profilbesuche und bieten keine Besucherstatistik an/);
    assert.match(privacy, /Wir zeigen weder deinen Online-Status noch den Zeitpunkt deiner letzten Aktivität an/);
    assert.match(privacy, /bereits gespeicherte Zeitangaben bleiben verborgen/);
    assert.doesNotMatch(privacy, /Profilbesuche mehr|Status mehr an|Aktivitäts-Pings mehr/);
    assert.match(privacy, /Die Suche einschließlich Smart nutzt keine KI/);
  }
  assert.ok(privacy.includes('Betreiberpostfach von Markus Müller (markus@cinegenius.co)'));
  assert.ok(privacy.includes('Supportnachrichten erreichen uns unter hello@cinegenius.co'));
  assert.ok(privacy.includes('Google Workspace'));
  assert.ok(privacy.includes('Resend (Plus Five Five, Inc., USA)'));
  assert.ok(privacy.includes('Konto- oder Profileinrichtung sind derzeit ausgeschaltet'));
  assert.ok(privacy.includes('Abmeldelink in einer bereits erhaltenen Erinnerung'));
  assert.doesNotMatch(privacy, /Resend Inc\.|frühesten Zeitpunkte zwei und sechs Tage/);
  assert.doesNotMatch(privacy, /cinegenius\.co@gmail\.com/);
  assert.ok(terms.includes(REGISTRATION_TERMS_VERSION));
  assert.ok(terms.includes('Die Zustimmung zu den AGB umfasst keine Einwilligung in optionale Analysen oder den Newsletter.'));
  assert.ok(terms.includes(original.explicitAgreement));
  assert.ok(terms.includes(original.invalidTerms));
  assert.ok(terms.includes(original.statutoryClaims));
  assert.doesNotMatch(terms,/zeitlich unbeschränktes Nutzungsrecht|zugehörigen Marketingmaterialien|gelten die neuen AGB als akzeptiert/);
  for(const page of [terms,privacy,rights])assert.ok(page.includes(original.separateAdvertising));
  for(const page of [terms,privacy,imprint]){
    assert.match(page,/Markus Müller/);assert.match(page,/Mathias Schmidt/);
    assert.match(page,/href="mailto:hello@cinegenius.co"/);
  }
  for(const page of [privacy,imprint])for(const name of ['markus','mathias'])assert.ok(page.includes('href="mailto:'+name+'@cinegenius.co"'));
  assert.ok(privacy.includes(original.objection));assert.ok(privacy.includes(original.withdrawal));
  assert.ok(privacy.includes('id="rechte"'));assert.ok(terms.includes('id="nutzungsrechte"'));
  assert.ok(rights.includes('href="/agb#nutzungsrechte"'));assert.ok(rights.includes('href="/melden"'));
  assert.ok(terms.includes('href="/datenschutz#rechte"'));assert.ok(privacy.includes('href="/bildrechte"'));
});

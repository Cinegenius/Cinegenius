import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {Users} from 'lucide-react';
import {intlClientFor,translatorFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
const require=createRequire(import.meta.url);
function load(locale, search = '', file = 'AdminNavigation.tsx') {
 const source = ts.transpileModule(readFileSync(new URL('../components/admin/' + file,import.meta.url),'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
 }).outputText;
 const mod = {exports:{}};
 const mocks = {'next-intl': intlClientFor(locale), react: {...React, useState: initial => React.useState(initial === '' ? search : initial)}};
 new Function('require','module','exports',source)(name => mocks[name] ?? require(name),mod,mod.exports);
 return mod.exports;
}
const tabs=['reviews','overview','reports','verifications','users','accounts','started-offers','companies','organizations','listings','projects','bookings','media','support','newsletter','audit'];
test('every existing admin tab remains in exactly one group',()=>{const {ADMIN_NAV_GROUPS}=load('de');const grouped=ADMIN_NAV_GROUPS.flatMap(g=>g.tabs);assert.deepEqual([...grouped].sort(),[...tabs].sort());assert.equal(new Set(grouped).size,tabs.length);});
for(const locale of SUPPORTED_LOCALES)test('both admin navigation layouts retain destinations and support state: '+locale,()=>{
 const {AdminNavigation}=load(locale),t=translatorFor(locale,'AdminClarity');
 for(const mobile of [false,true]){
  const html=renderToStaticMarkup(React.createElement(AdminNavigation,{items:tabs.map(id=>({id,label:id,icon:Users,badge:id==='support'?3:0,badgeLabel:id==='support'?'3 unread':undefined,errorLabel:id==='support'?'Unavailable':undefined})),links:[{href:'/admin/places',label:'Places',group:'review'},{href:'/admin/listing-freshness',label:'Freshness',group:'content'},{href:'/mitgestalten/koordination',label:t('countryFeedback'),group:'review'}],activeTab:'accounts',onSelect(){},mobile}));
  assert.equal((html.match(/<button/g)||[]).length,18);assert.equal((html.match(/aria-current="page"/g)||[]).length,1);assert.match(html,/aria-label="3 unread"/);assert.match(html,/aria-label="Unavailable"/);
  for(const href of ['/admin/places','/admin/listing-freshness','/mitgestalten/koordination'])assert.equal(html.split('href="'+href+'"').length-1,1);
  assert.equal((html.match(/<details\b/g)||[]).length,mobile?1:0);
  assert.equal((html.match(/<summary\b/g)||[]).length,mobile?1:0);
  assert.doesNotMatch(html,/<nav\b[^>]*>[\s\S]*?<details\b/);
  assert.ok(html.includes(translatorFor(locale,'AdminWorkspace')('people').replaceAll('&','&amp;')));assert.ok(html.includes(t('groups.review').replaceAll('&','&amp;')));
 }
});

const {getLocalizedNavItems, getAdminNavLinks} = load('de', '', 'admin-navigation-model.ts');
function navigation({locale = 'de', search = '', subpage = false, restricted = false, mobile = false, activeTab = '', activeHref} = {}) {
 const {AdminNavigation} = load(locale, search);
 const t = translatorFor(locale);
 const items = restricted ? [] : getLocalizedNavItems(t).map(item => subpage ? {...item, href: '/admin?tab=' + item.id} : item);
 const links = restricted ? [{href:'/services/apps', group:'review', label:t('Apps.reviewTitle')}] : getAdminNavLinks(t);
 return renderToStaticMarkup(React.createElement(AdminNavigation, { items, links, activeTab, activeHref, mobile, onSelect(){} }));
}

test('overview exposes every destination directly, including job proposals under review', () => {
 const t = translatorFor('de');
 const links = getAdminNavLinks(t);
 const jobs = links.find(link => link.href === '/admin/job-proposals');
 assert.equal(jobs?.group, 'review');
 assert.equal(jobs.label, t('ExternalJobs.queue'));
 const expected = [...tabs, 'queue:company_equipment', 'queue:listing', ...links.map(link => link.href)].sort();
 for (const mobile of [false, true]) {
  const html = navigation({mobile, activeTab:'overview'});
  assert.doesNotMatch(html, /<(details|summary)\b/);
  const targets = [...html.matchAll(/data-admin-nav-target="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(targets.sort(), expected);
  assert.equal(new Set(targets).size, targets.length);
  const review = html.match(/<section\b[^>]*data-admin-nav-group="review"[^>]*>([\s\S]*?)<\/section>/);
  assert.match(review?.[1] ?? '', /href="\/admin\/job-proposals"/);
  const subpage = navigation({mobile, subpage:true, activeHref:jobs.href});
  assert.equal((subpage.match(/<summary\b/g) ?? []).length, mobile ? 1 : 0);
  assert.equal((subpage.match(/aria-current="page"/g) ?? []).length, 1);
  assert.match(subpage, /<a\b(?=[^>]*aria-current="page")(?=[^>]*href="\/admin\/job-proposals")/);
 }
});

test('only global menus offer the quick queues, before the full review tab, including on subpages', () => {
 for (const mobile of [false, true]) {
  const html = navigation({mobile});
  assert.doesNotMatch(html, /autofocus/i);
  assert.match(html, /data-admin-nav-search/);
  const equipment = html.indexOf('data-admin-nav-queue="company_equipment"');
  const listing = html.indexOf('data-admin-nav-queue="listing"');
  assert.ok(equipment > 0 && listing > equipment && listing < html.indexOf('data-admin-nav-target="reviews"'));
  assert.doesNotMatch(html, /href="\/admin\?tab=reviews/);
  const other = navigation({mobile, subpage: true});
  for (const queue of ['company_equipment', 'listing']) {
   assert.ok(other.includes('href="/admin?tab=reviews&amp;queue=' + queue + '"'));
  }
  const restricted = navigation({mobile, restricted: true});
  assert.match(restricted, /href="\/services\/apps"/);
  assert.doesNotMatch(restricted, /data-admin-nav-queue|href="\/admin|Schnellprüfung/);
  const empty = navigation({mobile, restricted: true, search: 'Equipment'});
  assert.match(empty, /role="status"/);
  assert.doesNotMatch(empty, /data-admin-nav-target|data-admin-nav-queue/);
 }
});

test('localized menu labels, group names, accented terms and common task names narrow only existing destinations', () => {
 const labels = new Map([
  ['Katalog', ['queue:company_equipment']], ['EQUIPMENT', ['queue:company_equipment']],
  ['anmeldung', ['accounts']], ['E-Mail', ['accounts']], ['Personen & Firmen', ['accounts','users','companies']],
  ['schnellprufung', ['queue:company_equipment','queue:listing']], ['Konto löschen', ['/admin/privacy-requests']],
  ['Inserate prüfen', ['queue:listing']], ['Jobvorschlage', ['/admin/job-proposals']], ['  NichtVorhanden999  ', []],
 ]);
 for (const [search,expected] of labels) {
  const html = navigation({search});
  const actual = [...html.matchAll(/data-admin-nav-target="([^"]*)"/g)].map(match => match[1]);
  assert.deepEqual(actual, expected, search);
  if (expected.length === 0) assert.match(html, /Kein Menüpunkt gefunden/);
 }
});

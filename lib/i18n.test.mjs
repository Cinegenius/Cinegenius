import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createTranslator} from 'next-intl';
import {resolveLocale,SUPPORTED_LOCALES,LANGUAGE_OPTIONS,appLocale,localeDirection} from './i18n/locales.ts';
import {mergeMessages} from './i18n/messages.ts';
import {localizeAuthMessage} from './i18n/auth-messages.ts';
import {flatten,compareCatalogs,responseTextInventory} from '../scripts/check-i18n.mjs';
test('manual locale wins over weighted browser preferences and invalid choices safely fall back',()=>{
 assert.equal(resolveLocale('en','de-DE,de;q=0.9'),'en');
 assert.equal(resolveLocale(null,'fr;q=1,en-GB;q=0.8,de;q=0.5'),'fr');
 assert.equal(resolveLocale('invalid','hu-HU'),'hu');
 assert.equal(resolveLocale(null,'en;q=0,de;q=0.4'),'de');
 assert.equal(resolveLocale(null,'fr'),'fr');
});
test('nested fallback preserves selected text, restores missing/empty entries, and does not mutate catalogs',()=>{
 const base={common:{yes:'Ja',no:'Nein'}},chosen={common:{yes:'Yes',no:''}};
 assert.deepEqual(mergeMessages(base,chosen),{common:{yes:'Yes',no:'Nein'}});
 assert.equal(chosen.common.no,'');assert.equal(base.common.yes,'Ja');
});
test('African browser preferences and explicit choices remain independent of country; unknown visitors receive English',()=>{
 for (const country of ['NG','KE','TZ','ZA','GH','MA','DZ','EG','ZZ','']) {
  for (const header of ['', '*', 'zu-ZA', 'am-ET', 'en;q=0']) assert.equal(resolveLocale(null,header,country),'en');
  assert.equal(resolveLocale(null,'ar-EG,en;q=.8',country),'ar');
  assert.equal(resolveLocale(null,'sw-KE,en;q=.8',country),'sw');
  for (const locale of SUPPORTED_LOCALES) assert.equal(resolveLocale(locale,'ar,en;q=.8',country),locale);
 }
 assert.equal(resolveLocale(null,'fr-SN','SN'),'fr');
 assert.equal(resolveLocale(null,'pt-AO','AO'),'pt-PT');
 assert.equal(localeDirection('ar-EG'),'rtl');
 for (const locale of SUPPORTED_LOCALES.filter(l=>l!=='ar')) assert.equal(localeDirection(locale),'ltr');
});
test('catalog gate detects missing and empty text, invalid ICU and changed variables while allowing grammatical plurals',()=>{
 assert.ok(compareCatalogs({a:'Hello {name}'},{a:'Hello {other}'}).some(p=>p.includes('mismatch')));
 assert.ok(compareCatalogs({a:'Hello'},{a:''}).some(p=>p.includes('empty')));
 assert.ok(compareCatalogs({a:'Hello'},{}).length);
 assert.ok(compareCatalogs({a:'Hello'},{a:'{bad'}).some(p=>p.includes('ICU')));
 assert.deepEqual(compareCatalogs({a:'{count, plural, one {item} other {items}}'},{a:'{count} položek'}),[]);
});
test('all supported catalogs have matching nonempty keys and variables, and auth recovery messages never expose identifiers',()=>{
 const catalogs=Object.fromEntries(SUPPORTED_LOCALES.map(l=>[l,JSON.parse(readFileSync(new URL(`../messages/${l}.json`,import.meta.url)))]));
 for(const locale of SUPPORTED_LOCALES){
  assert.deepEqual(compareCatalogs(flatten(catalogs.de),flatten(catalogs[locale])),[],locale);
  const t=createTranslator({locale,messages:catalogs[locale],namespace:'auth'});
  assert.equal(localizeAuthMessage('Die Passwörter stimmen nicht überein.',t),t('mismatch'));
  assert.ok(t('retrySeconds',{seconds:30}).includes('30'));
  assert.ok(!t('neutralReset').includes('{{'));
 }
});
test('locale refresh preserves the active path and does not hard-reload or key forms by locale',()=>{
 const source=readFileSync(new URL('../components/LanguageSwitcher.tsx',import.meta.url),'utf8');
 assert.ok(source.includes('router.refresh()'));assert.ok(!source.includes('location.reload'));
 assert.ok(source.includes('useLocale()'));
 const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8');
 assert.ok(layout.includes('getLocale()'));assert.ok(!layout.includes('key={locale}'));
});

test('catalog gate preserves rich-text tag names as well as interpolation arguments',()=>{
 assert.ok(compareCatalogs({a:'Read <original>{document}</original>'},{a:'Lire <link>{document}</link>'}).some(p=>p.includes('mismatch')));
 assert.deepEqual(compareCatalogs({a:'Read <original>{document}</original>'},{a:'Lees <original>{document}</original>'}),[]);
});
test('response inventory detects untranslated route/proxy copy and preserves only documented protocol tokens',()=>{
 const root=mkdtempSync(join(tmpdir(),'cinegenius-response-copy-'));
 try {
  const save=(relative,source)=>{const file=join(root,relative);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,source);};
  save('app/api/example/route.ts',`NextResponse.json({error: "Fehler beim Speichern"}); Response.json({message: "Please try again"}); NextResponse.json({error: "load"}); NextResponse.json({error: "invalid_request"}); NextResponse.json({error: t("translated")});`);
  save('app/api/organizations/route.ts',`NextResponse.json({error: "load"}); NextResponse.json({error: "Neue Meldung"});`);
  save('proxy.ts',`NextResponse.json({error: "No access"});`);
  const texts=responseTextInventory(root).map(entry=>entry.text).sort();
  assert.deepEqual(texts,['Fehler beim Speichern','Neue Meldung','No access','Please try again','load'].sort());
 } finally {rmSync(root,{recursive:true,force:true});}
});

 test('regional preferences normalize to the published catalog and retain manual priority',()=>{
 for(const [input,expected]of [['fr-CA','fr'],['pl-PL','pl'],['pt','pt-PT'],['pt-BR','pt-BR'],['PT_br','pt-BR'],['pt-BR-x-example','pt-BR'],['hi-IN','hi'],['ta-IN','ta'],['te-IN','te'],['tr-TR','tr'],['zh_CN','zh-Hans'],['zh-Hans-SG','zh-Hans'],['ja-JP','ja'],['ko-KR','ko'],['ru-RU','ru'],['uk-UA','uk']])assert.equal(appLocale(input),expected,input);
 assert.equal(appLocale('zh-Hant'),undefined,'Do not pretend a simplified catalog is traditional Chinese');
 assert.equal(resolveLocale('uk','ru-RU','RU'),'uk');
 assert.equal(resolveLocale(null,'en','JP'),'en');
 assert.equal(resolveLocale(null,'','JP'),'ja');
 assert.equal(resolveLocale(null,'','BR'),'pt-BR');
 assert.equal(resolveLocale(null,'','TR'),'tr');
 assert.equal(resolveLocale(null,'pt-PT','BR'),'pt-PT');
 assert.equal(resolveLocale('pt-BR','pt-PT','PT'),'pt-BR');
 assert.equal(resolveLocale(null,'ta-IN,hi;q=.5','IN'),'ta');
 assert.equal(resolveLocale('te','hi-IN','IN'),'te');
 assert.deepEqual(LANGUAGE_OPTIONS.map(({code})=>code), [...SUPPORTED_LOCALES]);
 assert.equal(new Set(LANGUAGE_OPTIONS.map(({label})=>label)).size, SUPPORTED_LOCALES.length);
 assert.equal(resolveLocale(null,'','MX'),'es');
 assert.equal(resolveLocale(null,'es-MX,es;q=0.9','DE'),'es');
 assert.equal(resolveLocale('hu','es-MX','MX'),'hu');
 assert.equal(resolveLocale(null,'fr-CH','CH'),'fr');
 assert.equal(resolveLocale(null,'it-CH','CH'),'it');
 assert.equal(resolveLocale(null,'','CH'),'de');
});

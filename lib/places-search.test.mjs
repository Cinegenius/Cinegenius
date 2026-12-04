import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import {searchPlaces} from './places/search.ts';
import {aliases,placeCatalog,resolvePlace,cityDistrictName,regionDisplayName,regionAliases} from './places/catalog.ts';
import {cityName,placeKey} from './places/core.ts';
import {SUPPORTED_LOCALES,isAppLocale} from './i18n/locales.ts';
// Baseline from production 80157220, retained to compare outputs and ordering.
export function previousSearch(country,region,query,locale){
 const q=placeKey(query.slice(0,120));
 const regions=placeCatalog.regions.filter(r=>r.country===country).map(r=>({id:r.id,name:regionDisplayName(r.id,locale),aliases:regionAliases(r)})).sort((a,b)=>a.name.localeCompare(b.name,locale));
 const cities=q.length<2?[]:placeCatalog.cities.filter(c=>c.country===country&&(!region||c.region===region)&&[c.names[locale]??cityName(c.id,c.name,locale),...aliases(c)].some(a=>placeKey(a).includes(q))).map(c=>({id:c.id,name:c.names[locale]??cityName(c.id,c.name,locale),canonicalName:c.name,regionId:c.region,district:cityDistrictName(c,locale),region:regions.find(r=>r.id===c.region)?.name??''})).sort((a,b)=>a.name.localeCompare(b.name,locale)||a.district.localeCompare(b.district,locale)||a.id.localeCompare(b.id)).slice(0,30);
 return{regions,cities};
}
for(const locale of SUPPORTED_LOCALES)test('catalogue query matches previous complete result and ordering: '+locale,()=>{
 for(const [country,region,q]of [['DE','','Mün'],['BR','','São'],['MX','','Mexico'],['MA','','Marr'],['GB','','Ashford'],['DE','DE:geonames:2950157','Berlin'],['DE','',''],['XX','','zz'],['DE','','a'.repeat(121)]])assert.deepEqual(searchPlaces(country,region,q,locale),previousSearch(country,region,q,locale),JSON.stringify([country,region,q,locale]));
});
test('cached response mutation and key churn cannot corrupt later countries, regions or locales',()=>{
 const expected=previousSearch('DE','','Mün','de');const first=searchPlaces('DE','','Mün','de');first.regions[0].name='changed';first.regions[0].aliases.length=0;first.cities.length=0;assert.deepEqual(searchPlaces('DE','','Mün','de'),expected);
 for(let n=0;n<200;n++)searchPlaces('DE','','no-result-'+n,'de');assert.deepEqual(searchPlaces('DE','','Mün','de'),expected);assert.deepEqual(searchPlaces('DE','wrong','Mün','en'),previousSearch('DE','wrong','Mün','en'));
});
function route(){const mod={exports:{}};const source=ts.transpileModule(readFileSync(new URL('../app/api/places/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',source)(name=>({'@/lib/i18n/locales':{isAppLocale},'next/server':{NextRequest,NextResponse},'@/lib/places/catalog':{resolvePlace},'@/lib/places/search':{searchPlaces}}[name]),mod,mod.exports);return mod.exports.GET}
test('only deterministic catalogue results are publicly cacheable; arbitrary resolve text and invalid locales stay private',async()=>{
 const get=route(),request=query=>new NextRequest('https://fixture.invalid/api/places?'+query,{headers:{Cookie:'cg_locale=fr; session=private',Authorization:'Bearer ignored'}});
 const publicResult=await get(request('country=DE&q=M%C3%BCn&locale=en'));assert.equal(publicResult.status,200);assert.match(publicResult.headers.get('Cache-Control'),/public/);assert.deepEqual(await publicResult.json(),searchPlaces('DE','','Mün','en'));
 for(const raw of ['Private studio address, DE','Berlin, DE','x'.repeat(350),'']){const result=await get(request(new URLSearchParams({resolve:raw,locale:'de',country:'BR',q:'São'})));assert.match(result.headers.get('Cache-Control'),/private, no-store/);assert.equal(result.headers.get('Vercel-CDN-Cache-Control'),'no-store');assert.deepEqual(await result.json(),resolvePlace(raw.slice(0,300)));}
 const bad=await get(request('locale=invalid&resolve=Berlin'));assert.equal(bad.status,400);assert.deepEqual(await bad.json(),{error:'locale'});assert.match(bad.headers.get('Cache-Control'),/no-store/);
});

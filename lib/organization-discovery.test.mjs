import * as publicNewsEditions from './public-news-editions.ts';
import * as browseGeography from './browse-geography.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as taxonomy from './organization-taxonomy.ts';
import * as region from './news-region.ts';
import {UNASSIGNED_COUNTRY} from './places/core.ts';
import * as browseCountry from './browse-country.ts';
function fixture(data=[],error=null,index=[]){
 const calls=[];const query={};
 for(const method of ['select','eq','or','order','range','limit','in','not','neq','abortSignal'])query[method]=(...args)=>{calls.push([method,...args]);return query;};
 query.then=(resolve,reject)=>Promise.resolve({data:typeof data==='function'?data(calls):data,error}).then(resolve,reject);
 const mod={exports:{}};
 const source=ts.transpileModule(readFileSync(new URL('./organization-discovery.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 new Function('require','module','exports',source)(name=>({'@/lib/public-news-editions':publicNewsEditions,'@/lib/news-language-server':{selectedNewsLocale:async()=>'de'},'@/lib/browse-geography':browseGeography,'server-only':{},'@/lib/browse-country':browseCountry,'@/lib/organization-taxonomy':taxonomy,'@/lib/news-region':region,'@/lib/places/core':{UNASSIGNED_COUNTRY},'@/lib/news-discovery':{newsDiscoveryIndex:async()=>index,regionalNews:(rows,country)=>rows.filter(row=>region.newsMatchesCountry(row,country))},'@/lib/db':{db:{from:table=>{calls.push(['from',table]);return query;}}}}[name]),mod,mod.exports);
 return {...mod.exports,calls};
}
test('personal organization links require active membership, explicit consent and approved organization',async()=>{
 const f=fixture();await f.publicOrganizationLinks({userId:'person'});
 for(const expected of [['from','organization_members'],['eq','user_id','person'],['eq','status','active'],['eq','public_profile',true],['eq','organization.moderation_status','approved']])assert.ok(f.calls.some(c=>JSON.stringify(c)===JSON.stringify(expected)));
});
test('company links require accepted association and approved organization',async()=>{
 const f=fixture();await f.publicOrganizationLinks({companyId:'company'});
 for(const expected of [['from','organization_company_links'],['eq','company_id','company'],['eq','status','accepted'],['eq','organization.moderation_status','approved']])assert.ok(f.calls.some(c=>JSON.stringify(c)===JSON.stringify(expected)));
});
test('directory is bounded and paginated, never requests account details',async()=>{
 const f=fixture(Array.from({length:25},(_,i)=>({id:String(i)})));const result=await f.organizationDiscovery(2);
 assert.equal(result.organizations.length,24);assert.equal(result.hasMore,true);
 assert.ok(f.calls.some(c=>c[0]==='range'&&c[1]===24&&c[2]===48));
 assert.ok(!f.calls.find(c=>c[0]==='select')[1].includes('email'));
});
test('home posts require both approvals and exclude expired events',async()=>{
 const f=fixture();await f.latestOrganizationEntries();
 assert.ok(f.calls.some(c=>c[0]==='eq'&&c[1]==='moderation_status'&&c[2]==='approved'));
 assert.ok(f.calls.some(c=>c[0]==='eq'&&c[1]==='organization.moderation_status'&&c[2]==='approved'));
 assert.ok(f.calls.some(c=>c[0]==='or'&&c[1].startsWith('entry_type.eq.news,ends_at.gte.') && c[1].includes('and(ends_at.is.null,starts_at.gte.')));
});
test('default preview requests three entries and the dates displayed on cards',async()=>{
 const f=fixture();await f.latestOrganizationEntries();
 assert.ok(f.calls.some(c=>c[0]==='limit'&&c[1]===3));
 assert.ok(f.calls.some(c=>c[0]==='select'&&c[1].includes('starts_at,ends_at,created_at')));
 assert.ok(f.calls.some(c=>c[0]==='select'&&c[1].includes('image_url,image_gallery')));
});
test('query errors are not converted to public fallback lists',async()=>{
 const f=fixture([],{message:'unavailable'});await assert.rejects(()=>f.organizationDiscovery());await assert.rejects(()=>f.publicOrganizationLinks({userId:'person'}));
});

test('topic filters run before the three-row limit, with both approvals rechecked',async()=>{
 const f=fixture([{id:'tech',topic:'technology'},{id:'changed',topic:'industry'}]);
 assert.deepEqual((await f.latestOrganizationEntries('','technology')).map(row=>row.id),['tech']);
 assert.ok(f.calls.some(c=>c[0]==='eq'&&c[1]==='topic'&&c[2]==='technology'));
 assert.ok(f.calls.some(c=>c[0]==='limit'&&c[1]===3));
});
test('regional topic selection finds an older matching post beyond the first three news items',async()=>{
 const base={organization:{place_country_code:'DE'}};
 const rows=[...Array.from({length:5},(_,i)=>({...base,id:`other-${i}`,topic:'industry'})),{...base,id:'tech',topic:'technology'}];
 const f=fixture([{...base,id:'tech',topic:'technology'},{organization:{place_country_code:'CH'},id:'moved',topic:'technology'}],null,rows);
 assert.deepEqual((await f.latestOrganizationEntries('DE','technology')).map(row=>row.id),['tech']);
 assert.deepEqual(f.calls.find(c=>c[0]==='in'),['in','id',['tech']]);
 const empty=fixture([],null,rows);assert.deepEqual(await empty.latestOrganizationEntries('DE','funding'),[]);
 assert.equal(empty.calls.length,0,'empty selection must not accidentally query unfiltered posts');
});


test('news paging requests at most twelve rows while preserving regional and topic filters',async()=>{
 const base={organization:{place_country_code:'DE'},topic:'technology'};
 const rows=Array.from({length:20},(_,index)=>({...base,id:`tech-${index}`}));
 const f=fixture([...rows,{id:'other-country',organization:{place_country_code:'CH'},topic:'technology'}],null,rows);
 const result=await f.latestOrganizationEntries('DE','technology',1000);
 assert.equal(result.length,12);
 assert.deepEqual(f.calls.find(call=>call[0]==='in'),['in','id',rows.slice(0,12).map(row=>row.id)]);
 assert.ok(f.calls.some(call=>call[0]==='limit'&&call[1]===12));
 assert.ok(f.calls.some(call=>call[0]==='eq'&&call[1]==='topic'&&call[2]==='technology'));
 assert.ok(f.calls.some(call=>call[0]==='eq'&&call[1]==='moderation_status'&&call[2]==='approved'));
 assert.ok(f.calls.some(call=>call[0]==='eq'&&call[1]==='organization.moderation_status'&&call[2]==='approved'));
 for(const [input,limit]of [[Number.NaN,3],[0,1],[4.9,4]]){
  const bounded=fixture(rows);assert.equal((await bounded.latestOrganizationEntries('','technology',input)).length,limit);
  assert.ok(bounded.calls.some(call=>call[0]==='limit'&&call[1]===limit));
 }
});


test('optional native news icon read passes its abort signal while keeping approval and country filters',async()=>{
 const f=fixture([]),controller=new AbortController();await f.organizationDiscovery(1,12,'MX',null,controller.signal);
 assert.ok(f.calls.some(c=>c[0]==='abortSignal'&&c[1]===controller.signal));
 assert.ok(f.calls.some(c=>c[0]==='eq'&&c[1]==='moderation_status'&&c[2]==='approved'));
 assert.ok(f.calls.some(c=>c[0]==='eq'&&c[1]==='place_country_code'&&c[2]==='MX'));
 assert.ok(f.calls.some(c=>c[0]==='range'&&c[1]===0&&c[2]===12));
});

test('illustrated preview filters covers before limiting, keeping both approvals and older matching regional candidates',async()=>{
 const base={organization:{place_country_code:'DE'},topic:'industry'};
 const rows=Array.from({length:20},(_,i)=>({...base,id:`candidate-${i}`}));
 const f=fixture([rows[19]],null,rows);const result=await f.latestOrganizationEntries('DE','industry',6,true);
 assert.deepEqual(result,[rows[19]]);
 assert.deepEqual(f.calls.find(c=>c[0]==='in'),['in','id',rows.map(r=>r.id)]);
 for(const expected of [['not','image_url','is',null],['neq','image_url',''],['limit',6],['eq','moderation_status','approved'],['eq','organization.moderation_status','approved']])assert.ok(f.calls.some(c=>JSON.stringify(c)===JSON.stringify(expected)));
});

test('large regional illustrated searches use small ID batches and stop at the requested number',async()=>{
 const base={organization:{place_country_code:'DE'},topic:'industry'};
 const rows=Array.from({length:610},(_,i)=>({...base,id:`row-${i}`}));
 const f=fixture(calls=>{const ids=calls.findLast(c=>c[0]==='in')[2];return rows.filter(r=>ids.includes(r.id)&&Number(r.id.slice(4))>=200).slice(0,6);},null,rows);
 const result=await f.latestOrganizationEntries('DE','industry',6,true);
 assert.deepEqual(result.map(r=>r.id),rows.slice(200,206).map(r=>r.id));
 assert.equal(f.calls.filter(c=>c[0]==='in').length,2);
 assert.ok(f.calls.filter(c=>c[0]==='in').every(c=>c[2].length<=200));
});

for (const withCover of [false,true]) test(`neutral news survives homepage ${withCover?'cover':'latest'} selection and final geography recheck`,async()=>{
 const neutral={id:'global',entry_type:'news',topic:'technology',organization:{region:''}};
 const local={...neutral,id:'de',place_country_code:'DE'};
 const moved={...neutral,id:'moved',place_country_code:'CH'};
 const f=fixture([neutral,local,moved],null,[neutral,local]);
 assert.deepEqual((await f.latestOrganizationEntries('KE','technology',6,withCover)).map(row=>row.id),['global']);
 assert.deepEqual(f.calls.find(c=>c[0]==='in'),['in','id',['global']]);
});

test('homepage uses an authored edition for news without changing event text or publication order', async () => {
  const base = {id:'f', title:'Original', summary:'Original summary', edition_title:'Die Premiere', edition_summary:'Im Kino', organization:{region:''}};
  const f = fixture([{...base,entry_type:'news'},{...base,id:'event',entry_type:'event'}]);
  const publicRows = await f.latestOrganizationEntries();
  assert.deepEqual(publicRows.map(r => [r.id, r.title, r.summary]), [['f','Die Premiere','Im Kino'],['event','Original','Original summary']]);
  assert.ok(publicRows.every(r => !('edition_title' in r)));
  const columns = f.calls.find(c => c[0]==='select')[1];
  assert.match(columns, /edition_title:language_editions->variants->de->>title/);
  assert.doesNotMatch(columns, /description/);
});

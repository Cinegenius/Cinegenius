import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
import ts from 'typescript';
import * as source from './website-sync/source.ts';
const require=createRequire(import.meta.url);
const url='https://school.example/seminars',now=Date.parse('2026-12-10T12:00:00Z');
const event=(extra={})=>({'@type':'EducationEvent',name:'Rigging course',startDate:'2027-03-16',endDate:'2027-03-21',url:'/register',...extra});
const extract=(data)=>source.extractWebsite(typeof data==='string'?data:JSON.stringify(data),url,now);
const ics=(lines)=>'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+(lines?'BEGIN:VEVENT\r\n'+lines+'\r\nEND:VEVENT\r\n':'')+'END:VCALENDAR';

test('public source URLs reject credentials, unsafe schemes and cross-site discovery',()=>{
 for(const value of ['http://school.example','javascript:alert(1)','https://u:p@school.example','https://school.example:8443','https://localhost','x'.repeat(2049)])assert.equal(source.websiteUrl(value),null);
 assert.equal(source.websiteUrl('/seminars#section',url),url);assert.equal(source.sameWebsite(url,'http://www.school.example/'),true);assert.equal(source.sameWebsite(url,'https://school.example.evil.test'),false);
 assert.deepEqual(source.discoveryLinks('<a href="/courses">Courses</a><a href="/courses">Again</a><a href="https://other.example/courses">Courses</a><a href="/privacy">Privacy</a>',url),['https://school.example/courses']);
});
test('structured events preserve original facts, cancellation and external booking links without executable markup',()=>{
 const result=extract({'@graph':[event({description:'<script>evil()</script><p>Bring gloves &amp; ID</p>',location:{name:'Würzburg'},eventStatus:'https://schema.org/EventCancelled',url:'https://tickets.example/course'})]});
 assert.equal(result.events.length,1);const e=result.events[0];assert.equal(e.text,'Bring gloves & ID');assert.equal(e.cancelled,true);assert.equal(e.location,'Würzburg');assert.equal(e.url,'https://tickets.example/course');assert.equal(e.expires,'2027-03-21T23:59:59.999Z');
});
test('invalid dates, ambiguous ids and malformed structured blocks never replace an existing schedule with a partial one',()=>{
 for(const data of [event({startDate:'2027-02-31'}),event({startDate:'wrong'}),event({endDate:'2027-01-01'}),[event({'@id':'same'}),event({'@id':'same',name:'Other'})],'<script type="application/ld+json">{broken</script>'])assert.throws(()=>extract(data),/source_invalid|source_ambiguous/);
});
test('duplicate event blocks collapse once; content hash ignores source ordering and unrelated content',()=>{
 const a=event(),b=event({name:'Sound',startDate:'2027-04-01',endDate:'2027-04-03'});
 assert.equal(extract([a,a,b]).events.length,2);assert.equal(extract([a,b]).hash,extract([b,a]).hash);assert.notEqual(extract(a).hash,extract(event({name:'Changed'})).hash);
 assert.equal(extract(event({startDate:'2025-01-01',endDate:'2025-01-02'})).events.length,0);
});
test('single-day calendar end is exclusive; empty complete calendars clear removed events',()=>{
 const result=extract(ics('UID:course-1\r\nSUMMARY:Sound workshop\r\nDTSTART;VALUE=DATE:20270316\r\nDTEND;VALUE=DATE:20270317\r\nDESCRIPTION:Line one\\nLine two'));
 assert.equal(result.events[0].date,'2027-03-16');assert.equal(result.events[0].text,'Line one\nLine two');assert.equal(extract(ics('')).events.length,0);
});
test('calendar recurrences, invalid dates and unsupported timezone rules fail clearly instead of inventing occurrences',()=>{
 const base='UID:course-1\r\nSUMMARY:Workshop\r\nDTSTART:20270316T100000Z';
 for(const data of [base+'\r\nRRULE:FREQ=WEEKLY',base+'\r\nRDATE:20270401T100000Z',base.replace('DTSTART:','DTSTART;TZID=Europe/Berlin:'),base.replace('20270316','20270231'),base+'\r\nDTEND:20270101T100000Z'])assert.throws(()=>extract(ics(data)),/source_unsupported|source_invalid/);
});
test('labelled school page preserves multi-part course blocks and removes obsolete dates without AI',()=>{
 const html='<h2>Rigging Level 2</h2><p>Dauer: 2 Blöcke</p><p>16.–21. März 2027 in Würzburg</p><p>13.–21. April 2027 in Würzburg</p><p>Kosten: 1000 Euro</p><h2>Old course</h2><p>Dauer: 1 Tag</p><p>10. Januar 2025</p><p>Kosten: 10 Euro</p><h2>Contact</h2><p>Call us</p>';
 const result=extract(html);assert.equal(result.events.length,1);assert.equal(result.events[0].title,'Rigging Level 2');assert.match(result.events[0].date,/März 2027[\s\S]*April 2027/);assert.equal(result.events[0].expires,'2027-04-21T23:59:59.999Z');
 assert.equal(extract('<h2>Old</h2><p>Dauer: 1 Tag</p><p>10. Januar 2025</p><p>Kosten: 10 Euro</p>').events.length,0);
});
test('unrelated page copy and oversized or unsupported sources are never published as courses',()=>{
 for(const body of ['<h2>About us</h2><p>Great school!</p>','x'.repeat(2_000_001),JSON.stringify(Array.from({length:101},(_,i)=>event({name:'Course '+i})))])assert.throws(()=>extract(body),/source_unsupported|source_large/);
});

function fetchFixture({addresses=[{address:'93.184.216.34',family:4}],pages=[{status:200,text:'ok'}]}={}){
 const calls=[];let lookups=0;
 const mocks={'server-only':{},'./source':source,'node:net':require('node:net'),'node:dns/promises':{lookup:async()=>{lookups++;return addresses}},'node:https':{request(u,options,callback){calls.push({url:u.href,options});const request=new EventEmitter();request.setTimeout=()=>request;request.destroy=error=>request.emit('error',error);request.end=()=>queueMicrotask(()=>{const p=pages[Math.min(calls.length-1,pages.length-1)],r=new EventEmitter();r.statusCode=p.status;r.headers={'content-type':p.type||'text/html',...p.headers};r.resume=()=>{};r.destroy=()=>{};callback(r);if(p.status===200){r.emit('data',Buffer.from(p.text));r.emit('end');}});return request;}}};
 const mod={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync('lib/website-sync/fetch.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(id=>mocks[id],mod,mod.exports);
 return{...mod.exports,calls,get lookups(){return lookups}};
}
test('network source rejects private and mixed DNS destinations before making any HTTP call',async()=>{
 const f=fetchFixture();for(const ip of ['127.0.0.1','10.0.0.1','172.16.2.3','169.254.169.254','192.168.0.1','100.64.0.1','0.0.0.0','224.0.0.1','::1','::ffff:127.0.0.1','fc00::1','fe80::1','2001:db8::1','2002:7f00:1::'])assert.equal(f.publicAddress(ip),false,ip);
 for(const addresses of [[{address:'127.0.0.1',family:4}],[{address:'93.184.216.34',family:4},{address:'10.0.0.1',family:4}]]){const mock=fetchFixture({addresses});await assert.rejects(()=>mock.fetchWebsite(url,url),/source_url/);assert.equal(mock.calls.length,0);}
 await assert.rejects(()=>f.fetchWebsite('https://127.0.0.1/',url),/source_url/);assert.equal(f.calls.length,0);
});
test('TLS request pins validated DNS address, retains host and never sends credentials',async()=>{
 const f=fetchFixture();assert.deepEqual(await f.fetchWebsite(url,url),{url,text:'ok'});const call=f.calls[0];assert.equal(call.url,url);assert.equal(call.options.agent,false);assert.equal(call.options.headers.Authorization,undefined);
 call.options.lookup('school.example',{all:true},(error,addresses)=>{assert.equal(error,null);assert.deepEqual(addresses,[{address:'93.184.216.34',family:4}]);});
 assert.equal(f.publicAddress('2606:4700:4700::1111'),true);
});
test('redirects must remain on the approved website; response size and content type are bounded',async()=>{
 const redirect=fetchFixture({pages:[{status:302,headers:{location:'https://other.example'}}]});await assert.rejects(()=>redirect.fetchWebsite(url,url),/source_url/);assert.equal(redirect.calls.length,1);
 for(const page of [{status:200,text:'x'.repeat(2_000_001)},{status:200,text:'x',type:'image/png'},{status:200,text:'x',headers:{'content-encoding':'gzip'}}])await assert.rejects(()=>fetchFixture({pages:[page]}).fetchWebsite(url,url),/source_large|source_type|source_encoding/);
 const stopped=fetchFixture();await assert.rejects(()=>stopped.fetchWebsite(url,url,AbortSignal.abort()),/source_timeout/);assert.equal(stopped.lookups,0);
});

test('a published start date alone is never invented as the end of a multi-day course',()=>{
 const result=extract('<h2>Rigging Level 1</h2><p>Dauer: 11 Tage</p><p>Start 06. April 2027</p><p>Kosten: auf Anfrage</p>');assert.equal(result.events.length,1);assert.equal(result.events[0].expires,null);assert.equal(result.events[0].date,'Start 06. April 2027');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {orderHomeCrew,HOME_CREW_ROTATION_MS as interval} from './home-crew-selection.ts';
const day=24*60*60*1000;
const now=Date.parse('2026-11-20T12:00:00Z');
const row=(id,age)=>({user_id:id,created_at:new Date(now-age).toISOString()});
test('registration dates do not influence homepage selection, including the first day',()=>{
 const rows=[row('old',day+1),row('recent',1000),row('newest',0),row('last-second',day-1),row('expired',day)];
 const ordered=orderHomeCrew(rows,now).map(p=>p.user_id);
 const changed=rows.map((profile,index)=>({...profile,created_at:new Date(now-(rows.length-index)*day*100).toISOString()}));
 assert.deepEqual(ordered,orderHomeCrew(changed,now).map(p=>p.user_id));
 assert.deepEqual(ordered,orderHomeCrew(rows.map(({user_id})=>({user_id})),now).map(p=>p.user_id));
});
test('older profiles rotate without mutating records, and remain stable during a time window',()=>{
 const rows=Array.from({length:40},(_,i)=>row(`old-${i}`,day*100+i));const before=JSON.stringify(rows);
 const ids=time=>orderHomeCrew(rows,time).map(p=>p.user_id);
 assert.deepEqual(ids(now),ids(now+interval-1));assert.notDeepEqual(ids(now),ids(now+interval));
 assert.deepEqual(ids(now),orderHomeCrew([...rows].reverse(),now).map(p=>p.user_id));assert.equal(JSON.stringify(rows),before);
 const seen=new Set();for(let i=0;i<96;i++)for(const id of ids(now+i*interval).slice(0,10))seen.add(id);
 assert.equal(seen.size,40);
});
test('bad and future dates do not get new-member priority; duplicate identities are removed',()=>{
 const rows=[{user_id:'invalid',created_at:'not-a-date'},{user_id:'missing'},row('future',-1),row('new',10),row('new',100),{user_id:''}];
 const out=orderHomeCrew(rows,now);assert.equal(out.length,4);assert.equal(new Set(out.map(p=>p.user_id)).size,4);
 assert.deepEqual(orderHomeCrew([],now),[]);
});

test('the entire country participates equally regardless of the visitor city or region',()=>{
 const rows=Array.from({length:80},(_,i)=>({...row(`member-${i}`,i<40?day*200:1000),
   place_country_code:'DE',place_region_id:i<20?'DE:BY':'DE:BE',place_city_id:i<20?'munich':'berlin'}));
 const ids=preferred=>orderHomeCrew(rows,now,preferred).slice(0,10).map(p=>p.user_id);
 const country={country:'DE',region:'',city:''};
 assert.deepEqual(ids({...country,region:'DE:BY',city:'munich'}),ids(country));
 assert.deepEqual(ids({...country,region:'DE:BE',city:'berlin'}),ids(country));
 assert.deepEqual(ids(country),ids(null),'all profiles in one country have the same chance');
 const seen=new Set();
 for(let i=0;i<96;i++)for(const p of orderHomeCrew(rows,now+i*interval,country).slice(0,10))seen.add(p.user_id);
 assert.equal(seen.size,rows.length,'older and newer profiles from every city enter the selection');
});

test('homepage alternates own country and other countries across markets, filling shortages without invented locations',()=>{
 const markets=['MX','IT','ES','FR','CH','AT','HU','DE','MA','BR','JP'];
 const rows=markets.flatMap(country=>Array.from({length:12},(_,i)=>({user_id:`${country}-${i}`,place_country_code:country})));
 rows.push({user_id:'unknown-place',place_country_code:null});
 for(const country of markets){
  const preferred={country,city:'any-city',region:'any-region'};
  const mixed=orderHomeCrew(rows,now,preferred).slice(0,10);
  assert.deepEqual(mixed.map(row=>row.place_country_code===country),[true,false,true,false,true,false,true,false,true,false]);
  assert.ok(mixed.every(row=>row.place_country_code),'unknown countries are not international slots');
  const smallPool=rows.filter(row=>row.place_country_code!==country||row.user_id===`${country}-0`);
  const selected=orderHomeCrew(smallPool,now,preferred).slice(0,10);
  assert.equal(selected.length,10);assert.equal(selected[0].user_id,`${country}-0`);
  assert.equal(new Set(selected.map(row=>row.user_id)).size,10);
 }
 const noMatch=orderHomeCrew(rows,now,{country:'US',city:'',region:''});
 assert.equal(noMatch.at(-1).user_id,'unknown-place');
 assert.deepEqual(noMatch.filter(row=>row.place_country_code),orderHomeCrew(rows.filter(row=>row.place_country_code),now));
 assert.deepEqual(orderHomeCrew(rows,now,{country:'',city:'',region:''}),orderHomeCrew(rows,now));
});

test('the country alternation stays stable within a window and rotates both sets on later visits',()=>{
 const rows=['DE','BR','MX','MA'].flatMap(country=>Array.from({length:20},(_,i)=>({user_id:`${country}-${i}`,place_country_code:country})));
 const preferred={country:'DE',city:'munich',region:'DE:BY'},before=JSON.stringify(rows);
 const ids=time=>orderHomeCrew(rows,time,preferred).slice(0,10).map(row=>row.user_id);
 assert.deepEqual(ids(now),ids(now+interval-1));assert.notDeepEqual(ids(now),ids(now+interval));
 assert.deepEqual(ids(now),orderHomeCrew([...rows].reverse(),now,preferred).slice(0,10).map(row=>row.user_id));
 assert.equal(JSON.stringify(rows),before);
});

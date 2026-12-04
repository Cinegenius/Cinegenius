import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {FavoriteStatusStore} from './favorite-status-store.ts';
const response=(body,status=200)=>Response.json(body,{status});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve}};
const settle=()=>wait(15);
test('default browser transport never binds fetch to the store instance',async t=>{
 const original=globalThis.fetch;let value,calls=0;
 globalThis.fetch=async function(){assert.ok(this===undefined||this===globalThis,'browser fetch rejects an unrelated receiver');calls++;return response({favorited:['item']})};
 const store=new FavoriteStatusStore('account-A');t.after(()=>{store.dispose();globalThis.fetch=original});store.subscribe('item',v=>value=v);await settle();assert.equal(calls,1);assert.equal(value.value,true);assert.equal(value.error,null);
});
function setup(handler){const calls=[],values=new Map();const store=new FavoriteStatusStore('account-A',async(url,options)=>{calls.push({url,options});return handler(url,options)});return{store,calls,values,add(id){return store.subscribe(id,state=>values.set(id,state))}};}
test('24 cards plus a duplicate use one private read and correctly receive true and false',async t=>{
 const f=setup(async()=>response({favorited:['offer-2']}));t.after(()=>f.store.dispose());for(let n=0;n<24;n++)f.add('offer-'+n);let duplicate;f.store.subscribe('offer-2',v=>duplicate=v);await settle();
 assert.equal(f.calls.length,1);const {url,options}=f.calls[0];assert.equal(new URL(url,'https://test').searchParams.get('ids').split(',').length,24);assert.equal(options.cache,'no-store');assert.equal(options.headers['X-Favorites-Account'],'account-A');assert.equal(duplicate.value,true);assert.equal(f.values.get('offer-3').value,false);assert.equal(f.values.get('offer-3').known,true);
});
test('large batches honor URL and count bounds without dropping long IDs',async t=>{
 const f=setup(async()=>response({favorited:[]}));t.after(()=>f.store.dispose());for(let n=0;n<650;n++)f.add('x'.repeat(120)+n);await settle();const ids=f.calls.flatMap(c=>{assert.ok(c.url.length<6100);const ids=new URL(c.url,'https://test').searchParams.get('ids').split(',');assert.ok(ids.length<=300);return ids});assert.equal(new Set(ids).size,650);assert.ok([...f.values.values()].every(v=>v.known));
});
test('a late GET cannot undo a mutation; duplicate controls share pending and result',async t=>{
 const old=deferred(),write=deferred();const f=setup(async(_url,o)=>o.method==='POST'?write.promise:old.promise);t.after(()=>f.store.dispose());f.add('item');let duplicate;f.store.subscribe('item',v=>duplicate=v);await settle();const first=f.store.toggle('item','prop');void f.store.toggle('item','prop');assert.equal(duplicate.pending,true);assert.equal(f.calls.filter(c=>c.options.method==='POST').length,1);write.resolve(response({isFavorited:true,listingId:'item'}));await first;old.resolve(response({favorited:[]}));await settle();assert.equal(duplicate.value,true);assert.equal(f.values.get('item').value,true);
});
for(const initial of [false,true])test('lost mutation acknowledgement retries explicit desired state '+initial,async t=>{
 let saved=initial,lose=true;const actions=[];const f=setup(async(_url,o)=>{if(o.method!=='POST')return response({favorited:saved?['item']:[]});const {action}=JSON.parse(o.body);actions.push(action);saved=action==='add';if(lose){lose=false;throw Error('lost response')}return response({isFavorited:saved,listingId:'item'})});t.after(()=>f.store.dispose());f.add('item');await settle();await f.store.toggle('item','prop');assert.equal(f.values.get('item').value,initial);f.store.refresh();await settle();assert.equal(actions.length,1);await f.store.toggle('item','prop');assert.equal(saved,!initial);assert.equal(f.values.get('item').value,!initial);assert.deepEqual(actions,initial?['remove','remove']:['add','add']);
});
test('errors are visible and retry is a single fresh read, never a cached false',async t=>{
 let failed=true;const f=setup(async()=>failed?response({},503):response({favorited:['item']}));t.after(()=>f.store.dispose());f.add('item');await settle();assert.equal(f.values.get('item').known,false);assert.equal(f.values.get('item').error,'read');failed=false;f.store.refresh('item');await settle();assert.equal(f.values.get('item').value,true);assert.equal(f.calls.length,2);
});
test('unsubscribe/dispose cancels old session reads; a replacement session cannot receive late results',async t=>{
 const old=deferred();const f=setup(async()=>old.promise);f.add('item');await settle();f.store.dispose();assert.equal(f.calls[0].options.signal.aborted,true);const next=setup(async()=>response({favorited:[]}));t.after(()=>next.store.dispose());next.add('item');await settle();old.resolve(response({favorited:['item']}));await settle();assert.equal(next.values.get('item').value,false);assert.equal(f.values.get('item').known,false);
});
test('unmounted card replacement does not receive its predecessors response or retain private status',async t=>{
 const old=deferred();let n=0;const f=setup(async()=>++n===1?old.promise:response({favorited:[]}));t.after(()=>f.store.dispose());const remove=f.add('item');await settle();remove();f.add('item');await settle();old.resolve(response({favorited:['item']}));await settle();assert.equal(f.values.get('item').value,false);
});
test('newer refresh wins, malformed/foreign IDs and wrong mutation acknowledgements fail closed',async t=>{
 const old=deferred();let n=0;const f=setup(async(_url,o)=>o.method==='POST'?response({isFavorited:true,listingId:'other'}):++n===1?old.promise:n===2?response({favorited:['item']}):response({favorited:['foreign']}));t.after(()=>f.store.dispose());f.add('item');await settle();f.store.refresh();await settle();old.resolve(response({favorited:[]}));await settle();assert.equal(f.values.get('item').value,true);f.store.refresh();await settle();assert.equal(f.values.get('item').error,'read');assert.equal(f.values.get('item').value,true);await f.store.toggle('item','prop');assert.equal(f.values.get('item').error,'write');assert.equal(f.values.get('item').value,true);
});

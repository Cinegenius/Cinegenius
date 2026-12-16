import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createFavoritesBatchReader} from './favorites-batch.ts';

const signal = () => new AbortController().signal;
const ids = url => new URL(url, 'https://cinegenius.co').searchParams.get('ids').split(',');
const deferred = () => { let resolve; const promise = new Promise(done => {resolve=done}); return {promise,resolve}; };

test('24 visible cards use one private account-bound request and retain each state', async () => {
  const calls=[];
  const read=createFavoritesBatchReader(async(url,init)=>{calls.push({url,init});return Response.json({favorited:['offer2','offer9']});});
  const values=await Promise.all(Array.from({length:24},(_,i)=>read('owner','session','offer'+i,signal())));
  assert.equal(calls.length,1);assert.equal(ids(calls[0].url).length,24);
  assert.equal(calls[0].init.cache,'no-store');assert.equal(calls[0].init.headers['X-Favorites-Account'],'owner');
  assert.deepEqual(values,Array.from({length:24},(_,i)=>i===2||i===9));
});
test('duplicate cards share an ID while separate accounts and sessions never share batches', async () => {
  const calls=[];const read=createFavoritesBatchReader(async(url,init)=>{calls.push({url,init});return Response.json({favorited:init.headers['X-Favorites-Account']==='one'?['offer']:[]});});
  assert.deepEqual(await Promise.all([read('one','a','offer',signal()),read('one','a','offer',signal()),read('two','a','offer',signal()),read('one','b','offer',signal())]),[true,true,false,true]);
  assert.equal(calls.length,3);calls.forEach(call=>assert.deepEqual(ids(call.url),['offer']));
});
test('later mounts read fresh values, including after writes in another view', async () => {
  let saved=true,calls=0;const read=createFavoritesBatchReader(async()=>{calls++;return Response.json({favorited:saved?['offer']:[]});});
  assert.equal(await read('one','a','offer',signal()),true);saved=false;
  assert.equal(await read('one','a','offer',signal()),false);assert.equal(calls,2);
});
test('large grids use bounded URLs without dropping any IDs', async () => {
  const calls=[];const read=createFavoritesBatchReader(async(url)=>{calls.push(url);return Response.json({favorited:ids(url)});});
  const values=await Promise.all(Array.from({length:101},(_,i)=>read('one','a',String(i).padStart(128,'a'),signal())));
  assert.equal(calls.length,3);assert.equal(values.filter(Boolean).length,101);
  calls.forEach(url=>{assert.ok(url.length<6000);assert.ok(ids(url).length<=40);});
});
test('unmounting before flush cancels the reader and makes no server request', async () => {
  let calls=0;const read=createFavoritesBatchReader(async()=>{calls++;return Response.json({favorited:[]});});
  const controller=new AbortController();const pending=assert.rejects(read('one','a','offer',controller.signal),{name:'AbortError'});
  controller.abort();await pending;await delay(5);assert.equal(calls,0);
});
test('one card unmount does not cancel a batch needed by another card', async () => {
  const response=deferred();let requestSignal;const read=createFavoritesBatchReader(async(_url,init)=>{requestSignal=init.signal;return response.promise;});
  const first=new AbortController();const canceled=assert.rejects(read('one','a','first',first.signal),{name:'AbortError'});
  const remaining=read('one','a','second',signal());await delay(5);first.abort();
  assert.equal(requestSignal.aborted,false);response.resolve(Response.json({favorited:['second']}));
  await canceled;assert.equal(await remaining,true);
});
test('all subscribers unmounting cancels the active request', async () => {
  let requestSignal;const read=createFavoritesBatchReader(async(_url,init)=>{requestSignal=init.signal;return new Promise((_resolve,reject)=>init.signal.addEventListener('abort',()=>reject(new Error('aborted'))));});
  const controller=new AbortController();const canceled=assert.rejects(read('one','a','offer',controller.signal),{name:'AbortError'});
  await delay(5);controller.abort();await canceled;assert.equal(requestSignal.aborted,true);
});
for (const [name,body,status] of [['HTTP failure',{},503],['missing array',{},200],['wrong types',{favorited:[true]},200],['unexpected ID',{favorited:['foreign']},200]]) {
  test(name+' reaches every current reader; the next attempt can recover',async()=>{
    let fail=true;const read=createFavoritesBatchReader(async()=>Response.json(fail?body:{favorited:['offer']},{status:fail?status:200}));
    const results=await Promise.allSettled([read('one','a','offer',signal()),read('one','a','other',signal())]);
    assert.ok(results.every(result=>result.status==='rejected'));fail=false;
    assert.equal(await read('one','a','offer',signal()),true);
  });
}

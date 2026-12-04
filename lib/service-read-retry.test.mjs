import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceReadRetry} from './service-read-retry.ts';

const busy={error:{code:'55P03',message:'service_busy'},data:null};
const denied={error:{code:'42501',message:'forbidden'},data:null};
test('short contention recovers through another fully authorized read',async()=>{
 let calls=0;
 const result=await serviceReadRetry(true,async()=>++calls===1?busy:{error:null,data:['allowed offer']});
 assert.equal(calls,2);assert.deepEqual(result.data,['allowed offer']);
});
test('a revoked permission during retry remains denied',async()=>{
 let calls=0;
 assert.equal(await serviceReadRetry(true,async()=>++calls===1?busy:denied),denied);
 assert.equal(calls,2);
});
test('continuing contention stops after three attempts',async()=>{
 let calls=0;
 assert.equal(await serviceReadRetry(true,async()=>{calls++;return busy;}),busy);
 assert.equal(calls,3);
});
test('writes, real denials, other locks and network failures never retry',async()=>{
 for(const [read,result]of [[false,busy],[true,denied],[true,{error:{code:'55P03',message:'other_lock'}}],[true,{error:null,data:[]}]] ){
  let calls=0;assert.equal(await serviceReadRetry(read,async()=>{calls++;return result;}),result);assert.equal(calls,1);
 }
 let calls=0;await assert.rejects(()=>serviceReadRetry(true,async()=>{calls++;throw Error('network');}),/network/);assert.equal(calls,1);
});

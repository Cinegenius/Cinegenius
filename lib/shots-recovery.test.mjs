import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readShotReceipt,saveShotReceipt,clearShotReceipt} from './shots-recovery.ts';
const id='00000000-0000-4000-8000-000000000001';
test('tab receipt survives remount only for its exact account/session without retaining media',()=>{
 const data=new Map(),store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 saveShotReceipt(store,'owner','session',id,1000);assert.equal(readShotReceipt(store,'owner','session',1001),id);
 assert.equal(readShotReceipt(store,'other','session',1001),null);assert.equal(readShotReceipt(store,'owner','changed',1001),null);
 assert.equal(readShotReceipt(store,'owner','session',0),null);assert.equal(readShotReceipt(store,'owner','session',1000+49*3600000),null);
 assert.deepEqual(Object.keys(JSON.parse([...data.values()][0])).sort(),['account','at','requestId','session']);
 clearShotReceipt(store,'other','session');assert.equal(data.size,1);clearShotReceipt(store,'owner','session');assert.equal(data.size,0);
 const blocked={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};
 assert.equal(readShotReceipt(blocked,'owner','session'),null);saveShotReceipt(blocked,'owner','session',id);clearShotReceipt(blocked,'owner','session');
});

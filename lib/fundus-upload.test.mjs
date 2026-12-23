import test from 'node:test';
import assert from 'node:assert/strict';
import {uploadFundusImage} from './fundus-upload.ts';

const picture = new File(['test'], 'costume.webp', {type:'image/webp'});
const limited = seconds => new Response(null,{status:429,headers:seconds===null?{}:{'Retry-After':String(seconds)}});
function transport(t, results) {
  const attempts=[];
  t.mock.timers.enable({apis:['setTimeout']});
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(url,'/api/upload');assert.equal(init.method,'POST');
    assert.equal(init.body.get('file'),picture);
    assert.match(init.body.get('upload_id'),/^[a-f0-9]{32}$/);
    attempts.push(init.body.get('upload_id'));
    return results.shift();
  });
  return attempts;
}

test('one bounded retry respects the full cooldown, uses the original upload id and never loops on 429', async t=>{
  const attempts=transport(t,[limited(20),limited(30),Response.json({ok:true})]);
  const controller=new AbortController(), waiting=Promise.withResolvers();
  const result=uploadFundusImage(picture,controller.signal,waiting.resolve);
  assert.equal(await waiting.promise,20);
  t.mock.timers.tick(19_999);await Promise.resolve();assert.equal(attempts.length,1);
  t.mock.timers.tick(1);assert.equal((await result).status,429);
  assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1]);
  assert.equal((await uploadFundusImage(picture,controller.signal,assert.fail)).status,200);
  assert.notEqual(attempts[0],attempts[2]);
});

test('an aborted batch cannot retry or upload with the next session', async t=>{
  const attempts=transport(t,[limited(null)]);
  const controller=new AbortController(),waiting=Promise.withResolvers();
  const result=uploadFundusImage(picture,controller.signal,waiting.resolve);
  assert.equal(await waiting.promise,61);
  controller.abort();
  await assert.rejects(result,{name:'AbortError'});
  await assert.rejects(uploadFundusImage(picture,controller.signal,assert.fail),{name:'AbortError'});
  t.mock.timers.tick(70_000);
  assert.equal(attempts.length,1);
});

test('a long retry interval, a validation error and an unknown server failure are returned without duplicating writes', async t=>{
  const attempts=transport(t,[limited(90),new Response(null,{status:422}),new Response(null,{status:503})]);
  const controller=new AbortController();
  for(const status of [429,422,503])assert.equal((await uploadFundusImage(picture,controller.signal,assert.fail)).status,status);
  assert.equal(attempts.length,3);
});

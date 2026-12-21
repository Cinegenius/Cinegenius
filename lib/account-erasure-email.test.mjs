import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmailHarness, htmlEscape, LOCALES, TEST_TO} from './email-test-harness.mjs';

const id='64e2fb52-a72d-4a8d-8640-c43b010e93c7';
const active={kind:'active',email:TEST_TO};
function fixture(options){
 const harness=createEmailHarness(options);
 return {...harness,...harness.load('lib/account-erasure-email.ts')};
}

for (const locale of LOCALES) test(locale+': one localized member confirmation, separate internal alert',async()=>{
 const f=fixture();
 const t=f.translate(locale,'AccountErasure');
 await f.sendErasureNotice(id,{...active,locale});
 await f.sendErasureNotice(id,{...active,locale}); // Retry after a lost acknowledgement.
 assert.equal(f.state.sent.length,1);
 const [mail]=f.state.sent;
 assert.equal(mail.to,TEST_TO);
 assert.equal(mail.replyTo,'hello@cinegenius.co');
 assert.equal(mail.subject,t('mailSubject'));
 assert.ok(mail.html.includes('lang="'+locale+'"'));
 assert.match(mail.html,/data-cinegenius-email="v1"/);
 for(const key of ['mailGreeting','mailActive','mailQuestion','mailFeedback','mailFarewell','mailTeam','receipt']){
  const line=t(key,{id});
  assert.ok(mail.text.includes(line),key);
  assert.ok(mail.html.includes(htmlEscape(line)),key);
 }
 assert.ok(mail.text.includes(id));
 assert.equal(f.state.sendOptions[0].idempotencyKey,'erasure-'+id+'-active');
 assert.equal(f.state.sendOptions[1].idempotencyKey,f.state.sendOptions[0].idempotencyKey);
 assert.equal(f.catalogs.get(locale).AccountErasure.mailComplete,undefined);
 await f.sendErasureAlert(id);
 assert.equal(f.state.sent.length,2);
 assert.equal(f.state.sent[1].to,'hello@cinegenius.co');
 assert.ok(!f.state.sent[1].text.includes(TEST_TO));
 assert.equal(f.state.networkAttempts,0);
});

test('no follow-up mail, unknown type or injected recipient can reach delivery',async()=>{
 const f=fixture();
 for(const notice of [{...active,email:'member@example.test\r\nBcc:x@example.test'},{...active,kind:'complete'},{...active,kind:'unknown'}]){
  await assert.rejects(f.sendErasureNotice(id,{...notice,locale:'de'}),/notice_unavailable/);
 }
 assert.equal(f.state.sent.length,0);
});

test('regional, missing and unsupported recipient languages resolve independently of the operator',async()=>{
 for(const [locale,expected] of [['fr-CA','fr'],['nl-BE','nl-BE'],[undefined,'en'],['zz','en']]){
  const f=fixture({senderLocale:'de'});
  await f.sendErasureNotice(id,{...active,locale});
  assert.equal(f.state.sent[0].subject,f.translate(expected,'AccountErasure')('mailSubject'));
  assert.ok(f.state.sent[0].html.includes('lang="'+expected+'"'));
 }
});

test('provider error never acknowledges delivery or exposes its details',async()=>{
 const f=fixture({providerFailure:'reject'});
 await assert.rejects(f.sendErasureNotice(id,{...active,locale:'de'}),e=>e.message==='notice_unavailable');
});

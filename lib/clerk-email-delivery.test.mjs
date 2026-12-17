import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmailHarness,TEST_TO} from './email-test-harness.mjs';
const event=(extra={})=>({type:'email.created',data:{id:'email_test_1',to_email_address:TEST_TO,user_id:'recipient-user',subject:'Verification',body:'<html><style>body{color:#123456}</style><body>Your code: 654321</body></html>',slug:'verification_code',delivered_by_clerk:false,data:{otp_code:'654321'},...extra}});
test('Clerk-delivered email is acknowledged without a second sender or optional account lookup',async()=>{
 for(const env of [{},{RESEND_API_KEY:''}]){const h=createEmailHarness({clerkFailure:true,env});
 assert.equal((await h.webhook(event({delivered_by_clerk:true}))).status,200);
 assert.equal(h.state.sent.length,0);assert.equal(h.state.lookups.length,0);assert.equal(h.state.translations.length,0);assert.equal(h.state.verifications.length,1);}
});
test('delivery decision never bypasses signature validation',async()=>{
 const h=createEmailHarness({signatureValid:false});assert.equal((await h.webhook(event({delivered_by_clerk:true}))).status,400);assert.equal(h.state.sent.length,0);
});
test('same provider email replayed concurrently or in another worker has one provider delivery',async()=>{
 const providerStore=new Map(),a=createEmailHarness({providerStore}),b=createEmailHarness({providerStore,svixId:'different-webhook-envelope'});
 const responses=await Promise.all([a.webhook(event()),a.webhook(event()),b.webhook(event())]);assert.ok(responses.every(r=>r.status===200));
 assert.equal(a.state.sent.length+b.state.sent.length,1);
 const keys=[...a.state.sendOptions,...b.state.sendOptions].map(x=>x?.idempotencyKey);assert.equal(new Set(keys).size,1);assert.match(keys[0],/^clerk-email\/[a-f0-9]{64}$/);assert.ok(!keys[0].includes(TEST_TO));
});
test('explicitly requested new code with distinct email ID is deliverable once',async()=>{
 const h=createEmailHarness();assert.equal((await h.webhook(event())).status,200);assert.equal((await h.webhook(event({id:'email_test_2',data:{otp_code:'222333'}}))).status,200);assert.equal(h.state.sent.length,2);assert.notEqual(h.state.sendOptions[0]?.idempotencyKey,h.state.sendOptions[1]?.idempotencyKey);
});
test('old signed events without email ID use stable verified envelope identity',async()=>{
 const providerStore=new Map(),a=createEmailHarness({providerStore}),b=createEmailHarness({providerStore});const e=event({id:undefined,delivered_by_clerk:undefined});await a.webhook(e);await b.webhook(e);assert.equal(a.state.sent.length+b.state.sent.length,1);
});
test('provider error remains retryable and does not consume successful delivery',async()=>{
 const providerStore=new Map(),a=createEmailHarness({providerStore,providerFailure:'error'}),b=createEmailHarness({providerStore});assert.equal((await a.webhook(event())).status,500);assert.equal((await b.webhook(event())).status,200);assert.equal(b.state.sent.length,1);
});
test('no OTP metadata: original provider content remains exact; CSS and links never become a made-up code',async()=>{
 for(const data of [{},{otp_code:'invalid'},{otp_code:123456},{code:'1234567'}]){
  const h=createEmailHarness();const e=event({data});assert.equal((await h.webhook(e)).status,200);assert.equal(h.state.sent[0].html,e.data.body);assert.equal(h.state.sent[0].subject,e.data.subject);
 }
});
test('structured OTP takes precedence over all six-digit formatting and URL fragments',async()=>{
 const h=createEmailHarness();await h.webhook(event());assert.ok(h.state.sent[0].html.includes('654321'));assert.ok(!h.state.sent[0].html.includes('123456'));
});

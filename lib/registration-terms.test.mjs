import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmailHarness,TEST_TO} from './email-test-harness.mjs';
import {REGISTRATION_TERMS_VERSION as VERSION, REGISTRATION_TERMS_METADATA_KEY as KEY} from './registration-terms.ts';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';
const acceptedAt=Date.parse('2026-12-12T12:00:00Z');
const member=()=>({id:'user_SyntheticReceipt',locale:'de',emailAddresses:[{emailAddress:TEST_TO}],privateMetadata:{existing:'retained'},unsafeMetadata:{}});
function setup(options={}){
 const user=member(),h=createEmailHarness({users:[user],...options});
 const server=h.load('lib/registration-terms-server.ts');
 const token=server.createRegistrationTermsReceipt(TEST_TO,'de',acceptedAt);
 const data={id:user.id,created_at:acceptedAt+60_000,primary_email_address_id:'email_synthetic',email_addresses:[{id:'email_synthetic',email_address:TEST_TO,verification:{status:'verified'}}],unsafe_metadata:{[KEY]:token}};
 return {...h,server,user,data,token};
}
test('signed consent binds the verified email, language, exact terms and server time without exposing the email',async()=>{
 const f=setup();const decoded=JSON.parse(Buffer.from(f.token.split('.')[0],'base64url').toString());
 assert.equal(JSON.stringify(decoded).includes(TEST_TO),false);
 const receipt=f.server.registrationTermsFromCreatedUser(f.data);
 assert.equal(receipt.version,VERSION);assert.equal(receipt.locale,'de');assert.equal(receipt.acceptedAt,new Date(acceptedAt).toISOString());assert.match(receipt.sourceRevision,/^[a-f0-9]{40}$/);
 await f.server.persistRegistrationTerms(f.data);await f.server.persistRegistrationTerms(f.data);
 assert.equal(f.state.metadataWrites.length,1);assert.equal(f.user.privateMetadata.existing,'retained');
 assert.equal(f.user.privateMetadata[KEY].method,'registration_checkbox');
 assert.equal(f.state.sent.length,0);assert.equal(f.state.networkAttempts,0);
});
const mutations={
 'missing receipt':d=>{delete d.unsafe_metadata},
 'plain client claim':d=>{d.unsafe_metadata[KEY]={accepted:true}},
 'oversized receipt':d=>{d.unsafe_metadata[KEY]='a'.repeat(1601)},
 'modified payload':d=>{const [p,s]=d.unsafe_metadata[KEY].split('.');const body=JSON.parse(Buffer.from(p,'base64url').toString());body.locale='en';d.unsafe_metadata[KEY]=Buffer.from(JSON.stringify(body)).toString('base64url')+'.'+s;},
 'wrong signature':d=>{d.unsafe_metadata[KEY]=d.unsafe_metadata[KEY].split('.')[0]+'.'+'a'.repeat(43)},
 'extra token part':d=>{d.unsafe_metadata[KEY]+='.extra'},
 'wrong account email':d=>{d.email_addresses[0].email_address='someone-else@example.test'},
 'unverified address':d=>{d.email_addresses[0].verification.status='unverified'},
 'no primary address':d=>{d.primary_email_address_id='other'},
 'too old attempt':d=>{d.created_at=acceptedAt+8*86400000},
 'receipt after creation':d=>{d.created_at=acceptedAt-60001},
 'invalid user':d=>{d.id='../other'},
 'invalid timestamp':d=>{d.created_at='today'},
};
for(const [name,mutate] of Object.entries(mutations))test(`${name} never produces a private acceptance record`,async()=>{
 const f=setup();mutate(f.data);assert.equal(f.server.registrationTermsFromCreatedUser(f.data),null);await f.server.persistRegistrationTerms(f.data);
 assert.equal(f.state.lookups.length,0);assert.equal(f.state.metadataWrites.length,0);
});
test('a delayed webhook remains valid based on the original creation time; a different signing key does not',()=>{
 const f=setup();assert.ok(f.server.registrationTermsFromCreatedUser(f.data));
 const changed=createEmailHarness({env:{CLERK_WEBHOOK_SECRET:'different-test-secret'}}).load('lib/registration-terms-server.ts');
 assert.equal(changed.registrationTermsFromCreatedUser(f.data),null);
});
test('the webhook verifies its signature before it can persist acceptance or send the welcome email',async()=>{
 const f=setup({signatureValid:false});const response=await f.webhook({type:'user.created',data:f.data});
 assert.equal(response.status,400);assert.equal(f.state.metadataWrites.length,0);assert.equal(f.state.sent.length,0);
});
test('verified creation stores acceptance once without changing existing metadata',async()=>{
 const f=setup();const response=await f.webhook({type:'user.created',data:f.data});assert.equal(response.status,200);
 assert.equal(f.state.metadataWrites.length,1);assert.equal(f.user.privateMetadata.existing,'retained');assert.equal(f.state.sent.length,1);
 await f.server.persistRegistrationTerms(f.data);assert.equal(f.state.metadataWrites.length,1);
});
test('metadata provider failure requests webhook retry and cannot send a premature welcome',async()=>{
 const f=setup({metadataFailure:true});const response=await f.webhook({type:'user.created',data:f.data});
 assert.equal(response.status,503);assert.equal(f.state.sent.length,0);assert.equal(f.state.metadataWrites.length,0);
});
function request(data,options={}){
 const {origin="https://www.cinegenius.co",contentType='application/json',raw,declaredSize}=options;
 return new Request('https://www.cinegenius.co/api/registration/terms',{method:'POST',headers:{...(origin?{origin}:{}),'content-type':contentType,...(declaredSize?{'content-length':String(declaredSize)}:{})},body:raw??JSON.stringify(data)});
}
const valid=()=>({accepted:true,version:VERSION,locale:'de',email:TEST_TO});
test('terms reject malformed addresses and retain the chosen language for tagged addresses in every locale',async()=>{
 const h=createEmailHarness(),route=h.load('app/api/registration/terms/route.ts');
 for(const locale of SUPPORTED_LOCALES){
  for(const email of ['bad@@example.test','editor@example..test','editor@example.test/path']){
   const invalid=await route.POST(request({...valid(),locale,email}));
   assert.equal(invalid.status,400);
   assert.equal('receipt' in await invalid.json(),false);
  }
  const response=await route.POST(request({...valid(),locale,email:"o'connor+cut@bücher.test"}));
  assert.equal(response.status,200);
  const {receipt}=await response.json();
  assert.equal(JSON.parse(Buffer.from(receipt.split('.')[0],'base64url')).locale,locale);
 }
 assert.equal(h.state.lookups.length,0);assert.equal(h.state.sent.length,0);assert.equal(h.state.networkAttempts,0);
});
test('receipt endpoint is stateless, no-store and signs its own time, never the client time',async()=>{
 const h=createEmailHarness(),start=Date.now();const response=await h.load('app/api/registration/terms/route.ts').POST(request({...valid(),acceptedAt:1}));
 assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(response.headers.get('cdn-cache-control'),'no-store');
 const {receipt}=await response.json();const payload=JSON.parse(Buffer.from(receipt.split('.')[0],'base64url').toString());assert.ok(payload.acceptedAt>=start&&payload.acceptedAt<=Date.now());
 assert.equal(h.state.lookups.length,0);assert.equal(h.state.metadataWrites.length,0);assert.equal(h.state.sent.length,0);
});
for(const [name,data,options,status] of [
 ['unchecked',{...valid(),accepted:false},{},400],['truthy string',{...valid(),accepted:'true'},{},400],['old version',{...valid(),version:'old'},{},400],['invalid locale',{...valid(),locale:'xx'},{},400],['invalid email',{...valid(),email:'no-email'},{},400],['foreign origin',valid(),{origin:'https://foreign.example'},403],['missing origin',valid(),{origin:null},403],['wrong media type',valid(),{contentType:'text/plain'},415],['large declared body',valid(),{declaredSize:3000},413],['large streamed body',valid(),{raw:' '.repeat(3000)},413],['invalid JSON',valid(),{raw:'{'},400]
])test(`receipt endpoint rejects ${name} before producing a receipt`,async()=>{
 const h=createEmailHarness();const response=await h.load('app/api/registration/terms/route.ts').POST(request(data,options));assert.equal(response.status,status);assert.equal('receipt' in await response.json(),false);assert.equal(h.state.networkAttempts,0);
});
test('missing signing configuration fails closed without a receipt',async()=>{
 const h=createEmailHarness({env:{CLERK_WEBHOOK_SECRET:''}});const response=await h.load('app/api/registration/terms/route.ts').POST(request(valid()));assert.equal(response.status,503);assert.equal('receipt' in await response.json(),false);
});

for(const provider of ['oauth_google','oauth_apple']){
 test(provider+' transfer needs a signed receipt, recent Clerk consent and matching verified identity',async()=>{
  const f=setup();
  const api=f.load('app/api/registration/terms/route.ts');
  const res=await api.POST(request({provider,accepted:true,version:VERSION,locale:'de'}));
  assert.equal(res.status,200);
  const now=Date.now(),{receipt}=await res.json();
  const data={...f.data,created_at:now,legal_accepted_at:now,unsafe_metadata:{[KEY]:receipt},
    external_accounts:[{provider,email_address:TEST_TO,verification:{status:'verified'}}]};
  assert.equal(f.server.registrationTermsFromCreatedUser(data)?.method,'registration_checkbox');
  for(const patch of [{legal_accepted_at:null},{legal_accepted_at:now-3600000},{external_accounts:[]},
    {external_accounts:[{...data.external_accounts[0],provider:'other'}]},
    {external_accounts:[{...data.external_accounts[0],email_address:'other@example.invalid'}]},
    {external_accounts:[{...data.external_accounts[0],verification:{status:'unverified'}}]}]){
    assert.equal(f.server.registrationTermsFromCreatedUser({...data,...patch}),null);
  }
  for(const patch of [{accepted:false},{provider:'oauth_unknown'},{email:TEST_TO}]){
    assert.equal((await api.POST(request({provider,accepted:true,version:VERSION,locale:'de',...patch}))).status,400);
  }
 });
}

test('the current registration form cannot record a new acceptance of superseded December terms',async()=>{
 const f=createEmailHarness();
 const response=await f.load('app/api/registration/terms/route.ts').POST(request({...valid(),version:'2026-12-12.1'}));
 assert.equal(response.status,400);
 assert.equal(f.state.metadataWrites.length,0);
});

test('a delayed creation retains the actual earlier terms and cannot misattribute its source to the current version',async()=>{
 const version='2026-12-12.1',source='2dec04d66c6c30f91df2406099997900d3bb3d9b';
 for(const [historicalVersion,historicalSource,expected] of [[version,source,true],[VERSION,source,false],[version,'other-source',false]]) {
  const issuer=createEmailHarness();
  const historical=issuer.load('lib/registration-terms.ts');
  historical.REGISTRATION_TERMS_VERSION=historicalVersion;
  historical.REGISTRATION_TERMS_SOURCE=historicalSource;
  const token=issuer.load('lib/registration-terms-server.ts').createRegistrationTermsReceipt(TEST_TO,'de',acceptedAt);
  const f=setup();f.data.unsafe_metadata[KEY]=token;
  const receipt=f.server.registrationTermsFromCreatedUser(f.data);
  if(expected){
    assert.equal(receipt.version,version);
    assert.equal(receipt.sourceRevision,source);
    assert.notEqual(receipt.version,VERSION);
  }else assert.equal(receipt,null);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyAppContent,validateAppContent,appLinkIdentity,appExternalUrl,appMedia,appIdentities} from './app-catalog.ts';
import {validFormDraftKey} from './form-draft.ts';
const valid=()=>({...emptyAppContent(),name:'Production Planner',publisher:'Example Studio',summary:'Organise a shoot',description:'Plan teams and days.',publisherCountry:'BR',languages:['pt','en'],links:{android:'https://play.google.com/store/apps/details?id=co.example.planner'}});
test('worldwide Android presentation can be submitted without photos or a crew profile',()=>{const v=validateAppContent(valid(),true);assert.equal(v.field,undefined);assert.equal(v.content.logo,'');assert.deepEqual(v.content.screenshots,[]);assert.equal(v.content.worldwide,true);});
test('incomplete drafts stay recoverable; only explicit submit requires key fields',()=>{assert.ok(validateAppContent(emptyAppContent()).content);assert.equal(validateAppContent(emptyAppContent(),true).field,'name');for(const key of ['name','publisher','summary','description','publisherCountry'])assert.equal(validateAppContent({...valid(),[key]:''},true).field,key);assert.equal(validFormDraftKey('app-catalog:new'),true);assert.equal(validFormDraftKey('app-catalog:other-user'),false);});
test('country availability is explicit and independent of publisher location',()=>{for(const country of ['BR','MX','MA','DE','JP'])assert.ok(validateAppContent({...valid(),publisherCountry:country,countries:['US'],worldwide:false},true).content);assert.equal(validateAppContent({...valid(),countries:[],worldwide:false},true).field,'countries');assert.equal(validateAppContent({...valid(),countries:['NOT-A-COUNTRY']},true).field,'countries');});
test('unsafe destinations and mismatched mobile stores are rejected, query tracking cannot create another store identity',()=>{for(const url of ['javascript:alert(1)','http://example.com','https://user:pass@example.com','https://127.0.0.1','https://[::1]','https://localhost','https://a.local','https://example.com:8000'])assert.equal(appExternalUrl(url),null,url);assert.equal(appLinkIdentity('android','https://evil.example/store/apps/details?id=co.example.app'),null);assert.equal(appLinkIdentity('ios','https://apps.apple.com/de/app/test/id123?campaign=one'),'ios:123');assert.equal(appLinkIdentity('ios','https://apps.apple.com/us/app/test/id123'),'ios:123');assert.equal(appLinkIdentity('android','https://play.google.com/store/apps/details?id=co.example.app&hl=pt'),'android:co.example.app');});
test('all supported desktop/browser/mobile platforms preserve explicit providers without fetching them',()=>{for(const platform of ['web','windows','macos','linux'])assert.ok(validateAppContent({...valid(),links:{[platform]:'https://example.com/product'}},true).content);assert.equal(validateAppContent({...valid(),links:{unknown:'https://example.com'}},true).field,'links');});
test('media references are private durable uploads; galleries are bounded and deduplicated',()=>{const ref='/api/media/user_test/0123456789abcdef0123456789abcdef.webp';assert.equal(validateAppContent({...valid(),logo:'https://external.example/image.png'}).field,'logo');assert.equal(validateAppContent({...valid(),screenshots:Array(7).fill(ref)}).field,'screenshots');const c=validateAppContent({...valid(),logo:ref,screenshots:[ref,ref]}).content;assert.deepEqual(appMedia(c),[ref]);});
test('pricing labels never imply that the initial free directory makes paid apps free',()=>{for(const pricing of ['free','paid','freemium','subscription'])assert.equal(validateAppContent({...valid(),pricing,priceNote:'€19.99 / month'},true).content.pricing,pricing);assert.equal(validateAppContent({...valid(),pricing:'commission'},true).field,'pricing');assert.equal(appIdentities(valid()).length,1);});

test('web identities ignore referral trackers but retain product query parameters',()=>{
 assert.equal(appLinkIdentity('web','https://example.com/tool/?utm_source=ad&product=one&ref=feed'),appLinkIdentity('web','https://example.com/tool?product=one'));
 assert.notEqual(appLinkIdentity('web','https://example.com/tool?product=one'),appLinkIdentity('web','https://example.com/tool?product=two'));
});

test('unfinished platform and website text can be saved privately, but cannot be submitted or reserve an identity',()=>{
 for(const platform of ['ios','android','web','macos','windows','linux']){
  const value={...valid(),website:'example.com/still-writing',links:{[platform]:'Drehzeit'}};
  const draft=validateAppContent(value,false);assert.ok(draft.content);assert.equal(draft.content.links[platform],'Drehzeit');assert.equal(draft.content.website,value.website);assert.deepEqual(appIdentities(draft.content),[]);
  assert.equal(validateAppContent(value,true).field,`links.${platform}`);
 }
 assert.equal(validateAppContent({...valid(),website:'example.com/still-writing'},true).field,'website');
});
test('draft links retain size/type limits and submission still rejects unsafe or mismatched destinations',()=>{
 for(const value of [7,[],{},'x'.repeat(2001),'hello\u0000world'])assert.equal(validateAppContent({...valid(),links:{ios:value}},false).field,'links.ios');
 for(const value of ['javascript:alert(1)','http://example.com','https://localhost','https://user:secret@example.com','https://example.com/wrong-store'])assert.equal(validateAppContent({...valid(),links:{ios:value}},true).field,'links.ios');
 const draft=validateAppContent({...valid(),links:{web:'https://example.com/app',ios:'unfinished'}},false).content;assert.deepEqual(appIdentities(draft),['url:https://example.com/app']);
});

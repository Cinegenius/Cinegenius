import test from 'node:test';
import assert from 'node:assert/strict';
import {profileLinkUrl, validateProfileLinks, profileLinksForEdit, publicProfileLinks} from './profile-links.ts';
import {emptyAppContent,validateAppContent} from './app-catalog.ts';
import {listingPriceMetadataError} from './listing-price.ts';
const pair=[{label:'Portfolio',url:'https://example.com/portfolio'},{label:'Book',url:'https://example.org/book?q=1#dates'}];
test('two labelled public links round-trip without touching their path/query/hash',()=>{
 assert.deepEqual(validateProfileLinks(pair),{valid:true,links:pair});
 assert.deepEqual(profileLinksForEdit(pair,'https://old.example.com'),pair);
 assert.deepEqual(publicProfileLinks(pair),pair);
});
test('old website remains visible; explicit removal does not restore it',()=>{
 assert.deepEqual(profileLinksForEdit(null,'www.example.com'),[{label:'',url:'www.example.com'}]);
 assert.deepEqual(publicProfileLinks(null,'www.example.com'),[{label:'example.com',url:'https://www.example.com/'}]);
 assert.deepEqual(publicProfileLinks([],'https://old.example.com'),[]);
});
test('hostile protocols, credentials, local addresses and malformed URLs cannot become links',()=>{
 for(const url of ['javascript:alert(1)','data:text/html,bad','file:///etc/passwd','mailto:a@example.com','//example.com','https://user:pass@example.com','https://localhost','https://127.0.0.1','https://[::1]','https://example.internal','https://exam\nple.com','https://example.com\\@bad.example','https://example.com/a b','not a url']) {
  assert.equal(profileLinkUrl(url),null,url);
  assert.equal(validateProfileLinks([{label:'X',url}]).valid,false,url);
  assert.deepEqual(publicProfileLinks([{label:'X',url}]),[],url);
 }
});
test('no third link, duplicate destination, silent overlong label truncation, or extra stored keys',()=>{
 for(const value of [[...pair,pair[0]],[pair[0],pair[0]],[{label:'a'.repeat(61),url:'https://example.com'}],[{label:'x',url:'https://example.com',admin:true}],{},null,[{label:'X',url:''}],[{label:6,url:'https://example.com'}]])assert.equal(validateProfileLinks(value).valid,false);
 assert.equal(validateProfileLinks([{label:'A',url:'example.com'},{label:'B',url:'https://example.com/'}]).valid,false);
});
test('blank optional fields save as empty; unicode labels and international domains work',()=>{
 assert.deepEqual(validateProfileLinks([{label:' ',url:' '}]),{links:[],valid:true});
 const value=validateProfileLinks([{label:'Büro 東京',url:'https://münchen.de/'}]);
 assert.equal(value.valid,true);assert.equal(value.links[0].url,'https://xn--mnchen-3ya.de/');
});
test('private app draft keeps unfinished links; submit rejects them and public renderer hides them',()=>{
 const content={...emptyAppContent(),profileLinks:[{label:'Booking',url:'unfinished'}]};
 assert.equal(validateAppContent(content).content.profileLinks[0].url,'unfinished');
 assert.equal(validateAppContent(content,true).field,'profileLinks');
 assert.deepEqual(publicProfileLinks(content.profileLinks),[]);
});
test('safe links are part of app content and store links remain independent',()=>{
 const content={...emptyAppContent(),profileLinks:pair,links:{web:'https://example.com/app'}};
 const saved=validateAppContent(content).content;
 assert.deepEqual(saved.profileLinks,pair);assert.deepEqual(saved.links,content.links);
 assert.equal(saved.website,pair[0].url);
});
test('listing price validation also rejects malformed external links without altering prices',()=>{
 assert.equal(listingPriceMetadataError({profile_links:pair,price_currency:'EUR'}),null);
 assert.equal(listingPriceMetadataError({profile_links:[{url:'javascript:bad',label:'x'}]},key=>key),'ProfileLinks.invalid');
 assert.equal(listingPriceMetadataError({price_currency:'EUR'}),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyAppContent} from './app-catalog.ts';
import {mergeAppCatalogDraft} from './app-catalog-draft.ts';
const id='b0063000-0000-4000-8000-000000000001',companyId='c0000000-0000-4000-8000-000000000001';
const draft=association=>({id,revision:2,content:{...emptyAppContent(),name:'Recovered app',profileAssociation:association}});
for(const [name,initial,saved] of [['person to company',{kind:'person'},{kind:'company',companyId}],['person to catalog',{kind:'person'},null],['company to person',{kind:'company',companyId},{kind:'person'}],['catalog to company',null,{kind:'company',companyId}]])test('app recovery preserves '+name,()=>{
 const result=mergeAppCatalogDraft(draft(initial),draft(saved));assert.deepEqual(result.content.profileAssociation,saved);assert.equal(result.content.name,'Recovered app');assert.equal(result.revision,2);
});
test('historical missing placement stays unlinked; platforms added to an existing entry survive recovery',()=>{
 const saved=draft(undefined);delete saved.content.profileAssociation;saved.content.links={web:'https://example.com/app',android:'https://play.google.com/store/apps/details?id=co.example.app'};
 const defaults=draft({kind:'person'});defaults.content.links={web:'https://example.com/app'};
 const result=mergeAppCatalogDraft(defaults,saved);assert.equal(result.content.profileAssociation,null);assert.deepEqual(result.content.links,saved.content.links);
});
test('invalid app union, identity, revision or extra platform fails recovery before acknowledgement',()=>{
 for(const association of [{kind:'company'},{kind:'person',userId:'other'},'person',[]])assert.throws(()=>mergeAppCatalogDraft(draft(null),draft(association)),/invalid/);
 for(const delta of [{id:'bad'},{revision:-1},{content:null}])assert.throws(()=>mergeAppCatalogDraft(draft(null),{...draft(null),...delta}),/invalid/);
 const bad=draft(null);bad.content.links={other:'https://example.com'};assert.throws(()=>mergeAppCatalogDraft(draft(null),bad),/invalid/);
});

test('unfinished app destinations survive draft recovery without losing text or enabling submission',()=>{
 const saved=draft({kind:'person'});saved.content.links={ios:'Drehzeit',web:'https://'};saved.content.website='example.com';
 const recovered=mergeAppCatalogDraft(draft(null),saved);assert.deepEqual(recovered.content.links,saved.content.links);assert.equal(recovered.content.website,'example.com');
});

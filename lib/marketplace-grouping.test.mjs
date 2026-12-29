import {test} from 'node:test';
import assert from 'node:assert/strict';
import {marketplaceSubsections,pushMarketplaceSection} from './marketplace-browse.ts';
import {marketplaceCategory,marketplaceMatches} from './marketplaceCategories.ts';
import {resolveCatalogCategory} from './company-catalog.ts';
import {newFundusDraft,fundusKind} from './fundus.ts';

test('every new inventory item requires an explicit user choice, including costumes and props',()=>{
 for(const kind of ['costume','props','equipment'])assert.equal(newFundusDraft(kind,'x').category,'');
 for(const [label,id] of [['Jackets','kostuem-jacken'],['Unterhosen','kostuem-unterhosen'],['Manteaux','kostuem-maentel'],['Hosen','kostuem-hosen']]){
  assert.equal(resolveCatalogCategory(label,'Demo'),id);
  assert.equal(fundusKind(id),'costume');
  assert.ok(marketplaceMatches(id,'kostuem',id,'prop'));
 }
 assert.equal(marketplaceMatches('kostuem-unterhosen','kostuem','kostuem-hosen','prop'),false);
});
test('catalogue order, stable subgroups, old aliases and no lost rows or empty sections',()=>{
 const rows=['kamera-filter','kamera-kameras','kamera-objektive','ARRI','kamera-filter','unknown'].map((category,id)=>({category,id}));
 const parts=marketplaceSubsections(rows,'kamera');
 assert.deepEqual(parts.map(g=>g.id),['kamera-kameras','kamera-objektive','kamera-filter','__other']);
 assert.deepEqual(parts.map(g=>g.rows.map(r=>r.id)),[[1,3],[2],[0,4],[5]]);
 const wardrobe=['kostuem-unterhosen','kostuem-jacken','kostuem-kleidung'].map(category=>({category}));
 assert.equal(marketplaceSubsections(wardrobe,'kostuem').length,3);
 assert.equal(marketplaceCategory('kamera-adapter').department,'kamera');
});
for(const path of ['/marketplace','/props']) test(path+' opens each level once, retaining place and Next history context',()=>{
 const entries=[path+'?country=DE'];
 const browser={location:new URL('https://example.test'+entries[0]),history:{state:{__NA:true},pushState(state,_,url){this.state=state;entries.push(url);browser.location=new URL(url,browser.location)}}};
 for(const sub of ['','kamera-filter','kamera-filter'])pushMarketplaceSection(browser,path,browser.location.searchParams,'kamera',sub);
 assert.deepEqual(entries,[path+'?country=DE',path+'?country=DE&dept=kamera',path+'?country=DE&dept=kamera&sub=kamera-filter']);
 assert.equal(browser.history.state.marketplaceParent,entries[1]);assert.equal(browser.history.state.__NA,true);
});

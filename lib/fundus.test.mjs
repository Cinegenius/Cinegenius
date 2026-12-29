import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {FUNDUS_CATEGORIES, FUNDUS_KINDS, FUNDUS_FIELDS, fundusKind, fundusOffer, newFundusDraft, parseFundusDraft} from './fundus.ts';
import {pendingItems, restoreFundusWork} from './fundus-editor.ts';
import {validFormDraftKey} from './form-draft.ts';

const owner = 'user_personal';
const photo = () => '/api/media/'+owner+'/'+randomUUID().replaceAll('-','')+'.jpg';
const stock = (kind='props') => ({
  ...newFundusDraft(kind,randomUUID()), category:({equipment:'licht-quellen',costume:'kostuem-jacken',props:'requisiten-hand'})[kind],
  images:[photo()],title:'  Fixture  ',storage:'Only this owner knows the cellar',collection:'Set A',
});
const work = () => ({item:stock(),separate:false,requestId:randomUUID(),rows:[]});
for(const kind of FUNDUS_KINDS) {
  test(kind+' has distinct fields and accepts its own categories', () => {
    const item=stock(kind);
    item.specs=Object.fromEntries(FUNDUS_FIELDS[kind].map(k=>[k,k==='quantity'?'3':'Item']));
    for(const [category,group] of FUNDUS_CATEGORIES) {
      const result=parseFundusDraft({...item,category},owner);
      if(group!==kind) {assert.equal(result,null);continue;}
      assert.equal(result.kind,kind);assert.equal(result.title,'Fixture');assert.deepEqual(result.specs,item.specs);
      assert.equal(result.visibility,'private');assert.equal(result.mode,'display');
      assert.ok(fundusOffer(result));
    }
    assert.equal(parseFundusDraft({...item,specs:{[kind==='costume'?'manufacturer':'size']:'other'}},owner),null);
    assert.equal(validFormDraftKey('fundus:new-'+kind),true);
    assert.equal(validFormDraftKey('fundus:'+item.id),true);
  });
}
test('no service, vehicle or arbitrary category becomes an inventory item',()=>{
  for(const category of ['','dienstleistungen','fahrzeuge','missing','__proto__']) assert.equal(fundusKind(category),null);
  assert.equal(validFormDraftKey('fundus:new-unknown'),false);
});
test('pictures must be bounded, distinct and owned by this account',()=>{
  const item = stock(), url = item.images[0];
  for(const images of [[],[url,url],[url+'?size=detail'],[url.replace(owner,'other')],[url.replace(owner,'avatars/'+owner)],
    [null],['https://invalid.test/1.jpg'],Array.from({length:11},photo)]) {
    assert.equal(parseFundusDraft({...item,images},owner),null);
  }
  assert.ok(parseFundusDraft({...item,images:Array.from({length:10},photo)},owner));
});
test('display and crew are never market offers. Storage, collection and private access are not listing metadata',()=>{
  for(const mode of ['display','crew','rent','sale','both']){
    const d={...stock('equipment'),mode,visibility:'marketplace',city:'Berlin',sale:'29,99',rent:'4.50',specs:{quantity:'2',power:'200 W'}};
    const parsed=parseFundusDraft(d,owner);
    if(['display','crew'].includes(mode)){assert.equal(parsed,null);continue;}
    const metadata=fundusOffer(parsed);
    assert.equal(metadata.marketplace.mode,mode);assert.equal(metadata.marketplace.specs.power,'200 W');
    assert.equal(metadata.marketplace.sale_price,mode==='rent'?null:29.99);
    assert.equal(metadata.marketplace.rent_price,mode==='sale'?null:4.5);
    assert.ok(!JSON.stringify(metadata).includes(d.storage));assert.ok(!JSON.stringify(metadata).includes(d.collection));
    assert.equal(parseFundusDraft({...d,city:' '},owner),null);
    assert.equal(parseFundusDraft({...d,visibility:'profile'},owner).city,'');
  }
});
test('rejects invalid quantities, amounts and unbounded captions',()=>{
  for(const invalid of [{specs:{quantity:'0'}},{specs:{quantity:'-5'}},{specs:{quantity:'2.1'}},{sale:'0.001'},{rent:'1e6'},{rent:'-1'},
    {title:' '},{title:'a'.repeat(121)},{description:'x'.repeat(1501)},{id:2},{storage:null},{visibility:'all'},{revision:-1},{kind:'__proto__'}]) {
    assert.equal(parseFundusDraft({...stock(),...invalid},owner),null);
  }
});
test('place selection survives editing and draft recovery but leaves no place fields on private or profile-only pieces',()=>{
  const base=work(), item={...base.item,visibility:'marketplace',mode:'rent',city:'Berlin, Berlin, DE',selectedCityId:'geonames:2950159'};
  const restored=restoreFundusWork(base,{...base,item},owner,new Set());
  assert.equal(parseFundusDraft(restored.item,owner).selectedCityId,item.selectedCityId);
  for (const visibility of ['private','profile']) {
    const parsed=parseFundusDraft({...item,visibility},owner);
    assert.equal(parsed.city,'');
    assert.equal(parsed.selectedCityId,undefined);
  }
  for (const selectedCityId of [false,{},'x'.repeat(101)]) {
    assert.equal(parseFundusDraft({...item,selectedCityId},owner),null);
  }
});
test('batch makes 30 independent private items, and recovery excludes confirmed rows',()=>{
  const base=work();
  const saved={...base,separate:true,item:{...base.item,images:[],visibility:'marketplace',city:'Town',selectedCityId:'geonames:2950159',mode:'both',rent:'5'},
    rows:Array.from({length:30},(_,i)=>({id:randomUUID(),requestId:randomUUID(),image:photo(),title:String(i)}))};
  const pending=pendingItems(saved);
  assert.equal(new Set(pending.map(x=>x.item.id)).size,30);
  for(const {item} of pending){
    assert.equal(item.images.length,1);assert.equal(item.visibility,'private');assert.equal(item.mode,'display');
    assert.equal(item.city,'');assert.equal(item.selectedCityId,undefined);assert.equal(item.rent,'');assert.ok(parseFundusDraft(item,owner));
  }
  assert.deepEqual(pendingItems(restoreFundusWork(base,saved,owner,new Set(pending.slice(0,11).map(r=>r.item.id)))),pending.slice(11));
  assert.equal(restoreFundusWork(base,saved,'someone_else',new Set()),base);
  assert.equal(restoreFundusWork(base,{...saved,rows:[...saved.rows,saved.rows[0]]},owner,new Set()),base);
});
test('private recovery does not cross sections, identities, revisions or recreate committed items',()=>{
  const base=work(), saved=work();
  assert.deepEqual(restoreFundusWork(base,saved,owner,new Set()),saved);
  assert.equal(restoreFundusWork(base,saved,owner,new Set([saved.item.id])),base);
  for(const change of [{kind:'equipment'},{revision:42},{images:[null]},{mode:'other'},{category:'wrong'}])
    assert.equal(restoreFundusWork(base,{...saved,item:{...saved.item,...change}},owner,new Set()),base);
});

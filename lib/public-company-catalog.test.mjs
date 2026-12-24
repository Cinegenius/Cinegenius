import assert from 'node:assert/strict';
import test from 'node:test';
import {catalogWithOffers, catalogOffers, catalogPage, matchesCatalogOffer, publicCatalogFacets} from './public-company-catalog.ts';
import {listingPriceLabel} from './listing-price.ts';

const item = {id:'fixture',type:'prop',title:'Studio spotlight',price:0,category:'licht-quellen',image_url:'/light.jpg'};
const equipment = {data:[{id:'new',name:'Light',category:'licht-quellen',price_day:8}],total:1,count:1,categories:['licht-quellen']};
const defaults={q:'',mode:'',category:'',sort:'name',currency:'EUR'};

test('only equipment and vehicles from the public company listing set enter the catalog',()=>{
 const others=['service','location','job','creator','animal','unknown'].map(type=>({...item,type}));
 assert.equal(catalogWithOffers(null,others),null);
 assert.equal(catalogWithOffers(equipment,others),equipment);
 const data=catalogWithOffers(equipment,[...others,item,{...item,type:'vehicle',category:'fahrzeuge-bild',title:'Car',id:'car/1'}]);
 assert.deepEqual(data.categories,['licht-quellen','fahrzeuge-bild']);
 assert.equal(data.total,3);
 assert.deepEqual(data.data.map(row=>row.listing?.href??row.id),['/vehicles/car%2F1','new','/props/fixture']);
 assert.deepEqual(data.data[2].images,['/light.jpg']);
 assert.equal(data.data[2].available,undefined);
});
test('legacy price labels, original currency, and negotiable terms survive the projection',()=>{
 const rows=[{...item,price:42,price_currency:'USD',rental_type:'kauf',price_negotiable:true},{...item,price_on_request:true,price:200},
  {...item,marketplace:{mode:'both',unit:'week',bundle:'single',rent_mode:'fixed',rent_price:24,sale_mode:'fixed',sale_price:379,fulfilment:[],specs:{extra:'hidden'},unrelated:'ignored'}}];
 const items=catalogOffers(rows);
 items.forEach((value,index)=>assert.equal(listingPriceLabel(value.listing.price,value.listing.metadata),listingPriceLabel(rows[index].price,rows[index])));
 assert.equal(items[0].catalog_sale_price,42);
 assert.equal(items[1].price_day,null);
 assert.equal(items[2].price_day,24);
 assert.equal(items[2].catalog_sale_price,379);
 assert.doesNotMatch(JSON.stringify(items),/hidden|ignored/);
 assert.ok(!matchesCatalogOffer(items[0],{...defaults,sort:'price-desc'}));
 assert.ok(matchesCatalogOffer(items[0],{...defaults,sort:'price-desc',currency:'USD'}));
 assert.ok(matchesCatalogOffer(items[2],{...defaults,q:'STUDIO',mode:'sale',category:'licht-quellen'}));
 assert.ok(matchesCatalogOffer(items[2],{...defaults,mode:'rent'}));
 assert.ok(!matchesCatalogOffer(items[0],{...defaults,mode:'rent'}));
 assert.ok(!matchesCatalogOffer(items[1],{...defaults,category:'invalid'}));
});
test('mixed sources are sorted and sliced together with no missing items across page boundaries',()=>{
 const records=Array.from({length:62},(_,i)=>({...item,id:String(i),title:'Lamp '+(100-i),price:i}));
 const all=[...catalogOffers(records),...equipment.data];
 const pages=[0,1,2].map(page=>catalogPage(all,'name','',page));
 assert.deepEqual(pages.map(page=>page.length),[24,24,15]);
 assert.equal(new Set(pages.flat().map(x=>x.id)).size,63);
 assert.equal(pages[0][0].name,'Lamp 39');
 for(const sort of ['price-asc','price-desc']){
  const sorted=[0,1,2].flatMap(page=>catalogPage(all,sort,'rent',page));
  assert.equal(sorted[0].price_day,sort==='price-asc'?1:61);
  assert.equal(sorted.at(-1).price_day,null);
 }
});

test('catalog filters count one category per article across both sources and all pages',()=>{
 const offers=catalogOffers(Array.from({length:62},(_,index)=>({...item,id:String(index)})));
 const data=publicCatalogFacets([...offers,{category:'licht-quellen',catalog_mode:'rent'},{category:'sonstiges',catalog_mode:'rent'}]);
 assert.equal(data.total,64);
 assert.deepEqual(data.categories,['licht-quellen','sonstiges']);
 assert.deepEqual(data.categoryCounts,{'licht-quellen':63,sonstiges:1});
 assert.deepEqual(data.modes,['rent']);
 assert.equal(data.hasServices,false);
});
test('rent and sale share dual-purpose articles without double counting, service is independent',()=>{
 const data=publicCatalogFacets([{category:'kamera',catalog_mode:'both'},{category:'kamera',catalog_mode:'service'}]);
 assert.deepEqual(data.categoryCounts,{kamera:2});
 assert.deepEqual(data.modes,['rent','sale','service']);
 assert.equal(data.hasServices,true);
 assert.deepEqual(publicCatalogFacets([{category:null,catalog_mode:'sale'}]).modes,['sale']);
 assert.deepEqual(publicCatalogFacets([]),{total:0,categories:[],categoryCounts:{},modes:[],hasServices:false});
});

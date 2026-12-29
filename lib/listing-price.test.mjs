import * as profileLinks from './profile-links.ts';
import { listingBrowseDependencies } from './test-fixtures/listing-browse.mjs';
import * as marketplaceOffer from "./marketplace-offer.ts";
import * as marketplaceCatalog from "./marketplaceCategories.ts";
import * as animalTaxonomy from './animal-taxonomy.ts';
import * as offerModeration from './offer-moderation.ts';
import * as responsibility from './responsible-person.ts';
import test from 'node:test';import assert from 'node:assert/strict';
import * as pricing from './listing-price.ts';
import {createRequire} from 'node:module';import {readFileSync} from 'node:fs';import ts from 'typescript';
import {listingPriceLabel,listingPriceMetadataError} from './listing-price.ts';
import * as gallery from './listing-image-gallery.ts';
const require=createRequire(import.meta.url);
test('VB with and without an amount stays distinct from request prices and fixed prices',()=>{
 assert.equal(listingPriceLabel(0,{price_negotiable:true}),'VB');assert.equal(listingPriceLabel(null,{price_negotiable:true}),'VB');
 assert.equal(listingPriceLabel(150,{price_negotiable:true}),'150 €/Tag VB');
 assert.equal(listingPriceLabel(1200,{price_negotiable:true,rental_type:'kauf'}),'1.200 € VB');
 assert.equal(listingPriceLabel(0),'Preis auf Anfrage');assert.equal(listingPriceLabel(100,{price_on_request:true}),'Preis auf Anfrage');assert.equal(listingPriceLabel(100),'100 €/Tag');
 assert.equal(listingPriceLabel(12.5,{price_negotiable:true}),'12,5 €/Tag VB');
});
test('invalid price modes and incompatible selections are rejected',()=>{
 for(const data of [{price_negotiable:'true'},{price_on_request:1},{price_on_request:true,price_negotiable:true}])assert.ok(listingPriceMetadataError(data));
 for(const data of [{price_negotiable:true},{price_negotiable:false,price_on_request:true},{}])assert.equal(listingPriceMetadataError(data),null);
});
function fixture(type){
 let userId='owner',row=null;const writes=[];
 const q={select:()=>q,eq:()=>q,is:(key,value)=>{assert.equal(key,"metadata->>fundus_item");assert.equal(value,null);return q;},order:()=>q,range:()=>q,limit:async()=>({data:row?[row]:[],error:null}),insert:value=>{row={id:'test-offer',...value};writes.push(value);return q;},update:value=>{row={...row,...value};writes.push(value);return q;},maybeSingle:async()=>({data:row,error:null}),single:async()=>({data:row,error:null})};
 const freshness={select:()=>freshness,in:async(_column,ids)=>{assert.deepEqual(ids,['test-offer']);return{data:[],error:null}}};
 const dependencies={'@/lib/profile-links':profileLinks,...listingBrowseDependencies,'@/lib/animal-taxonomy':animalTaxonomy,'@/lib/offer-moderation':offerModeration,'@/lib/responsible-person':responsibility,'@/lib/responsible-person-server':{accountResponsiblePerson:async()=>({...responsibility.EMPTY_RESPONSIBLE_PERSON,firstName:'Own',lastName:'Example'}),validateMarketplaceResponsiblePerson:async(value,userId)=>({person:responsibility.bindResponsiblePerson(value??responsibility.EMPTY_RESPONSIBLE_PERSON,userId)}),validateResponsiblePerson:async(value,userId)=>({person:responsibility.bindResponsiblePerson(value??responsibility.EMPTY_RESPONSIBLE_PERSON,userId)})},'next-intl/server':{getLocale:async()=>"de",getTranslations:async()=>key=>key},'@/lib/listing-price':pricing,'@/lib/db':{db:{from:table=>{if(table==='listing_freshness_state')return freshness;assert.equal(table,'listings');return q}}},'@/lib/auth':{requireAuth:async()=>userId?{userId}:require('next/server').NextResponse.json({error:'unauthorized'},{status:401})},'@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},'next/cache':{revalidatePath:()=>{},revalidateTag:()=>{}},'@/lib/listing-image-gallery':gallery,'@/lib/listing-access':{canEditListing:async(id,current)=>id===current.user_id,editableCompanyIdsForUser:async()=>[]}};
 const load=file=>{const mod={exports:{}};const output=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',output)(n=>dependencies[n]??(n==="@/lib/marketplace-offer"?marketplaceOffer:n==="@/lib/marketplaceCategories"?marketplaceCatalog:require(n)),mod,mod.exports);return mod.exports;};
 const create=load('../app/api/listings/route.ts'),edit=load('../app/api/listings/[id]/route.ts');
 const request=(method,body)=>new(require('next/server').NextRequest)('https://fixture.invalid/api/listings/test-offer',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 return {writes,row:()=>row,setUser:id=>userId=id,create:metadata=>create.POST(request('POST',{type,category:type==='animal'?'Hunde':undefined,title:'Eigenes VB-Testangebot',city:'Teststadt',price:0,draft:true,metadata})),edit:(metadata,price=0)=>edit.PATCH(request('PATCH',{metadata,price}),{params:Promise.resolve({id:'test-offer'})}),editGallery:body=>edit.PATCH(request('PATCH',body),{params:Promise.resolve({id:'test-offer'})}),read:()=>create.GET(new(require('next/server').NextRequest)('https://fixture.invalid/api/listings?mine=true'))};
}
for(const type of ['location','prop','vehicle'])test(`${type}: create, reload and edit VB safely without changing ownership or unrelated metadata`,async()=>{
 const f=fixture(type);assert.equal((await f.create({price_negotiable:true,description_hint:'preserve'})).status,200);
 assert.equal(f.row().published,false);assert.equal(f.row().user_id,'owner');assert.equal(listingPriceLabel(f.row().price,f.row().metadata),'VB');
 // Read the actual owner endpoint after persistence.
 const read=await f.read();assert.equal(read.status,200);assert.equal((await read.json()).data[0].metadata.price_negotiable,true);
 assert.equal((await f.edit({price_negotiable:true,price_on_request:false},150)).status,200);
 assert.equal(listingPriceLabel(f.row().price,f.row().metadata),'150 €/Tag VB');assert.equal(f.row().metadata.description_hint,'preserve');
 assert.equal((await f.edit({price_negotiable:false,price_on_request:true})).status,200);assert.equal(listingPriceLabel(f.row().price,f.row().metadata),'Preis auf Anfrage');
 const count=f.writes.length;f.setUser('foreign');assert.equal((await f.edit({price_negotiable:true})).status,404);assert.equal(f.writes.length,count);
 f.setUser(null);assert.equal((await f.edit({price_negotiable:true})).status,401);assert.equal((await f.create({price_negotiable:true})).status,401);
});

test('animal: actual owner APIs persist gallery reordering, main replacement and skills; sale, overflow and foreign edits fail',async()=>{
 const f=fixture('animal');assert.equal((await f.create({special_skills:'Own initial skills',handler_included:true,training_level:'Own stated training',delivery:true})).status,200);
 const images=Array.from({length:10},(_,i)=>`https://own-tests.invalid/portfolio-${i}.jpg`);
 assert.equal((await f.editGallery({image_url:images[4],extra_images:images.filter((_,i)=>i!==4),metadata:{special_skills:'Own revised skills',handler_included:true}})).status,200);
 assert.equal(f.row().image_url,images[4]);assert.equal(f.row().extra_images.length,9);assert.equal(f.row().metadata.special_skills,'Own revised skills');assert.equal(f.row().metadata.species,'dogs');assert.equal(f.row().metadata.training_level,'Own stated training');assert.equal(f.row().metadata.delivery,true);assert.equal(f.row().published,false);
 assert.equal((await f.read()).status,200);
 assert.equal((await f.editGallery({extra_images:[...images,'https://own-tests.invalid/eleven.jpg']})).status,400);
 assert.equal((await f.editGallery({metadata:{rental_type:'kauf'}})).status,400);
 assert.equal((await f.editGallery({image_url:images[1],extra_images:[images[2]]})).status,200);assert.deepEqual(f.row().extra_images,[images[2]]);
 const count=f.writes.length;f.setUser('foreign');assert.equal((await f.editGallery({metadata:{special_skills:'Foreign attempt'}})).status,404);assert.equal(f.writes.length,count);
});

for(const type of ['location','prop','vehicle'])test(`${type}: currency survives create/read/edit and rejects invalid input without changing the stored offer`,async()=>{const f=fixture(type);assert.equal((await f.create({price_currency:'MXN',price_on_request:true})).status,200);assert.equal((await (await f.read()).json()).data[0].metadata.price_currency,'MXN');assert.equal((await f.edit({price_currency:'CHF',price_on_request:false},150)).status,200);assert.equal(listingPriceLabel(f.row().price,f.row().metadata),'150 CHF/Tag');const count=f.writes.length;assert.equal((await f.edit({price_currency:'FAKE'},150)).status,400);assert.equal(f.writes.length,count);assert.equal(f.row().metadata.price_currency,'CHF');});

for(const type of ['location','prop','vehicle'])test(`${type}: both public links persist through create/read/edit; invalid or foreign changes do not write`,async()=>{const f=fixture(type);const links=[{label:'Website',url:'https://example.com/'},{label:'Book',url:'https://example.org/'}];assert.equal((await f.create({profile_links:links})).status,200);assert.deepEqual((await(await f.read()).json()).data[0].metadata.profile_links,links);const n=f.writes.length;assert.equal((await f.edit({profile_links:[...links,links[0]]})).status,400);assert.equal(f.writes.length,n);f.setUser('foreign');assert.equal((await f.edit({profile_links:[]})).status,404);assert.equal(f.writes.length,n);f.setUser('owner');assert.equal((await f.edit({profile_links:[]})).status,200);assert.deepEqual(f.row().metadata.profile_links,[]);});

test('unpriced listings do not claim a product, a rating or a fixed offer', () => {
  const details = {name: 'Camera', description: 'Test kit', image: '/image.jpg'};
  for (const [price, flags] of [[100, {price_on_request: true}], [25, {price_negotiable: true}], [0, {}], [Infinity, {}], [null, {}]]) {
    const result = pricing.listingStructuredData(price, flags, details);
    assert.deepEqual(result, {'@context': 'https://schema.org', '@type': 'ItemPage', ...details});
  }
});

test('rental and service rates never appear as the sales price of a product', () => {
  const details = {name: 'Lighting', description: 'Test kit'};
  const data = flags => pricing.listingStructuredData(500, flags, details);
  assert.equal(data({})['@type'], 'Service');
  assert.equal(data({}).offers[0].priceSpecification.unitCode, 'DAY');
  assert.equal(data({rental_type: 'kauf'})['@type'], 'Product');
  const marketplace = {mode: 'both', bundle: 'set', unit: 'week', rent_mode: 'fixed', rent_price: 45,
    sale_mode: 'fixed', sale_price: 1000, fulfilment: ['pickup'], specs: {}};
  const mixed = data({marketplace, price_currency: 'USD'})['@graph'];
  assert.deepEqual(mixed.map(entry => [entry['@type'], entry.offers[0].price, entry.offers[0].priceCurrency]),
    [['Service', 45, 'USD'], ['Product', 1000, 'USD']]);
  assert.equal(mixed[0].offers[0].priceSpecification.unitCode, 'WEE');
  assert.equal(data({marketplace: {...marketplace, sale_mode: 'request'}})['@type'], 'Service');
  assert.equal(data({marketplace: {...marketplace, rent_mode: 'negotiable'}})['@type'], 'Product');
  const service = data({marketplace: {...marketplace, mode: 'service', rent_mode: 'request'}});
  assert.equal(service['@type'], 'Service');
  assert.equal(service.offers, undefined);
});

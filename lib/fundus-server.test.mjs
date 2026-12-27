import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import ts from 'typescript';
import * as prices from './listing-price.ts';
import * as fundus from './fundus.ts';
import * as media from './protected-media.ts';
import * as setup from './profile-setup-flow.ts';
import {createHash} from 'node:crypto';

function load(module,dependencies) {
  const source = readFileSync(new URL(module,import.meta.url),'utf8');
  const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports = {};
  new Function('require','exports',js)(key => {
    if (key==='server-only') return {};
    assert.ok(Object.hasOwn(dependencies,key),key);
    return dependencies[key];
  },exports);
  return exports;
}

const owner = 'user_fixture', img = '/api/media/'+owner+'/'+'c'.repeat(32)+'.webp';
const base = {category:'kostuem-kleidung',title:'Coat',description:'Blue coat',image_url:img,extra_images:[img],published:false,created_at:'2026-12-01'};
function fixture({allowed=true, fail=false, place=null}={}) {
  const calls=[];
  const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async input=>{
    const url=new URL(input), table=url.pathname.split('/').at(-1), params=url.searchParams;
    calls.push({table,params});
    if(fail) return Response.json({message:'Offline'},{status:503});
    if(table==='personal_fundus' && params.has('listing_id')) return Response.json(place ? [{listings:place,revision:2,last_request:'retry'}] : []);
    if(table==='personal_fundus') return Response.json([{listings:{...base,id:'own',place_original:'Town',...place},visibility:place?'marketplace':'private',presentation:'display',collection:'Wardrobe',specs:{size:'L'},shelf:'SECRET STORAGE',revision:1}]);
    if(table==='profile_fundus_items') return Response.json([{...base,id:'profile',presentation:'crew',shelf:'SECRET STORAGE',specs:{size:'M',quantity:'wrong field',storage:'SECRET STORAGE'},collection:'Wardrobe'}]);
    if(table==='privacy_visible_listings') return Response.json([
      {...base,id:'lamp',published:true,category:'licht-quellen'},
      {...base,id:'market',published:true,rental_type:'kauf',price:34},
      {...base,id:'invalid',published:true,category:'dienstleistungen'},
      {...base,id:'service',published:true,marketplace:{mode:'service'}},
    ]);
    throw new Error('unplanned query');
  }}});
  const api=load('./fundus-server.ts',{
    '@/lib/db':{db},'next-intl/server':{getLocale:async()=> 'de',getTranslations:async()=> k=>k},
    '@/lib/profile-privacy-server':{profileAccessFor:async (ids,viewer) => {
      assert.deepEqual(ids,[owner]);assert.equal(viewer,'visitor');return new Map([[owner,{profile:allowed}]]);
    }},
    '@/lib/profile-setup-flow':setup,'@/lib/listing-price':prices,'@/lib/fundus':fundus,
  });
  return {calls,api};
}
test('profile query uses allow-listed fields and non-company public offers only',async()=>{
  const {calls,api}=fixture();
  const result=await api.publicFundus(owner,'visitor');
  assert.equal(calls.length,2);
  for(const {params} of calls){
    assert.equal(params.get('user_id'),'eq.'+owner);
    assert.doesNotMatch(params.get('select'),/shelf|storage|responsible_person/);
    assert.equal(params.get('limit'),'200');
  }
  const {params}=calls.find(q=>q.table==='privacy_visible_listings');
  assert.equal(params.get('company_id'),'is.null');assert.equal(params.get('published'),'eq.true');
  assert.equal(params.get('metadata->>fundus_item'),'is.null');
  assert.deepEqual(result.map(r=>[r.id,r.mode,r.listingId]),[['profile','crew',null],['market','sale','market']]);
  assert.deepEqual(result[0].images,[img]);assert.deepEqual(result[0].specs,{size:'M'});
  assert.doesNotMatch(JSON.stringify(result),/SECRET STORAGE/);
});
test('blocked profiles skip both reads, and the owner can distinguish outages from an empty collection',async()=>{
  const denied=fixture({allowed:false});
  assert.deepEqual(await denied.api.publicFundus(owner,'visitor'),[]);assert.deepEqual(denied.calls,[]);
  await assert.rejects(fixture({fail:true}).api.publicFundus(owner,'visitor'),/fundus_read_unavailable/);
});
test('private listing join is restricted on both sides and returns the personal shelf',async()=>{
  const {calls,api}=fixture();
  const items=await api.ownedFundus(owner);
  assert.equal(items[0].storage,'SECRET STORAGE');assert.equal(items[0].revision,1);
  const [{params}]=calls;
  assert.equal(params.get('owner_id'),'eq.'+owner);assert.equal(params.get('listings.user_id'),'eq.'+owner);
  assert.equal(params.get('listings.company_id'),'is.null');assert.equal(params.get('listings.type'),'eq.prop');
});
test('the owner can re-open a selected city and only their own published marketplace place is eligible for preservation', async()=>{
  const place={place_city_id:'geonames:2950159',place_original:'Berlin, Berlin, DE',city:'Berlin',published:true};
  const {api,calls}=fixture({place});
  const [draft]=await api.ownedFundus(owner);
  assert.equal(draft.city,place.place_original);
  assert.equal(draft.selectedCityId,place.place_city_id);
  assert.match(calls[0].params.get('select'),/\bplace_city_id\b/);
  assert.deepEqual(await api.publishedFundusPlace(owner,'own',2,'new'),place);
  const {table,params}=calls[1];
  assert.equal(table,'personal_fundus');
  for (const [field,condition] of Object.entries({owner_id:'eq.'+owner,listing_id:'eq.own',visibility:'eq.marketplace',
    'listings.user_id':'eq.'+owner,'listings.type':'eq.prop','listings.published':'eq.true','listings.company_id':'is.null'})) {
    assert.equal(params.get(field),condition);
  }
  assert.doesNotMatch(params.get('select'),/shelf|storage|metadata|responsible_person/);
  assert.equal(await api.publishedFundusPlace(owner,'own',1,'new'),null);
  assert.deepEqual(await api.publishedFundusPlace(owner,'own',1,'retry'),place);
  assert.equal(await fixture().api.publishedFundusPlace(owner,'other',2,'new'),null);
});
test('media rechecks the profile fallback on every read, refuses an unrelated path and never extends avatar permissions',async()=>{
  const calls=[];let available=true;
  const api=load('./protected-media-server.ts',{
    'node:crypto':{createHash},'@/lib/protected-media':media,'@/lib/team-file-media-write-server':{},
    '@/lib/db':{db:{rpc:async(name,args)=>{
      calls.push([name,args]);return {data:name==='readable_media_asset'?[]:[{storage_path:available?args.p_key:'unrelated',mime_type:'image/webp'}]};
    }}},
  });
  const key=media.protectedMediaKey(img);
  assert.equal((await api.readableProtectedMedia(img,'viewer')).storage_path,key);
  assert.deepEqual(calls[1],['readable_fundus_photo',{p_key:key,p_viewer:'viewer'}]);
  available=false;
  assert.equal(await api.readableProtectedMedia(img,'viewer'),null);
  assert.equal(calls.length,4);
  assert.equal(await api.readableProtectedMedia(img.replace(owner,'avatars/'+owner),'viewer'),null);
  assert.equal(calls.length,5);
});

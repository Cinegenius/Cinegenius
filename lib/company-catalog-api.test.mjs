import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';
import * as publicCatalog from './public-company-catalog.ts';
import * as catalog from './company-catalog.ts';import * as profileLinks from './profile-links.ts';import {canPersistCompanyImages} from './company-media.ts';
const company='20000000-0000-4000-8000-000000000001',id='30000000-0000-4000-8000-000000000001';
class Reply extends Response{static json(data,options){return new Reply(JSON.stringify(data),{...options,headers:{'Content-Type':'application/json',...options?.headers}});}}
function harness({listings=[],products=[],managed=[],actor='owner',allow=true,existing=null,rpcError=null,receipt,lookup={data:{id:company},error:null},summary={categories:[],total:0}}={}){
 const calls=[],invalidations=[];const make=table=>{const q={then(resolve){const data=table==='privacy_visible_listings'?listings:table==='company_equipment'?products:[];return Promise.resolve({data,count:data.length,error:null}).then(resolve)},maybeSingle:async()=>table==='companies'?lookup:{data:existing,error:null}};for(const method of ['select','eq','or','in','order','range'])q[method]=(...args)=>{calls.push([table,method,...args]);return q;};return q;};
 const mocks={'@/lib/public-company-catalog':publicCatalog,'@/lib/managed-services-server':{servicePublicRoutes:async()=>managed.map(listing_id=>({listing_id}))},'@/lib/profile-links':profileLinks,'next/server':{NextResponse:Reply},'next-intl/server':{getTranslations:async()=>x=>x},'next/cache':{revalidatePath:(...args)=>invalidations.push(args)},'@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:Reply.json({error:'auth'},{status:401})},'@/lib/db':{db:{from:make,rpc:async(name,args)=>{calls.push(['rpc',name,args]);return{error:rpcError,data:name==='company_catalog_summary'?summary:receipt!==undefined?receipt:{revision:'a'.repeat(32),created:1,updated:0,unchanged:0,applied:args.p_apply}};}}},'@/lib/company-access':{hasCompanyCapability:async()=>allow},'@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},'@/lib/company-media':{canPersistCompanyImages},'@/lib/company-catalog':catalog};
 const compiled=ts.transpileModule(readFileSync('app/api/company-catalog/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};
 new Function('require','module','exports',compiled)(name=>{assert.ok(mocks[name],name);return mocks[name]},mod,mod.exports);
 const post=body=>mod.exports.POST(new Request('https://example.test/api/company-catalog',{method:'POST',body:JSON.stringify({company_id:company,account:'owner',...body})}));
 const get=query=>mod.exports.GET({nextUrl:new URL('https://example.test/api/company-catalog?'+query)});
 return{post,get,calls,invalidations};
}
test('catalog mutations reject anonymous, foreign accounts and absent edit permissions before DB changes',async()=>{
 for(const opts of [{actor:null},{actor:'other'},{allow:false}]){const h=harness(opts),r=await h.post({action:'preview',csv:catalog.catalogTemplate()});assert.ok([401,403].includes(r.status));assert.equal(h.calls.length,0);}
});

test('photo draft recovery reads a single item only within the permitted company',async()=>{
 const query='scope=manage&company='+company+'&item='+id;
 const h=harness();
 assert.equal((await h.get(query)).status,200);
 const predicates=h.calls.filter(([table,method])=>table==='company_equipment'&&method==='eq');
 assert.deepEqual(predicates,[['company_equipment','eq','company_id',company],['company_equipment','eq','id',id]]);
 assert.equal((await harness().get(query+'no')).status,400);
 for(const opts of [{allow:false},{actor:null}]){
  const denied=harness(opts);
  assert.ok([401,403].includes((await denied.get(query)).status));
  assert.equal(denied.calls.length,0);
 }
 const guest=harness();
 await guest.get('slug=test&item='+id);
 assert.ok(guest.calls.some(c=>c[0]==='company_equipment'&&c[2]==='published'&&c[3]===true));
 assert.equal(guest.calls.some(c=>c[0]==='company_equipment'&&c[1]==='eq'&&c[2]==='id'),false);
});
test('CSV preview is read-only and ignored columns require explicit acceptance before import',async()=>{
 const h=harness();const csv='reference;name;category;mode;currency;image_url\na;Camera;kamera-kameras;rent;EUR;https://example.test/a.jpg';
 assert.equal((await h.post({action:'preview',csv})).status,200);assert.equal(h.calls.at(-1)[2].p_apply,false);assert.equal(h.invalidations.length,0);
 assert.equal((await h.post({action:'import',csv,revision:'a'.repeat(32)})).status,422);assert.equal(h.calls.length,1);
 assert.equal((await h.post({action:'import',csv,revision:'a'.repeat(32),acceptIgnored:true})).status,200);assert.equal(h.calls.at(-1)[2].p_apply,true);assert.equal(h.invalidations.length,2);
});
test('CSV confirmation requires a complete matching receipt from the database',async()=>{
 const csv=catalog.catalogTemplate(),revision='a'.repeat(32);
 const ok={applied:true,revision,created:1,updated:0,unchanged:0};
 for(const receipt of [null,{}, {...ok,revision:''},{...ok,applied:false},{...ok,created:0},{...ok,created:2,updated:-1}]){
  const h=harness({receipt});
  assert.equal((await h.post({action:'import',csv,revision})).status,503);
  assert.equal(h.invalidations.length,0);
 }
 const h=harness({receipt:ok});
 assert.equal((await h.post({action:'preview',csv})).status,503);
 assert.equal(h.invalidations.length,0);
});
test('invalid file and missing preview cannot reach import RPC; limit conflicts remain recoverable',async()=>{
 let h=harness();assert.equal((await h.post({action:'import',csv:catalog.catalogTemplate()})).status,409);assert.equal(h.calls.length,0);
 assert.equal((await h.post({action:'preview',csv:'bad'})).status,422);assert.equal(h.calls.length,0);
 h=harness({rpcError:{code:'PT409',message:'catalog_publish_limit'}});const r=await h.post({action:'select',id,selected:true});assert.equal(r.status,409);assert.equal((await r.json()).error,'catalog_publish_limit');assert.equal(h.invalidations.length,0);
});
test('manual save binds company, author, revision and owned image references',async()=>{
 const values={reference:'A',name:'Camera',category:'kamera-kameras',mode:'rent',currency:'EUR',rent_price:'20',sale_price:'',unit:'day',quantity:'1',images:[]};
 let h=harness();assert.equal((await h.post({action:'save',id,revision:null,values})).status,200);assert.equal(h.calls.at(-1)[2].p_actor,'owner');assert.equal(h.calls.at(-1)[2].p_company,company);assert.equal(h.calls.at(-1)[2].p_revision,null);
 h=harness({existing:{company_id:'other',category:'kamera-kameras',images:[]}});assert.equal((await h.post({action:'save',id,revision:1,values})).status,403);assert.equal(h.calls.filter(c=>c[0]==='rpc').length,0);
 h=harness();assert.equal((await h.post({action:'save',id,revision:null,values:{...values,images:['/api/media/other/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp']}})).status,422);
});
test('public catalog only queries published company/articles; management and template are permission checked',async()=>{
 const h=harness();const r=await h.get('slug=test');assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'private, no-store');assert.ok(h.calls.some(c=>c[0]==='companies'&&c[1]==='eq'&&c[2]==='published'&&c[3]===true));assert.ok(h.calls.some(c=>c[0]==='company_equipment'&&c[1]==='eq'&&c[2]==='published'&&c[3]===true));
 const cols=h.calls.find(c=>c[0]==='company_equipment'&&c[1]==='select')[2];assert.ok(!cols.includes('last_editor')&&!cols.includes('catalog_reference'));assert.equal(h.calls.find(c=>c[1]==='company_catalog_summary')[2].p_private,false);
 const denied=harness({allow:false});assert.equal((await denied.get(`scope=manage&company=${company}&template=1`)).status,403);assert.equal(denied.calls.length,0);
});

test('public summary returns only the full published count and skips article loading',async()=>{
 for(const total of [0,1,208]){
  const h=harness({actor:null,summary:{total,categories:['camera'],selected:[id],limits:{private:true}}});
  const r=await h.get('slug=test&summary=1&company='+id+'&q=other&status=draft&private=1');
  assert.equal(r.status,200);
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(await r.json(),{summary:{total}});
  assert.deepEqual(h.calls,[
   ['companies','select','id'],['companies','eq','slug','test'],['companies','eq','published',true],
   ['privacy_visible_listings','select','id'],['privacy_visible_listings','eq','company_id',company],
   ['privacy_visible_listings','eq','published',true],['privacy_visible_listings','in','type',['prop','vehicle']],
   ['privacy_visible_listings','order','id'],['privacy_visible_listings','range',0,499],
   ['rpc','company_catalog_summary',{p_company:company,p_private:false}],
  ]);
 }
});
test('public summary requires a published company and never bypasses management permissions',async()=>{
 for(const [query,options,status] of [
  ['summary=1',{},400],['slug=test&summary=1',{lookup:{data:null,error:null}},404],
  ['slug=test&summary=1',{lookup:{data:null,error:{code:'error'}}},503],
  [`scope=manage&company=${company}&slug=test&summary=1`,{allow:false},403],
 ]){
  const h=harness(options);
  assert.equal((await h.get(query)).status,status);
  assert.ok(h.calls.every(c=>c[0]==='companies'));
 }
});
test('a failed or malformed public count cannot be reported as an empty catalog',async()=>{
 for(const summary of [null,{},...[-1,0.25,Number.MAX_SAFE_INTEGER+1,'2',null].map(total=>({total}))]){
  const h=harness({summary});
  assert.equal((await h.get('slug=test&summary=1')).status,503);
 }
 const h=harness({rpcError:{code:'error'}});
 assert.equal((await h.get('slug=test&summary=1')).status,503);
});

test('export defaults reach preview/import without public flags or approval instructions',async()=>{
 const h=harness(),csv='UGS;Titre du produit;Catégorie\nx;Camera;Appareil Photo',defaults={mode:'rent',currency:'EUR'};
 const preview=await h.post({action:'preview',csv,defaults,published:true,moderation_status:'approved'});assert.equal(preview.status,200);const p=await preview.json();assert.equal(p.sample[0].category,'kamera-kameras');
 let args=h.calls.at(-1)[2];assert.equal(args.p_apply,false);assert.equal(args.p_rows[0].catalog_mode,'rent');assert.equal(args.p_rows[0].published,undefined);assert.equal(args.p_rows[0].moderation_status,undefined);
 const imported=await h.post({action:'import',csv,defaults,revision:p.revision,published:true});assert.equal(imported.status,200);args=h.calls.at(-1)[2];assert.equal(args.p_apply,true);assert.equal(args.p_rows[0].published,undefined);assert.equal(args.p_rows[0].price_day,null);
});

test('published company catalog joins original listings once and leaves management and service routing separate',async()=>{
 const listings=[
  {type:'prop',id:'light',title:'Lamp',category:'licht-quellen',image_url:'/light.jpg',price:25},
  {type:'vehicle',id:'car',title:'Auto',category:'fahrzeuge-bild',rental_type:'kauf',price:1000},
  {type:'prop',id:'managed',title:'Managed',category:'licht-quellen'},
 ];
 const products=[{id:'camera',name:'Camera',category:'kamera-kameras'}];
 const h=harness({listings,products,managed:['managed'],summary:{total:1,categories:['kamera-kameras']}});
 const body=await (await h.get('slug=test')).json();
 assert.equal(body.count,3);
 assert.deepEqual(body.data.map(item=>item.listing?.href??item.id),['/vehicles/car','camera','/props/light']);
 assert.deepEqual(body.summary.categories,['kamera-kameras','licht-quellen','fahrzeuge-bild']);
 assert.deepEqual((await (await h.get('slug=test&summary=1')).json()).summary,{total:3});
 assert.ok(h.calls.some(c=>c[0]==='privacy_visible_listings'&&c[1]==='eq'&&c[2]==='company_id'&&c[3]===company));
 assert.ok(h.calls.some(c=>c[0]==='privacy_visible_listings'&&c[1]==='eq'&&c[2]==='published'&&c[3]===true));
 assert.ok(!h.calls.some(c=>['listings','marketplace_catalog_offers'].includes(c[0])));
 const editor=harness({listings,products});
 assert.deepEqual((await (await editor.get('scope=manage&company='+company)).json()).data,products);
 assert.ok(!editor.calls.some(c=>c[0]==='privacy_visible_listings'));
});

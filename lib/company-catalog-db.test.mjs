import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {catalogRowCsv,parseCatalogCsv} from './company-catalog.ts';
import {appendCatalogPhoto,matchesPhotoDraft,photoSaveRequest} from './company-catalog-photos.ts';
let pg,legacyGuard;const co='20000000-0000-4000-8000-000000000001',other='20000000-0000-4000-8000-000000000002';
before(async()=>{
 pg=new PGlite();
 await pg.exec(`create role anon;create role authenticated;create role service_role;
 create table profiles(user_id text primary key,display_name text);
 create table companies(id uuid primary key,owner_user_id text,name text,slug text,city text,published boolean,location_settings jsonb);
 create table company_members(id uuid primary key default gen_random_uuid(),company_id uuid,user_id text,role text,status text);
 create table listings(id uuid primary key default gen_random_uuid(),user_id text,company_id uuid,type text,category text,title text,description text,price numeric,city text,responsible_person text,place_country_code text,image_url text,extra_images text[],metadata jsonb,published boolean default true,created_at timestamptz default now());
 create table company_equipment(id uuid primary key default gen_random_uuid(),company_id uuid,name text,category text,description text,images text[] default '{}',published boolean default true,created_at timestamptz default now(),currency text default 'EUR',price_day numeric,price_week numeric,price_on_request boolean default true,quantity int default 1,brand text,model text);
 create table admin_audit_log(id uuid primary key default gen_random_uuid(),actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
 create table notifications(id uuid primary key default gen_random_uuid(),user_id text,type text,title text,body text,href text);
 insert into profiles values('owner','Own member');insert into companies values('${co}','owner','Own company','own','Own city',true,null),('${other}','other','Other company','other','Other city',true,null);
 create view privacy_visible_listings with(security_invoker=true) as select * from listings where published=true;
 `);
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261028200000_offer_moderation.sql',import.meta.url),'utf8'));
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261214153049_company_catalog_import.sql',import.meta.url),'utf8'));
 // Reproduce the service clauses actually present on the shared production trigger.
 await pg.exec(`create table service_listings(listing_id uuid,scope_id uuid);create table service_scopes(id uuid,country text);
 create function workspace_team_file_actor_blocked(text) returns boolean language sql as $$select $1='deleted-actor'$$;
 create function service_offer_owner(text) returns text language sql as $$select 'service-owner'::text$$;`);
 const service=readFileSync(new URL('../supabase/migrations/20261204110300_service_offer_workspace.sql',import.meta.url),'utf8');
 const start=service.indexOf('DO $$ DECLARE d text; marker text:=');
 const end=service.indexOf('END $$;',start)+'END $$;'.length;
 assert.ok(start>=0&&end>start);await pg.exec(service.slice(start,end));
 legacyGuard=(await pg.query("select pg_get_functiondef('guard_offer_moderation()'::regprocedure) body")).rows[0].body;
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261214164038_company_offer_moderation_table_guard.sql',import.meta.url),'utf8'));

});
after(async()=>pg?.close());
async function tx(f){await pg.exec('begin');try{await f();}finally{await pg.exec('rollback');}}
const product=(ref='A',extra={})=>({catalog_reference:ref,name:'Test camera',category:'kamera-kameras',catalog_mode:'rent',currency:'EUR',price_day:35,catalog_sale_price:null,catalog_rent_unit:'day',quantity:1,brand:null,model:null,description:null,price_on_request:false,...extra});
const run=async(rows,expected=null,apply=false,actor='owner',company=co)=>(await pg.query('select company_catalog_import($1,$2,$3,$4,$5) r',[company,actor,rows,expected,apply])).rows[0].r;
const commit=async(rows)=>{const p=await run(rows);return run(rows,p.revision,true);};
const select=async(id,chosen=true,company=co,actor='owner')=>(await pg.query('select company_catalog_select($1,$2,$3,$4) r',[company,actor,id,chosen])).rows[0].r;
const row=async(ref='A')=>(await pg.query('select * from company_equipment where company_id=$1 and catalog_reference=$2',[co,ref])).rows[0];
async function reject(f,code){await pg.exec('savepoint attempt');await assert.rejects(f,{code});await pg.exec('rollback to savepoint attempt');}
async function transition(id,action){const e=(await pg.query('select to_jsonb(e) r from company_equipment e where id=$1',[id])).rows[0].r;
 const c=(await pg.query('select to_jsonb(c) r from companies c where id=$1',[e.company_id])).rows[0].r;
 const pr=(await pg.query('select to_jsonb(p) r from profiles p where user_id=$1',[c.owner_user_id])).rows[0]?.r??null;
 return(await pg.query("select offer_review_transition('company_equipment',$1,$2,$3,$4,$5,'admin','Reviewed current article',null) r",[id,e,c,pr,action])).rows[0].r;
}
async function publish(id){await transition(id,'submit');assert.equal(await transition(id,'approve'),'saved');}
test('public company filters cover the entire published wardrobe and omit draft, withdrawn and other company categories',()=>tx(async()=>{
 const summary=async(hidden=false)=>(await pg.query('select company_catalog_summary($1,$2) r',[co,hidden])).rows[0].r;
 const clothes=Array.from({length:24},(_,i)=>product('C'+i,{name:'Coat '+i,category:'kostuem-kleidung'}));
 await commit([...clothes,product('S',{name:'Shoes',category:'kostuem-accessoires'}),product('L',{category:'licht-quellen'})]);
 const clothesIds=(await pg.query("select id from company_equipment where category='kostuem-kleidung'")).rows;
 for(const item of clothesIds)await publish(item.id);
 const shoes=await row('S');await publish(shoes.id);
 const otherValues=[product('X',{category:'kamera-kameras'})];
 const preview=await run(otherValues,null,false,'other',other);
 await run(otherValues,preview.revision,true,'other',other);
 await publish((await pg.query('select id from company_equipment where company_id=$1',[other])).rows[0].id);
 const all=await summary();
 assert.equal(all.total,25);
 assert.deepEqual(all.categories.sort(),['kostuem-accessoires','kostuem-kleidung']);
 assert.ok((await summary(true)).categories.includes('licht-quellen'));
 await pg.query('select company_catalog_hide($1,$2,$3,$4)',[co,'owner',shoes.id,shoes.content_revision]);
 assert.deepEqual((await summary()).categories,['kostuem-kleidung']);
 await pg.query('update companies set published=false where id=$1',[co]);
 assert.deepEqual((await summary()).categories,[]);
}));
test('a photo draft uses the ordinary save, survives lost acknowledgment and requires separate review and selection',()=>tx(async()=>{
 const id='30000000-0000-4000-8000-000000000001',url=n=>'/api/media/owner/'+String(n).padStart(32,'0')+'.webp';
 const base={separate:false,category:'kostuem-kleidung',mode:'rent',currency:'EUR',rows:[]};
 const draft=appendCatalogPhoto(appendCatalogPhoto(base,url(1),id),url(2),id);
 const article=draft.rows[0];article.name='Mantel';article.description='Leder';article.specs={size:'38',color:'Rot'};
 const request=photoSaveRequest(co,'owner',draft,article,k=>k),v=request.values;
 const parsed=parseCatalogCsv(catalogRowCsv([v.reference,v.name,v.category,v.mode,v.currency,v.rent_price,v.sale_price,v.unit,v.quantity,v.brand,v.model,v.description]));
 assert.deepEqual(parsed.issues,[]);
 const save=()=>pg.query('select company_catalog_save($1,$2,$3,$4,$5,$6) r',[co,request.account,request.id,request.revision,parsed.rows[0],v.images]);
 assert.equal(matchesPhotoDraft((await save()).rows[0].r,request),true);
 await reject(save,'PT409');
 assert.equal(matchesPhotoDraft(await row(id),request),true);
 assert.equal((await pg.query('select count(*)::int n from company_equipment')).rows[0].n,1);
 assert.equal((await pg.query('select count(*)::int n from company_catalog_marketplace')).rows[0].n,0);
 await publish(id);
 assert.equal((await row(id)).published,true);
 assert.equal((await pg.query('select count(*)::int n from marketplace_catalog_offers')).rows[0].n,0);
 await select(id);
 assert.equal((await pg.query('select count(*)::int n from marketplace_catalog_offers')).rows[0].n,1);
}));
test('preview is read-only; apply creates private drafts; references make reimport idempotent',()=>tx(async()=>{
 const p=await run([product()]);assert.equal(p.created,1);assert.equal(await row(),undefined);
 await run([product()],p.revision,true);const a=await row();assert.equal(a.published,false);assert.equal(a.moderation_status,'draft');
 const again=await commit([product()]);assert.equal(again.unchanged,1);assert.deepEqual(await row(),a);
 await commit([product('A',{price_day:44})]);assert.equal((await row()).id,a.id);assert.equal((await row()).price_day,'44');
}));
test('stale previews reject atomically and do not overwrite another editor',()=>tx(async()=>{
 await commit([product()]);const p=await run([product('A',{name:'New'})]);await pg.query("update company_equipment set name='Other editor' where id=$1",[(await row()).id]);
 await reject(()=>run([product('A',{name:'New'})],p.revision,true),'PT409');assert.equal((await row()).name,'Other editor');
}));
test('company ownership and current accepted editor role are rechecked',()=>tx(async()=>{
 for(const actor of ['stranger','other','pending','reader'])await reject(()=>run([product()],null,false,actor),'42501');
 await pg.query("insert into company_members(company_id,user_id,role,status) values($1,'editor','editor','accepted')",[co]);assert.equal((await run([product()],null,false,'editor')).created,1);
 await pg.query("update company_members set status='pending' where user_id='editor'");await reject(()=>run([product()],null,false,'editor'),'42501');
}));
test('client roles cannot use entitlement, selection, import or public projection SQL',()=>tx(async()=>{
 for(const role of ['anon','authenticated'])for(const relation of ['company_catalog_entitlements','company_catalog_marketplace','marketplace_catalog_offers']){
  assert.equal((await pg.query('select has_table_privilege($1,$2,$3) v',[role,relation,'select'])).rows[0].v,false);
 }
 for(const role of ['anon','authenticated'])assert.equal((await pg.query("select has_function_privilege($1,'company_catalog_import(uuid,text,jsonb,text,boolean)','execute') v",[role])).rows[0].v,false);
}));
test('50 marketplace selections maximum; no cross-company selection and no automatic publication',()=>tx(async()=>{
 await commit(Array.from({length:51},(_,i)=>product(String(i))));const items=(await pg.query('select id from company_equipment order by catalog_reference')).rows;
 for(const item of items.slice(0,50))await select(item.id);
 await reject(()=>select(items[50].id),'PT409');await select(items[0].id);await select(items[0].id,false);await select(items[50].id);
 await reject(()=>select(items[0].id,true,other,'other'),'42501');assert.equal((await pg.query('select count(*) n from marketplace_catalog_offers')).rows[0].n,0);
}));
test('import validation failures roll back the entire file and preserve existing images',()=>tx(async()=>{
 await commit([product()]);const a=await row();await pg.query("update company_equipment set images=array['/api/media/own/image.webp'] where id=$1",[a.id]);
 await reject(async()=>{const rows=[product('B'),product('C',{catalog_mode:'invalid'})];const p=await run(rows);return run(rows,p.revision,true);},'23514');assert.equal(await row('B'),undefined);
 await commit([product('A',{name:'Changed'})]);assert.deepEqual((await row()).images,['/api/media/own/image.webp']);
}));
test('2000 articles import privately; 200 publications enforced and service-only entitlements can extend it',()=>tx(async()=>{
 await commit(Array.from({length:2000},(_,i)=>product('BULK-'+i)));const items=(await pg.query('select id from company_equipment order by id')).rows;assert.equal(items.length,2000);
 for(const e of items.slice(0,200))await publish(e.id);
 await reject(()=>publish(items[200].id),'PT409');assert.equal((await pg.query('select count(*) n from company_equipment where published')).rows[0].n,200);
 await pg.query("insert into company_catalog_entitlements(company_id,plan_key,catalog_limit) values($1,'future-plan',201)",[co]);await publish(items[200].id);
 assert.equal((await pg.query('select count(*) n from company_equipment where published')).rows[0].n,201);
}));
test('public projection requires selection and both publications; product updates invalidate visibility',()=>tx(async()=>{
 await commit([product('A',{catalog_mode:'both',catalog_sale_price:400})]);const a=await row();await select(a.id);await publish(a.id);
 let p=(await pg.query('select * from marketplace_catalog_offers')).rows[0];assert.equal(p.id,a.id);assert.equal(p.catalog_source,'company_catalog');assert.equal(p.provider_kind,'company');assert.equal(p.metadata.marketplace.sale_price,400);assert.equal(Number(p.sale_sort_price),400);assert.equal(p.catalog_map_visible,true);
 await pg.query('update companies set published=false where id=$1',[co]);assert.equal((await pg.query('select count(*) n from marketplace_catalog_offers')).rows[0].n,0);
 await pg.query("update companies set published=true,location_settings=$2 where id=$1",[co,{version:1,primary:{mapVisible:false},additional:[]}]);p=(await pg.query('select * from marketplace_catalog_offers')).rows[0];assert.equal(p.catalog_map_visible,false);
 await commit([product('A',{catalog_mode:'both',catalog_sale_price:450})]);assert.equal((await row()).published,false);assert.equal((await row()).moderation_status,'pending');assert.equal((await pg.query('select count(*) n from marketplace_catalog_offers')).rows[0].n,0);
}));
test('mixed marketplace gives distinct providers a first slot before a second offer',()=>tx(async()=>{
 await commit([product('A'),product('B',{category:'licht-quellen'})]);for(const ref of ['A','B']){const r=await row(ref);await publish(r.id);await select(r.id);}
 // Preserve the existing listing moderation pathway in the fixture.
 await pg.exec("alter table listings disable trigger user");await pg.query("insert into listings(user_id,type,category,title,published,moderation_status,content_revision,reviewed_revision) values('small-owner','prop','kamera-kameras','Private camera',true,'approved',1,1)");await pg.exec('alter table listings enable trigger user');
 const rows=(await pg.query('select provider_kind,provider_rank from marketplace_catalog_offers order by provider_rank,created_at desc,id')).rows;
 assert.equal(rows.length,3);assert.deepEqual(new Set(rows.slice(0,2).map(x=>x.provider_kind)),new Set(['private','company']));assert.equal(Number(rows[2].provider_rank),2);
}));
test('manual save preserves images and reference, rejects stale revisions and foreign-company IDs',()=>tx(async()=>{
 await commit([product()]);let a=await row();const save=(company,id,revision,actor='owner')=>pg.query('select company_catalog_save($1,$2,$3,$4,$5,$6) r',[company,actor,id,revision,product('A',{name:'Edited'}),['/api/media/own/a.webp']]);
 await save(co,a.id,a.content_revision);const b=await row();assert.equal(b.catalog_reference,'A');assert.deepEqual(b.images,['/api/media/own/a.webp']);
 await reject(()=>save(co,a.id,a.content_revision),'PT409');await reject(()=>save(other,a.id,b.content_revision,'other'),'42501');assert.equal((await row()).name,'Edited');
}));
test('provider withdrawal removes both public surfaces and cannot use a stale revision',()=>tx(async()=>{
 await commit([product()]);const a=await row();await publish(a.id);await select(a.id);
 await reject(()=>pg.query('select company_catalog_hide($1,$2,$3,$4)',[co,'stranger',a.id,a.content_revision]),'42501');
 await reject(()=>pg.query('select company_catalog_hide($1,$2,$3,$4)',[co,'owner',a.id,999]),'PT409');
 await pg.query('select company_catalog_hide($1,$2,$3,$4)',[co,'owner',a.id,a.content_revision]);assert.equal((await row()).published,false);assert.equal((await pg.query('select count(*) n from marketplace_catalog_offers')).rows[0].n,0);
}));

test('regression: old shared service clauses fail on equipment before the table-branch correction',()=>tx(async()=>{
 await pg.exec(legacyGuard);await commit([product()]);
 await reject(async()=>pg.query("update company_equipment set name='Changed' where id=$1",[(await row()).id]),'42703');
}));
async function publicListing(owner='owner'){
 const e=(await pg.query("insert into listings(user_id,type,title,published,moderation_status,last_editor_id) values($1,'location','Original',false,'pending','deleted-actor') returning id",[owner])).rows[0];
 await pg.exec("select set_config('cinegenius.offer_action','approve',true),set_config('cinegenius.offer_actor','deleted-actor',true)");
 await pg.query('update listings set published=true where id=$1',[e.id]);
 await pg.exec("select set_config('cinegenius.offer_action','',true),set_config('cinegenius.offer_actor','',true)");
 return(await pg.query('select * from listings where id=$1',[e.id])).rows[0];
}
test('listing service transfer retains approval only for the unchanged content',()=>tx(async()=>{
 const l=await publicListing();await pg.query('insert into service_listings(listing_id) values($1)',[l.id]);
 await pg.query("select set_config('cinegenius.service_transfer',$1,true)",[l.id]);
 await pg.query("update listings set user_id='service-owner' where id=$1",[l.id]);
 let after=(await pg.query('select * from listings where id=$1',[l.id])).rows[0];assert.equal(after.published,true);assert.equal(after.content_revision,l.content_revision);
 await pg.query("update listings set title='Material change' where id=$1",[l.id]);after=(await pg.query('select * from listings where id=$1',[l.id])).rows[0];assert.equal(after.published,false);assert.equal(after.moderation_status,'pending');
}));
test('service attribution scrub preserves reviewed content and moderation history',()=>tx(async()=>{
 const l=await publicListing('service-owner');await pg.query('insert into service_listings(listing_id) values($1)',[l.id]);
 await pg.exec("select set_config('cinegenius.service_scrub','deleted-actor',true)");
 await pg.query("update listings set last_editor_id='deleted-account',submitted_by='deleted-account',reviewed_by='deleted-account' where id=$1",[l.id]);
 const after=(await pg.query('select * from listings where id=$1',[l.id])).rows[0];assert.equal(after.published,true);assert.equal(after.content_revision,l.content_revision);assert.equal(after.reviewed_revision,l.reviewed_revision);
}));
test('table-branch migration is idempotent and preserves trigger identity, privileges and invoker mode',()=>tx(async()=>{
 const sql="select oid,proacl,proowner,proconfig,prosecdef,pg_get_functiondef(oid) body from pg_proc where oid='guard_offer_moderation()'::regprocedure";
 const before=(await pg.query(sql)).rows[0];
 const migration=readFileSync(new URL('../supabase/migrations/20261214164038_company_offer_moderation_table_guard.sql',import.meta.url),'utf8').replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');
 await pg.exec(migration);assert.deepEqual((await pg.query(sql)).rows[0],before);assert.equal(before.prosecdef,false);
}));

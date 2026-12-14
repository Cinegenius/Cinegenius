import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
let pg;const co='20000000-0000-4000-8000-000000000001',other='20000000-0000-4000-8000-000000000002';
before(async()=>{
 pg=new PGlite();
 await pg.exec(`create role anon;create role authenticated;create role service_role;
 create table profiles(user_id text primary key,display_name text);
 create table companies(id uuid primary key,owner_user_id text,name text,slug text,city text,published boolean,location_settings jsonb);
 create table company_members(id uuid primary key default gen_random_uuid(),company_id uuid,user_id text,role text,status text);
 create table listings(id uuid primary key default gen_random_uuid(),user_id text,company_id uuid,type text,category text,title text,description text,price numeric,city text,image_url text,extra_images text[],metadata jsonb,published boolean default true,created_at timestamptz default now());
 create table company_equipment(id uuid primary key default gen_random_uuid(),company_id uuid,name text,category text,description text,images text[] default '{}',published boolean default true,created_at timestamptz default now(),currency text default 'EUR',price_day numeric,price_week numeric,price_on_request boolean default true,quantity int default 1,brand text,model text);
 create table admin_audit_log(id uuid primary key default gen_random_uuid(),actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
 create table notifications(id uuid primary key default gen_random_uuid(),user_id text,type text,title text,body text,href text);
 insert into profiles values('owner','Own member');insert into companies values('${co}','owner','Own company','own','Own city',true,null),('${other}','other','Other company','other','Other city',true,null);
 create view privacy_visible_listings with(security_invoker=true) as select * from listings where published=true;
 `);
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261028200000_offer_moderation.sql',import.meta.url),'utf8'));
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261214153049_company_catalog_import.sql',import.meta.url),'utf8'));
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

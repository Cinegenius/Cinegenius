import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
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
 await pg.exec(`alter table profiles add column website_url text, add column avatar_url text, add column cover_image_url text, add column updated_at timestamptz default now();
 alter table companies add column website text;
 create table organizations(id uuid primary key,website_url text);
 grant all on profiles to service_role;`);
 for(const migration of ['20261118012642_profile_art_reservations_foundation','20261118131126_profile_art_atomic_profile_save','20261118133702_profile_art_canonical_image_refs','20261118140047_profile_art_permanent_deletion'])await pg.exec(readFileSync(new URL('../supabase/migrations/'+migration+'.sql',import.meta.url),'utf8'));
 const beforeFunctions=(await pg.query("select oid,proname,proacl,proowner from pg_proc where oid in ('profile_art_save_profile(text,jsonb,jsonb,timestamptz,uuid,boolean)'::regprocedure,'profile_art_save_profile_v2(text,jsonb,jsonb,timestamptz,uuid,boolean,jsonb)'::regprocedure,'company_catalog_save(uuid,text,uuid,integer,jsonb,text[])'::regprocedure)")).rows;
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261216081419_profile_external_links.sql',import.meta.url),'utf8'));
 assert.deepEqual((await pg.query("select oid,proname,proacl,proowner from pg_proc where oid in ('profile_art_save_profile(text,jsonb,jsonb,timestamptz,uuid,boolean)'::regprocedure,'profile_art_save_profile_v2(text,jsonb,jsonb,timestamptz,uuid,boolean,jsonb)'::regprocedure,'company_catalog_save(uuid,text,uuid,integer,jsonb,text[])'::regprocedure)")).rows,beforeFunctions);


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

const links=[{label:'Portfolio',url:'https://example.com/'},{label:'Booking',url:'https://booking.example.com/'}];
test('personal, company and organization links sync primary URL without changing the owner',()=>tx(async()=>{
 for(const [table,id,key,website] of [['profiles','owner','user_id','website_url'],['companies',co,'id','website'],['organizations',co,'id','website_url']]){
  if(table==='organizations')await pg.query('insert into organizations(id) values($1)',[id]);
  await pg.query(`update ${table} set profile_links=$1 where ${key}=$2`,[links,id]);
  let row=(await pg.query(`select * from ${table} where ${key}=$1`,[id])).rows[0];assert.equal(row[website],links[0].url);assert.deepEqual(row.profile_links,links);
  await pg.query(`update ${table} set ${website}='https://new.example.com/' where ${key}=$1`,[id]);
  row=(await pg.query(`select * from ${table} where ${key}=$1`,[id])).rows[0];assert.equal(row.profile_links[0].url,'https://new.example.com/');assert.deepEqual(row.profile_links[1],links[1]);
  await pg.query(`update ${table} set ${website}='bare.example.org/path' where ${key}=$1`,[id]);
  row=(await pg.query(`select * from ${table} where ${key}=$1`,[id])).rows[0];assert.equal(row.profile_links[0].url,'https://bare.example.org/path');assert.deepEqual(row.profile_links[1],links[1]);
  await pg.query(`update ${table} set profile_links='[]' where ${key}=$1`,[id]);
  assert.equal((await pg.query(`select ${website} from ${table} where ${key}=$1`,[id])).rows[0][website],null);
 }
 assert.equal((await pg.query('select owner_user_id from companies where id=$1',[co])).rows[0].owner_user_id,'owner');
}));
test('storage rejects third links, credentials, script URLs and malformed rows atomically',()=>tx(async()=>{
 for(const value of [[...links,links[0]],[{label:'x',url:'javascript:alert(1)'}],[{label:'x',url:'https://u:p@example.com'}],[{label:'x',url:'https://example.com',extra:1}],{},[{label:'x'.repeat(61),url:'https://example.com'}]]){
  await reject(()=>pg.query('update companies set profile_links=$1 where id=$2',[value,co]),'23514');
 }
 assert.equal((await pg.query('select profile_links from companies where id=$1',[co])).rows[0].profile_links,null);
}));
const save=async(id,rev,values,actor='owner')=>(await pg.query('select company_catalog_save($1,$2,$3,$4,$5,$6) r',[co,actor,id,rev,values,[]])).rows[0].r;
test('catalogue save uses same two links, preserves links from old clients, invalidates approval on edit',()=>tx(async()=>{
 const id='30000000-0000-4000-8000-000000000001';
 let item=await save(id,null,product('A',{profile_links:links}));assert.deepEqual(item.profile_links,links);assert.equal(item.published,false);
 await publish(id);item=await row();assert.equal(item.published,true);
 item=await save(id,item.content_revision,product('A',{profile_links:[links[1]]}));assert.equal(item.published,false);assert.deepEqual(item.profile_links,[links[1]]);
 item=await save(id,item.content_revision,product('A'));assert.deepEqual(item.profile_links,[links[1]]);
 await reject(()=>save(id,item.content_revision,product('A',{profile_links:[]}), 'intruder'),'42501');
 await reject(()=>save(id,1,product('A',{profile_links:[]})),'PT409');
 assert.deepEqual((await row()).profile_links,[links[1]]);
}));
test('ordinary CSV reimport preserves manually maintained links',()=>tx(async()=>{
 const id='30000000-0000-4000-8000-000000000002';await save(id,null,product('B',{profile_links:links}));
 await commit([product('B',{name:'Updated name'})]);assert.deepEqual((await row('B')).profile_links,links);
}));
test('anonymous callers cannot invoke privileged writers after migration',()=>tx(async()=>{
 await pg.exec('set role anon');
 await reject(()=>pg.query('select company_catalog_save($1,$2,$3,$4,$5,$6)',[co,'owner','30000000-0000-4000-8000-000000000003',null,product(),[]]),'42501');
 await pg.exec('reset role');
}));

for(const version of [1,2])test(`profile art v${version}: link save stays atomic with image claim and rejects stale edits`,()=>tx(async()=>{
 await pg.exec('update profile_art_private.settings set enabled=true');
 const id='a0000000-0000-4000-8000-000000000001',media='a0000000-0000-4000-8000-000000000002',request='a0000000-0000-4000-8000-000000000003';
 await pg.query("insert into profile_art_private.artworks(id,kind,illustration_key,source_sha256,media_key,state,identity_review,identity_reviewed_at) values($1,'avatar',$2,$3,$4,'ready','synthetic fixture only',now())",[id,'a'.repeat(64),'b'.repeat(64),media]);
 const lease=(await pg.query("select profile_art_lease('new-owner','avatar',$1,0,$2) r",[id,request])).rows[0].r;
 const choices=[{kind:'avatar',token:lease.token,revision:lease.revision,requestKey:'a0000000-0000-4000-8000-000000000004'}];
 await pg.exec('set role service_role');
 const fn=version===1?'profile_art_save_profile':'profile_art_save_profile_v2';
 const sql=`select ${fn}($1,$2,$3,null,$4,true${version===2?",'[]'::jsonb":''}) r`;
 const args=['new-owner',{display_name:'Synthetic owner',profile_links:links},choices,request];
 const saved=(await pg.query(sql,args)).rows[0].r;assert.deepEqual(saved.profile_links,links);assert.equal(saved.website_url,links[0].url);assert.equal(saved.avatar_url,`/profile-art/v2/avatar-${media}.webp`);
 assert.deepEqual((await pg.query(sql,args)).rows[0].r,saved);
 await reject(()=>pg.query(sql,[args[0],{...args[1],profile_links:[]},choices,'a0000000-0000-4000-8000-000000000005']),'PT409');
 await pg.exec('reset role');
 assert.equal((await pg.query("select count(*)::int n from profile_art_private.claims where user_id='new-owner'")).rows[0].n,1);
}));

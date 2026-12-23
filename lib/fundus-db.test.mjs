import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';

const migration = name => readFileSync(new URL('../supabase/migrations/' + name + '.sql', import.meta.url), 'utf8');
let pg;
before(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create table profiles(user_id text primary key,display_name text,location text,profile_type text,positions text[]);
    create table user_settings(user_id text primary key,profile_visibility text,ghost_mode boolean);
    create table blocks(blocker_id text,blocked_id text);
    create table friendships(sender_id text,receiver_id text,status text);
    create table companies(id uuid primary key,owner_user_id text,name text,published boolean,slug text);
    create table company_members(company_id uuid,user_id text,role text,status text);
    create table organizations(id uuid primary key,owner_user_id text);
    create table organization_members(organization_id uuid,user_id text,role text,status text);
    create table listings(id uuid primary key default gen_random_uuid(),user_id text,company_id uuid,type text,
      category text,title text,description text,price numeric,city text,image_url text,extra_images text[],metadata jsonb,
      published boolean default true,created_at timestamptz default now(),responsible_person jsonb,place_original text,
      place_country_code text,place_region_id integer,place_city_id integer,place_city_name text,place_region_name text,place_status text);
    create table company_equipment(id uuid primary key default gen_random_uuid(),company_id uuid,name text,published boolean default true);
    create table admin_audit_log(actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
    create table notifications(user_id text,type text,title text,body text,href text);
    insert into profiles values ('owner','Test Owner','Test City','crew','{}'),('other','Test Other','Test City','crew','{}');
    insert into user_settings values ('owner','public',false);
  `);
  // The real upload ledger and binding trigger, without the unrelated storage buckets or community views.
  const media = migration('20261027180000_protected_media');
  const organization = migration('20261103170000_organizations_and_news');
  const mediaStart = media.indexOf('create table if not exists public.media_assets');
  const mediaEnd = media.indexOf('create or replace function public.bind_media_source');
  const sourceStart = organization.indexOf('create or replace function public.source_image_urls');
  const sourceEnd = organization.indexOf('do $$declare relation text;',sourceStart);
  assert.ok(mediaStart > 0 && mediaEnd > mediaStart && sourceStart > 0 && sourceEnd > sourceStart);
  await pg.exec(media.slice(mediaStart, mediaEnd));
  await pg.exec(organization.slice(sourceStart, sourceEnd));
  await pg.exec('create trigger bind_private_media after insert or update on listings for each row execute function bind_media_source()');
  for (const name of ['20261028200000_offer_moderation', '20261028210000_marketplace_profile_publication',
    '20261029010000_optional_listing_images', '20261202151719_company_offer_editor_publication']) await pg.exec(migration(name));
  await pg.exec(`
    create view privacy_visible_listings as select * from listings where published;
    grant select,insert,update,delete on all tables in schema public to service_role;
  `);
  const erasure = migration('20261125165142_account_erasure_requests');
  await pg.exec('create schema account_erasure_private; create table account_erasure_private.requests(owner_id text primary key)');
  await pg.exec(erasure.slice(erasure.indexOf('create table account_erasure_private.guarded_tables'),erasure.indexOf('do $$ declare r record;', erasure.indexOf('create function account_erasure_private.write_guard'))));
  await pg.exec(migration('20261028180000_private_form_drafts'));
  await pg.exec(migration('20261223093000_personal_fundus'));
});
after(async () => pg?.close());

async function fixture(fn) {
  await pg.exec('begin;set local role service_role;');
  try { await fn(); } finally { await pg.exec('rollback'); }
}
const one = async (query, values=[]) => (await pg.query(query, values)).rows[0];
const listing = id => one('select to_jsonb(l) as data from listings l where id=$1', [id]).then(row=>row?.data);
const inventory = id => one('select * from personal_fundus where listing_id=$1', [id]);
const profile = id => one('select * from profile_fundus_items where id=$1', [id]);
const market = id => one('select * from privacy_visible_listings where id=$1', [id]);
const photo = (url, viewer=null) => one('select * from readable_fundus_photo($1,$2)', [url.slice('/api/media/'.length),viewer]);
async function upload(owner='owner') {
  const key = owner + '/' + randomUUID().replaceAll('-','') + '.webp';
  const url = '/api/media/' + key;
  await pg.query("insert into media_assets(storage_path,reference_url,owner_user_id,mime_type) values($1,$2,$3,'image/webp')",[key,url,owner]);
  return url;
}
const item = (image, visibility='private', extra=[]) => ({
  visibility, mode: visibility==='marketplace'?'rent':'display', collection:'Period costumes', storage:'Private rack 08',
  specs:{size:'40'}, listing:{title:'Frock coat',category:'kostuem-kleidung',description:'Blue',image_url:image,extra_images:extra,
    city: visibility==='marketplace'?'Test City':'', metadata:{fundus_item:true,marketplace:{mode:'rent'},price_currency:'EUR'}},
});
async function save(id, revision, data, request=randomUUID(), owner='owner') {
  return (await one('select save_personal_fundus($1,$2,$3,$4,$5) result',[owner,id,revision,request,data])).result;
}
async function review(id, action) {
  const row = await listing(id);
  const provider = (await one('select to_jsonb(p) data from profiles p where user_id=$1',[row.user_id])).data;
  return (await one("select offer_review_transition('listing',$1,$2,null,$3,$4,'test-admin','Test moderation action',null) result",[id,row,provider,action])).result;
}
async function fail(fn,expected) {
  await pg.exec('savepoint attempt');
  try { await assert.rejects(fn,expected); }
  finally { await pg.exec('rollback to savepoint attempt;release savepoint attempt'); }
}

test('inventory data, views and functions are service-only and the private table has RLS', async () => {
  assert.equal((await one("select relrowsecurity from pg_class where oid='personal_fundus'::regclass")).relrowsecurity,true);
  for (const actor of ['anon','authenticated','service_role']) {
    for (const [relation,permissions] of [['personal_fundus',['select','insert','update','delete']],['profile_fundus_items',['select']]]) {
      for (const permission of permissions) {
        assert.equal((await one('select has_table_privilege($1,$2,$3) permitted',[actor,relation,permission])).permitted,actor==='service_role');
      }
    }
    for (const name of ['save_personal_fundus(text,uuid,integer,uuid,jsonb)','delete_personal_fundus(text,uuid,integer)','readable_fundus_photo(text,text)','guard_personal_fundus()']) {
      assert.equal((await one("select has_function_privilege($1,$2,'execute') permitted",[actor,name])).permitted,actor==='service_role');
    }
  }
});

test('personal drafts are private, idempotent and cannot replace someone else’s item or an ordinary offer', () => fixture(async () => {
  const id=randomUUID(), request=randomUUID(), data=item(await upload());
  assert.equal(await save(id,1,data),'conflict');
  assert.equal(await save(id,0,data,request),'saved');
  assert.equal(await save(id,0,data,request),'unchanged');
  assert.equal(await save(id,0,data),'conflict');
  assert.equal(await save(id,1,data,request,'other'),'conflict');
  assert.equal(await save(id,1,data,randomUUID(),'other'),'conflict');
  const first=await inventory(id), row=await listing(id);
  assert.equal(first.owner_id,'owner');assert.equal(first.revision,1);assert.equal(first.shelf,data.storage);
  assert.equal(row.published,false);assert.equal(row.moderation_status,'draft');assert.equal(row.type,'prop');assert.equal(row.company_id,null);
  assert.equal(JSON.stringify(row).includes(data.storage),false);
  assert.equal(await profile(id),undefined);assert.equal(await market(id),undefined);
  assert.equal(await photo(data.listing.image_url),undefined);assert.equal(await photo(data.listing.image_url,'other'),undefined);
  assert.equal((await one('select count(*)::int n from listings')).n,1);
  for (const company of [null,randomUUID()]) {
    const ordinary=(await one("insert into listings(type,user_id,company_id,title) values('prop','owner',$1,'Ordinary') returning id",[company])).id;
    assert.equal(await save(ordinary,0,item(await upload())),'conflict');
    assert.equal((await listing(ordinary)).title,'Ordinary');
  }
  const corrected={...data,storage:'Private rack 52'};
  assert.equal(await save(id,1,corrected),'saved');assert.equal(await save(id,1,data),'conflict');
  assert.equal((await inventory(id)).shelf,corrected.storage);
  await pg.query('delete from listings where id=$1',[id]);
  assert.equal(await inventory(id),undefined);
}));

test('one item moves private → profile → marketplace → profile → private with immediate photo and discovery changes', () => fixture(async () => {
  const id=randomUUID(), first=await upload(), second=await upload();
  let revision=0;
  for (const visibility of ['private','profile','marketplace','profile','private']) {
    const data=item(first,visibility,[second]);
    assert.equal(await save(id,revision++,data),'saved');
    const saved=await inventory(id), published=await market(id), card=await profile(id);
    assert.equal(saved.revision,revision);assert.equal(saved.visibility,visibility);
    assert.equal(Boolean(published),visibility==='marketplace');
    assert.equal(Boolean(card),visibility!=='private');
    assert.equal((await listing(id)).published,visibility==='marketplace');
    assert.ok(!JSON.stringify([card,published]).includes(data.storage));
    if(card){assert.equal(card.collection,data.collection);assert.deepEqual(card.specs,data.specs);assert.equal(card.published,visibility==='marketplace');}
    for (const url of [first,second]) {
      const media=await one('select * from media_assets where reference_url=$1',[url]);
      assert.equal(media.source_type,'listing');assert.equal(media.source_id,id);
      assert.equal(Boolean(await photo(url)),visibility==='profile');
    }
  }
  assert.equal((await one("select count(*)::int n from offer_moderation_events where event='owner_publish'")).n,1);
}));

test('unbound, attached and removed photos remain private, and membership, blocks and Ghost are rechecked', () => fixture(async () => {
  const id=randomUUID(), image=await upload(), extra=await upload(), foreign=await upload('other');
  assert.equal(await photo(image),undefined);
  assert.equal(await save(id,0,item(foreign,'profile')),'invalid');
  assert.equal(await save(id,0,item(image,'profile',[foreign])),'invalid');
  assert.equal(await save(id,0,item(image,'profile',Array(10).fill(extra))),'invalid');
  assert.equal(await save(id,0,item(image,'profile',[extra])),'saved');
  assert.equal(await save(randomUUID(),0,item(image)),'invalid');
  assert.equal((await photo(extra)).mime_type,'image/webp');
  assert.equal(await save(id,1,item(image,'profile')),'saved');
  assert.equal(await photo(extra),undefined);
  await pg.exec("update user_settings set profile_visibility='members'");
  assert.equal(await photo(image),undefined);assert.ok(await photo(image,'other'));
  await pg.exec("update user_settings set profile_visibility='private';insert into friendships values('owner','other','pending')");
  assert.equal(await photo(image,'other'),undefined);
  await pg.exec("update friendships set status='accepted'");
  assert.ok(await photo(image,'other'));
  for (const [a,b] of [['owner','other'],['other','owner']]) {
    await pg.query('insert into blocks values($1,$2)',[a,b]);
    assert.equal(await photo(image,'other'),undefined);
    await pg.exec('delete from blocks');
  }
  await pg.exec('update user_settings set ghost_mode=true');assert.equal(await photo(image,'other'),undefined);
  await pg.exec('update user_settings set ghost_mode=false');assert.ok(await photo(image,'other'));
  await pg.exec("update profiles set display_name='' where user_id='owner'");
  assert.equal(await photo(image,'other'),undefined);
}));

test('incomplete profiles can draft but cannot publish, and failed marketplace transitions roll back atomically', () => fixture(async () => {
  const id=randomUUID(), image=await upload(), next=await upload();
  await pg.exec("update profiles set location=null where user_id='owner'");
  assert.equal(await save(id,0,item(image)),'saved');
  for (const visibility of ['profile','marketplace']) assert.equal(await save(id,1,item(image,visibility)),'profile_required');
  await pg.exec("update profiles set location='Town', profile_type=null where user_id='owner'");
  await fail(()=>save(id,1,item(next,'marketplace')),{code:'PT409',message:'fundus_market_unavailable'});
  assert.equal((await inventory(id)).revision,1);assert.equal((await listing(id)).image_url,image);
  assert.equal((await one('select source_type from media_assets where reference_url=$1',[next])).source_type,null);
  assert.equal(await market(id),undefined);assert.equal(await profile(id),undefined);
}));

test('old publication and edit paths cannot promote, reassign or alter a profile-only item', () => fixture(async () => {
  const id=randomUUID(), image=await upload(), data=item(image,'profile');
  data.listing.city='Test City';
  assert.equal(await save(id,0,data),'saved');
  const row=await listing(id);
  await fail(()=>pg.query('select marketplace_publish_transition($1,$2,$3)',[id,row,'owner']),{code:'PT409',message:'fundus_editor_required'});
  for (const set of ["title='External'","user_id='other'","company_id=gen_random_uuid()","type='vehicle'","metadata='{}'"]) {
    await fail(()=>pg.query('update listings set '+set+' where id=$1',[id]),{code:'PT409',message:'fundus_editor_required'});
  }
  assert.deepEqual(await listing(id),row);assert.ok(await profile(id));assert.equal(await market(id),undefined);
}));

test('admin hides, rejects and change requests outlive private edits without resurfacing items or photos', () => fixture(async () => {
  for (const action of ['hide','reject','changes_requested']) {
    const id=randomUUID(), image=await upload();
    assert.equal(await save(id,0,item(image,'marketplace')),'saved');assert.ok(await market(id));
    assert.equal(await review(id,action),'saved');
    assert.equal(await market(id),undefined);assert.equal(await profile(id),undefined);assert.equal(await photo(image),undefined);
    for (const scope of ['profile','marketplace']) assert.equal(await save(id,1,item(image,scope)),'restricted');
    const draft=item(image);draft.listing.title='Edited privately';
    assert.equal(await save(id,1,draft),'saved');
    for (const scope of ['profile','marketplace']) assert.equal(await save(id,2,item(image,scope)),'restricted');
    assert.equal(await profile(id),undefined);assert.equal(await market(id),undefined);
  }
}));

test('only the current revision and owner can remove an item, cascading visibility and attached photo access', () => fixture(async () => {
  const remove = async (id,revision,owner='owner') => (await one('select delete_personal_fundus($1,$2,$3) removed',[owner,id,revision])).removed;
  const ordinary=(await one("insert into listings(type,user_id,title) values('prop','owner','Ordinary') returning id")).id;
  assert.equal(await remove(ordinary,1),false);assert.ok(await listing(ordinary));
  for (const scope of ['private','profile','marketplace']) {
    const id=randomUUID(), first=await upload(), extra=await upload(), request=randomUUID(), data=item(first,scope,[extra]);
    assert.equal(await save(id,0,data,request),'saved');
    assert.equal(await save(id,1,{...data,storage:'Private rack 14'}),'saved');
    assert.equal(await remove(id,2,'other'),false);
    assert.equal(await remove(id,1),false);
    assert.equal(await remove(id,3),false);
    assert.equal((await inventory(id)).revision,2);
    assert.ok(await listing(id));
    assert.equal(Boolean(await profile(id)),scope!=='private');
    assert.equal(Boolean(await market(id)),scope==='marketplace');
    for(const url of [first,extra])assert.equal(Boolean(await photo(url)),scope==='profile');
    await pg.query("insert into private_form_drafts(user_id,form_key,draft_data) values ('owner',$1,'{}')",['fundus:'+id]);
    assert.equal(await remove(id,2),true);
    assert.equal((await one("select draft_data from private_form_drafts where user_id='owner' and form_key=$1",['fundus:'+id])).draft_data,null);
    assert.equal(await remove(id,2),false);
    assert.equal(await listing(id),undefined);assert.equal(await inventory(id),undefined);
    assert.equal(await profile(id),undefined);assert.equal(await market(id),undefined);
    for(const url of [first,extra]) {
      assert.equal(await photo(url),undefined);
      assert.equal(await photo(url,'other'),undefined);
    }
    assert.equal(await save(id,2,data),'conflict');
    assert.notEqual(await save(id,0,data,request),'saved','a delayed initial save cannot restore a deleted item');
    assert.equal(await listing(id),undefined);
  }
}));

test('account erasure blocks inventory updates and rolls back the listing together with them',async () => {
  await pg.exec("insert into account_erasure_private.requests values('owner')");
  const id = randomUUID();
  try {
    await fixture(async () => {
      const data = item(await upload(),'profile');
      await assert.rejects(save(id,0,data), /erasure_pending/);
    });
    assert.equal(await listing(id),undefined);
  } finally { await pg.exec("delete from account_erasure_private.requests where owner_id='owner'"); }
});

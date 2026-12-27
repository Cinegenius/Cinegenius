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
    create table companies(id uuid primary key,owner_user_id text,name text,published boolean,slug text,city text,
      website text,description text,created_at timestamptz default now(),updated_at timestamptz default now());
    create table company_members(company_id uuid,user_id text,role text,status text,id uuid default gen_random_uuid());
    create table organizations(id uuid primary key,owner_user_id text);
    create table organization_members(organization_id uuid,user_id text,role text,status text);
    create table listings(id uuid primary key default gen_random_uuid(),user_id text,company_id uuid,type text,
      category text,title text,description text,price numeric,city text,image_url text,extra_images text[],metadata jsonb,
      published boolean default true,created_at timestamptz default now(),responsible_person jsonb,place_original text,
      place_country_code text,place_region_id text,place_city_id text,place_city_name text,place_region_name text,place_status text);
    create table company_equipment(id uuid primary key default gen_random_uuid(),company_id uuid,name text,
      published boolean default true,category text,images text[],created_at timestamptz default now(),updated_at timestamptz default now());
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
  const privacy = migration('20261114180242_profile_privacy_controls');
  const viewStart = privacy.indexOf('create or replace view public.privacy_visible_listings');
  const viewEnd = privacy.indexOf('-- Stop retaining',viewStart);
  assert.ok(viewStart > 0 && viewEnd > viewStart);
  await pg.exec(privacy.slice(viewStart,viewEnd));
  await pg.exec('grant select,insert,update,delete on all tables in schema public to service_role');
  const erasure = migration('20261125165142_account_erasure_requests');
  await pg.exec('create schema account_erasure_private; create table account_erasure_private.requests(owner_id text primary key)');
  await pg.exec(erasure.slice(erasure.indexOf('create table account_erasure_private.guarded_tables'),erasure.indexOf('do $$ declare r record;', erasure.indexOf('create function account_erasure_private.write_guard'))));
  await pg.exec(migration('20261028180000_private_form_drafts'));
  await pg.exec(migration('20261223093000_personal_fundus'));
  // Exercise the actual company lock, quota/selection triggers and marketplace table.
  const catalog = migration('20261214153049_company_catalog_import');
  const beforeImport = catalog.indexOf('create function public.company_catalog_import(');
  assert.ok(beforeImport > 0);
  await pg.exec(catalog.slice(0, beforeImport));
  const team = migration('20261126130731_workspace_team_file_erasure_addon');
  const hash = team.indexOf('CREATE FUNCTION account_erasure_private.team_actor_hash(');
  const endBlock = team.indexOf('CREATE FUNCTION account_erasure_private.team_request_block(');
  assert.ok(hash > 0 && endBlock > hash);
  await pg.exec('create table account_erasure_private.team_actor_blocks(actor_hash text primary key)');
  await pg.exec(team.slice(hash,endBlock));
  await pg.exec(migration('20261223104201_annual_inventory_review'));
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

test('the existing fundus transition persists the verified city, region and country and clears them when made private', () => fixture(async () => {
  const id=randomUUID(), first=await upload(), data=item(first,'marketplace');
  const place={city:'Berlin',place_city_id:'geonames:2950159',place_region_id:'DE:geonames:2950157',place_country_code:'DE',
    place_city_name:'Berlin',place_region_name:'Berlin',place_original:'Berlin, Berlin, DE',place_status:'verified'};
  Object.assign(data.listing,place);
  assert.equal(await save(id,0,data),'saved');
  const row=await listing(id);
  for (const [field,expected] of Object.entries(place)) assert.equal(row[field],expected);
  assert.equal(await save(id,1,item(first,'private')),'saved');
  const hidden=await listing(id);
  for (const field of ['place_country_code','place_region_id','place_city_id']) assert.equal(hidden[field],null);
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

// Annual reviews run as the service role with an explicit account, using the
// same publication, moderation, media and erasure triggers as the regular editor.
const kinds = {'kostuem-kleidung':'costume','kostuem-schuhe':'costume','licht':'equipment'};
async function scopes(actor='owner') {
  return (await one('select inventory_review_read($1,null,false,$2) result',[actor,kinds])).result.scopes;
}
async function detail(companyId=null, actor='owner') {
  return (await one('select inventory_review_read($1,$2,true,$3) result',[actor,companyId,kinds])).result?.review ?? null;
}
async function confirmReview(snapshot,remove=[],actor='owner') {
  return (await one('select inventory_review_confirm($1,$2,$3,$4,$5) result',
    [actor,snapshot.companyId,snapshot.version,remove,kinds])).result;
}
async function studio(published=true,owner='owner') {
  return (await one(`insert into companies(id,owner_user_id,name,slug,published,city,description,website,created_at)
    values(gen_random_uuid(),$1,'Studio A','studio-a',$2,'Paris','Costume rental','https://studio.example','2024-02-29 12:00Z')
    returning id`,[owner,published])).id;
}
async function equipment(company,publish=true) {
  const {id} = await one(`insert into company_equipment(company_id,name,category,images,moderation_status)
    values($1,'Camera A','camera',array['/api/media/test.webp'],'pending') returning id`,[company]);
  if (publish) {
    const {result} = await one(`select offer_review_transition('company_equipment',e.id,to_jsonb(e),to_jsonb(c),to_jsonb(p),
      'approve','test-admin','Approved fixture',null) result from company_equipment e
      join companies c on c.id=e.company_id join profiles p on p.user_id=c.owner_user_id where e.id=$1`,[id]);
    assert.equal(result,'saved');
  }
  return id;
}
async function ordinary({company=null,type='prop',category='kostuem-schuhe',mode='rent',actor='owner',publish=true}={}) {
  const {id} = await one(`insert into listings(user_id,company_id,type,title,category,city,metadata)
    values($1,$2,$3,'Sample',$4,'Paris',$5) returning id`,[actor,company,type,category,{marketplace:{mode}}]);
  if (publish) {
    const {result} = await one('select marketplace_publish_transition(id,to_jsonb(l),$2) result from listings l where id=$1',[id,actor]);
    assert.equal(result,'saved');
  }
  return id;
}
const keysOf = snapshot => snapshot.items.map(row => row.id).sort();
const stateCount = async () => (await one('select count(*)::int n from inventory_review_state')).n;

test('annual data and both procedures are private to the service role', async () => {
  assert.equal((await one("select relrowsecurity from pg_class where oid='inventory_review_state'::regclass")).relrowsecurity,true);
  for (const actor of ['anon','authenticated','service_role']) {
    for (const permission of ['select','insert','update']) {
      assert.equal((await one("select has_table_privilege($1,'inventory_review_state',$2) ok",[actor,permission])).ok,actor==='service_role');
    }
    for (const name of ['inventory_review_read(text,uuid,boolean,jsonb)','inventory_review_confirm(text,uuid,text,text[],jsonb)']) {
      assert.equal((await one("select has_function_privilege($1,$2,'execute') ok",[actor,name])).ok,actor==='service_role');
    }
  }
});

test('annual review includes a public company without stock and schedules a calendar year after confirmation', () => fixture(async () => {
  const id = await studio(), draft = await studio(false), foreign = await studio(true,'other');
  await pg.query("insert into company_members(company_id,user_id,role,status) values($1,'other','admin','accepted')",[id]);
  assert.equal(await detail(draft),null);
  assert.equal(await detail(foreign),null);
  assert.equal(await detail(id,'other'),null);
  const summaries = await scopes();
  assert.equal(summaries.length,1);
  assert.equal(summaries[0].companyId,id);
  assert.equal(summaries[0].due,true);
  assert.equal(new Date(summaries[0].dueAt).toISOString(),'2025-02-28T12:00:00.000Z');
  assert.equal(summaries[0].confirmedAt,null);
  const snapshot = await detail(id);
  assert.equal(snapshot.count,0);assert.deepEqual(snapshot.items,[]);
  assert.deepEqual(snapshot.company,{city:'Paris',description:'Costume rental',website:'https://studio.example'});
  await fail(()=>confirmReview(snapshot,[],'other'),{code:'PT409'});
  assert.equal(await stateCount(),0);
  const receipt = await confirmReview(snapshot);
  assert.equal(receipt.ok,true);assert.equal(receipt.removed,0);
  const renewed = await detail(id);
  assert.equal(renewed.due,false);
  assert.equal(renewed.dueAt,receipt.dueAt);assert.equal(renewed.confirmedAt,receipt.confirmedAt);
  assert.equal((await one("select $1::timestamptz + interval '1 year' = $2::timestamptz ok",[receipt.confirmedAt,receipt.dueAt])).ok,true);
  assert.equal((await scopes())[0].due,false);
  assert.notEqual(renewed.version,snapshot.version);
  await fail(()=>confirmReview(snapshot),{code:'PT409'});
  await pg.query('delete from companies where id=$1',[id]);
  assert.equal(await stateCount(),0);
}));

test('annual company review excludes drafts, pending items, services and foreign stock, and rejects stale public profile data', () => fixture(async () => {
  const company = await studio(), other = await studio(true,'other');
  const keep = await equipment(company), pending = await equipment(company,false), foreign = await equipment(other);
  const prop = await ordinary({company}), vehicle = await ordinary({company,type:'vehicle'});
  const service = await ordinary({company,mode:'service'}), draft = await ordinary({company,publish:false});
  const snapshot = await detail(company);
  assert.equal(snapshot.count,3);
  assert.equal((await scopes())[0].count,3);
  assert.deepEqual(keysOf(snapshot),['catalog:'+keep,'listing:'+prop,'listing:'+vehicle].sort());
  assert.equal(snapshot.items.find(row=>row.id==='catalog:'+keep).image,'/api/media/test.webp');
  for (const token of ['catalog:'+pending,'catalog:'+foreign,'listing:'+service,'listing:'+draft,'listing:'+keep]) {
    await fail(()=>confirmReview(snapshot,['listing:'+prop,token]),{code:'PT409'});
    assert.ok(await market(prop));
  }
  await pg.query("update companies set website='https://new.example' where id=$1",[company]);
  await fail(()=>confirmReview(snapshot,['listing:'+prop]),{code:'PT409'});
  const edited = await detail(company);
  await ordinary({company});
  await fail(()=>confirmReview(edited,['listing:'+prop]),{code:'PT409'});
  assert.ok(await market(prop));assert.equal(await stateCount(),0);
}));

test('annual company check hides only selected entries, leaves unselected articles and never sends notifications', () => fixture(async () => {
  const company = await studio(), hide = await equipment(company), keep = await equipment(company);
  const vehicle = await ordinary({company,type:'vehicle'}), prop = await ordinary({company});
  for(const id of [hide,keep]) await one("select company_catalog_select($1,'owner',$2,true)",[company,id]);
  const original = await listing(prop);
  const receipt = await confirmReview(await detail(company),['catalog:'+hide,'listing:'+vehicle]);
  assert.equal(receipt.ok,true);assert.equal(receipt.removed,2);
  assert.deepEqual(keysOf(await detail(company)),['catalog:'+keep,'listing:'+prop].sort());
  assert.equal((await one('select published from company_equipment where id=$1',[hide])).published,false);
  assert.equal(await one('select 1 from company_catalog_marketplace where equipment_id=$1',[hide]),undefined);
  assert.ok(await one('select 1 from company_catalog_marketplace where equipment_id=$1',[keep]));
  assert.equal((await listing(vehicle)).published,false);
  assert.deepEqual(await listing(prop),original);
  assert.equal((await one('select count(*)::int n from notifications')).n,0);
}));

test('annual personal review respects explicitly shared sections and leaves private and moderated pieces out', () => fixture(async () => {
  const older = await ordinary(), lamp = await ordinary({category:'licht'});
  await ordinary({mode:'service'});await ordinary({actor:'other'});
  const draft = randomUUID(), restricted = randomUUID();
  assert.equal(await save(draft,0,item(await upload())),'saved');
  assert.equal(await save(restricted,0,item(await upload(),'marketplace')),'saved');
  assert.equal(await review(restricted,'hide'),'saved');
  assert.deepEqual(await scopes(),[]);assert.equal(await detail(),null);
  const piece = randomUUID();
  assert.equal(await save(piece,0,item(await upload(),'profile')),'saved');
  const snapshot = await detail();
  assert.equal(snapshot.due,false);
  assert.equal(snapshot.count,2);
  assert.deepEqual(keysOf(snapshot),['personal:'+piece,'listing:'+older].sort());
  assert.ok(!JSON.stringify(snapshot).includes('Private rack'));
  assert.equal((await scopes())[0].count,2);
  for(const token of ['personal:'+draft,'personal:'+restricted,'listing:'+lamp,'listing:'+piece]) {
    await fail(()=>confirmReview(snapshot,['personal:'+piece,token]),{code:'PT409'});
  }
  await fail(()=>confirmReview(snapshot,[],'other'),{code:'PT409'});
  assert.ok(await profile(piece));
  assert.equal((await confirmReview(snapshot,['listing:'+older])).removed,1);
  assert.equal((await listing(older)).published,false);
  assert.ok(await market(lamp));assert.ok(await profile(piece));
  assert.equal((await inventory(draft)).visibility,'private');assert.equal(await profile(restricted),undefined);
}));

test('annual withdrawal makes profile and marketplace pieces private, revokes photo access and invalidates old saves', () => fixture(async () => {
  const a = randomUUID(), b = randomUUID(), keep = randomUUID(), extra = await upload();
  const profileItem = item(await upload(),'profile',[extra]), marketItem = item(await upload(),'marketplace');
  assert.equal(await save(a,0,profileItem),'saved');assert.equal(await save(b,0,marketItem),'saved');
  await pg.query("update personal_fundus set created_at=now()-interval '2 years' where listing_id=$1",[a]);
  await pg.query("update listings set created_at=now()-interval '2 years' where id=$1",[a]);
  assert.equal(await save(keep,0,item(await upload(),'profile')),'saved');
  const snapshot = await detail(), keptBefore = await inventory(keep);
  assert.equal(snapshot.count,3);assert.equal(snapshot.due,true);
  assert.ok(await photo(extra));assert.ok(await market(b));
  const receipt = await confirmReview(snapshot,['personal:'+a,'personal:'+b]);
  assert.equal(receipt.removed,2);assert.equal(receipt.ok,true);
  for (const id of [a,b]) {
    const row = await inventory(id);
    assert.equal(row.visibility,'private');assert.equal(row.revision,2);
    assert.equal(await profile(id),undefined);assert.equal(await market(id),undefined);
    assert.equal((await listing(id)).published,false);
  }
  assert.equal(await photo(extra),undefined);assert.equal(await photo(profileItem.listing.image_url),undefined);
  assert.equal((await listing(a)).image_url,profileItem.listing.image_url);
  assert.equal((await inventory(a)).shelf,profileItem.storage);
  assert.equal(await save(a,1,profileItem),'conflict');assert.equal(await save(b,1,marketItem),'conflict');
  assert.deepEqual(await inventory(keep),keptBefore);
  assert.equal((await detail()).due,false);
  assert.equal(await save(a,2,profileItem),'saved');assert.ok(await profile(a));
  assert.equal(await save(b,2,marketItem),'saved');assert.ok(await market(b));
}));

test('annual personal confirmation preserves every item, fails on stale data and is removed with the owner', () => fixture(async () => {
  const id = randomUUID(), piece = item(await upload(),'profile');
  assert.equal(await save(id,0,piece),'saved');
  const stale = await detail();
  assert.equal(await save(id,1,{...piece,listing:{...piece.listing,title:'Updated'}}),'saved');
  await fail(()=>confirmReview(stale,['personal:'+id]),{code:'PT409'});
  assert.equal(await stateCount(),0);
  const before = await inventory(id), row = await listing(id);
  assert.equal((await confirmReview(await detail())).removed,0);
  assert.deepEqual(await inventory(id),before);assert.deepEqual(await listing(id),row);
  assert.equal(await stateCount(),1);
  await pg.exec("delete from profiles where user_id='owner'");
  assert.equal(await stateCount(),0);
}));

test('pending account erasure rolls back a personal annual confirmation', () => fixture(async () => {
  const id = randomUUID(), other = await ordinary();
  assert.equal(await save(id,0,item(await upload(),'profile')),'saved');
  const snapshot = await detail();
  await pg.exec("reset role;insert into account_erasure_private.requests values('owner');set local role service_role;");
  await fail(()=>confirmReview(snapshot),{code:'PT409'});
  await fail(()=>confirmReview(snapshot,['listing:'+other,'personal:'+id]),{code:'PT409'});
  assert.equal(await stateCount(),0);assert.ok(await profile(id));assert.ok(await market(other));
}));

test('annual confirmation covers the full 208-item catalog without changing the 50 selected offers', () => fixture(async () => {
  const company = await studio();
  await pg.query('insert into company_catalog_entitlements(company_id,catalog_limit) values($1,250)',[company]);
  await pg.query(`insert into company_equipment(company_id,name,category,moderation_status)
    select $1,'Camera '||n,'camera','pending' from generate_series(1,208) n`,[company]);
  const {rows} = await pg.query(`select offer_review_transition('company_equipment',e.id,to_jsonb(e),to_jsonb(c),to_jsonb(p),
    'approve','test-admin','Approved fixture',null) result from company_equipment e
    join companies c on c.id=e.company_id join profiles p on p.user_id=c.owner_user_id where e.company_id=$1`,[company]);
  assert.equal(rows.length,208);assert.ok(rows.every(row=>row.result==='saved'));
  await pg.query(`insert into company_catalog_marketplace(equipment_id,company_id)
    select id,company_id from company_equipment where company_id=$1 order by id limit 50`,[company]);
  const snapshot = await detail(company);
  assert.equal(snapshot.count,208);assert.equal(snapshot.items.length,208);
  assert.equal((await scopes())[0].count,208);
  const first = snapshot.items[0].id, last = snapshot.items.at(-1).id;
  await fail(()=>confirmReview(snapshot,[first,first]),{code:'PT409'});
  assert.equal((await confirmReview(snapshot)).removed,0);
  assert.equal((await one('select count(*)::int n from company_catalog_marketplace')).n,50);
  const refreshed = await detail(company);
  assert.deepEqual(refreshed.items,snapshot.items);
  assert.equal((await confirmReview(refreshed,[first,last])).removed,2);
  const remaining = await detail(company);
  assert.equal(remaining.count,206);
  assert.ok(!keysOf(remaining).includes(first) && !keysOf(remaining).includes(last));
}));

test('annual review cannot race a moderation action or transfer responsibility to a former owner', () => fixture(async () => {
  const company = await studio(), camera = await equipment(company), first = await detail(company);
  await pg.query("update companies set owner_user_id='other' where id=$1",[company]);
  await fail(()=>confirmReview(first,['catalog:'+camera]),{code:'PT409'});
  assert.equal(await detail(company),null);
  assert.equal((await detail(company,'other')).count,1);
  const id = randomUUID(), url = await upload();
  assert.equal(await save(id,0,item(url,'marketplace')),'saved');
  const second = await detail();
  assert.equal(await review(id,'hide'),'saved');
  await fail(()=>confirmReview(second,['personal:'+id]),{code:'PT409'});
  assert.equal(await detail(),null);assert.equal(await stateCount(),0);
  assert.equal(await photo(url),undefined);assert.equal((await inventory(id)).revision,1);
  assert.equal(await save(id,1,item(url,'marketplace')),'restricted');
}));

test('annual checks preserve company scope when a personal marketplace section disappears in Ghost mode', () => fixture(async () => {
  const company = await studio(), companyListing = await ordinary({company});
  const id = randomUUID(), url = await upload();
  assert.equal(await save(id,0,item(url,'marketplace')),'saved');
  const snapshot = await detail();
  assert.equal((await scopes()).length,2);
  await pg.exec("update user_settings set ghost_mode=true where user_id='owner'");
  assert.equal(await detail(),null);
  assert.deepEqual((await scopes()).map(scope=>scope.companyId),[company]);
  assert.deepEqual(keysOf(await detail(company)),['listing:'+companyListing]);
  await fail(()=>confirmReview(snapshot,['personal:'+id]),{code:'PT409'});
  await pg.exec("update user_settings set ghost_mode=false where user_id='owner'");
  assert.ok(await market(id));assert.equal(await stateCount(),0);
  assert.equal((await confirmReview(await detail(),['personal:'+id])).removed,1);
  assert.equal(await detail(),null);
  assert.deepEqual((await scopes()).map(scope=>scope.companyId),[company]);
  assert.equal((await detail(company)).due,true);
}));

test('pending erasure blocks an owner from confirming a company even without withdrawals', () => fixture(async () => {
  const company = await studio(), id = await equipment(company);
  const review = await detail(company);
  await pg.exec("reset role;insert into account_erasure_private.requests values('owner');set local role service_role;");
  await fail(()=>confirmReview(review),{code:'PT409'});
  await fail(()=>confirmReview(review,['catalog:'+id]),{code:'PT409'});
  assert.equal(await stateCount(),0);
  assert.equal((await detail(company)).count,1);
}));

test('old category spelling is matched within a shared section only', () => fixture(async () => {
  const id = randomUUID();
  assert.equal(await save(id,0,item(await upload(),'profile')),'saved');
  const old = await ordinary({category:'  KOSTÜME  '});
  await ordinary({category:'Kamera'});
  const all = {...kinds,kamera:'equipment','kostüme':'costume'};
  const {data} = await one('select inventory_review_read($1,null,true,$2) data',['owner',all]);
  assert.deepEqual(keysOf(data.review),['listing:'+old,'personal:'+id]);
}));

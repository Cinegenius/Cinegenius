import test, { after, afterEach, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const company = '20000000-0000-4000-8000-000000000001';
const other = '20000000-0000-4000-8000-000000000002';
const legacy = '30000000-0000-4000-8000-000000000001';
const equipment = '40000000-0000-4000-8000-000000000001';
const migration = name => readFileSync(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8');
let pg;

before(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon; create role authenticated; create role service_role;
    create table companies(id uuid primary key, owner_user_id text, name text, slug text, city text,
      place_country_code text, published boolean, location_settings jsonb);
    create table company_members(id uuid primary key, company_id uuid, user_id text, role text, status text);
    create table listings(id uuid primary key, user_id text, company_id uuid, type text, category text,
      title text, description text, price numeric, city text, place_country_code text, image_url text,
      extra_images text[], metadata jsonb, published boolean, created_at timestamptz);
    create view privacy_visible_listings with (security_invoker=true) as select * from listings where published;
    create table company_equipment(id uuid primary key, company_id uuid, name text, category text,
      description text, images text[] default '{}', published boolean default true, created_at timestamptz default now(),
      currency text default 'EUR', price_day numeric, price_week numeric, price_on_request boolean default true,
      quantity int default 1, brand text, model text);
    create table company_services(id uuid primary key default gen_random_uuid(), company_id uuid references companies,
      type text, title text, description text, price_on_request boolean default true, price_note text,
      created_at timestamptz default now(), "order" int default 0);
    insert into companies values
      ('${company}','owner','Example studio','studio','Cape Town','ZA',true,'{"version":1,"primary":{"mapVisible":false}}'),
      ('${other}','other','Other studio','other','Berlin','DE',true,null);
    insert into company_equipment(id,company_id,name,category) values ('${equipment}','${company}','Camera','kamera-kameras');
    insert into company_services(id,company_id,type,title,description,price_on_request,price_note)
      values ('${legacy}','${company}','animation_production','Animation','Frame by frame',false,'125.50 ZAR / project');
  `);
  await pg.exec(migration('20261214153049_company_catalog_import.sql'));
  await pg.exec(migration('20261229220000_company_service_marketplace.sql'));
});
after(async () => pg?.close());
beforeEach(async () => { await pg.exec('begin'); });
afterEach(async () => { await pg.exec('rollback'); });

const rows = async (sql, params = []) => (await pg.query(sql, params)).rows;
const offers = () => rows('select * from marketplace_catalog_offers order by title');
const selectService = (visible = true) => pg.query('update company_services set marketplace_visible=$1 where id=$2', [visible, legacy]);
const selectEquipment = (visible = true) => pg.query("select company_catalog_select($1,'owner',$2,$3)", [company, equipment, visible]);
const summary = async (isPrivate = true) => (await rows('select company_catalog_summary($1,$2) as result', [company, isPrivate]))[0].result;
const cap = max => pg.query('insert into company_catalog_entitlements(company_id,marketplace_limit) values ($1,$2)', [company, max]);
async function rejected(action, message) {
  await pg.exec('savepoint attempt');
  await assert.rejects(action, { code: 'PT422', message });
  await pg.exec('rollback to savepoint attempt');
}

test('profile services remain unlisted until selected and never create separate listings', async () => {
  await pg.query("insert into company_services(company_id,type,title) values ($1,'custom','New profile only')", [company]);
  assert.deepEqual(await rows('select distinct marketplace_visible from company_services'), [{ marketplace_visible: false }]);
  assert.deepEqual(await offers(), []);
  await selectService();
  const [service] = await offers();
  assert.equal(service.id, legacy);
  assert.equal(service.company_slug, 'studio');
  assert.equal(service.provider_kind, 'company');
  assert.equal(service.catalog_source, 'company_catalog');
  assert.equal(service.category, 'dienstleistungen-animation');
  assert.equal(service.type, 'prop');
  assert.equal(service.published, true);
  assert.equal(service.description, 'Frame by frame');
  assert.equal(service.place_country_code, 'ZA');
  assert.equal(service.city, 'Cape Town');
  assert.equal(service.metadata.rental_type, 'dienstleistung');
  assert.equal(service.metadata.marketplace.mode, 'service');
  assert.equal(service.metadata.marketplace.unit, 'project');
  assert.equal(service.metadata.marketplace.rent_mode, 'fixed');
  assert.equal(service.metadata.marketplace.rent_price, 125.5);
  assert.equal(service.metadata.price_currency, 'ZAR');
  assert.equal(Number(service.price), 125.5);
  assert.equal((await summary()).service_selected, 1);
  assert.equal((await summary()).total, 1);
  assert.deepEqual((await summary()).selected, []);
  assert.equal((await summary(false)).service_selected, 0);
  await selectService(false);
  assert.deepEqual(await offers(), []);
  assert.equal((await summary()).service_selected, 0);
  await selectService();
  await pg.query('delete from company_services where id=$1', [legacy]);
  assert.deepEqual(await offers(), []);
  assert.deepEqual(await rows('select id from listings'), []);
});

test('company publication and map consent are respected on each read', async () => {
  await selectService();
  assert.equal((await offers())[0].catalog_map_visible, false);
  await pg.query('update companies set location_settings=$1 where id=$2', [{version:1,primary:{mapVisible:true}}, company]);
  assert.equal((await offers())[0].catalog_map_visible, true);
  await pg.query('update companies set published=false where id=$1', [company]);
  assert.deepEqual(await offers(), []);
  await pg.query('update companies set published=true where id=$1', [company]);
  assert.deepEqual((await offers()).map(row => row.id), [legacy]);
});

test('all four studio services are distinct and only structured project prices enter the marketplace', async () => {
  await selectService();
  await pg.query(`insert into company_services(company_id,type,title,price_on_request,price_note,marketplace_visible) values
    ($1,'creative_development','Development',false,'From 700 ZAR per day',true),
    ($1,'post_production','Editing',true,'100 USD / project',true),
    ($1,'collaborations','Partner',true,null,true)`, [company]);
  const result = await offers();
  assert.deepEqual(result.map(row => row.category), ['dienstleistungen-animation','dienstleistungen-kreativentwicklung',
    'dienstleistungen-postproduktion','dienstleistungen-kooperationen']);
  for (const row of result.slice(1)) {
    assert.equal(row.metadata.price_on_request, true);
    assert.equal(row.metadata.marketplace.rent_mode, 'request');
    assert.equal(row.metadata.marketplace.rent_price, null);
    assert.equal(row.price, null);
    assert.doesNotMatch(JSON.stringify(row), /700 ZAR per day|100 USD/);
  }
});

test('unrecognized prices never become a zero-price offer or a daily rental', async () => {
  await selectService();
  for (const value of ['0 ZAR / project','1000000.01 ZAR / project','125.50 ZZZ / project',
    '125.50 ZAR / day','-15 EUR / project','1.1234567 USD / project']) {
    await pg.query('update company_services set price_note=$1 where id=$2', [value, legacy]);
    const [service] = await offers();
    assert.equal(service.price, null, value);
    assert.equal(service.metadata.price_on_request, true, value);
    assert.equal(service.metadata.price_currency, null, value);
    assert.equal(service.metadata.marketplace.unit, 'project');
  }
  await pg.query("update company_services set price_note='1000000 USD / project' where id=$1", [legacy]);
  const [service] = await offers();
  assert.equal(service.metadata.marketplace.rent_price, 1_000_000);
  assert.equal(service.metadata.price_currency, 'USD');
});

test('an equipment selection consumes a slot and can be released for a service', async () => {
  await cap(1);
  await selectEquipment();
  await rejected(selectService, 'catalog_marketplace_limit');
  assert.deepEqual((await offers()).map(row => row.id), [equipment]);
  await selectEquipment(false);
  await selectService();
  await selectService();
  await pg.query("update company_services set title='Revised' where id=$1", [legacy]);
  assert.deepEqual((await offers()).map(row => row.title), ['Revised']);
});

test('a service consumes the same slot as equipment and counts only against its own company', async () => {
  await cap(1);
  await pg.query("insert into company_services(company_id,type,title,marketplace_visible) values ($1,'custom','Elsewhere',true)", [other]);
  await selectService();
  await rejected(selectEquipment, 'catalog_marketplace_limit');
  assert.equal((await summary()).service_selected, 1);
  await selectService(false);
  await selectEquipment();
  await selectEquipment();
  assert.deepEqual((await summary()).selected, [equipment]);
  assert.equal((await summary()).service_selected, 0);
});

test('a bulk import that exceeds the allowance leaves no partial services, even profile-only rows', async () => {
  await cap(1);
  await rejected(() => pg.query(`insert into company_services(company_id,type,title,marketplace_visible) values
    ($1,'creative_development','A',true),($1,'post_production','B',false),($1,'collaborations','C',true)`, [company]),
    'catalog_marketplace_limit');
  assert.deepEqual(await rows('select id from company_services'), [{ id: legacy }]);
  assert.deepEqual(await offers(), []);
});

test('missing city or country prevents a marketplace selection but not an ordinary company service', async () => {
  for (const [city, country] of [['  ','ZA'], ['Cape Town',null]]) {
    await pg.query('update companies set city=$1,place_country_code=$2 where id=$3', [city,country,company]);
    await rejected(selectService, 'marketplace_place');
    await pg.query("insert into company_services(company_id,type,title) values ($1,'custom','Profile only')", [company]);
    assert.deepEqual(await offers(), []);
  }
});

test('removing a required company location hides the offer and still lets the editor withdraw it', async () => {
  await selectService();
  await pg.query("update companies set city='' where id=$1", [company]);
  assert.deepEqual(await offers(), []);
  await selectService(false);
  assert.equal((await summary()).service_selected, 0);
  await pg.query("update companies set city='Cape Town' where id=$1", [company]);
  assert.deepEqual(await offers(), []);
  await selectService();
  await pg.query('update companies set slug=null where id=$1', [company]);
  assert.deepEqual(await offers(), []);
});

test('the combined catalogue remains restricted to the server and preserves invoker semantics', async () => {
  const [view] = await rows(`select 'security_invoker=true'=any(reloptions) as invoker,
    has_table_privilege('anon',oid,'select') as anonymous,
    has_table_privilege('authenticated',oid,'select') as member,
    has_table_privilege('service_role',oid,'select') as server
    from pg_class where oid='public.marketplace_catalog_offers'::regclass`);
  assert.deepEqual(view, { invoker:true, anonymous:false, member:false, server:true });
});

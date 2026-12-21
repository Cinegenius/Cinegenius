import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentFixture,bridgeSQL} from './test-support/account-shots-active-fixture.mjs';
let h;
const sql=name=>readFileSync(new URL('../supabase/migrations/'+name+'.sql',import.meta.url),'utf8');
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
const preview=(version=null,actor='actor')=>h.value('SELECT account_owned_content($1,$2) v',[actor,version]);
const queue=(filter='all',after=null)=>h.value('SELECT account_review_queue($1,$2) v',[filter,after]);
const ack=()=>h.value("SELECT workspace_team_file_restore_account_ack('actor',repeat('a',64)) v");
const firm='10000000-0000-4000-8000-000000000005';
const seed=()=>h.pg.query("INSERT INTO companies(id,owner_user_id,name,slug,published) VALUES($1,'actor','Studio','studio',true)",[firm]);
async function denied(fn,code='PT409'){
 await h.pg.exec('SAVEPOINT denied');
 try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denied');}
}
before(async()=>{
 h=await currentFixture();
 await h.pg.exec(bridgeSQL());
 for(const name of ['20261207170529_account_personal_cleanup','20261207174500_account_unaccepted_team_invites','20261207180228_account_active_notice'])await h.pg.exec(sql(name));
 await h.pg.exec(`
 CREATE TABLE IF NOT EXISTS projects(id uuid PRIMARY KEY,title text,created_by text);
 CREATE TABLE IF NOT EXISTS organization_members(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid,user_id text);
 CREATE TABLE IF NOT EXISTS organizations(owner_user_id text);
 CREATE TABLE IF NOT EXISTS company_services(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid REFERENCES companies ON DELETE CASCADE);
 ALTER TABLE company_equipment ADD FOREIGN KEY(company_id) REFERENCES companies ON DELETE CASCADE;
 ALTER TABLE company_members ADD COLUMN id uuid DEFAULT gen_random_uuid();
 ALTER TABLE company_members ADD FOREIGN KEY(company_id) REFERENCES companies ON DELETE CASCADE;
 CREATE TABLE IF NOT EXISTS company_invitations(company_id uuid);
 CREATE TABLE IF NOT EXISTS company_member_title_change_requests(company_id uuid,company_member_id uuid);
 CREATE TABLE IF NOT EXISTS company_catalog_marketplace(company_id uuid,equipment_id uuid);
 CREATE TABLE IF NOT EXISTS organization_company_links(company_id uuid);
 CREATE TABLE IF NOT EXISTS company_catalog_entitlements(company_id uuid,plan_key text);
 CREATE TABLE IF NOT EXISTS company_website_sources(company_id uuid,lease_id uuid);
 CREATE TABLE IF NOT EXISTS applications(job_id text);
 CREATE TABLE IF NOT EXISTS bookings(listing_id text);
 CREATE TABLE IF NOT EXISTS reviews(target_id text,reviewer_id text);
 CREATE TABLE IF NOT EXISTS location_photo_requests(listing_id uuid);
 CREATE TABLE IF NOT EXISTS workspace_team_browser_collaboration_references(listing_id uuid);
 ALTER TABLE community_posts ADD PRIMARY KEY(id);
 CREATE TABLE community_replies(post_id uuid REFERENCES community_posts ON DELETE CASCADE,author_id text);
 INSERT INTO storage.buckets(id,name,public) VALUES('message-documents','message-documents',false) ON CONFLICT(id) DO NOTHING;
 `);
 await h.approve();
 await h.pg.exec(sql('20261221080000_account_owned_content'));
 await h.pg.exec(sql('20261221080100_account_review_queue'));
});
after(async()=>h?.close());
test('preview is read-only, exact consent creates one durable request, private counts survive deletion',tx(async()=>{
 await seed();const p=await preview();assert.deepEqual(p.names,['Studio']);assert.equal(p.companies,1);
 assert.equal((await queue()).counts.all,0);
 await denied(()=>preview(p.version));
 assert.equal((await preview()).companies,1);
 await ack(); const r=await preview(p.version);assert.equal(r.state,'pending');
 assert.equal((await preview()).companies,0);await denied(()=>preview(p.version));
 const q=await queue('processing');assert.equal(q.counts.processing,1);assert.equal(q.requests[0].owned.companies,1);
 assert.equal((await queue('waiting')).requests.length,0);assert.equal((await queue('all',r.id)).requests.length,0);
 assert.doesNotMatch(JSON.stringify(q),/Studio|notification_email|lease|storage_path/);
}));
test('standard requests never acquire a broader scope, even on replay',tx(async()=>{
 await seed();const p=await preview();await h.request('actor');await denied(()=>preview(p.version));assert.equal((await preview()).companies,1);
 assert.equal((await queue()).requests[0].owned,null);
}));
test('membership added after preview invalidates the whole selection',tx(async()=>{
 await seed();await ack();const p=await preview();
 await h.pg.query("INSERT INTO company_members(company_id,user_id) VALUES($1,'peer')",[firm]);
 const next=await preview();assert.equal(next.review,true);assert.equal(next.companies,0);
 await denied(()=>preview(p.version));assert.equal((await queue()).counts.all,0);
}));
test('only owned firm, catalogue, services and posts without peer replies are removed',tx(async()=>{
 await seed();await ack();
 await h.pg.exec(`INSERT INTO company_equipment(company_id,name) VALUES('${firm}','Kit');
 INSERT INTO company_services(company_id) VALUES('${firm}');
 INSERT INTO community_posts VALUES('${firm}','actor'),(gen_random_uuid(),'actor'),(gen_random_uuid(),'peer');
 INSERT INTO community_replies VALUES('${firm}','peer');`);
 const p=await preview();assert.equal(p.equipment,1);assert.equal(p.services,1);assert.equal(p.posts,1);assert.equal(p.review,true);
 await preview(p.version);
 for(const [table,n] of [['companies',0],['company_equipment',0],['company_services',0],['community_posts',2],['community_replies',1]])
   assert.equal(await h.value('SELECT count(*)::int v FROM '+table),n);
}));
test('changed name, wrong actor, and missing or invalid consent cannot expand a request',tx(async()=>{
 await seed();await ack();const p=await preview();await denied(()=>preview('bad'),'PT400');
 await denied(()=>preview(p.version,'peer'));await h.pg.exec("UPDATE companies SET name='Changed'");await denied(()=>preview(p.version));
 assert.equal((await queue()).counts.all,0);
}));
for(const role of ['anon','authenticated'])test(role+' cannot read, delete or inspect the queue',tx(async()=>{
 await h.pg.exec('SET LOCAL ROLE '+role);await denied(()=>preview(),'42501');await denied(()=>preview('a'.repeat(64)),'42501');await denied(()=>queue(),'42501');
}));
test('personal listings are eligible but third-party work, bookings and applicants are protected',tx(async()=>{
 await seed();await ack();
 await h.pg.exec(`INSERT INTO listings(id,user_id,type,title,city,category) VALUES
 ('${firm}','actor','location','Studio','Berlin','Studio'),
 (gen_random_uuid(),'actor','vehicle','Van','Berlin','van'),
 (gen_random_uuid(),'actor','job','Casting','Berlin','Casting'),
 (gen_random_uuid(),'peer','vehicle','Other','Berlin','van');
 INSERT INTO bookings(listing_id) SELECT id::text FROM listings WHERE title='Van';
 INSERT INTO applications(job_id) SELECT id::text FROM listings WHERE title='Casting';
 UPDATE listings SET company_id='${firm}' WHERE user_id='peer';`);
 const p=await preview();assert.equal(p.listings,1);assert.equal(p.companies,0);assert.equal(p.review,true);
 await preview(p.version);assert.equal(await h.value('SELECT count(*)::int v FROM listings'),3);
 assert.equal(await h.value('SELECT count(*)::int v FROM companies'),1);
}));
test('an owned image stays tracked until the normal worker confirms removal and notice',tx(async()=>{
 await seed();await ack();
 const path='actor/'+'b'.repeat(32)+'.webp';
 await h.pg.query("INSERT INTO media_assets(storage_path,owner_user_id,reference_url,mime_type,source_type,source_id) VALUES($1,'actor','/api/media/'||$1,'image/webp','company',$2)",[path,firm]);
 await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('protected-media',$1)",[path]);
 const p=await preview();assert.equal(p.files,1);
 const w=h.workers();w.addIdentity('actor');const r=await preview(p.version);
 assert.equal(await h.value('SELECT count(*)::int v FROM media_assets WHERE source_id IS NULL'),1);
 for(let i=0;i<12;i++){const x=await w.account.runAccountErasure(r.id).catch(()=>assert.fail(JSON.stringify(w.calls.slice(-6))));if(x.status==='pending')continue;assert.equal(x.status,'waiting',JSON.stringify(w.calls));break;}
 assert.equal(await h.value('SELECT count(*)::int v FROM media_assets'),0);
 assert.deepEqual(w.removed,[{bucket:'protected-media',paths:[path]}]);
 await w.account.runAccountErasure(r.id);assert.equal(w.notices.length,1);
 assert.equal((await queue('waiting')).requests[0].owned.files,1);
}));
test('other owners’ files, legacy references and protected companies stay untouched',tx(async()=>{
 await seed();await ack();
 await h.pg.query("INSERT INTO media_assets(storage_path,owner_user_id,reference_url,mime_type,source_type,source_id) VALUES($1,'peer','/api/media/'||$1,'image/webp','company',$2)",['peer/'+'b'.repeat(32)+'.webp',firm]);
 const p=await preview();assert.equal(p.companies,0);assert.equal(p.review,true);
 await denied(()=>preview(p.version));assert.equal(await h.value('SELECT count(*)::int v FROM media_assets'),1);
}));
test('application scope drift blocks the opt-in, even after a valid preview',tx(async()=>{
 await seed();await ack();const p=await preview();await h.pg.exec('ALTER TABLE companies ADD COLUMN unexpected boolean');
 await denied(()=>preview(p.version));assert.equal((await preview()).companies,1);
}));
test('admin review puts blockers first, labels remaining members and hides private processing details',tx(async()=>{
 await seed();await h.pg.query("INSERT INTO company_members(company_id,user_id) VALUES($1,'actor'),($1,'peer')",[firm]);
 await h.request('peer');const r=await h.request('actor');
 await h.pg.query("UPDATE account_erasure_private.requests SET state='needs_review',reason='account_data_remaining' WHERE id=$1",[r.id]);
 const q=await queue();assert.equal(q.counts.all,2);assert.equal(q.counts.needs_review,1);assert.equal(q.requests[0].id,r.id);
 assert.deepEqual(q.requests[0].firms,[{name:'Studio',invitations:0,others:1,listings:0}]);
 assert.equal((await queue('all',r.id)).requests.length,1);
 assert.equal((await queue('processing')).requests.length,1);
 assert.doesNotMatch(JSON.stringify(q),/notification_email|rate_digests|lease|token/);
 await denied(()=>queue('unknown'),'PT400');
}));
test('a sole owner membership is eligible, a second shared firm and its offers are excluded',tx(async()=>{
 await seed();await ack();
 await h.pg.exec(`INSERT INTO companies(id,owner_user_id,name,slug) VALUES(gen_random_uuid(),'actor','Shared','shared');
 INSERT INTO company_members(company_id,user_id) SELECT id,'actor' FROM companies;
 INSERT INTO company_members(company_id,user_id) SELECT id,'peer' FROM companies WHERE slug='shared';
 INSERT INTO listings(user_id,type,title,city,category,company_id) SELECT 'actor','vehicle',name,'Berlin','van',id FROM companies;`);
 const p=await preview();assert.deepEqual(p.names,['Studio']);assert.equal(p.review,true);assert.equal(p.listings,1);
 await h.pg.exec('SET LOCAL ROLE service_role');await preview(p.version);await h.pg.exec('RESET ROLE');
 assert.equal(await h.value('SELECT name v FROM companies'),'Shared');assert.equal(await h.value('SELECT title v FROM listings'),'Shared');
 assert.equal(await h.value('SELECT count(*)::int v FROM company_members'),2);
}));
for(const [name,statement] of [
 ['linked organization','INSERT INTO organization_company_links(company_id) VALUES($1)'],
 ['invitation','INSERT INTO company_invitations(company_id) VALUES($1)'],
 ['paid plan',"INSERT INTO company_catalog_entitlements(company_id,plan_key) VALUES($1,'paid')"],
 ['old image',"INSERT INTO media_assets(storage_path,owner_user_id,reference_url,mime_type,source_type,source_id,legacy_bucket) VALUES('actor/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp','actor','/api/media/actor/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp','image/webp','company',$1,'old')"]
])test(name+' excludes the affected company and prevents an empty opt-in',tx(async()=>{
 await seed();await ack();await h.pg.query(statement,[firm]);const p=await preview();
 assert.equal(p.companies,0);assert.equal(p.review,true);await denied(()=>preview(p.version));
 assert.equal(await h.value('SELECT count(*)::int v FROM companies'),1);
}));

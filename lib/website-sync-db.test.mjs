import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
let pg;const id='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',website='https://school.example',hash='a'.repeat(64),events=[{id:'one',title:'Course'}];
before(async()=>{pg=new PGlite();await pg.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
CREATE TABLE organizations(id uuid PRIMARY KEY,owner_user_id text,website_url text,moderation_status text);
CREATE TABLE organization_members(organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,user_id text,status text,role text);
CREATE TABLE organization_entries(id text PRIMARY KEY,organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,body text);
GRANT SELECT,UPDATE ON organizations,organization_members TO service_role;`);await pg.exec(readFileSync('supabase/migrations/20261210142002_organization_website_sync.sql','utf8'));});
after(async()=>{await pg.close()});
beforeEach(async()=>{await pg.exec(`RESET ROLE;TRUNCATE organizations CASCADE;INSERT INTO organizations VALUES('${id}','owner','${website}','approved'),('${other}',NULL,'https://other.example','approved');INSERT INTO organization_members VALUES('${id}','admin','active','admin'),('${id}','editor','active','editor'),('${id}','removed','removed','admin');INSERT INTO organization_entries VALUES('manual','${id}','Do not change');SET ROLE service_role;`);});
const configure=async(action='connect',revision=0,actor='owner',extra={})=>(await pg.query('SELECT organization_website_configure($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9) AS value',[extra.id||id,actor,revision,extra.website||website,website+'/seminars',JSON.stringify(extra.events||events),hash,action,extra.token||null])).rows[0].value;
const current=async()=>(await pg.query('SELECT * FROM organization_website_sources WHERE organization_id=$1',[id])).rows[0];
const claim=async(target=id)=>(await pg.query('SELECT * FROM organization_website_claim($1)',[target])).rows[0];
const finish=async(s,error=null,list=events)=>(await pg.query('SELECT organization_website_finish($1,$2,$3,$4::jsonb,$5,$6) AS value',[id,s.revision,s.lease_id,error?null:JSON.stringify(list),error?null:hash,error])).rows[0].value;

test('source data and all mutation functions are inaccessible to anonymous and ordinary database roles',async()=>{
 await configure();for(const role of ['anon','authenticated']){await pg.exec('SET ROLE '+role);await assert.rejects(()=>current(),/permission denied/);await assert.rejects(()=>configure(),/permission denied/);await assert.rejects(()=>claim(),/permission denied/);await pg.exec('RESET ROLE');}
 const flags=(await pg.query("SELECT relrowsecurity FROM pg_class WHERE oid='organization_website_sources'::regclass")).rows[0];assert.equal(flags.relrowsecurity,true);
});
test('owner and active administrator can connect; removed/editor/outsider/null-owner paths cannot',async()=>{
 for(const actor of ['outsider','editor','removed',null])await assert.rejects(()=>configure('connect',0,actor),e=>e.code==='PT403');
 await assert.rejects(()=>configure('connect',0,'outsider',{id:other,website:'https://other.example'}),e=>e.code==='PT403');
 assert.equal(await configure('connect',0,'admin'),1);assert.equal(await configure('connect',1,'owner'),2);
});
test('unapproved school and changed registered website cannot activate a public connection',async()=>{
 await pg.query("UPDATE organizations SET moderation_status='pending' WHERE id=$1",[id]);await assert.rejects(()=>configure(),e=>e.code==='PT409');
 await pg.query("UPDATE organizations SET moderation_status='approved',website_url='https://new.example' WHERE id=$1",[id]);await assert.rejects(()=>configure(),e=>e.code==='PT409');assert.equal(await current(),undefined);
});
test('optimistic revision prevents replay and duplicate connection records',async()=>{
 assert.equal(await configure(),1);await assert.rejects(()=>configure(),e=>e.code==='PT409');assert.equal(await configure('connect',1),2);assert.equal((await pg.query('SELECT count(*) FROM organization_website_sources')).rows[0].count,1);
});
test('claim leases prevent simultaneous processing; paused/reconnected sources reject stale completion',async()=>{
 await configure();const old=await claim();assert.ok(old.lease_id);assert.equal(await claim(),undefined);assert.equal(await configure('pause',1),2);assert.equal(await finish(old),false);assert.equal(await claim(),undefined);
 assert.equal(await configure('connect',2),3);assert.equal(await finish(old),false);assert.equal(await finish(await claim()),true);
});
test('website change or approval withdrawal during fetch prevents publishing fetched data',async()=>{
 await configure();const job=await claim();await pg.query("UPDATE organizations SET website_url='https://new.example' WHERE id=$1",[id]);assert.equal(await finish(job),false);assert.equal(await claim(),undefined);
 await pg.query("UPDATE organizations SET website_url=$2,moderation_status='rejected' WHERE id=$1",[id,website]);assert.equal(await finish(job),false);
});
test('source outages preserve last confirmed content; valid empty source removes all imported events only',async()=>{
 await configure();const first=await current();assert.equal(await finish(await claim(),'source_unavailable'),true);const failed=await current();assert.deepEqual(failed.events,events);assert.equal(failed.succeeded_at.getTime(),first.succeeded_at.getTime());assert.equal(failed.error_code,'source_unavailable');
 assert.equal(await finish(await claim(),null,[]),true);assert.deepEqual((await current()).events,[]);assert.equal((await current()).error_code,null);await pg.exec('RESET ROLE');assert.equal((await pg.query('SELECT body FROM organization_entries')).rows[0].body,'Do not change');
});
test('token rotation invalidates active leases; disconnect deletes token and imported cache',async()=>{
 await configure();const job=await claim(),token='b'.repeat(64);assert.equal(await configure('token',1,'owner',{token}),2);assert.equal((await current()).webhook_hash,token);assert.equal(await finish(job),false);
 assert.equal(await configure('disconnect',2),0);assert.equal(await current(),undefined);assert.equal(await finish(job),false);
});
test('new membership revocation is rechecked in the database and does not rely on an earlier API authorization',async()=>{
 await configure('connect',0,'admin');await pg.query("UPDATE organization_members SET status='removed' WHERE user_id='admin'");await assert.rejects(()=>configure('pause',1,'admin'),e=>e.code==='PT403');assert.equal((await current()).enabled,true);
});
test('organization removal cascades connection data; unrelated manual content survives normal synchronization',async()=>{
 await configure();await finish(await claim());await pg.exec('RESET ROLE');assert.equal((await pg.query('SELECT body FROM organization_entries')).rows[0].body,'Do not change');await pg.query('DELETE FROM organizations WHERE id=$1',[id]);assert.equal(await current(),undefined);
});
test('cron takes only due sources and expired leases; content limits reject oversized imports',async()=>{
 await configure();assert.equal(await claim(null),undefined);await pg.query("UPDATE organization_website_sources SET next_check_at=clock_timestamp()-interval '1 second'");const job=await claim(null);assert.ok(job);assert.equal(await claim(null),undefined);
 await pg.query("UPDATE organization_website_sources SET lease_until=clock_timestamp()-interval '1 second'");assert.ok(await claim(null));
 await assert.rejects(()=>configure('connect',1,'owner',{events:Array.from({length:101},()=>({id:'x'}))}),/check constraint/);
});

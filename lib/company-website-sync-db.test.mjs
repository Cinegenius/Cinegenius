import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
let pg;const id='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',website='https://company.example',hash='a'.repeat(64),events=[{id:'one',title:'Workshop'}];
before(async()=>{pg=new PGlite();await pg.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
CREATE TABLE companies(id uuid PRIMARY KEY,owner_user_id text,website text,published boolean);
CREATE TABLE company_members(company_id uuid REFERENCES companies(id) ON DELETE CASCADE,user_id text,status text,role text);
CREATE TABLE manual_entries(id text PRIMARY KEY,company_id uuid REFERENCES companies(id) ON DELETE CASCADE,body text);
GRANT SELECT,UPDATE ON companies,company_members TO service_role;`);await pg.exec(readFileSync('supabase/migrations/20261216120000_company_website_sync.sql','utf8'));});
after(async()=>{await pg.close()});
beforeEach(async()=>{await pg.exec(`RESET ROLE;TRUNCATE companies CASCADE;INSERT INTO companies VALUES('${id}','owner','${website}',true),('${other}',NULL,'https://other.example',true);INSERT INTO company_members VALUES('${id}','admin','accepted','admin'),('${id}','editor','accepted','manager'),('${id}','removed','pending','admin');INSERT INTO manual_entries VALUES('manual','${id}','Do not change');SET ROLE service_role;`);});
const configure=async(action='connect',revision=0,actor='owner',extra={})=>(await pg.query('SELECT company_website_configure($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10) AS value',[extra.id||id,actor,revision,extra.website||website,website+'/workshops',JSON.stringify(extra.events||events),hash,action,extra.token||null,extra.interval??7])).rows[0].value;
const current=async()=>(await pg.query('SELECT * FROM company_website_sources WHERE company_id=$1',[id])).rows[0];
const claim=async(target=id)=>(await pg.query('SELECT * FROM company_website_claim($1)',[target])).rows[0];
const finish=async(s,error=null,list=events)=>(await pg.query('SELECT company_website_finish($1,$2,$3,$4::jsonb,$5,$6) AS value',[id,s.revision,s.lease_id,error?null:JSON.stringify(list),error?null:hash,error])).rows[0].value;
test('anonymous and ordinary database roles cannot read, configure, claim or finish company website sources',async()=>{
 await configure();for(const role of ['anon','authenticated']){await pg.exec('SET ROLE '+role);for(const f of [current,configure,claim])await assert.rejects(f,/permission denied/);await assert.rejects(()=>finish({revision:1,lease_id:id}),/permission denied/);await pg.exec('RESET ROLE');}assert.equal((await pg.query("SELECT relrowsecurity FROM pg_class WHERE oid='company_website_sources'::regclass")).rows[0].relrowsecurity,true);
});
test('fresh company ownership or accepted admin membership required; editor, pending admin, outsider and null owner cannot grant themselves access',async()=>{
 for(const actor of ['outsider','editor','removed',null])await assert.rejects(()=>configure('connect',0,actor),e=>e.code==='PT403');await assert.rejects(()=>configure('connect',0,'outsider',{id:other,website:'https://other.example'}),e=>e.code==='PT403');let r=await configure();await configure('pause',r,'admin');
});
test('initial connect respects selected schedule, stores only company source and leaves manual entries intact',async()=>{
 await configure('connect',0,'owner',{interval:14});const row=await current();assert.equal(row.interval_days,14);assert.deepEqual(row.events,events);assert.ok(Date.parse(row.next_check_at)-Date.now()>13.99*86400000);await pg.exec('RESET ROLE');assert.equal((await pg.query('SELECT body FROM manual_entries')).rows[0].body,'Do not change');
});
test('source requires current published parent and exact website, including permission revocation before database write',async()=>{
 await pg.query('UPDATE companies SET published=false WHERE id=$1',[id]);await assert.rejects(()=>configure(),e=>e.code==='PT409');await pg.query('UPDATE companies SET published=true,website=$2 WHERE id=$1',[id,'https://changed.example']);await assert.rejects(()=>configure(),e=>e.code==='PT409');
});
test('schedule is bounded, does not fetch or alter events, and invalidates an already claimed worker',async()=>{
 let r=await configure();const worker=await claim();for(const interval of [0,1,2,6,100])await assert.rejects(()=>configure('schedule',r,'owner',{interval}),e=>e.code==='PT400');r=await configure('schedule',r,'owner',{interval:28});assert.equal(await finish(worker),false);const row=await current();assert.equal(row.interval_days,28);assert.deepEqual(row.events,events);assert.equal(row.revision,r);
});
test('paused, unpublished and changed websites cannot be claimed; in-flight results cannot revive them',async()=>{
 for(const mode of ['pause','unpublish','website']){let r=await configure();const w=await claim();if(mode==='pause')r=await configure('pause',r);else await pg.query(`UPDATE companies SET ${mode==='unpublish'?'published=false':"website='https://changed.example'"} WHERE id=$1`,[id]);assert.equal(await finish(w),false);assert.equal(await claim(),undefined);await configure('disconnect',r);await pg.query('UPDATE companies SET published=true,website=$2 WHERE id=$1',[id,website]);}
});
test('worker lease and revision prevent stale updates; failure retains last confirmed events and obeys schedule',async()=>{
 await configure();const w=await claim();assert.equal(await claim(),undefined);assert.equal(await finish({...w,lease_id:other}),false);assert.equal(await finish(w,'source_unavailable'),true);const row=await current();assert.deepEqual(row.events,events);assert.equal(row.error_code,'source_unavailable');assert.ok(Date.parse(row.next_check_at)-Date.now()>6.99*86400000);
});
test('disconnect/reconnect cannot repeat an old revision or permit stale tab mutations',async()=>{
 const r=await configure();const w=await claim();await configure('disconnect',r);assert.equal(await current(),undefined);const next=await configure();assert.notEqual(next,r);await assert.rejects(()=>configure('pause',r),e=>e.code==='PT409');assert.equal(await finish(w),false);await pg.exec('RESET ROLE');assert.equal((await pg.query('SELECT count(*)::int AS n FROM manual_entries')).rows[0].n,1);
});
test('removing the company cascades only its automatic source',async()=>{
 await configure();await pg.exec('RESET ROLE');await pg.query('DELETE FROM companies WHERE id=$1',[id]);assert.equal(await current(),undefined);assert.equal((await pg.query('SELECT count(*)::int AS n FROM companies')).rows[0].n,1);
});

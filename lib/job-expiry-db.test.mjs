import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
let pg,originalViewId,originalFreshnessFunctions;
const read=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
const expiry=date=>({job_expiry:{date,timeZone:'UTC'}});
before(async()=>{
 pg=new PGlite();
 const base=readFileSync(new URL('./offer-moderation-db.test.mjs',import.meta.url),'utf8');
 const ddl=base.match(/await pg.exec\(`([\s\S]*?)`\);/)[1].replaceAll('${co}','20000000-0000-4000-8000-000000000001').replaceAll('${legacy}','10000000-0000-4000-8000-000000000001');
 await pg.exec(ddl);
 await pg.query("insert into listings(user_id,type,title,metadata,published) values('own-member','job','Expired existing job',$1,true),('own-member','job','Undated legacy job','{}',true)",[expiry('2020-01-01')]);
 await pg.exec(read('20261028200000_offer_moderation.sql'));
 await pg.exec("create table company_members(company_id uuid,user_id text,role text,status text)");
 await pg.exec(read('20261110120000_listing_freshness.sql'));
 originalFreshnessFunctions=(await pg.query("select oid,proname,proacl,prosecdef,proconfig from pg_proc where oid in ('_listing_freshness_context(uuid,text,boolean)'::regprocedure,'claim_listing_freshness_reminders(integer,text)'::regprocedure) order by oid")).rows;
 await pg.exec(`create table user_settings(user_id text primary key,ghost_mode boolean);
 create view privacy_visible_listings with(security_invoker=true) as select l.* from listings l where l.published=true and (l.company_id is not null or not exists(select 1 from user_settings s where s.user_id=l.user_id and s.ghost_mode));
 revoke all on privacy_visible_listings from public,anon,authenticated;grant select on privacy_visible_listings to service_role;`);
 originalViewId=(await pg.query("select 'privacy_visible_listings'::regclass::oid id")).rows[0].id;
 await pg.exec(read('20261219112942_job_listing_expiry.sql'));
});
after(async()=>pg?.close());
const row=async id=>(await pg.query('select to_jsonb(l) r from listings l where id=$1',[id])).rows[0].r;
async function create(metadata={}){return(await pg.query("insert into listings(user_id,type,title,metadata,moderation_status) values('own-member','job','Own job',$1,'draft') returning id",[metadata])).rows[0].id;}
async function transition(id,action,expected){return(await pg.query('select offer_review_transition($1,$2,$3,null,$4,$5,$6,$7,null) result',['listing',id,expected??await row(id),action==='submit'?null:{user_id:'own-member',display_name:'Own member'},action,action==='submit'?'own-member':'own-admin','Own explicit review'])).rows[0].result;}
const visible=async id=>(await pg.query('select count(*)::int n from privacy_visible_listings where id=$1',[id])).rows[0].n;
async function tx(fn){await pg.exec('begin');try{await fn();}finally{await pg.exec('rollback');}}
async function refused(fn,message){await pg.exec('savepoint expected_failure');await assert.rejects(fn,error=>error.message.includes(message));await pg.exec('rollback to savepoint expected_failure');}
test('migration preserves legacy rows, privacy view identity/grants and hides only expired jobs',async()=>{
 assert.equal((await pg.query("select 'privacy_visible_listings'::regclass::oid id")).rows[0].id,originalViewId);
 const publicTitles=(await pg.query('select title from privacy_visible_listings')).rows.map(x=>x.title);
 assert.deepEqual(publicTitles.sort(),['Existing public offer','Undated legacy job']);
 const old=(await pg.query("select * from listings where title='Expired existing job'")).rows[0];assert.equal(old.published,true);assert.equal(old.moderation_status,'legacy_review_required');
 assert.equal((await pg.query("select count(*)::int n from listings")).rows[0].n,3);
 assert.deepEqual((await pg.query("select oid,proname,proacl,prosecdef,proconfig from pg_proc where oid in ('_listing_freshness_context(uuid,text,boolean)'::regprocedure,'claim_listing_freshness_reminders(integer,text)'::regprocedure) order by oid")).rows,originalFreshnessFunctions);
});
test('database expiry includes the entire local day including DST and fractional offsets',async()=>{
 for(const [date,zone,boundary]of[['2026-03-29','Europe/Berlin','2026-03-29T22:00Z'],['2026-10-25','Europe/Berlin','2026-10-25T23:00Z'],['2026-12-19','Asia/Kathmandu','2026-12-19T18:15Z'],['2026-12-19','America/Los_Angeles','2026-12-20T08:00Z']]){
  const md={job_expiry:{date,timeZone:zone}};const end=new Date(boundary);
  assert.equal((await pg.query('select job_expiry_open($1,$2) ok',[md,new Date(end.getTime()-1).toISOString()])).rows[0].ok,true);
  assert.equal((await pg.query('select job_expiry_open($1,$2) ok',[md,end.toISOString()])).rows[0].ok,false);
 }
});
test('drafts may omit expiry but neither submission nor direct admin release bypasses required date',()=>tx(async()=>{
 const id=await create();await refused(()=>transition(id,'submit'),'job_expiry_required');
 assert.equal((await row(id)).moderation_status,'draft');assert.equal(await visible(id),0);
 const legacy=(await pg.query("select id from listings where title='Undated legacy job'")).rows[0].id;
 await refused(()=>transition(legacy,'approve'),'job_expiry_required');
}));
test('future date allows review; changing or extending it invalidates old approval and snapshots',()=>tx(async()=>{
 const id=await create(expiry('2098-01-01'));assert.equal(await transition(id,'submit'),'saved');assert.equal(await transition(id,'approve'),'saved');
 const approved=await row(id);assert.equal(await visible(id),1);
 await pg.query("update listings set metadata=$1,last_editor_id='own-member' where id=$2",[expiry('2099-01-01'),id]);
 const extended=await row(id);assert.equal(extended.published,false);assert.equal(extended.moderation_status,'pending');assert.equal(extended.content_revision,approved.content_revision+1);assert.equal(await visible(id),0);
 assert.equal(await transition(id,'approve',approved),'stale');assert.equal(await transition(id,'approve'),'saved');assert.equal(await visible(id),1);
}));
test('expired existing job can be extended but must pass the unchanged review gate',()=>tx(async()=>{
 const id=(await pg.query("select id from listings where title='Expired existing job'")).rows[0].id;
 assert.equal(await visible(id),0);await pg.query("update listings set metadata=$1,last_editor_id='own-member' where id=$2",[expiry('2099-01-01'),id]);
 assert.equal((await row(id)).moderation_status,'pending');assert.equal(await visible(id),0);assert.equal(await transition(id,'approve'),'saved');assert.equal(await visible(id),1);
}));
test('expired pending jobs cannot be approved; hiding an expired job remains possible',()=>tx(async()=>{
 const id=await create(expiry('2020-01-01'));await refused(()=>transition(id,'submit'),'job_expiry_past');
 const old=(await pg.query("select id from listings where title='Expired existing job'")).rows[0].id;assert.equal(await transition(old,'hide'),'saved');assert.equal((await row(old)).published,false);
}));
test('invalid or removed explicit dates never restore unlimited publication',()=>tx(async()=>{
 for(const v of [null,{}, {date:'2026-02-30',timeZone:'UTC'},{date:'2099-01-01',timeZone:'fake/zone'}, {date:'2099-01-01',timeZone:'UTC',extra:1}])await refused(()=>create({job_expiry:v}),'job_expiry_invalid');
 const id=await create(expiry('2099-01-01'));await refused(()=>pg.query("update listings set metadata='{}' where id=$1",[id]),'job_expiry_required');
}));
test('ghost visibility and restrictions survive renewal, and other offer types are unaffected',()=>tx(async()=>{
 const id=await create(expiry('2099-01-01'));await transition(id,'submit');await transition(id,'approve');await pg.exec("insert into user_settings values('own-member',true)");assert.equal(await visible(id),0);
 await transition(id,'reject');await pg.query('update listings set metadata=$1 where id=$2',[expiry('2099-02-01'),id]);assert.equal((await row(id)).moderation_status,'draft');assert.equal(await visible(id),0);
 await refused(()=>pg.query('update listings set published=true where id=$1',[id]),'Only admin review');
}));
test('anonymous and authenticated database roles gain no new read, write or function permissions',async()=>{
 for(const role of ['anon','authenticated']){
  assert.equal((await pg.query("select has_table_privilege($1,'privacy_visible_listings','SELECT') ok",[role])).rows[0].ok,false);
  for(const name of ['job_expiry_valid(jsonb)','job_expiry_open(jsonb,timestamptz)','guard_job_expiry()'])assert.equal((await pg.query('select has_function_privilege($1,$2,$3) ok',[role,name,'EXECUTE'])).rows[0].ok,false);
 }
});

test('dated jobs do not enroll in the old confirmation cycle or emit its reminders',()=>tx(async()=>{
 await pg.query("select configure_listing_freshness('job',true,90,7,14,'own-admin','Own test')");
 const id=await create(expiry('2099-01-01'));await transition(id,'submit');await transition(id,'approve');
 assert.deepEqual((await pg.query("select * from claim_listing_freshness_reminders(10,'own-worker')")).rows,[]);
 assert.equal((await pg.query('select count(*)::int n from listing_freshness_state where listing_id=$1',[id])).rows[0].n,0);
 const status=(await pg.query("select get_listing_freshness($1,'own-member') value",[id])).rows[0].value;
 assert.equal(status.canRenew,false);assert.deepEqual(status.listing.job_expiry,expiry('2099-01-01').job_expiry);
 assert.equal((await pg.query("select (_listing_freshness_context($1,'own-member',false)->>'eligible')::boolean value",[id])).rows[0].value,false);
 assert.equal((await row(id)).published,true);assert.equal(await visible(id),1);
}));

test('other listing types retain the original reminder cycle and permission checks',()=>tx(async()=>{
 const id=(await pg.query("select id from listings where title='Existing public offer'")).rows[0].id;
 assert.equal(await transition(id,'approve'),'saved');const snapshot=await row(id);
 await pg.query("select configure_listing_freshness('prop',true,90,7,14,'own-admin','Own test')");
 await pg.query("select * from claim_listing_freshness_reminders(10,'own-worker')");
 const own=(await pg.query("select get_listing_freshness($1,'own-member') value",[id])).rows[0].value;
 assert.equal(own.state.status,'active');assert.equal(own.canRenew,true);
 assert.equal((await pg.query("select get_listing_freshness($1,'foreign-member') value",[id])).rows[0].value.status,'forbidden');
 assert.deepEqual(await row(id),snapshot);
}));

test('conversion of an enrolled legacy job cancels old reminders without changing expiry or delivery evidence',()=>tx(async()=>{
 // Reconstruct the actual old release before this additive guard, then exercise
 // normal transitions with the guard restored. No bypass exists in application code.
 await pg.exec('alter table listings disable trigger zz_job_expiry_guard');
 const id=await create();assert.equal(await transition(id,'submit'),'saved');assert.equal(await transition(id,'approve'),'saved');
 await pg.exec('alter table listings enable trigger zz_job_expiry_guard');
 await pg.query("select configure_listing_freshness('job',true,90,7,14,'own-admin','Own test')");
 await pg.query("select * from claim_listing_freshness_reminders(10,'own-worker')");
 const initial=(await pg.query('select * from listing_freshness_state where listing_id=$1',[id])).rows[0];assert.ok(initial,JSON.stringify((await pg.query("select _listing_freshness_context($1,'own-member',false) value",[id])).rows[0]));assert.equal(initial.status,'active');
 await pg.query("update listing_freshness_state set due_at=now()-interval '1 day' where listing_id=$1",[id]);
 const claim=(await pg.query("select * from claim_listing_freshness_reminders(10,'own-worker')")).rows[0];assert.ok(claim);
 await pg.query("update listings set metadata=$1,last_editor_id='own-member' where id=$2",[expiry('2099-01-01'),id]);await transition(id,'approve');
 assert.deepEqual((await pg.query("select * from claim_listing_freshness_reminders(10,'own-worker')")).rows,[]);
 const current=(await pg.query('select * from listing_freshness_state where listing_id=$1',[id])).rows[0];assert.equal(current.status,'suspended');
 assert.equal((await pg.query('select status from listing_freshness_outbox where id=$1',[claim.outbox_id])).rows[0].status,'skipped');
 const renewed=(await pg.query("select listing_freshness_transition($1,'own-member','renew',$2,$3,gen_random_uuid(),'en') value",[id,current.version,current.cycle])).rows[0].value;
 assert.ok(['stale','restricted'].includes(renewed.status));assert.deepEqual((await row(id)).metadata,expiry('2099-01-01'));assert.equal(await visible(id),1);
}));

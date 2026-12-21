import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentFixture,bridgeSQL} from './test-support/account-shots-active-fixture.mjs';
let h;const migration=()=>readFileSync(new URL('../supabase/migrations/20261207180228_account_active_notice.sql',import.meta.url),'utf8');
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
before(async()=>{h=await currentFixture();await h.pg.exec(bridgeSQL());await h.pg.exec(migration());});
after(async()=>h?.close());
async function finished(){
 await h.approve();const w=h.workers();w.addIdentity('actor');const r=await h.request('actor');
 for(let i=0;i<12;i++){const result=await w.account.runAccountErasure(r.id);if(result.status==='pending')continue;assert.equal(result.status,'waiting',JSON.stringify(w.calls));return{w,r};}throw Error('Worker not bounded');
}
const row=id=>h.rows('SELECT state,active_removed_at,identity_deleted_at,active_notice_at,completed_at,backup_days,provider_days,notification_email FROM account_erasure_private.requests WHERE id=$1',[id]).then(r=>r[0]);
async function deny(fn){await h.pg.exec('SAVEPOINT denial');try{await assert.rejects(fn,e=>e.code==='PT409');}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denial');}}
test('actual worker confirms active removal once with closure disabled and never finalizes',tx(async()=>{
 const {w,r}=await finished();assert.deepEqual(w.notices,[]);
 const prior=await row(r.id);assert.ok(prior.active_removed_at&&prior.identity_deleted_at);assert.equal(prior.active_notice_at,null);
 assert.equal((await w.account.runAccountErasure(r.id)).status,'waiting',JSON.stringify(w.calls));
 assert.equal(w.notices.length,1);assert.equal(w.notices[0][0],r.id);assert.equal(w.notices[0][1].kind,'active');assert.equal(w.notices[0][1].email,'actor@example.test');
 const result=await row(r.id);assert.ok(result.active_notice_at);assert.equal(result.completed_at,null);assert.equal(result.backup_days,null);assert.equal(result.provider_days,null);
 assert.equal((await w.account.runAccountErasure(r.id)).status,'idle');assert.equal(w.notices.length,1);
 assert.deepEqual(await h.value('SELECT account_erasure_private.inventory($1) v',['actor']),[]);
}));
test('failed email is not acknowledged and can retry without claiming final completion',tx(async()=>{
 const {w,r}=await finished();w.fail.notice=true;await assert.rejects(()=>w.account.runAccountErasure(r.id));assert.equal((await row(r.id)).active_notice_at,null);assert.deepEqual(w.notices,[]);
 await h.pg.query('UPDATE account_erasure_private.requests SET due_at=clock_timestamp() WHERE id=$1',[r.id]);w.fail.notice=false;
 assert.equal((await w.account.runAccountErasure(r.id)).status,'waiting');assert.equal(w.notices.length,1);assert.equal((await row(r.id)).completed_at,null);
}));
test('old client cannot send inaccurate active notice or acknowledge it with unknown retention',tx(async()=>{
 const {r}=await finished(),c=await h.account('worker_fixture','claim',r.id);
 assert.deepEqual(await h.account('worker_fixture','notice',r.id,{token:c.token}),{review:'provider_review'});
 await deny(()=>h.account('worker_fixture','notice_sent',r.id,{token:c.token,kind:'active'}));assert.equal((await row(r.id)).active_notice_at,null);
}));
test('v2 cannot acknowledge a final notice while closure remains disabled',tx(async()=>{
 const {r}=await finished(),c=await h.account('worker_fixture','claim',r.id);
 await deny(()=>h.account('worker_fixture','notice_sent',r.id,{token:c.token,kind:'complete',activeNoticeVersion:2}));assert.equal((await row(r.id)).completed_at,null);
}));
for(const proof of ['identity_ready_at','identity_deleted_at','active_removed_at','notification_email'])test('missing '+proof+' prevents active confirmation',tx(async()=>{
 const {r}=await finished(),c=await h.account('worker_fixture','claim',r.id);await h.pg.query('UPDATE account_erasure_private.requests SET '+proof+'=NULL WHERE id=$1',[r.id]);
 if(proof==='notification_email')await deny(()=>h.account('worker_fixture','notice',r.id,{token:c.token,activeNoticeVersion:2}));else assert.deepEqual(await h.account('worker_fixture','notice',r.id,{token:c.token,activeNoticeVersion:2}),{review:'provider_review'});
 await deny(()=>h.account('worker_fixture','notice_sent',r.id,{token:c.token,kind:'active',activeNoticeVersion:2}));assert.equal((await row(r.id)).active_notice_at,null);
}));
test('pending bytes prevent sending AND acknowledgement even after identity removal',tx(async()=>{
 const {r}=await finished(),c=await h.account('worker_fixture','claim',r.id);await h.pg.query("INSERT INTO account_erasure_private.files(request_id,bucket,path) VALUES($1,'protected-media','actor/pending.webp')",[r.id]);
 for(const action of ['notice','notice_sent'])await deny(()=>h.account('worker_fixture',action,r.id,{token:c.token,kind:'active',activeNoticeVersion:2}));
}));
test('another request token and expired lease cannot acknowledge or send',tx(async()=>{
 const {r}=await finished(),c=await h.account('worker_fixture','claim',r.id);
 await deny(()=>h.account('worker_fixture','notice',r.id,{token:'00000000-0000-4000-8000-000000000001',activeNoticeVersion:2}));
 await h.pg.query("UPDATE account_erasure_private.requests SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1",[r.id]);
 await deny(()=>h.account('worker_fixture','notice_sent',r.id,{token:c.token,kind:'active',activeNoticeVersion:2}));
}));
test('admin list exposes confirmation timestamp but no notification email or lease',tx(async()=>{
 const {w,r}=await finished();await w.account.runAccountErasure(r.id);
 const rows=await h.account('admin_fixture','list');const item=rows.find(x=>x.id===r.id);assert.ok(item.active_notice_at);assert.equal(item.completed_at,null);assert.equal('notification_email' in item,false);assert.equal('lease' in item,false);
}));
test('existing active notice closes silently only after verified, unexpired retention periods',tx(async()=>{
 const {w,r}=await finished();await w.account.runAccountErasure(r.id);
 await h.pg.exec("UPDATE account_erasure_private.policy SET enabled=true,valid_until=clock_timestamp()+interval '1 day',evidence='SYNTHETIC reviewed fixture only',backup_days=1,provider_days=2,receipt_days=30");
 assert.equal((await w.account.runAccountErasure(r.id)).status,'idle');assert.equal(w.notices.length,1);
 await h.pg.query("UPDATE account_erasure_private.requests SET active_removed_at=clock_timestamp()-interval '3 days',due_at=clock_timestamp() WHERE id=$1",[r.id]);
 await h.pg.exec("UPDATE account_erasure_private.policy SET valid_until=clock_timestamp()-interval '1 minute'");assert.equal((await w.account.runAccountErasure(r.id)).status,'idle');
 await h.pg.exec("UPDATE account_erasure_private.policy SET valid_until=clock_timestamp()+interval '1 day'");
 w.fail.notice=true; // Finishing a previously notified request must not depend on the mail provider.
 assert.equal((await w.account.runAccountErasure(r.id)).status,'completed',JSON.stringify(w.calls));assert.equal(w.notices.length,1);assert.equal(w.notices[0][1].kind,'active');const result=await row(r.id);assert.ok(result.completed_at);assert.equal(result.notification_email,null);
}));
test('active inventory blocks notification after identity deletion even when a stale row appears',tx(async()=>{
 const {r}=await finished(),c=await h.account('worker_fixture','claim',r.id);
 // Simulate an out-of-band stale restore; ordinary writes are already guarded.
 await h.pg.exec("ALTER TABLE private_form_drafts DISABLE TRIGGER account_erasure_activity;INSERT INTO private_form_drafts(user_id,form_key,draft_data) VALUES('actor','synthetic','{}');ALTER TABLE private_form_drafts ENABLE TRIGGER account_erasure_activity");
 for(const action of ['notice','notice_sent'])await deny(()=>h.account('worker_fixture',action,r.id,{token:c.token,kind:'active',activeNoticeVersion:2}));
}));
test('replaying migration fails closed instead of silently applying a second patch',tx(async()=>{
 // The full migration owns a transaction; test its DO body inside the fixture savepoint.
 await h.pg.exec('SAVEPOINT replay');try{await assert.rejects(()=>h.pg.exec(migration().replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'')),/current_notice_dispatcher_required/);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT replay');}
}));

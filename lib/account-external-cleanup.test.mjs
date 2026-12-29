import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { currentFixture, bridgeSQL } from './test-support/account-shots-active-fixture.mjs';

const actor = 'actor';
const worker = 'erasure_worker';
const migration = name => readFileSync(new URL('../supabase/migrations/' + name + '.sql', import.meta.url), 'utf8');
let h;
before(async () => {
  h = await currentFixture();
  await h.pg.exec(`
    CREATE TABLE IF NOT EXISTS company_invitations(company_id uuid);
    CREATE TABLE IF NOT EXISTS projects(id uuid PRIMARY KEY,title text,created_by text);
    CREATE TABLE IF NOT EXISTS organization_members(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid,user_id text);
    INSERT INTO storage.buckets(id,name,public) VALUES('message-documents','message-documents',false) ON CONFLICT(id) DO NOTHING;
  `);
  await h.pg.exec(bridgeSQL());
  for (const name of [
    '20261207170529_account_personal_cleanup',
    '20261207174500_account_unaccepted_team_invites',
    '20261207180228_account_active_notice',
    '20261221080100_account_review_queue',
    '20261229230228_account_external_cleanup'
  ]) await h.pg.exec(migration(name));
  await h.approve();
});
after(async () => h?.close());

const tx = fn => async () => {
  await h.pg.exec('BEGIN');
  try { await fn(); } finally { await h.pg.exec('ROLLBACK'); }
};
async function denied(fn) {
  await h.pg.exec('SAVEPOINT denial');
  try { await assert.rejects(fn, error => error.code === 'PT409'); }
  finally { await h.pg.exec('ROLLBACK TO SAVEPOINT denial; RELEASE SAVEPOINT denial'); }
}
const row = async id => (await h.rows(`SELECT state,reason,active_removed_at,active_notice_at,notification_email,
    identity_deleted_at,identity_ready_at,completed_at,purge_after FROM account_erasure_private.requests WHERE id=$1`, [id]))[0];
const queue = async id => (await h.value("SELECT account_review_queue('all') v")).requests.find(item => item.id === id);
const unavailable = id => h.value("SELECT count(*)::int v FROM account_erasure_private.events WHERE request_id=$1 AND action='notice_unavailable'", [id]);
async function external() {
  await h.value("SELECT workspace_team_file_restore_account_ack($1,repeat('a',64)) v", [actor]);
  return h.account(actor, 'external_deleted');
}
async function run(w, id) {
  for (let n = 0; n < 12; n++) {
    const { status } = await w.account.runAccountErasure(id);
    if (status !== 'pending') return status;
  }
  assert.fail('Cleanup did not finish in the fixture');
}

// Exercise the SQL guard with a real lease and completed prerequisite phases.
async function prepare(request) {
  const { id } = request;
  const claim = await h.account(worker, 'claim', id);
  const { token } = claim;
  assert.equal((await h.account(worker, 'shots_status', id, { token })).state, 'done');
  for (const action of ['prepare', 'next', 'finish']) {
    const phase = await h.value("SELECT workspace_team_file_erasure($1,$2,$3,'{}') v", [id, token, action]);
    assert.equal(phase.state, action === 'finish' ? 'done' : 'ready');
  }
  assert.equal((await h.account(worker, 'cleanup', id, { token, rateDigests: [] })).ready, true);
  return claim;
}

test('worker reconciles a confirmed external deletion once without a recipient or a false notice', tx(async () => {
  const w = h.workers();
  await h.pg.exec("INSERT INTO newsletter_subscriptions VALUES('separate','actor@example.test')");
  const { id } = await external();
  assert.equal((await external()).id, id);
  assert.equal(await run(w, id), 'waiting');
  assert.equal((await external()).id, id);
  assert.equal(await run(w, id), 'idle');
  const record = await row(id);
  assert.ok(record.identity_deleted_at && record.active_removed_at);
  assert.equal(record.identity_ready_at, null);
  assert.equal(record.notification_email, null);
  assert.equal(record.active_notice_at, null);
  assert.equal(record.completed_at, null);
  assert.equal(await unavailable(id), 1);
  const item = await queue(id);
  assert.equal(item.notice_unavailable, true);
  assert.equal(item.state, 'waiting');
  assert.equal('notification_email' in item, false);
  assert.equal('lease' in item, false);
  assert.deepEqual(w.notices, []);
  assert.deepEqual(w.identities, []);
  assert.equal(await h.value("SELECT count(*)::int v FROM newsletter_subscriptions WHERE id='separate'"), 1);
}));

test('ordinary self-service still sends one active confirmation', tx(async () => {
  const w = h.workers();
  w.addIdentity(actor);
  const { id } = await h.request(actor);
  assert.equal(await run(w, id), 'waiting');
  assert.equal(await run(w, id), 'waiting');
  assert.equal(await run(w, id), 'idle');
  assert.deepEqual(w.identities, [actor]);
  assert.equal(w.notices.length, 1);
  assert.equal(w.notices[0][1].kind, 'active');
  assert.ok((await row(id)).active_notice_at);
  assert.equal((await queue(id)).notice_unavailable, false);
}));

for (const existing of [false, true]) {
  test(existing ? 'a contradictory provider record cannot be deleted' : 'a missing login alone cannot prove external deletion', tx(async () => {
    const w = h.workers();
    if (existing) w.addIdentity(actor);
    const { id } = existing ? await external() : await h.request(actor);
    assert.equal(await run(w, id), 'needs_review');
    assert.equal((await row(id)).reason, 'provider_review');
    assert.equal((await row(id)).active_removed_at, null);
    assert.equal(await unavailable(id), 0);
    assert.deepEqual(w.identities, []);
  }));
}

test('worker role, current token, typed confirmation and matching webhook owner are all required', tx(async () => {
  const { id, token, externalDeletedConfirmed } = await prepare(await external());
  assert.equal(externalDeletedConfirmed, true);
  const request = (who, payload) => h.account(who, 'identity_deleted', id, { token, externalMissing: true, ...payload });
  await denied(() => request('other_worker'));
  await denied(() => request(worker, { token: '00000000-0000-4000-8000-000000000001' }));
  for (const value of [undefined, false, 'true']) await denied(() => request(worker, { externalMissing: value }));
  await h.pg.query("UPDATE account_erasure_private.events SET actor_id='peer' WHERE request_id=$1 AND action='external_identity_deleted'", [id]);
  await denied(() => request(worker));
  assert.equal((await row(id)).active_removed_at, null);
  assert.equal(await unavailable(id), 0);
}));

test('timestamp or caller payload cannot replace proof of the webhook', tx(async () => {
  const r = await h.request(actor);
  await h.pg.query('UPDATE account_erasure_private.requests SET identity_deleted_at=clock_timestamp() WHERE id=$1', [r.id]);
  const { id, token, externalDeletedConfirmed } = await prepare(r);
  assert.equal(externalDeletedConfirmed, false);
  await denied(() => h.account(worker, 'identity_deleted', id, { token, externalMissing: true, externalDeletedConfirmed: true }));
  assert.equal(await unavailable(id), 0);
}));

test('outstanding files block external confirmation and roll back the unavailable event', tx(async () => {
  const { id, token } = await prepare(await external());
  await h.pg.query("INSERT INTO account_erasure_private.files(request_id,bucket,path) VALUES($1,'protected-media','actor/pending.webp')", [id]);
  await denied(() => h.account(worker, 'identity_deleted', id, { token, externalMissing: true }));
  assert.equal(await unavailable(id), 0);
  assert.equal((await row(id)).active_removed_at, null);
}));

test('silent completion requires a live policy and elapsed periods, including a change during the lease', tx(async () => {
  const w = h.workers();
  const { id } = await external();
  assert.equal(await run(w, id), 'waiting');
  const claim = () => h.account(worker, 'claim', id);
  assert.equal(await claim(), null);
  await h.pg.exec(`UPDATE account_erasure_private.policy SET enabled=true,evidence='SYNTHETIC reviewed fixture only',
    valid_until=clock_timestamp()+interval '1 day',backup_days=1,provider_days=2,receipt_days=30`);
  assert.equal(await claim(), null);
  await h.pg.query("UPDATE account_erasure_private.requests SET active_removed_at=clock_timestamp()-interval '3 days',due_at=clock_timestamp() WHERE id=$1", [id]);
  await h.pg.exec("UPDATE account_erasure_private.policy SET valid_until=clock_timestamp()-interval '1 minute'");
  assert.equal(await claim(), null);
  await h.pg.exec("UPDATE account_erasure_private.policy SET valid_until=clock_timestamp()+interval '1 day'");
  const { token } = await claim();
  const notice = () => h.account(worker, 'notice', id, { token, activeNoticeVersion: 2 });
  const ack = kind => h.account(worker, 'notice_sent', id, { token, kind, activeNoticeVersion: 2 });
  const final = await notice();
  assert.equal(final.kind, 'complete');
  assert.equal(final.ready, true);
  assert.equal(final.email, null);
  await denied(() => ack('active'));
  await h.pg.exec('UPDATE account_erasure_private.policy SET provider_days=4');
  assert.equal((await notice()).ready, false);
  await denied(() => ack('complete'));
  assert.equal((await row(id)).completed_at, null);
  await h.pg.exec('UPDATE account_erasure_private.policy SET provider_days=2');
  assert.equal((await ack('complete')).state, 'completed');
  const record = await row(id);
  assert.ok(record.completed_at && record.purge_after);
  assert.equal(record.active_notice_at, null);
  assert.deepEqual(w.notices, []);
}));

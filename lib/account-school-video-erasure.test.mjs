import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentFixture,bridgeSQL} from './test-support/account-shots-active-fixture.mjs';

let h;
const migration=new URL('../supabase/migrations/20261222100444_account_school_clip_erasure.sql',import.meta.url);
const own='actor',peer='peer',clip=(owner,letter='a')=>owner+'/'+letter.repeat(32)+'.mp4';
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
before(async()=>{
 h=await currentFixture();
 await h.pg.exec(`CREATE TABLE IF NOT EXISTS projects(id uuid PRIMARY KEY,title text,created_by text);
 CREATE TABLE IF NOT EXISTS organization_members(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid,user_id text);
 ALTER TABLE conversations ALTER COLUMN receiver_id DROP NOT NULL;
 INSERT INTO storage.buckets(id,name,public) VALUES('message-documents','message-documents',false) ON CONFLICT(id) DO NOTHING;`);
 for(const [table,fields] of [['projects',['created_by']],['organization_members',['user_id']],['message_attachments',['owner_user_id']]]){
  await h.pg.query("INSERT INTO account_erasure_private.guarded_tables VALUES('public',$1,$2) ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields",[table,fields]);
  await h.pg.exec(`DROP TRIGGER IF EXISTS account_erasure_activity ON ${table};CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON ${table} FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard(${fields.map(x=>"'"+x+"'").join(',')})`);
 }
 await h.pg.exec(bridgeSQL());
 await h.pg.exec(readFileSync(new URL('../supabase/migrations/20261207170529_account_personal_cleanup.sql',import.meta.url),'utf8'));
 await h.pg.exec(readFileSync(new URL('../supabase/migrations/20261207174500_account_unaccepted_team_invites.sql',import.meta.url),'utf8'));
 await h.pg.exec(readFileSync(migration,'utf8'));
 await h.pg.exec("INSERT INTO storage.buckets(id,name,public) VALUES('school-clips-v1','school-clips-v1',false)");
});
after(async()=>h?.close());
const store=path=>h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('school-clips-v1',$1)",[path]);
async function ready(){await h.approve();const w=h.workers();w.addIdentity(own);const r=await h.request(own);return {w,r};}
async function finish(w,r){try{for(let i=0;i<12;i++){const x=await w.account.runAccountErasure(r.id);if(x.status!=='pending')return x;}throw Error('Unbounded erasure worker');}catch(cause){throw Error(JSON.stringify(w.calls.slice(-14)),{cause});}}
async function denied(fn,code='PT409'){await h.pg.exec('SAVEPOINT denied');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denied');}}
async function preparedClaim(r){
 const c=await h.account('worker_fixture','claim',r.id);await h.account('worker_fixture','shots_status',r.id,{token:c.token});
 for(const action of ['prepare','next','finish'])await h.value('SELECT workspace_team_file_erasure($1,$2,$3,$4::jsonb) v',[r.id,c.token,action,JSON.stringify(action==='finish'?{}:{limit:20})]);
 return c;
}

test('actual worker removes own clips including interrupted uploads and preserves every peer path',tx(async()=>{
 await store(clip(own));await store(clip(own,'b'));await store(clip(peer));await store(clip(own+'Extra'));
 const {w,r}=await ready();assert.equal((await finish(w,r)).status,'waiting',JSON.stringify(w.calls));
 assert.equal(await h.value("SELECT count(*)::int v FROM storage.objects WHERE bucket_id='school-clips-v1' AND name LIKE 'actor/%'"),0);
 assert.deepEqual((await h.rows("SELECT name FROM storage.objects WHERE bucket_id='school-clips-v1' ORDER BY name")).map(x=>x.name),[clip(own+'Extra'),clip(peer)]);
 assert.ok(w.removed.some(x=>x.bucket==='school-clips-v1'));assert.deepEqual(w.identities,[own]);
}));

test('late clip inserts and moves into a pending owner are denied while peer uploads still work',tx(async()=>{
 await store(clip(peer));await ready();await denied(()=>store(clip(own)));
 await denied(()=>h.pg.query("UPDATE storage.objects SET name=$1 WHERE bucket_id='school-clips-v1' AND name=$2",[clip(own),clip(peer)]));
 await store(clip(peer,'b'));assert.equal(await h.value("SELECT count(*)::int v FROM storage.objects WHERE bucket_id='school-clips-v1'"),2);
}));

test('a clip still present in Storage cannot be acknowledged as removed',tx(async()=>{
 await store(clip(own));const {r}=await ready();const c=await preparedClaim(r);
 const manifest=await h.account('worker_fixture','prepare',r.id,{token:c.token});
 assert.ok(manifest.files.some(x=>x.bucket==='school-clips-v1'&&x.path===clip(own)));
 await denied(()=>h.account('worker_fixture','files_removed',r.id,{token:c.token,files:[{bucket:'school-clips-v1',path:clip(own)}]}));
 assert.equal(await h.value("SELECT count(*)::int v FROM account_erasure_private.files WHERE request_id=$1 AND removed_at IS NULL",[r.id]),1);
}));

test('foreign clip acknowledgements are rejected independently of a valid worker lease',tx(async()=>{
 await store(clip(own));await store(clip(peer));const {r}=await ready();const c=await preparedClaim(r);
 await h.account('worker_fixture','prepare',r.id,{token:c.token});
 await denied(()=>h.account('worker_fixture','files_removed',r.id,{token:c.token,files:[{bucket:'school-clips-v1',path:clip(peer)}]}),'PT400');
 assert.equal(await h.value("SELECT count(*)::int v FROM storage.objects WHERE name=$1",[clip(peer)]),1);
}));

test('Storage failure cannot delete the identity or acknowledge the clip and remains retryable',tx(async()=>{
 await store(clip(own));const {w,r}=await ready();w.fail.remove=true;await assert.rejects(()=>finish(w,r));
 assert.deepEqual(w.identities,[]);assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=$1',[clip(own)]),1);
 assert.equal(await h.value('SELECT count(*)::int v FROM account_erasure_private.files WHERE request_id=$1 AND removed_at IS NOT NULL',[r.id]),0);
 w.fail.remove=false;await h.pg.query('UPDATE account_erasure_private.requests SET due_at=clock_timestamp() WHERE id=$1',[r.id]);
 assert.equal((await finish(w,r)).status,'waiting');assert.deepEqual(w.identities,[own]);
}));

test('unrecognized own paths remain a review case instead of broad prefix deletion',tx(async()=>{
 await store(own+'/nested/'+clip('unexpected'));const {w,r}=await ready();assert.equal((await finish(w,r)).status,'needs_review');
 assert.deepEqual(w.identities,[]);assert.equal(await h.value("SELECT count(*)::int v FROM storage.objects WHERE bucket_id='school-clips-v1'"),1);
}));

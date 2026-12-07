import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentFixture,bridgeSQL} from './test-support/account-shots-active-fixture.mjs';
let h;const own='actor',peer='peer',requestId='40000000-0000-4000-8000-000000000001';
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
 await h.pg.exec(bridgeSQL());await h.pg.exec(readFileSync(new URL('../supabase/migrations/20261207170529_account_personal_cleanup.sql',import.meta.url),'utf8'));
 if (!process.env.CG_BEFORE_INVITE_FIX) await h.pg.exec(readFileSync(new URL('../supabase/migrations/20261207174500_account_unaccepted_team_invites.sql',import.meta.url),'utf8'));
});after(async()=>h?.close());
async function ready(){await h.approve();const w=h.workers();w.addIdentity(own);const r=await h.request(own);return{w,r};}
async function finish(w,r){const seen=[];for(let i=0;i<12;i++){const result=await w.account.runAccountErasure(r.id);seen.push(result.status);if(result.status!=='pending')return {result,seen};}throw Error('Unbounded worker: '+JSON.stringify(w.calls));}
async function denial(fn,code='PT409'){await h.pg.exec('SAVEPOINT denied');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denied');}}
async function seedMessages(){await h.pg.exec(`INSERT INTO conversations(id,sender_id,receiver_id) VALUES('10000000-0000-4000-8000-000000000005','actor','peer');INSERT INTO messages(id,conversation_id,sender_id,content) VALUES('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000005','actor','private text'),('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000005','peer','peer text');`);}
async function seedTeam(status='invited',joined=false){
 await h.pg.exec(`INSERT INTO workspace_teams(id,name,created_by) VALUES('60000000-0000-4000-8000-000000000001','Shared peer team','peer');
 INSERT INTO workspace_team_members(team_id,user_id,role,status,invited_by,joined_at) VALUES
 ('60000000-0000-4000-8000-000000000001','peer','admin','active','peer',clock_timestamp()),
 ('60000000-0000-4000-8000-000000000001','other','member','invited','peer',NULL);`);
 await h.pg.query("INSERT INTO workspace_team_members(team_id,user_id,role,status,invited_by,joined_at) VALUES('60000000-0000-4000-8000-000000000001','actor','member',$1,'peer',CASE WHEN $2 THEN clock_timestamp() ELSE NULL END)",[status,joined]);
}
test('unaccepted own team invitation does not block identity deletion; peer team and every peer membership remain unchanged',tx(async()=>{
 await seedTeam();const peers=await h.rows("SELECT * FROM workspace_team_members WHERE user_id<>'actor' ORDER BY user_id"),teams=await h.rows('SELECT * FROM workspace_teams');
 const {w,r}=await ready();assert.equal((await finish(w,r)).result.status,'waiting',JSON.stringify(w.calls));
 assert.equal(await h.value("SELECT count(*)::int v FROM workspace_team_members WHERE user_id='actor'"),0);
 assert.deepEqual(await h.rows("SELECT * FROM workspace_team_members ORDER BY user_id"),peers);assert.deepEqual(await h.rows('SELECT * FROM workspace_teams'),teams);assert.deepEqual(w.identities,[own]);
}));
for(const [status,joined] of [['active',true],['invited',true]])test(`membership ${status} with previous join is not silently removed`,tx(async()=>{
 await seedTeam(status,joined);const before=await h.rows('SELECT * FROM workspace_team_members ORDER BY user_id');
 const {w,r}=await ready();assert.equal((await finish(w,r)).result.status,'needs_review',JSON.stringify(w.calls));assert.deepEqual(w.identities,[]);assert.deepEqual(await h.rows('SELECT * FROM workspace_team_members ORDER BY user_id'),before);
}));
async function document(owner,id='70000000-0000-4000-8000-000000000001',message=null){const path=owner+'/'+id.replaceAll('-','')+'.pdf';await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('message-documents',$1)",[path]);await h.pg.query("INSERT INTO message_attachments(id,owner_user_id,destination_key,reference_url,storage_path,mime_type,filename,byte_size,content_sha256,message_id) VALUES($1,$2,'conversation:10000000-0000-4000-8000-000000000005',$3,$4,'application/pdf','SYNTHETIC.pdf',12,$5,$6)",[id,owner,'/api/message-attachments/'+id,path,'a'.repeat(64),message]);return path;}

test('actual merged worker deletes own friends/messages/membership and preserves peer messages and shared projects',tx(async()=>{
 await seedMessages();await h.pg.exec("INSERT INTO friendships(sender_id,receiver_id,status) VALUES('actor','peer','accepted'),('peer','other','accepted');INSERT INTO projects VALUES('30000000-0000-4000-8000-000000000001','Shared','actor');INSERT INTO organization_members(user_id) VALUES('actor'),('peer');");
 const {w,r}=await ready();const result=await finish(w,r);assert.equal(result.result.status,'waiting',JSON.stringify({result,calls:w.calls}));assert.deepEqual(w.identities,[own]);assert.equal(await h.value("SELECT count(*)::int v FROM friendships WHERE sender_id='actor' OR receiver_id='actor'"),0);assert.equal(await h.value("SELECT count(*)::int v FROM friendships WHERE sender_id='peer' AND receiver_id='other'"),1);assert.equal(await h.value("SELECT content v FROM messages WHERE id='20000000-0000-4000-8000-000000000006'"),'peer text');assert.equal(await h.value('SELECT created_by v FROM projects'),null);assert.equal(await h.value("SELECT count(*)::int v FROM organization_members WHERE user_id='peer'"),1);assert.deepEqual(w.notices,[]);
}));

test('actual worker removes own document bytes before metadata and identity; failed Storage remains resumable',tx(async()=>{
 await seedMessages();const path=await document(own),foreign=await document(peer,'70000000-0000-4000-8000-000000000002');const {w,r}=await ready();w.fail.remove=true;
 await assert.rejects(async()=>{for(let i=0;i<8;i++)await w.account.runAccountErasure(r.id);});assert.deepEqual(w.identities,[]);assert.equal(await h.value("SELECT count(*)::int v FROM message_attachments WHERE owner_user_id='actor'"),1);
 await h.pg.query("UPDATE account_erasure_private.requests SET due_at=clock_timestamp(),attempts=0 WHERE id=$1",[r.id]);w.fail.remove=false;assert.equal((await finish(w,r)).result.status,'waiting',JSON.stringify(w.calls));
 assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=$1',[path]),0);assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=$1',[foreign]),1);assert.equal(await h.value("SELECT count(*)::int v FROM message_attachments WHERE owner_user_id='actor'"),0);assert.deepEqual(w.identities,[own]);
}));

test('a foreign attachment on an own message survives while sender and private message text are removed',tx(async()=>{
 await seedMessages();const foreign=await document(peer,'70000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000005');const {w,r}=await ready();assert.equal((await finish(w,r)).result.status,'waiting',JSON.stringify(w.calls));assert.deepEqual(await h.rows("SELECT sender_id,content FROM messages WHERE id='20000000-0000-4000-8000-000000000005'"),[{sender_id:'deleted-account',content:''}]);assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=$1',[foreign]),1);
}));

test('late document writes and private helper calls cannot bypass a pending request or its lease',tx(async()=>{
 const {r}=await ready();await denial(()=>h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('message-documents',$1)",[own+'/'+'f'.repeat(32)+'.pdf']));await denial(()=>h.pg.query('SELECT account_erasure_private.personal_cleanup($1,$2)',[r.id,requestId]));
 for(const role of ['anon','authenticated','service_role']){await h.pg.exec('SET LOCAL ROLE '+role);await denial(()=>h.pg.query('SELECT account_erasure_private.personal_cleanup($1,$2)',[r.id,requestId]),'42501');await h.pg.exec('RESET ROLE');}
}));

test('same key in two buckets needs two independent removal proofs',tx(async()=>{
 const {r}=await ready();const c=await h.account('worker_fixture','claim',r.id);await h.account('worker_fixture','shots_status',r.id,{token:c.token});
 const path=own+'/'+'f'.repeat(32)+'.pdf';await h.pg.query("INSERT INTO account_erasure_private.files(request_id,bucket,path) VALUES($1,'protected-media',$2),($1,'message-documents',$2)",[r.id,path]);
 await h.account('worker_fixture','files_removed',r.id,{token:c.token,files:[{bucket:'message-documents',path}]});assert.equal(await h.value("SELECT removed_at IS NULL v FROM account_erasure_private.files WHERE request_id=$1 AND bucket='protected-media'",[r.id]),true);assert.equal(await h.value("SELECT removed_at IS NOT NULL v FROM account_erasure_private.files WHERE request_id=$1 AND bucket='message-documents'",[r.id]),true);
}));

async function imageAttachment(owner,letter,message){
 const path=owner+'/'+letter.repeat(32)+'.webp',url='/api/media/'+path;
 await h.pg.query("INSERT INTO media_assets(storage_path,reference_url,owner_user_id,mime_type,source_type,source_id) VALUES($1,$2,$3,'image/webp','message',$4)",[path,url,owner,message]);
 await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('protected-media',$1)",[path]);
 await h.pg.query("INSERT INTO message_attachments(id,owner_user_id,destination_key,reference_url,storage_path,mime_type,filename,byte_size,content_sha256,message_id) VALUES(gen_random_uuid(),$1,'conversation:10000000-0000-4000-8000-000000000005',$2,$3,'image/webp','SYNTHETIC.webp',12,$4,$5)",[owner,url,path,'a'.repeat(64),message]);return path;
}
test('own message images lose bytes and asset journals; peer images and their bindings survive',tx(async()=>{
 await seedMessages();const path=await imageAttachment(own,'a','20000000-0000-4000-8000-000000000005'),foreign=await imageAttachment(peer,'b','20000000-0000-4000-8000-000000000006');const {w,r}=await ready();assert.equal((await finish(w,r)).result.status,'waiting',JSON.stringify(w.calls));assert.equal(await h.value('SELECT count(*)::int v FROM media_assets WHERE storage_path=$1',[path]),0);assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=$1',[path]),0);assert.equal(await h.value('SELECT count(*)::int v FROM media_assets WHERE storage_path=$1',[foreign]),1);assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=$1',[foreign]),1);assert.deepEqual(w.identities,[own]);
}));
for(const mismatch of ['source','reference','mime','sender'])test('message media with mismatched '+mismatch+' stops before bytes or identity deletion',tx(async()=>{
 await seedMessages();const path=await imageAttachment(own,'a','20000000-0000-4000-8000-000000000005');
 if(mismatch==='source')await h.pg.query("UPDATE media_assets SET source_id='20000000-0000-4000-8000-000000000006' WHERE storage_path=$1",[path]);
 if(mismatch==='reference')await h.pg.query("UPDATE media_assets SET reference_url='/api/media/actor/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.webp' WHERE storage_path=$1",[path]);
 if(mismatch==='mime')await h.pg.query("UPDATE media_assets SET mime_type='image/png' WHERE storage_path=$1",[path]);
 if(mismatch==='sender')await h.pg.exec("UPDATE messages SET sender_id='peer' WHERE id='20000000-0000-4000-8000-000000000005'");
 const {w,r}=await ready();assert.equal((await finish(w,r)).result.status,'needs_review',JSON.stringify(w.calls));assert.deepEqual(w.removed,[]);assert.deepEqual(w.identities,[]);assert.equal(await h.value('SELECT count(*)::int v FROM storage.objects WHERE name=$1',[path]),1);
}));

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const sql=n=>readFileSync(new URL('../supabase/'+n,import.meta.url),'utf8');
async function setup(){
 const db=new PGlite();
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
 for(const file of ['migrations/projects.sql','ghost-profiles-migration.sql','migrations/project_drafts.sql','migrations/20261113190610_atomic_project_publication.sql']) {
  if(file.endsWith('atomic_project_publication.sql')) await db.exec('ALTER TABLE projects ADD COLUMN place_country_code text, ADD COLUMN place_region_id text, ADD COLUMN place_city_id text, ADD COLUMN place_city_name text, ADD COLUMN place_region_name text, ADD COLUMN place_status text, ADD COLUMN place_original text;');
  await db.exec(sql(file));
 }
 await db.exec(`CREATE TABLE profiles(user_id text PRIMARY KEY,display_name text);
 CREATE TABLE project_festivals(id uuid DEFAULT gen_random_uuid(),project_id uuid REFERENCES projects(id),title text);
 CREATE TABLE admin_audit_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text);
 INSERT INTO profiles VALUES ('martin','Martin Maier'),('tobi','Tobi K'),('same-name','Martin Maier'),('different','Martina Maier');`);
 await db.exec(sql('migrations/20261129215007_private_project_credits.sql'));
 await db.exec(sql('migrations/20261129215009_admin_project_management.sql'));
 await db.exec('CREATE TABLE notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id text,type text,title text,body text,href text,localization jsonb)');
 await db.exec(sql('migrations/20261129223551_project_review_queue.sql'));
 await db.exec(sql('migrations/20261129230116_project_series_entries.sql'));
 return db;
}
const migration=sql('migrations/20261130101214_project_creation_duplicates.sql');
const make=async(db,title='Die Chefin',year=2026,type='Serie',extra={})=>(await db.query('INSERT INTO projects(title,year,type,created_by,series_parent_id,episode_title,season_number) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',[title,year,type,'author',extra.parent??null,extra.episode??null,extra.season??null])).rows[0];
const matches=async(db,candidate)=>(await db.query('SELECT * FROM find_project_duplicates($1)',[candidate])).rows;
const duplicate=e=>e.code==='PT409'&&e.message==='project_duplicate';
test('migration keeps legacy same-name projects, media and credits unchanged; lookup normalizes case, spacing and width',async()=>{
 const db=await setup();try{
  for(const year of [2021,2023,2026])await make(db,'Die Chefin',year);
  const existing=(await db.query('SELECT id FROM projects LIMIT 1')).rows[0].id;
  await db.query("UPDATE projects SET poster_url='https://fixture.invalid/owned.jpg',images=ARRAY['https://fixture.invalid/owned.jpg'],metadata='{\"media_rights\":{\"confirmed_by\":\"author\",\"source\":\"private proof\"}}' WHERE id=$1",[existing]);
  await db.query("INSERT INTO project_credits(project_id,user_id,role) VALUES ($1,'martin','Gaffer')",[existing]);
  const before=(await db.query('SELECT to_jsonb(p) row FROM projects p ORDER BY id')).rows;
  const credits=(await db.query('SELECT * FROM project_credits ORDER BY id')).rows;
  await db.exec(migration);
  const after=(await db.query("SELECT to_jsonb(p)-'creation_identity_key' row FROM projects p ORDER BY id")).rows;
  assert.deepEqual(after,before);assert.deepEqual((await db.query('SELECT * FROM project_credits ORDER BY id')).rows,credits);assert.equal((await matches(db,{title:'  DIE   CHEFIN ',type:'Serie',year:2020})).length,3);
  assert.equal((await matches(db,{title:'Ｄｉｅ　Ｃｈｅｆｉｎ',type:'tv / episodic',year:2027})).length,3);
  await assert.rejects(make(db,'Die Chefin',2027),duplicate);
  assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,3);
 }finally{await db.close();}
});
test('new roots cannot be recreated with another year or forged guard key; unrelated film years remain distinct',async()=>{
 const db=await setup();try{
  await db.exec(migration);const root=await make(db);
  assert.ok(root.creation_identity_key);await assert.rejects(make(db,'DIE CHEFIN',2030,'TV / Serie'),duplicate);
  await assert.rejects(db.query("INSERT INTO projects(title,type,year,creation_identity_key) VALUES ('Die Chefin','Serie',1990,'forged')"),duplicate);
  await make(db,'A Film',2024,'Spielfilm');await assert.rejects(make(db,'A Film',2024,'Spielfilm'),duplicate);await make(db,'A Film',2025,'Spielfilm');
  const attempts=await Promise.allSettled([make(db,'Concurrent series'),make(db,'Concurrent series')]);assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
 }finally{await db.close();}
});
test('named productions in the same year, optional seasons and year gaps work without duplicate entries',async()=>{
 const db=await setup();try{
  await db.exec(migration);const root=await make(db,'Die Chefin',2021);
  for(const episode of ['Brücke','Zeugin','Brief','Nacht'])await make(db,'Die Chefin',2026,'Serie',{parent:root.id,episode});
  await assert.rejects(make(db,'Die Chefin',2026,'Serie',{parent:root.id,episode:'  BRÜCKE '}),duplicate);
  await assert.rejects(make(db,'Die Chefin',2021,'Serie',{parent:root.id}),duplicate);
  assert.equal((await matches(db,{title:'Die Chefin',type:'Serie',year:2021,series_parent_id:root.id}))[0].id,root.id);
  await make(db,'Die Chefin',2023,'Serie',{parent:root.id});await make(db,'Die Chefin',2027,'Serie',{parent:root.id,episode:'Brücke'});
  assert.equal((await db.query('SELECT count(*)::int n FROM projects WHERE series_parent_id=$1',[root.id])).rows[0].n,6);
 }finally{await db.close();}
});
test('admin correction and parent deletion retain original productions and credits without reserving old titles',async()=>{
 const db=await setup();try{
  await db.exec(migration);const root=await make(db,'Original',2021);
  const a=await make(db,'Original',2026,'Serie',{parent:root.id,episode:'First'}),b=await make(db,'Original',2026,'Serie',{parent:root.id,episode:'Second'});
  await db.query("INSERT INTO project_credits(project_id,user_id,role) VALUES ($1,'martin','Gaffer')",[a.id]);
  await db.query("UPDATE projects SET title='Corrected' WHERE id=$1",[root.id]);await make(db,'Original',2020);
  await db.query('DELETE FROM projects WHERE id=$1',[root.id]);
  const rows=(await db.query('SELECT id,series_parent_id,episode_title,creation_identity_key FROM projects WHERE id=ANY($1::uuid[])',[ [a.id,b.id] ])).rows;
  assert.equal(rows.length,2);assert.ok(rows.every(r=>r.series_parent_id===null&&r.creation_identity_key===null));
  assert.equal((await db.query('SELECT count(*)::int n FROM project_credits WHERE project_id=$1',[a.id])).rows[0].n,1);
 }finally{await db.close();}
});
test('duplicate admin publication rolls back the project, original participation, notification and submission status',async()=>{
 const db=await setup();try{
  await db.exec(migration);await make(db);
  const input={title:'Die Chefin',type:'Serie',year:2030,myRole:'Gaffer'};
  let d=(await db.query("INSERT INTO project_drafts(user_id,draft_data) VALUES ('martin',$1) RETURNING *",[input])).rows[0];
  d=(await db.query('SELECT * FROM submit_project_draft($1,$2,$3,NULL)',['martin',d.id,d.updated_at])).rows[0];
  const a=(await db.query("INSERT INTO admin_audit_log(actor_user_id,entity_type,entity_id,action,reason,outcome) VALUES ('admin','project_draft',$1,'projects.approve','Checked production','started') RETURNING id",[d.id])).rows[0].id;
  const notifications=(await db.query('SELECT count(*)::int n FROM notifications')).rows[0].n;
  await assert.rejects(db.query('SELECT publish_project_draft($1,$2,$3,$4,$5,$6)',['admin',d.id,d.updated_at,input,{},a]),duplicate);
  assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,1);
  assert.equal((await db.query('SELECT count(*)::int n FROM project_credits')).rows[0].n,0);
  assert.equal((await db.query('SELECT count(*)::int n FROM notifications')).rows[0].n,notifications);
  assert.equal((await db.query('SELECT review_status FROM project_drafts WHERE id=$1',[d.id])).rows[0].review_status,'pending');
 }finally{await db.close();}
});
test('new helpers expose no execution or write capability to public roles',async()=>{
 const db=await setup();try{
  await db.exec(migration);
  for(const role of ['anon','authenticated']){
   await db.exec('SET ROLE '+role);await assert.rejects(matches(db,{title:'Title'}),e=>e.code==='42501');
   await assert.rejects(make(db),e=>e.code==='42501');await db.exec('RESET ROLE');
  }
  const grants=(await db.query("SELECT has_function_privilege('service_role','find_project_duplicates(jsonb)','execute') allowed")).rows[0];assert.equal(grants.allowed,true);
 }finally{await db.close();}
});

test('a new named production passes the real review/publication transaction, retains private crew and leaves the series title unchanged',async()=>{
 const db=await setup();try{
  await db.exec(migration);const root=await make(db,'Die Chefin',2021);
  const input={title:'Die Chefin',type:'Serie',year:2026,series_parent_id:root.id,episode_title:'Die neue Spur',myRole:'Gaffer',crew_entries:[{name:'Private fixture person',role:'Runner'}]};
  let d=(await db.query("INSERT INTO project_drafts(user_id,draft_data) VALUES ('martin',$1) RETURNING *",[input])).rows[0];
  d=(await db.query('SELECT * FROM submit_project_draft($1,$2,$3,NULL)',['martin',d.id,d.updated_at])).rows[0];
  const audit=(await db.query("INSERT INTO admin_audit_log(actor_user_id,entity_type,entity_id,action,reason,outcome) VALUES ('admin','project_draft',$1,'projects.approve','Checked exact production','started') RETURNING id",[d.id])).rows[0].id;
  const result=await db.query('SELECT publish_project_draft($1,$2,$3,$4,$5,$6) id',['admin',d.id,d.updated_at,{...input,series_parent_revision:root.updated_at},{},audit]);
  const id=result.rows[0].id,row=(await db.query('SELECT * FROM projects WHERE id=$1',[id])).rows[0];
  assert.equal(row.series_parent_id,root.id);assert.equal(row.episode_title,'Die neue Spur');assert.equal(row.created_by,'martin');assert.ok(row.creation_identity_key);
  assert.equal((await db.query('SELECT title FROM projects WHERE id=$1',[root.id])).rows[0].title,'Die Chefin');
  const credits=(await db.query('SELECT * FROM project_credits WHERE project_id=$1',[id])).rows;
  assert.equal(credits.length,2);assert.ok(credits.some(c=>c.user_id==='martin'&&c.role==='Gaffer'));assert.ok(credits.some(c=>c.unclaimed_profile_id&&c.user_id===null));
  assert.equal((await db.query('SELECT review_status FROM project_drafts WHERE id=$1',[d.id])).rows[0].review_status,'approved');
  await assert.rejects(make(db,'Die Chefin',2026,'Serie',{parent:root.id,episode:'Die neue Spur'}),duplicate);
 }finally{await db.close();}
});

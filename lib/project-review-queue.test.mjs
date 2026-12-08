import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const sql=n=>readFileSync(new URL('../supabase/'+n,import.meta.url),'utf8');
const revision='2026-11-29T12:00:00.000Z';
const fields={title:'Film',type:'Kurzfilm',images:[]};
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
 return db;
}

const draft=async(db)=> (await db.query('INSERT INTO project_drafts(user_id,draft_data,updated_at) VALUES ($1,$2,$3) RETURNING *',['tobi',{title:'Film',type:'Kurzfilm',myRole:'Gaffer',crew_entries:[{name:'Martin',role:'Camera'}]},revision])).rows[0];
const rev=d=>d.updated_at.toISOString();
const submit=async(db,d,actor='tobi')=>(await db.query('SELECT * FROM submit_project_draft($1,$2,$3,$4)',[actor,d.id,rev(d),{version:1,confirmed_by:'tobi',confirmed_at:revision,basis:'own',holder:'Tobi',urls:[]}])).rows[0];
const audit=async(db,d,action,actor='admin')=>(await db.query("INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES ($1,$2,'project_draft',$3,'Checked title','started') RETURNING id",[actor,action,d.id])).rows[0].id;
const publish=(db,d,receipt=null,actor='admin')=>db.query('SELECT publish_project_draft($1,$2,$3,$4,$5,$6) AS id',[actor,d.id,rev(d),fields,{},receipt]);
const review=(db,d,action,receipt,patch={title:'Full title',type:'Kurzfilm'})=>db.query('SELECT * FROM review_project_draft($1,$2,$3,$4,$5,$6,$7)',['admin',d.id,rev(d),action,patch,'Please complete the title',receipt]).then(r=>r.rows[0]);

test('submitting remains private; no old member publication bypass; admin approval preserves owner and private named credits',async()=>{
 const db=await setup();try{
 const d=await draft(db);await assert.rejects(db.query('SELECT publish_project_draft($1,$2,$3,$4,$5)',['tobi',d.id,rev(d),fields,{}]),e=>e.code==='PT403');await assert.rejects(publish(db,d,null,'tobi'),e=>e.code==='PT403');
 await assert.rejects(submit(db,d,'other'),e=>e.code==='PT404');
 const pending=await submit(db,d);assert.equal(pending.review_status,'pending');
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,0);
 await assert.rejects(publish(db,pending,null,'tobi'),e=>e.code==='PT403');
 const a=await audit(db,pending,'projects.approve');
 const id=(await publish(db,pending,a)).rows[0].id;
 const project=(await db.query('SELECT * FROM projects WHERE id=$1',[id])).rows[0];
 assert.equal(project.created_by,'tobi');assert.equal(project.metadata.media_rights.confirmed_by,'tobi');
 assert.deepEqual((await db.query('SELECT user_id,role FROM project_credits ORDER BY role')).rows,[{user_id:null,role:'Camera'},{user_id:'tobi',role:'Gaffer'}]);
 assert.equal((await db.query('SELECT review_status FROM project_drafts WHERE id=$1',[d.id])).rows[0].review_status,'approved');
 await assert.rejects(publish(db,pending,a),e=>e.code==='PT403');
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,1);
 }finally{await db.close();}
});

test('edit and correction cycle is revision-bound, preserves participation and rights, and requires resubmission',async()=>{
 const db=await setup();try{
 const pending=await submit(db,await draft(db));
 const edit=await audit(db,pending,'projects.review.edit');
 const edited=await review(db,pending,'edit',edit,{title:'Full film title',type:'Kurzfilm',myRole:'Forged',crew_entries:[],mediaRights:{}});
 assert.equal(edited.draft_data.title,'Full film title');assert.equal(edited.draft_data.myRole,'Gaffer');assert.equal(edited.draft_data.crew_entries.length,1);
 const approval=await audit(db,edited,'projects.approve');await assert.rejects(publish(db,pending,approval),e=>e.code==='PT409');
 const a=await audit(db,edited,'projects.review.changes_requested');
 const returned=await review(db,edited,'changes_requested',a);assert.equal(returned.review_status,'changes_requested');
 await assert.rejects(publish(db,returned,approval),e=>e.code==='PT409');
 const resubmitted=await submit(db,returned);assert.equal(resubmitted.review_feedback,null);
 assert.equal((await db.query('SELECT count(*)::int n FROM notifications')).rows[0].n,1);
 assert.equal((await db.query('SELECT user_id,href FROM notifications')).rows[0].user_id,'tobi');
 const a2=await audit(db,resubmitted,'projects.approve');assert.ok((await publish(db,resubmitted,a2)).rows[0].id);
 }finally{await db.close();}
});

test('deletion closes pending entries and published-draft retry without enabling resurrection',async()=>{
 const db=await setup();try{
 const pending=await submit(db,await draft(db));
 const a=await audit(db,pending,'projects.review.delete');const removed=await review(db,pending,'delete',a);assert.equal(removed.review_status,'deleted');
 await assert.rejects(submit(db,removed),e=>e.code==='PT409');
 const p=await submit(db,await draft(db));const a2=await audit(db,p,'projects.approve');const id=(await publish(db,p,a2)).rows[0].id;
 const project=(await db.query('SELECT updated_at FROM projects WHERE id=$1',[id])).rows[0];
 const deletion=(await db.query("INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,outcome,reason) VALUES ('admin','projects.delete','project',$1,'started','Incorrect production') RETURNING id",[id])).rows[0].id;
 await db.query('SELECT admin_delete_project($1,$2,$3,$4)',['admin',id,project.updated_at,deletion]);
 const after=(await db.query('SELECT * FROM project_drafts WHERE id=$1',[p.id])).rows[0];assert.equal(after.review_status,'deleted');assert.equal(after.published_project_id,null);assert.equal(after.review_feedback,'Incorrect production');
 await assert.rejects(submit(db,after),e=>e.code==='PT409');
 }finally{await db.close();}
});

test('forged, wrong-action and reused audit receipts cannot approve; browser roles cannot mutate review',async()=>{
 const db=await setup();try{
 const d=await submit(db,await draft(db));const a=await audit(db,d,'projects.review.edit');
 await assert.rejects(publish(db,d,a),e=>e.code==='PT403');
 const b=await audit(db,d,'projects.approve','other-admin');await assert.rejects(publish(db,d,b),e=>e.code==='PT403');
 for(const role of ['anon','authenticated']){await db.exec(`SET ROLE ${role}`);await assert.rejects(submit(db,d),e=>e.code==='42501');await assert.rejects(publish(db,d,b),e=>e.code==='42501');await db.exec('RESET ROLE');}
 }finally{await db.close();}
});

test('a failed approval leaves no partial public project, credits or success receipt',async()=>{
 const db=await setup();try{
 const d=await submit(db,await draft(db));const a=await audit(db,d,'projects.approve');
 await db.exec("ALTER TABLE project_credits ADD CONSTRAINT deliberate_failure CHECK(role <> 'Gaffer')");
 await assert.rejects(publish(db,d,a),e=>e.code==='23514');
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,0);
 assert.equal((await db.query('SELECT review_status FROM project_drafts WHERE id=$1',[d.id])).rows[0].review_status,'pending');
 assert.equal((await db.query('SELECT outcome FROM admin_audit_log WHERE id=$1',[a])).rows[0].outcome,'started');
 }finally{await db.close();}
});

test('notification failure rolls back the decision so an author never misses a correction request',async()=>{
 const db=await setup();try{const d=await submit(db,await draft(db));const a=await audit(db,d,'projects.review.changes_requested');
 await db.exec("ALTER TABLE notifications ADD CONSTRAINT reject_notice CHECK(type <> 'project_review')");
 await assert.rejects(review(db,d,'changes_requested',a),e=>e.code==='23514');
 assert.equal((await db.query('SELECT review_status FROM project_drafts WHERE id=$1',[d.id])).rows[0].review_status,'pending');
 assert.equal((await db.query('SELECT outcome FROM admin_audit_log WHERE id=$1',[a])).rows[0].outcome,'started');
 }finally{await db.close();}
});
test('school, semester and graduation projects use the same private submission and admin publication with personal credits',async()=>{
 const db=await setup();try{
 for(const type of ['Schulprojekt','Semesterfilm','Abschlussfilm']){
  const d=await draft(db);
  await db.query("UPDATE project_drafts SET draft_data=draft_data || $1 WHERE id=$2",[{title:'Student '+type,type},d.id]);
  const current=(await db.query('SELECT * FROM project_drafts WHERE id=$1',[d.id])).rows[0];
  const pending=await submit(db,current);assert.equal(pending.review_status,'pending');
  assert.equal((await db.query('SELECT count(*)::int n FROM projects WHERE title=$1',['Student '+type])).rows[0].n,0);
  const receipt=await audit(db,pending,'projects.approve');
  const id=(await db.query('SELECT publish_project_draft($1,$2,$3,$4,$5,$6) AS id',['admin',pending.id,rev(pending),{...fields,title:'Student '+type,type},{},receipt])).rows[0].id;
  assert.equal((await db.query('SELECT type FROM projects WHERE id=$1',[id])).rows[0].type,type);
  assert.deepEqual((await db.query('SELECT user_id,role FROM project_credits WHERE project_id=$1 ORDER BY role',[id])).rows,[{user_id:null,role:'Camera'},{user_id:'tobi',role:'Gaffer'}]);
 }
 }finally{await db.close();}
});

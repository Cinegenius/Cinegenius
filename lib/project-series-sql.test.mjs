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
 await db.exec(sql('migrations/20261129230116_project_series_entries.sql'));
 return db;
}


const make=async(db,title='Die Chefin',year=2026,type='Serie')=>(await db.query('INSERT INTO projects(title,year,type,created_by) VALUES ($1,$2,$3,$4) RETURNING *',[title,year,type,'author'])).rows[0];
const audit=async(db,project,action='projects.series',actor='admin')=>(await db.query("INSERT INTO admin_audit_log(actor_user_id,entity_type,entity_id,action,reason,outcome) VALUES ($1,'project',$2,$3,'Verified exact production','started') RETURNING id",[actor,project.id,action])).rows[0].id;
const fresh=async(db,id)=>(await db.query('SELECT * FROM projects WHERE id=$1',[id])).rows[0];
const move=async(db,entry,parent,{season=null,episode=null,receipt=null,actor='admin'}={})=>db.query('SELECT admin_group_project_series($1,$2,$3,$4,$5,$6,$7,$8)',[actor,entry.id,entry.updated_at,parent?.id??null,parent?.updated_at??null,season,episode,receipt??await audit(db,entry)]);

test('four named films in the same year stay separate productions under one series, without season numbers',async()=>{
 const db=await setup();try{
 let root=await make(db);let ids=[];
 for(const name of ['The Bridge','Night Shift','The Witness','The Letter']){const child=await make(db);await move(db,child,root,{episode:name});root=await fresh(db,root.id);ids.push(child.id);}
 const rows=(await db.query('SELECT * FROM projects WHERE series_parent_id=$1',[root.id])).rows;
 assert.equal(rows.length,4);assert.equal(new Set(rows.map(r=>r.episode_title)).size,4);assert.ok(rows.every(r=>r.year===2026&&r.season_number===null));
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,5);
 }finally{await db.close();}
});
test('group and ungroup preserve original credit IDs, private people, media ownership and old project IDs',async()=>{
 const db=await setup();try{
 const root=await make(db),child=await make(db,'Episode',2023);
 await db.query("UPDATE projects SET metadata=$1,poster_url='https://fixture.invalid/poster' WHERE id=$2",[{media_rights:{version:1,confirmed_by:'author',urls:['https://fixture.invalid/poster']}},child.id]);
 await db.query("INSERT INTO project_credits(project_id,user_id,role) VALUES ($1,'martin','Gaffer')",[child.id]);
 const ghost=(await db.query("INSERT INTO unclaimed_profiles(name,slug,created_by) VALUES ('PRIVATE NAME','private-person','author') RETURNING id")).rows[0].id;
 await db.query("INSERT INTO project_credits(project_id,unclaimed_profile_id,role) VALUES ($1,$2,'Camera')",[child.id,ghost]);
 const before=(await db.query('SELECT * FROM project_credits WHERE project_id=$1 ORDER BY id',[child.id])).rows;
 const original=await fresh(db,child.id);await move(db,original,root,{episode:'Episode'});await move(db,await fresh(db,child.id),null,{episode:'Episode'});
 const after=await fresh(db,child.id);assert.equal(after.series_parent_id,null);assert.equal(after.created_by,original.created_by);assert.deepEqual(after.metadata,original.metadata);assert.equal(after.poster_url,original.poster_url);
 assert.deepEqual((await db.query('SELECT * FROM project_credits WHERE project_id=$1 ORDER BY id',[child.id])).rows,before);
 }finally{await db.close();}
});
test('forged actor, missing/wrong/reused audit and stale source/parent revisions cannot regroup',async()=>{
 const db=await setup();try{
 const root=await make(db),child=await make(db);
 const wrong=await audit(db,child,'projects.delete');await assert.rejects(move(db,child,root,{receipt:wrong}),e=>e.code==='PT403');
 const a=await audit(db,child);await assert.rejects(move(db,child,root,{receipt:a,actor:'other'}),e=>e.code==='PT403');
 await assert.rejects(move(db,{...child,updated_at:revision},root),e=>e.code==='PT409');
 await assert.rejects(move(db,child,{...root,updated_at:revision}),e=>e.code==='PT409');
 await move(db,child,root,{receipt:a});await assert.rejects(move(db,await fresh(db,child.id),null,{receipt:a}),e=>e.code==='PT403');
 for(const role of ['anon','authenticated']) {await db.exec('SET ROLE '+role);await assert.rejects(db.query('UPDATE projects SET series_parent_id=NULL WHERE id=$1',[child.id]),e=>e.code==='42501');await assert.rejects(move(db,child,root,{receipt:a}),e=>e.code==='42501');await db.exec('RESET ROLE');}
 }finally{await db.close();}
});
test('self references, chains, cycles, non-series parents and downgrading a grouped series are rejected atomically',async()=>{
 const db=await setup();try{
 const root=await make(db),child=await make(db),film=await make(db,'Same title',2026,'Spielfilm');
 await assert.rejects(move(db,child,child),e=>e.code==='PT400');await assert.rejects(move(db,child,film),e=>e.code==='PT409');
 await move(db,child,root);const r=await fresh(db,root.id),c=await fresh(db,child.id);
 await assert.rejects(move(db,r,c),e=>e.code==='PT409');
 await assert.rejects(db.query("UPDATE projects SET type='Spielfilm' WHERE id=$1",[root.id]),e=>e.code==='PT400');
 const third=await make(db);await assert.rejects(move(db,third,c),e=>e.code==='PT409');
 assert.equal((await fresh(db,root.id)).series_parent_id,null);
 }finally{await db.close();}
});
test('admin deletion of a series parent detaches and retains its productions and credits',async()=>{
 const db=await setup();try{
 let root=await make(db);const child=await make(db);await move(db,child,root,{episode:'Surviving title'});
 await db.query("INSERT INTO project_credits(project_id,user_id,role) VALUES ($1,'martin','Gaffer')",[child.id]);root=await fresh(db,root.id);
 const a=await audit(db,root,'projects.delete');await db.query('SELECT admin_delete_project($1,$2,$3,$4)',['admin',root.id,root.updated_at,a]);
 const survivor=await fresh(db,child.id);assert.equal(survivor.series_parent_id,null);assert.equal(survivor.episode_title,'Surviving title');
 assert.equal((await db.query('SELECT count(*)::int n FROM project_credits WHERE project_id=$1',[child.id])).rows[0].n,1);
 }finally{await db.close();}
});
test('new named parts are private until approval and publish with the reviewed parent and original own credit',async()=>{
 const db=await setup();try{
 const root=await make(db);const data={title:'Die Chefin',type:'Serie',year:2026,series_parent_id:root.id,episode_title:'The Witness',myRole:'Gaffer'};
 let d=(await db.query('INSERT INTO project_drafts(user_id,draft_data) VALUES ($1,$2) RETURNING *',['martin',data])).rows[0];
 d=(await db.query('SELECT * FROM submit_project_draft($1,$2,$3,NULL)',['martin',d.id,d.updated_at])).rows[0];
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,1);
 const a=(await db.query("INSERT INTO admin_audit_log(actor_user_id,entity_type,entity_id,action,reason,outcome) VALUES ('admin','project_draft',$1,'projects.approve','Reviewed named part','started') RETURNING id",[d.id])).rows[0].id;
 const id=(await db.query('SELECT publish_project_draft($1,$2,$3,$4,$5,$6) id',['admin',d.id,d.updated_at,{title:'Die Chefin',type:'Serie',year:2026,series_parent_revision:root.updated_at,series_parent_id:null,episode_title:'FORGED'},{},a])).rows[0].id;
 const result=await fresh(db,id);assert.equal(result.series_parent_id,root.id);assert.equal(result.episode_title,'The Witness');assert.equal(result.season_number,null);
 assert.equal((await db.query('SELECT user_id FROM project_credits WHERE project_id=$1',[id])).rows[0].user_id,'martin');
 }finally{await db.close();}
});

test('changed parent approval rolls back completely, leaving the submission and its private people pending',async()=>{
 const db=await setup();try{
 const root=await make(db);let d=(await db.query('INSERT INTO project_drafts(user_id,draft_data) VALUES ($1,$2) RETURNING *',['martin',{title:'Series',type:'Serie',series_parent_id:root.id,episode_title:'Private draft title',myRole:'Gaffer',crew_entries:[{name:'Not public',role:'Camera'}]}])).rows[0];
 d=(await db.query('SELECT * FROM submit_project_draft($1,$2,$3,NULL)',['martin',d.id,d.updated_at])).rows[0];
 const a=(await db.query("INSERT INTO admin_audit_log(actor_user_id,entity_type,entity_id,action,reason,outcome) VALUES ('admin','project_draft',$1,'projects.approve','Review complete','started') RETURNING id",[d.id])).rows[0].id;
 await assert.rejects(db.query('SELECT publish_project_draft($1,$2,$3,$4,$5,$6)',['admin',d.id,d.updated_at,{title:'Series',type:'Serie',series_parent_revision:revision},{},a]),e=>e.code==='PT409');
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,1);assert.equal((await db.query('SELECT count(*)::int n FROM project_credits')).rows[0].n,0);
 assert.equal((await db.query('SELECT review_status FROM project_drafts WHERE id=$1',[d.id])).rows[0].review_status,'pending');
 assert.equal((await db.query('SELECT outcome FROM admin_audit_log WHERE id=$1',[a])).rows[0].outcome,'started');
 }finally{await db.close();}
});

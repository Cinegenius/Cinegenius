import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {publicProjectMedia} from './project-media-rights.ts';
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
 return db;
}
async function credit(db,{name=' Martin   Maier ',role='Gaffer',creator='tobi'}={}){
 const p=(await db.query('INSERT INTO projects(title,type,created_by,updated_at) VALUES ($1,$2,$3,$4) RETURNING id',[fields.title,fields.type,creator,revision])).rows[0].id;
 const u=(await db.query('INSERT INTO unclaimed_profiles(name,slug,created_by) VALUES ($1,gen_random_uuid()::text,$2) RETURNING id',[name,creator])).rows[0].id;
 const c=(await db.query('INSERT INTO project_credits(project_id,unclaimed_profile_id,role) VALUES ($1,$2,$3) RETURNING id',[p,u,role])).rows[0].id;
 return {p,u,c};
}
const suggest=(db,actor='martin')=>db.query('SELECT * FROM project_credit_suggestions($1)',[actor]).then(r=>r.rows);
const respond=(db,x,{actor='martin',response='accepted',name='Martin Maier',role='Gaffer',version=revision}={})=>db.query('SELECT respond_project_credit($1,$2,$3,$4,$5,$6,$7)',[actor,x.c,response,name,role,x.p,version]);
async function audit(db,p,action='projects.update',actor='admin'){
 return (await db.query("INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES ($1,$2,'project',$3,'Reviewed correction','started') RETURNING id",[actor,action,p])).rows[0].id;
}
async function draft(db,actor='tobi',p=null,extra={}){
 return (await db.query('INSERT INTO project_drafts(user_id,source_project_id,draft_data,updated_at) VALUES ($1,$2,$3,$4) RETURNING id',[actor,p,{...fields,updated_at:revision,...extra},revision])).rows[0].id;
}
const publish=(db,id,actor='tobi',receipt=null,f=fields,metadata={})=>db.query('SELECT publish_project_draft($1,$2,$3,$4,$5,$6) id',[actor,id,revision,f,metadata,receipt]).then(r=>r.rows[0].id);

test('a name only suggests privately; yes adopts one credit, without changing the project or other credits',async()=>{
 const db=await setup();try {
 const a=await credit(db),b=await credit(db);assert.equal((await suggest(db)).length,2);
 assert.equal((await suggest(db,'different')).length,0);assert.equal((await suggest(db,'missing')).length,0);
 const before=(await db.query('SELECT * FROM projects ORDER BY id')).rows;
 assert.equal((await db.query('SELECT user_id FROM project_credits WHERE id=$1',[a.c])).rows[0].user_id,null);
 await respond(db,a);await respond(db,a);
 assert.equal((await suggest(db)).length,1);
 assert.deepEqual((await db.query('SELECT * FROM projects ORDER BY id')).rows,before);
 assert.deepEqual((await db.query('SELECT user_id,unclaimed_profile_id FROM project_credits WHERE id=$1',[a.c])).rows[0],{user_id:'martin',unclaimed_profile_id:null});
 assert.equal((await db.query('SELECT user_id FROM project_credits WHERE id=$1',[b.c])).rows[0].user_id,null);
 assert.equal((await db.query('SELECT claimed_by FROM unclaimed_profiles WHERE id=$1',[a.u])).rows[0].claimed_by,null);
 await db.query('UPDATE projects SET updated_at=NULL WHERE id=$1',[b.p]);
 await respond(db,b,{version:null});
 }finally{await db.close();}
});
test('no dismisses only for the answering account; another namesake cannot take an already adopted credit',async()=>{
 const db=await setup();try{const x=await credit(db);await respond(db,x,{response:'declined'});await respond(db,x,{response:'declined'});
 assert.equal((await suggest(db)).length,0);assert.equal((await suggest(db,'same-name')).length,1);
 await assert.rejects(respond(db,x),e=>e.code==='PT409');
 await respond(db,x,{actor:'same-name'});await assert.rejects(respond(db,x),e=>e.code==='PT409');
 }finally{await db.close();}
});
test('forged name, project, changed role, changed profile and stale project never establish a credit',async()=>{
 const db=await setup();try{const x=await credit(db),y=await credit(db);
 for(const input of [{actor:'different'}, {name:'Forged Name'},{role:'Camera'},{version:'2020-01-01'}]) await assert.rejects(respond(db,x,input));
 await assert.rejects(respond(db,{...x,p:y.p}),e=>e.code==='PT404');
 await db.query('UPDATE profiles SET display_name=$1 WHERE user_id=$2',['Changed Name','martin']);
 await assert.rejects(respond(db,x),e=>e.code==='PT409');
 assert.equal((await db.query('SELECT count(*)::int n FROM project_credits WHERE user_id IS NOT NULL')).rows[0].n,0);
 }finally{await db.close();}
});
test('notes do not appear in suggestions; whitespace and case match but accents and distinct names are preserved',async()=>{
 const db=await setup();try{await credit(db,{role:'Gaffer||Private production note'});const list=await suggest(db);assert.equal(list[0].role,'Gaffer');assert.doesNotMatch(JSON.stringify(list),/Private production|slug|created_by|unclaimed/);
 await credit(db,{name:'Mártin Maier'});assert.equal((await suggest(db)).length,1);
 }finally{await db.close();}
});
test('existing own credits are never replaced; a withdrawn accepted credit cannot be recreated by retry',async()=>{
 const db=await setup();try{const x=await credit(db);await respond(db,x);
 await db.query('DELETE FROM project_credits WHERE id=$1',[x.c]);await assert.rejects(respond(db,x),e=>e.code==='PT404');
 const y=await credit(db);await db.query('INSERT INTO project_credits(project_id,user_id,role) VALUES ($1,$2,$3)',[y.p,'martin','Director']);
 assert.equal((await suggest(db)).length,0);await assert.rejects(respond(db,y),e=>e.code==='PT409');
 assert.equal((await db.query('SELECT role FROM project_credits WHERE user_id=$1',['martin'])).rows[0].role,'Director');
 }finally{await db.close();}
});
test('public database roles cannot search private names, read consent or call claim/publication/deletion RPCs',async()=>{
 const db=await setup();try{const x=await credit(db),d=await draft(db);
 for(const role of ['anon','authenticated']){
 await db.exec(`SET ROLE ${role}`);
 for(const statement of ['SELECT * FROM unclaimed_profiles','SELECT * FROM project_credit_responses',"SELECT * FROM project_credit_suggestions('martin')"]){await assert.rejects(db.query(statement),e=>e.code==='42501');}
 await assert.rejects(respond(db,x),e=>e.code==='42501');await assert.rejects(publish(db,d),e=>e.code==='42501');
 await assert.rejects(db.query('SELECT admin_delete_project($1,$2,$3,NULL)',['tobi',x.p,revision]),e=>e.code==='42501');
 await db.exec('RESET ROLE');
 }
 }finally{await db.close();}
});
test('members publish new projects, but neither an old edit draft nor the old five-argument RPC changes a published project',async()=>{
 const db=await setup();try{const initial=await draft(db,'tobi',null,{myRole:'Director',crew_entries:[{name:'Martin Maier',role:'Gaffer'}]});const p=await publish(db,initial);
 assert.equal((await suggest(db)).length,1);const edit=await draft(db,'tobi',p);
 await assert.rejects(publish(db,edit),e=>e.code==='PT403');
 await assert.rejects(db.query('SELECT publish_project_draft($1,$2,$3,$4,$5)',['tobi',edit,revision,fields,{}]),e=>e.code==='PT403');
 const forged=await audit(db,p);await assert.rejects(publish(db,edit,'tobi',forged),e=>e.code==='PT403');
 }finally{await db.close();}
});
test('audited admin edits preserve creator and all credits, never add the admin as a participant, and reject stale revisions',async()=>{
 const db=await setup();try{const x=await credit(db);await respond(db,x);const d=await draft(db,'admin',x.p,{myRole:'Director',crew_entries:[{name:'Accidental',role:'Sound'}]});
 const receipt=await audit(db,x.p);await publish(db,d,'admin',receipt,{...fields,title:'Corrected'});
 assert.equal((await db.query('SELECT created_by,title FROM projects WHERE id=$1',[x.p])).rows[0].created_by,'tobi');
 assert.deepEqual((await db.query('SELECT user_id,role FROM project_credits')).rows,[{user_id:'martin',role:'Gaffer'}]);
 assert.equal((await db.query('SELECT outcome FROM admin_audit_log WHERE id=$1',[receipt])).rows[0].outcome,'succeeded');
 const stale=await draft(db,'admin',x.p),audit2=await audit(db,x.p);
 await assert.rejects(publish(db,stale,'admin',audit2),e=>e.code==='PT409');
 }finally{await db.close();}
});
test('admin media records the real confirmer; unchanged artwork keeps its existing provenance',async()=>{
 const db=await setup();try{const x=await credit(db);const d=await draft(db,'admin',x.p),receipt=await audit(db,x.p);
 const grant={version:1,confirmed_by:'admin',confirmed_at:revision,basis:'permission',holder:'Rights holder',source:'Written permission',urls:['poster.jpg']};
 await publish(db,d,'admin',receipt,{...fields,poster_url:'poster.jpg'},{media_rights:grant});
 const project=(await db.query('SELECT * FROM projects WHERE id=$1',[x.p])).rows[0];
 assert.equal(project.created_by,'tobi');assert.equal(project.metadata.media_rights.confirmed_by,'admin');
 assert.equal(publicProjectMedia(project).poster_url,'poster.jpg');
 assert.equal((await db.query('SELECT project_media_has_rights($1,$2) allowed',[project,'poster.jpg'])).rows[0].allowed,true);
 assert.equal(publicProjectMedia({...project,id:'different-project'}).poster_url,null);
 const next=await draft(db,'admin',x.p,{updated_at:project.updated_at});const a=await audit(db,x.p);await publish(db,next,'admin',a,{...fields,poster_url:'poster.jpg'});
 assert.deepEqual((await db.query('SELECT metadata FROM projects WHERE id=$1',[x.p])).rows[0].metadata.media_rights,project.metadata.media_rights);
 }finally{await db.close();}
});
test('admin deletion is revision-bound and atomic; creator account removal leaves shared projects and other credits',async()=>{
 const db=await setup();try{const x=await credit(db);await respond(db,x);await db.query('INSERT INTO project_credits(project_id,user_id,role) VALUES ($1,$2,$3)',[x.p,'tobi','Director']);
 await db.query('DELETE FROM profiles WHERE user_id=$1',['tobi']);await db.query('DELETE FROM project_credits WHERE user_id=$1',['tobi']);
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,1);assert.equal((await db.query('SELECT user_id FROM project_credits')).rows[0].user_id,'martin');
 const a=await audit(db,x.p,'projects.delete');await assert.rejects(db.query('SELECT admin_delete_project($1,$2,$3,$4)',['admin',x.p,'2020-01-01',a]),e=>e.code==='PT409');
 await db.exec('CREATE TABLE deletion_block(project_id uuid REFERENCES projects(id));');await db.query('INSERT INTO deletion_block VALUES ($1)',[x.p]);
 await assert.rejects(db.query('SELECT admin_delete_project($1,$2,$3,$4)',['admin',x.p,revision,a]),e=>e.code==='23503');
 assert.equal((await db.query('SELECT count(*)::int n FROM project_credits')).rows[0].n,1);
 await db.exec('DROP TABLE deletion_block;');await db.query('SELECT admin_delete_project($1,$2,$3,$4)',['admin',x.p,revision,a]);
 assert.equal((await db.query('SELECT count(*)::int n FROM projects')).rows[0].n,0);
 }finally{await db.close();}
});

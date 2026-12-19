import test,{before,after,beforeEach,afterEach} from 'node:test';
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
 await db.exec("CREATE TABLE user_settings(user_id text PRIMARY KEY,ghost_mode boolean,profile_visibility text);");
 return db;
}
const migration=sql('migrations/20261219143000_project_planning_phases.sql');
let db,beforeRows,beforeFunctions,rollbackMatches;
const rows=async(q,p=[])=>(await db.query(q,p)).rows;
const first=async(q,p=[])=>(await rows(q,p))[0];
const funcs=()=>rows("SELECT p.oid::int oid,p.proname name,p.proowner::int owner,p.proacl::text acl,p.proconfig::text config,p.prosecdef definer,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' ORDER BY p.oid");
const allRows=async()=>({projects:await rows('SELECT to_jsonb(p) row FROM projects p ORDER BY id'),drafts:await rows('SELECT to_jsonb(d) row FROM project_drafts d ORDER BY id')});
async function rejected(fn,check=e=>e.code==='PT400'){await db.exec('SAVEPOINT bad');try{await assert.rejects(fn,check);}finally{await db.exec('ROLLBACK TO bad; RELEASE bad');}}
const draft=(data)=>first("INSERT INTO project_drafts(user_id,draft_data) VALUES('martin',$1) RETURNING *",[data]);
const submit=d=>first("SELECT * FROM submit_project_draft('martin',$1,$2,NULL)",[d.id,d.updated_at]);
const audit=(d,action='projects.approve')=>first("INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES('admin',$1,'project_draft',$2,'Synthetic reviewed','started') RETURNING id",[action,d.id]).then(x=>x.id);
const publish=async(d,metadata={})=>first("SELECT publish_project_draft('admin',$1,$2,$3,$4,$5) id",[d.id,d.updated_at,{title:d.draft_data.title,type:d.draft_data.type,images:[]},metadata,await audit(d)]);
before(async()=>{
 db=await setup();
 for(const name of ['20261130101214_project_creation_duplicates','20261130190416_app_project_browse_pages','20261210124040_project_episode_number'])await db.exec(sql('migrations/'+name+'.sql'));
 await db.query("INSERT INTO projects(title,type,created_by,metadata) VALUES('Legacy unknown','Kurzfilm','martin',$1)",[{status:'old-phase',private_note:'never public'}]);
 await draft({title:'Legacy draft',type:'Kurzfilm',status:'old-phase'});
 beforeRows=await allRows();beforeFunctions=await funcs();
 await db.exec(migration.replace(/COMMIT;\s*$/,'ROLLBACK;'));
 rollbackMatches=JSON.stringify(await allRows())===JSON.stringify(beforeRows)&&JSON.stringify(await funcs())===JSON.stringify(beforeFunctions);
 await db.exec(migration);
});
after(async()=>db?.close());beforeEach(async()=>db.exec('BEGIN'));afterEach(async()=>db.exec('ROLLBACK'));
test('atomic migration rolls back fully; no data backfill and old function identities, rights and ownership remain',async()=>{
 assert.ok(rollbackMatches);assert.deepEqual(await allRows(),beforeRows);const current=await funcs(),changed=[];
 for(const original of beforeFunctions){const next=current.find(p=>p.oid===original.oid);assert.ok(next);assert.deepEqual({...next,definition:null},{...original,definition:null});if(next.definition!==original.definition)changed.push(original.name);}
 assert.deepEqual(changed.sort(),['project_browse_snapshot_v1','publish_project_draft','review_project_draft'].sort());
});
for(const phase of ['entwicklung','finanzierung','vorbereitung','dreh','postproduktion','fertiggestellt','veroeffentlicht'])test('draft → pending → public retains real '+phase+' and no verification or public third-party profile',async()=>{
 let d=await draft({title:'Synthetic '+phase,type:'Kurzfilm',status:phase,myRole:'Camera',crew_entries:[{name:'Private name',role:'Sound'}],shoot_start:'2027-02-12'});
 d=await submit(d);assert.equal(d.review_status,'pending');assert.equal((await first("SELECT count(*)::int n FROM projects WHERE title=$1",[d.draft_data.title])).n,0);
 const published=await publish(d,{status:'fake',project_details:{status:'veroeffentlicht',shoot_start:'2027-02-12',verified:true}});
 const p=await first('SELECT * FROM projects WHERE id=$1',[published.id]);assert.equal(p.metadata.project_details.status,phase);assert.equal(p.metadata.project_details.verified,false);assert.equal(p.metadata.project_details.shoot_start,'2027-02-12');assert.equal(p.metadata.status,undefined);
 assert.deepEqual(await rows('SELECT user_id,role FROM project_credits WHERE project_id=$1 ORDER BY role',[p.id]),[{user_id:'martin',role:'Camera'},{user_id:null,role:'Sound'}]);
 assert.equal((await first('SELECT draft_data FROM project_drafts WHERE id=$1',[d.id])).draft_data.crew_entries[0].name,'Private name');
 for(const role of ['anon','authenticated'])assert.equal((await first("SELECT has_table_privilege($1,'public.unclaimed_profiles','SELECT') allowed",[role])).allowed,false);
});
test('invalid phase cannot enter via direct insert or changed draft, but unchanged old values remain editable',async()=>{
 for(const status of ['planung','ready',true,2,{}])await rejected(()=>draft({title:'Bad',type:'Kurzfilm',status}));
 const old=await first("SELECT * FROM project_drafts WHERE draft_data->>'title'='Legacy draft'");
 await db.query("UPDATE project_drafts SET draft_data=draft_data||'{\"description\":\"Updated\"}' WHERE id=$1",[old.id]);
 assert.equal((await first('SELECT draft_data FROM project_drafts WHERE id=$1',[old.id])).draft_data.status,'old-phase');
 await rejected(()=>db.query("UPDATE project_drafts SET draft_data=draft_data||'{\"status\":\"forged\"}' WHERE id=$1",[old.id]));
 await db.query("UPDATE project_drafts SET draft_data=draft_data||'{\"status\":null}' WHERE id=$1",[old.id]);
});
test('admin edit is revision bound, carries phase and cannot change third-party notes or own-role consent',async()=>{
 let d=await submit(await draft({title:'Synthetic review',type:'Kurzfilm',status:'entwicklung',myRole:'Camera',crew_entries:[{name:'Private',role:'Sound'}]}));
 const edited=await first("SELECT * FROM review_project_draft('admin',$1,$2,'edit',$3,'Synthetic edit',$4)",[d.id,d.updated_at,{title:'Synthetic review',type:'Kurzfilm',status:'finanzierung',myRole:'Forged',crew_entries:[]},await audit(d,'projects.review.edit')]);
 assert.equal(edited.draft_data.status,'finanzierung');assert.equal(edited.draft_data.myRole,'Camera');assert.equal(edited.draft_data.crew_entries.length,1);
 await rejected(()=>publish(d),e=>e.code==='PT409');
 assert.ok((await publish(edited)).id);
});
test('phase-free announcement does not invent any participation; metadata snapshot is narrow and revision bound',async()=>{
 const d=await submit(await draft({title:'Synthetic no credit',type:'Kurzfilm',status:'entwicklung'}));const p=await publish(d);
 assert.equal((await first('SELECT count(*)::int n FROM project_credits WHERE project_id=$1',[p.id])).n,0);
 const snap=(await first('SELECT project_browse_snapshot_v1(true) value')).value;
 assert.equal(snap.phase_contract,1);assert.equal(snap.projects.find(x=>x.id===p.id).status,'entwicklung');assert.doesNotMatch(JSON.stringify(snap),/Private name|private_note|created_by|crew_entries/);
 await db.query("UPDATE projects SET metadata=jsonb_set(metadata,'{project_details,status}','\"dreh\"') WHERE id=$1",[p.id]);
 assert.notEqual((await first('SELECT project_browse_snapshot_v1(false) value')).value.revision,snap.revision);
});
test('admin can clear a legacy root phase; the published record has no resurrected fallback',async()=>{
 const source=await first("INSERT INTO projects(title,type,created_by,metadata) VALUES('Synthetic clear','Kurzfilm','martin','{\"status\":\"dreh\",\"note\":\"keep\"}') RETURNING *");
 const d=await first("INSERT INTO project_drafts(user_id,source_project_id,draft_data) VALUES('martin',$1,$2) RETURNING *",[source.id,{title:source.title,type:source.type,status:null,updated_at:source.updated_at}]);
 const a=await first("INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES('martin','projects.update','project',$1,'Synthetic clear','started') RETURNING id",[source.id]);
 await first("SELECT publish_project_draft('martin',$1,$2,$3,$4,$5)",[d.id,d.updated_at,{title:source.title,type:source.type,images:[]},{status:'dreh',note:'keep',project_details:{status:null}},a.id]);
 const p=await first('SELECT metadata FROM projects WHERE id=$1',[source.id]);assert.equal(p.metadata.status,undefined);assert.equal(p.metadata.project_details.status,null);assert.equal(p.metadata.note,'keep');
 const snapshot=(await first('SELECT project_browse_snapshot_v1(true) value')).value;assert.equal(snapshot.projects.find(p=>p.id===source.id).status,null);
});
for (const [name,metadata] of Object.entries({
 root:{status:'dreh'}, nested:{project_details:{status:'finanzierung'}},
 rootUnknown:{status:'old-phase'}, nestedUnknown:{project_details:{status:'old-phase'}},
 nullNestedFallback:{status:'dreh',project_details:{status:null}}, absent:{},
})) test('omitted phase preserves the locked source phase exactly: '+name,async()=>{
 const source=await first("INSERT INTO projects(title,type,created_by,metadata) VALUES($1,'Kurzfilm','martin',$2) RETURNING *",['Synthetic omitted '+name,{...metadata,note:'keep'}]);
 const d=await first("INSERT INTO project_drafts(user_id,source_project_id,draft_data) VALUES('martin',$1,$2) RETURNING *",[source.id,{title:source.title,type:source.type,updated_at:source.updated_at}]);
 const a=await first("INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES('martin','projects.update','project',$1,'Synthetic omitted','started') RETURNING id",[source.id]);
 await first("SELECT publish_project_draft('martin',$1,$2,$3,$4,$5)",[d.id,d.updated_at,{title:source.title,type:source.type,images:[]},{status:'veroeffentlicht',note:'keep',project_details:{status:'fertiggestellt',description:'Changed'}},a.id]);
 const p=await first('SELECT metadata FROM projects WHERE id=$1',[source.id]);
 assert.equal(Object.hasOwn(p.metadata,'status'),Object.hasOwn(metadata,'status'));
 assert.equal(p.metadata.status,metadata.status);
 assert.equal(Object.hasOwn(p.metadata.project_details,'status'),Object.hasOwn(metadata.project_details??{},'status'));
 assert.equal(p.metadata.project_details.status,metadata.project_details?.status);
 assert.equal(p.metadata.note,'keep');assert.equal(p.metadata.project_details.description,'Changed');
});
test('explicit empty phase clears both old phase locations after locking the source',async()=>{
 const source=await first("INSERT INTO projects(title,type,created_by,metadata) VALUES('Synthetic empty','Kurzfilm','martin',$1) RETURNING *",[{status:'dreh',project_details:{status:'finanzierung'},note:'keep'}]);
 const d=await first("INSERT INTO project_drafts(user_id,source_project_id,draft_data) VALUES('martin',$1,$2) RETURNING *",[source.id,{title:source.title,type:source.type,status:'',updated_at:source.updated_at}]);
 const a=await first("INSERT INTO admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) VALUES('martin','projects.update','project',$1,'Synthetic empty','started') RETURNING id",[source.id]);
 await first("SELECT publish_project_draft('martin',$1,$2,$3,$4,$5)",[d.id,d.updated_at,{title:source.title,type:source.type,images:[]},source.metadata,a.id]);
 const p=await first('SELECT metadata FROM projects WHERE id=$1',[source.id]);
 assert.equal(p.metadata.status,undefined);assert.equal(p.metadata.project_details.status,'');assert.equal(p.metadata.note,'keep');
});

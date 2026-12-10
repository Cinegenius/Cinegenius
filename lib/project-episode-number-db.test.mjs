import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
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
const migration=sql('migrations/20261210124040_project_episode_number.sql');
let db,oldRows,oldMeta,newMeta,rollbackEqual;
const rows=async(q,p=[])=>(await db.query(q,p)).rows;
const first=async(q,p=[])=>(await rows(q,p))[0];
const fresh=id=>first('SELECT * FROM projects WHERE id=$1',[id]);
const meta=()=>rows(`SELECT 'function' kind,p.oid::int oid,n.nspname schema,p.proname name,p.proowner::int owner,p.proacl::text acl,p.proconfig::text config,p.prosecdef definer,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
 UNION ALL SELECT 'relation',c.oid::int,n.nspname,c.relname,c.relowner::int,c.relacl::text,NULL,false,NULL FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'
 UNION ALL SELECT 'constraint',c.oid::int,n.nspname,c.conname,0,NULL,NULL,false,pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public'
 UNION ALL SELECT 'trigger',t.oid::int,'public',t.tgname,0,NULL,NULL,false,pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' ORDER BY kind,oid`);
const make=(title='SYNTHETIC series',extra={})=>first('INSERT INTO projects(title,type,year,created_by,series_parent_id,season_number,episode_title,episode_number) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[title,extra.type??'Serie',extra.year??2026,'martin',extra.parent??null,extra.season??null,extra.episode??null,extra.number??null]);
const audit=(id,action='projects.series',entity='project',actor='admin')=>first("INSERT INTO admin_audit_log(actor_user_id,entity_type,entity_id,action,reason,outcome) VALUES ($1,$2,$3,$4,'SYNTHETIC checked entry','started') RETURNING id",[actor,entity,id,action]).then(r=>r.id);
const move=async(entry,parent,{number=null,season=null,episode=null,receipt=null,actor='admin',legacy=false}={})=>{
 const values=[actor,entry.id,entry.updated_at,parent?.id??null,parent?.updated_at??null,season,episode];
 if(!legacy)values.push(number);values.push(receipt??await audit(entry.id));
 return db.query('SELECT '+(legacy?'admin_group_project_series':'admin_group_project_series_v2')+'('+values.map((_,i)=>'$'+(i+1)).join(',')+')',values);
};
const duplicate=e=>e.code==='PT409'&&e.message==='project_duplicate';
// Savepoints keep the surrounding fixture transaction usable after expected errors.
async function rejected(work,check){await db.exec('SAVEPOINT expected_error');try{await assert.rejects(work,check);}finally{await db.exec('ROLLBACK TO expected_error; RELEASE expected_error');}}
const draft=async(data,source=null)=>{
 let d=await first("INSERT INTO project_drafts(user_id,draft_data,source_project_id) VALUES('martin',$1,$2) RETURNING *",[data,source]);
 if(!source)d=await first("SELECT * FROM submit_project_draft('martin',$1,$2,NULL)",[d.id,d.updated_at]);return d;
};
const publish=async(d,parent=null,fieldPatch={})=>{
 const a=await audit(d.source_project_id??d.id,d.source_project_id?'projects.update':'projects.approve',d.source_project_id?'project':'project_draft',d.source_project_id?'martin':'admin');
 return first('SELECT publish_project_draft($1,$2,$3,$4,$5,$6) id',[d.source_project_id?'martin':'admin',d.id,d.updated_at,{title:d.draft_data.title,type:d.draft_data.type,year:2026,images:[],series_parent_revision:parent?.updated_at,...fieldPatch},{},a]);
};
before(async()=>{
 db=await setup();
 await db.exec("INSERT INTO projects(title,type,created_by,episode_title) VALUES('SYNTHETIC legacy','Serie','martin','Legacy title'),('SYNTHETIC legacy','Serie','tobi','Legacy title');");
 await db.exec(sql('migrations/20261130101214_project_creation_duplicates.sql'));
 await db.exec(sql('migrations/20261130190416_app_project_browse_pages.sql'));
 oldRows=await rows('SELECT to_jsonb(p) row FROM projects p ORDER BY id');oldMeta=await meta();
 await db.exec(migration.replace(/COMMIT;\s*$/,'ROLLBACK;'));
 rollbackEqual=JSON.stringify(await meta())===JSON.stringify(oldMeta)&&JSON.stringify(await rows('SELECT to_jsonb(p) row FROM projects p ORDER BY id'))===JSON.stringify(oldRows);
 await db.exec(migration);newMeta=await meta();
 if(process.env.CG_EPISODE_EVIDENCE){mkdirSync(process.env.CG_EPISODE_EVIDENCE,{recursive:true});for(const [name,value]of [['old-metadata.synthetic.json',oldMeta],['new-metadata.synthetic.json',newMeta]])writeFileSync(resolve(process.env.CG_EPISODE_EVIDENCE,name),JSON.stringify(value,null,2),{mode:0o600});}
});
after(async()=>db?.close());beforeEach(async()=>db.exec('BEGIN'));afterEach(async()=>db.exec('ROLLBACK'));

test('migration fully rolls back; applying preserves all old row contents, OIDs, owners, ACLs and constraints',async()=>{
 assert.equal(rollbackEqual,true);assert.deepEqual(await rows("SELECT to_jsonb(p)-'episode_number' row FROM projects p ORDER BY id"),oldRows);
 const changed=[];
 for(const old of oldMeta){const current=newMeta.find(x=>x.kind===old.kind&&x.oid===old.oid);assert.ok(current,old.name);assert.deepEqual({...current,definition:null},{...old,definition:null});if(current.definition!==old.definition)changed.push(old.name);}
 assert.deepEqual(changed.sort(),['check_project_series','find_project_duplicates','guard_project_creation','project_browse_snapshot_v1','publish_project_draft','review_project_draft'].sort());
 assert.equal(newMeta.filter(x=>x.kind==='function').length-oldMeta.filter(x=>x.kind==='function').length,4);
});
test('numbered episodes can share or omit titles, while the same number ignores title and year variations',async()=>{
 const root=await make();await make('Episode',{parent:root.id,number:1});await make('Episode',{parent:root.id,number:2});
 await rejected(()=>make('Different title',{parent:root.id,number:1,year:2020,episode:'Different'}),duplicate);
 assert.equal((await first('SELECT count(*)::int n FROM projects WHERE series_parent_id=$1',[root.id])).n,2);
});
test('number uniqueness respects independent series, seasons and the explicit unknown-season namespace',async()=>{
 const a=await make('A'),b=await make('B');
 for(const parent of [a,b])for(const season of [null,1,2])await make('Episode',{parent:parent.id,season,number:3});
 await rejected(()=>make('Other',{parent:a.id,number:3}),duplicate);
});
test('legacy named-only creation and lookups retain their old duplicate behavior',async()=>{
 const root=await make();await make('Episode',{parent:root.id,episode:'Witness'});await make('Episode',{parent:root.id,episode:'Bridge'});
 await rejected(()=>make('Episode',{parent:root.id,episode:' WITNESS '}),duplicate);
 const found=await rows('SELECT * FROM find_project_duplicates($1)',[{title:'Episode',type:'Serie',year:2026,series_parent_id:root.id,episode_title:'Witness'}]);assert.equal(found.length,1);assert.equal(Object.hasOwn(found[0],'episode_number'),false);
});
test('episode parser matches optional empty fields and strict decimal strings without whitespace or notation',async()=>{
 for(const value of [true,{},[],0,-1,1.5,10000,'0','0000','00001',' 42 ',' ','42\n','+1','-1','1.0','1e2','0x1','999999999999999999'])await rejected(()=>db.query('SELECT project_episode_number($1)',[JSON.stringify(value)]),e=>e.code==='PT400');
 for(const value of [null,'',1,9999,'42','0001'])assert.equal((await first('SELECT project_episode_number($1) n',[JSON.stringify(value)])).n,value===null||value===''?null:Number(value));
 assert.equal((await first('SELECT project_episode_number(NULL) n')).n,null);
 for(const raw of ['1.0','1e2','9999.000'])assert.equal((await first('SELECT project_episode_number($1::jsonb) n',[raw])).n,Number(raw));
 await rejected(()=>make('Film',{type:'Spielfilm',number:1}),e=>e.code==='PT400');
 for(const number of [0,10000])await rejected(()=>make('Invalid',{number}),e=>e.code==='PT400');
});
test('new and old lookup shapes use the actual number identity without title/year bias',async()=>{
 const root=await make(),child=await make('Episode',{parent:root.id,season:2,number:7});
 const input={title:'Another',type:'Serie',year:1999,series_parent_id:root.id,season_number:2,episode_number:7};
 const v2=await rows('SELECT * FROM find_project_duplicates_v2($1)',[input]),v1=await rows('SELECT * FROM find_project_duplicates($1)',[input]);
 assert.equal(v2[0].id,child.id);assert.equal(v2[0].episode_number,7);assert.equal(v1[0].id,child.id);assert.equal(Object.keys(v1[0]).length,7);
});
test('v2 grouping changes number and title together; old grouping preserves the new number',async()=>{
 const root=await make(),child=await make('Detached',{number:4});await move(child,root,{number:6,episode:'Named'});
 let c=await fresh(child.id);assert.equal(c.episode_number,6);assert.equal(c.episode_title,'Named');assert.notEqual(c.updated_at.toISOString(),child.updated_at.toISOString());
 await move(c,null,{legacy:true,episode:'Still named'});c=await fresh(child.id);assert.equal(c.episode_number,6);assert.equal(c.series_parent_id,null);
});
test('grouping rejects missing/wrong/reused audit, wrong actor and stale parent/source revisions',async()=>{
 const root=await make(),child=await make('Child'),a=await audit(child.id);
 await rejected(()=>move(child,root,{receipt:a,actor:'other'}),e=>e.code==='PT403');
 await rejected(()=>move({...child,updated_at:'2020-01-01'},root),e=>e.code==='PT409');
 await rejected(()=>move(child,{...root,updated_at:'2020-01-01'}),e=>e.code==='PT409');
 const wrong=await audit(child.id,'projects.delete');await rejected(()=>move(child,root,{receipt:wrong}),e=>e.code==='PT403');
 await move(child,root,{receipt:a,number:1});
 const current=await fresh(child.id);await rejected(()=>move(current,null,{receipt:a}),e=>e.code==='PT403');
});
test('number conflict rolls back grouping, audit and parent revisions; a season move can resolve it',async()=>{
 const root=await make();await make('One',{parent:root.id,number:1});const child=await make('Other',{number:1});const a=await audit(child.id);
 await rejected(()=>move(child,root,{number:1,receipt:a}),duplicate);assert.equal((await fresh(child.id)).series_parent_id,null);assert.deepEqual((await fresh(root.id)).updated_at,root.updated_at);assert.equal((await first('SELECT outcome FROM admin_audit_log WHERE id=$1',[a])).outcome,'started');
 await move(child,root,{number:1,season:2,receipt:a});assert.equal((await fresh(child.id)).season_number,2);
});
test('parent deletion detaches numbered children and preserves credits/media; later regrouping still checks duplicates',async()=>{
 const root=await make(),child=await make('Episode',{parent:root.id,number:8,episode:'Keep'});
 await db.query("INSERT INTO project_credits(project_id,user_id,role) VALUES($1,'martin','Camera')",[child.id]);
 await db.query("UPDATE projects SET poster_url='https://fixture.invalid/owned.jpg',metadata=$1 WHERE id=$2",[{media_rights:{version:1,confirmed_by:'martin'}},child.id]);const before=await fresh(child.id);
 await db.query('DELETE FROM projects WHERE id=$1',[root.id]);let after=await fresh(child.id);assert.equal(after.series_parent_id,null);for(const k of ['episode_number','episode_title','metadata','poster_url','created_by'])assert.deepEqual(after[k],before[k]);
 assert.equal((await first('SELECT count(*)::int n FROM project_credits WHERE project_id=$1',[child.id])).n,1);
 await db.query('UPDATE projects SET created_by=NULL WHERE id=$1',[child.id]);after=await fresh(child.id);assert.equal(after.episode_number,8);assert.equal(after.created_by,null);
 const other=await make('Different series');await make('Conflict',{parent:other.id,number:8});await rejected(()=>move(after,other,{number:8}),duplicate);
});
test('review publishes the number from the exact approved draft, ignoring forged public fields',async()=>{
 const root=await make(),d=await draft({title:'Episode',type:'Serie',series_parent_id:root.id,episode_number:5,episode_title:'Witness',myRole:'Gaffer'});
 const result=await publish(d,root,{episode_number:99,episode_title:'Forged'}),p=await fresh(result.id);assert.equal(p.episode_number,5);assert.equal(p.episode_title,'Witness');
 assert.equal((await first('SELECT user_id FROM project_credits WHERE project_id=$1',[p.id])).user_id,'martin');
});
test('review edits validate and normalize number, preserve title and reject invalid fields atomically',async()=>{
 let d=await draft({title:'Episode',type:'Serie',episode_title:'Keep'});const a=await audit(d.id,'projects.review.edit','project_draft');
 const call=patch=>db.query('SELECT * FROM review_project_draft($1,$2,$3,$4,$5,$6,$7)',['admin',d.id,d.updated_at,'edit',{title:'Episode',type:'Serie',...patch},'SYNTHETIC checked number',a]);
 await rejected(()=>call({episode_number:1.5}),e=>e.code==='PT400');assert.equal((await first('SELECT outcome FROM admin_audit_log WHERE id=$1',[a])).outcome,'started');
 d=(await call({episode_number:'12',created_by:'forged'})).rows[0];assert.equal(d.draft_data.episode_number,12);assert.equal(d.draft_data.episode_title,'Keep');assert.equal(d.draft_data.created_by,undefined);
});
test('duplicate publication leaves the pending draft, private credits and audit unchanged',async()=>{
 const root=await make();await make('Episode',{parent:root.id,number:2});const d=await draft({title:'New title',type:'Serie',series_parent_id:root.id,episode_number:2,myRole:'Gaffer',crew_entries:[{name:'SYNTHETIC private',role:'Camera'}]});
 const prior=await rows('SELECT * FROM project_drafts WHERE id=$1',[d.id]);await rejected(()=>publish(d,root),duplicate);assert.deepEqual(await rows('SELECT * FROM project_drafts WHERE id=$1',[d.id]),prior);assert.equal((await first('SELECT count(*)::int n FROM project_credits')).n,0);
});
test('old published-edit drafts preserve numbers; explicit null clears and explicit number edits persist',async()=>{
 const root=await make(),child=await make('Episode',{parent:root.id,number:5});
 for(const patch of [{},{episode_number:null},{episode_number:9}]){
  const current=await fresh(child.id),d=await draft({title:current.title,type:current.type,updated_at:current.updated_at.toISOString(),...patch},child.id);
  await publish(d,null);assert.equal((await fresh(child.id)).episode_number,Object.hasOwn(patch,'episode_number')?patch.episode_number:5);
 }
});
test('browse metadata includes number and changes its revision after an episode number edit',async()=>{
 const p=await make(),before=await first('SELECT project_browse_snapshot_v1(true) value');await db.query('UPDATE projects SET episode_number=2 WHERE id=$1',[p.id]);
 const after=await first('SELECT project_browse_snapshot_v1(true) value');assert.notEqual(after.value.revision,before.value.revision);assert.equal(after.value.projects.find(x=>x.id===p.id).episode_number,2);
});
test('all new RPCs deny anonymous/authenticated access and preserve service-only invoker execution',async()=>{
 const names=['project_episode_number(jsonb)','project_creation_key_v2(text,text,integer,uuid,text,integer,integer)','find_project_duplicates_v2(jsonb)','admin_group_project_series_v2(text,uuid,timestamptz,uuid,timestamptz,integer,text,integer,uuid)'];
 for(const name of names)for(const role of ['anon','authenticated','service_role'])assert.equal((await first('SELECT has_function_privilege($1,$2,\'execute\') allowed',[role,name])).allowed,role==='service_role');
 for(const role of ['anon','authenticated']){await db.exec('SET LOCAL ROLE '+role);await rejected(()=>db.query('SELECT find_project_duplicates_v2($1)',[{title:'Anything'}]),e=>e.code==='42501');await db.exec('RESET ROLE');}
});

test('review cannot add a number to a non-series draft and rolls back its audit',async()=>{
 const d=await draft({title:'SYNTHETIC Film',type:'Spielfilm'}),a=await audit(d.id,'projects.review.edit','project_draft');
 await rejected(()=>db.query('SELECT review_project_draft($1,$2,$3,$4,$5,$6,$7)',['admin',d.id,d.updated_at,'edit',{title:'SYNTHETIC Film',type:'Spielfilm',episode_number:1},'SYNTHETIC wrong type',a]),e=>e.code==='PT400');
 assert.equal((await first('SELECT outcome FROM admin_audit_log WHERE id=$1',[a])).outcome,'started');
});
test('published edit rejects a duplicate number without changing either episode or completing its draft',async()=>{
 const root=await make();await make('First',{parent:root.id,number:1});const child=await make('Second',{parent:root.id,number:2});
 const d=await draft({title:child.title,type:child.type,updated_at:child.updated_at.toISOString(),episode_number:1},child.id);
 await rejected(()=>publish(d),duplicate);assert.equal((await fresh(child.id)).episode_number,2);assert.equal((await first('SELECT published_project_id FROM project_drafts WHERE id=$1',[d.id])).published_project_id,null);
});

test('actual draft publication accepts an empty episode number and retains its title and original credit',async()=>{
 const root=await make(),d=await draft({title:'SYNTHETIC empty number',type:'Serie',series_parent_id:root.id,episode_number:'',episode_title:'Keep named episode',myRole:'Gaffer'});
 const result=await publish(d,root),p=await fresh(result.id);assert.equal(p.episode_number,null);assert.equal(p.episode_title,'Keep named episode');assert.equal(p.series_parent_id,root.id);
 assert.equal((await first('SELECT user_id FROM project_credits WHERE project_id=$1',[p.id])).user_id,'martin');
});
test('review can clear a number with an empty field and publish the normalized draft',async()=>{
 const root=await make();let d=await draft({title:'SYNTHETIC cleared number',type:'Serie',series_parent_id:root.id,episode_number:4,episode_title:'Keep title'});
 const a=await audit(d.id,'projects.review.edit','project_draft');
 d=await first('SELECT * FROM review_project_draft($1,$2,$3,$4,$5,$6,$7)',['admin',d.id,d.updated_at,'edit',{title:d.draft_data.title,type:'Serie',episode_number:''},'SYNTHETIC remove number',a]);
 assert.equal(d.draft_data.episode_number,null);assert.equal(d.draft_data.episode_title,'Keep title');const result=await publish(d,root);assert.equal((await fresh(result.id)).episode_number,null);
});
test('an empty field in an existing-project edit clears the stored episode number',async()=>{
 const root=await make(),p=await make('SYNTHETIC numbered edit',{parent:root.id,number:8,episode:'Keep title'});
 const d=await draft({title:p.title,type:p.type,updated_at:p.updated_at.toISOString(),episode_number:''},p.id);
 await publish(d);const result=await fresh(p.id);assert.equal(result.episode_number,null);assert.equal(result.episode_title,p.episode_title);assert.equal(result.series_parent_id,root.id);
});

test('series-root number already participates in lookup and new episode publication',async()=>{
 const root=await make('SYNTHETIC numbered root',{number:5,season:1,episode:'Original production'});
 const candidate={title:'SYNTHETIC another title',type:'Serie',series_parent_id:root.id,season_number:1,episode_number:5};
 assert.deepEqual((await rows('SELECT * FROM find_project_duplicates_v2($1)',[candidate])).map(p=>p.id),[root.id]);
 await rejected(()=>make(candidate.title,{parent:root.id,season:1,number:5,year:2020}),duplicate);
 const d=await draft(candidate);await rejected(()=>publish(d,root),duplicate);
});
test('grouping cannot change a child to its numbered root and leaves audit and both revisions untouched',async()=>{
 const root=await make('SYNTHETIC numbered root',{number:5,season:1}),child=await make('SYNTHETIC child',{parent:root.id,number:6,season:1});
 const receipt=await audit(child.id),before=await rows('SELECT * FROM projects ORDER BY id');
 await rejected(()=>move(child,root,{number:5,season:1,receipt}),duplicate);
 assert.deepEqual(await rows('SELECT * FROM projects ORDER BY id'),before);
 assert.equal((await first('SELECT outcome FROM admin_audit_log WHERE id=$1',[receipt])).outcome,'started');
});
test('grouping cannot assign a root the existing number of its child',async()=>{
 const root=await make('SYNTHETIC unnumbered root'),child=await make('SYNTHETIC child',{parent:root.id,number:5});
 const receipt=await audit(root.id),before=await rows('SELECT * FROM projects ORDER BY id');
 await rejected(()=>move(root,null,{number:5,receipt}),duplicate);
 assert.deepEqual(await rows('SELECT * FROM projects ORDER BY id'),before);
 assert.equal((await first('SELECT outcome FROM admin_audit_log WHERE id=$1',[receipt])).outcome,'started');
 assert.equal((await fresh(child.id)).episode_number,5);
});
test('legacy grouping also rejects a detached production matching the numbered root',async()=>{
 const root=await make('SYNTHETIC numbered root',{number:5}),detached=await make('SYNTHETIC detached',{number:5});
 await rejected(()=>move(detached,root,{legacy:true}),duplicate);
 assert.equal((await fresh(detached.id)).series_parent_id,null);
});
test('published edits reject root-child conflicts in both directions without consuming drafts',async()=>{
 const root=await make('SYNTHETIC numbered root',{number:5}),child=await make('SYNTHETIC child',{parent:root.id,number:6});
 for(const [p,number] of [[root,6],[child,5]]){
  const d=await draft({title:p.title,type:p.type,updated_at:p.updated_at.toISOString(),episode_number:number},p.id);
  const before=await rows('SELECT * FROM project_drafts WHERE id=$1',[d.id]);
  await rejected(()=>publish(d),duplicate);
  assert.deepEqual(await fresh(p.id),p);
  assert.deepEqual(await rows('SELECT * FROM project_drafts WHERE id=$1',[d.id]),before);
 }
});
test('root and child numbers keep separate known and unknown seasons and release a cleared root number',async()=>{
 const root=await make('SYNTHETIC numbered root',{number:5,season:1});
 await make('SYNTHETIC second season',{parent:root.id,number:5,season:2});
 await make('SYNTHETIC unknown season',{parent:root.id,number:5});
 await rejected(()=>move(root,null,{number:5}),duplicate);
 await move(root,null,{number:null,season:1});
 await make('SYNTHETIC released first season',{parent:root.id,number:5,season:1});
 assert.equal((await fresh(root.id)).episode_number,null);
 const other=await make('SYNTHETIC independent numbered root',{number:5,season:1});
 assert.equal(other.episode_number,5);
});
test('unique index itself prevents root-child conflicts in both directions',async()=>{
 const root=await make('SYNTHETIC numbered root',{number:5}),child=await make('SYNTHETIC child',{parent:root.id,number:6});
 await db.exec('ALTER TABLE projects DISABLE TRIGGER project_creation_guard');
 const indexConflict=e=>e.code==='23505'&&e.constraint==='projects_series_episode_number_unique';
 await rejected(()=>db.query('UPDATE projects SET episode_number=5 WHERE id=$1',[child.id]),indexConflict);
 await rejected(()=>db.query('UPDATE projects SET episode_number=6 WHERE id=$1',[root.id]),indexConflict);
 await db.exec('ALTER TABLE projects ENABLE TRIGGER project_creation_guard');
});

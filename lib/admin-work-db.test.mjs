import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createCountryAdminDb} from './test-support/country-admin-fixture.mjs';

test('shared work and history retain real source permissions and optimistic writes',async t=>{
 const pg=await createCountryAdminDb();
 const rpc=async(name,args)=>(await pg.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
 const denied=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
 const grant=(user,country,kind,decide=true,active=true)=>rpc('service_review_grant',['root',true,user,country,kind,active,decide]);
 try{
  await pg.exec(`RESET ROLE;ALTER TABLE admin_audit_log ADD created_at timestamptz DEFAULT now();
   CREATE TABLE app_catalog_entries(id uuid primary key,owner_user_id text,content jsonb,status text,revision bigint default 1,created_at timestamptz default now());
   CREATE FUNCTION workspace_team_file_actor_blocked(actor text) RETURNS boolean LANGUAGE sql AS $$ SELECT actor='blocked' $$;
   GRANT SELECT,INSERT,UPDATE,DELETE ON app_catalog_entries TO service_role;`);
  const appMigration=readFileSync(new URL('../supabase/migrations/20261204231021_apps_tools_catalog.sql',import.meta.url),'utf8');
  await pg.exec(appMigration.slice(appMigration.indexOf('ALTER TABLE public.service_review_grants'),appMigration.indexOf('CREATE FUNCTION public.app_catalog_command')));
  const oldFunctions=(await pg.query("select p.oid,pg_get_functiondef(p.oid) body,p.proacl::text acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' order by p.oid")).rows;
  const sourceBefore=(await pg.query("select jsonb_agg(to_jsonb(p) order by user_id) body from profiles p")).rows;
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261208194543_admin_work_history.sql',import.meta.url),'utf8'));
  await t.test('migration retains existing function bodies, ACLs and source records',async()=>{
   const after=(await pg.query("select p.oid,pg_get_functiondef(p.oid) body,p.proacl::text acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' order by p.oid")).rows;
   assert.deepEqual(after.filter(r=>oldFunctions.some(o=>o.oid===r.oid)),oldFunctions);
   assert.deepEqual((await pg.query("select jsonb_agg(to_jsonb(p) order by user_id) body from profiles p")).rows,sourceBefore);
  });
  await pg.exec("SET ROLE service_role;update profiles set place_country_code='MX' where user_id='actor';update profiles set place_country_code='DE' where user_id='peer'");
  await grant('mexico','MX','people');await grant('reader','MX','people',false);await grant('colleague','MX','people');await grant('germany','DE','people');
  const list=(user='mexico',filter='open',country=null,area=null,page=0)=>rpc('admin_work_list',[user,user==='root',country,area,filter,'',page]);
  const history=(user='mexico',country=null,area=null,actor=null,page=0)=>rpc('admin_history_list',[user,user==='root',country,area,actor,'',page]);
  const row=async(user='mexico')=>(await list(user)).rows.find(r=>r.kind==='person'&&r.id==='actor');
  const update=async(user,r,action='take',target=null,due=null)=>rpc('admin_work_update',[user,user==='root',r.kind,r.id,r.revision,r.work_revision,action,target,target==='root',due]);
  await t.test('country and area checks apply before rows, counters, search and paging',async()=>{
   assert.equal((await list()).total,1);assert.equal((await list('mexico','open','DE')).total,0);
   assert.equal((await list('mexico','open',null,'company')).total,0);assert.ok((await list('root')).total>=2);
   await denied(()=>list('outsider'));await denied(()=>history('outsider'));
   assert.equal((await row('reader')).can_edit,false);await denied(async()=>update('reader',await row('reader')));
  });
  await t.test('take preserves private notes, source publication and profile verification',async()=>{
   const original=(await pg.query("select to_jsonb(p) body from profiles p where user_id='actor'")).rows[0].body;
   await update('mexico',await row());assert.equal((await list('mexico','mine')).total,1);
   assert.equal((await row()).assigned_to,'mexico');assert.equal((await list('mexico','unassigned')).total,0);
   assert.deepEqual((await pg.query("select to_jsonb(p) body from profiles p where user_id='actor'")).rows[0].body,original);
  });
  await t.test('scheduling uses an explicit time and is visible in due filter',async()=>{
   const r=await row();await update('mexico',r,'schedule',null,'2026-01-01T10:00:00Z');
   assert.equal((await list('mexico','due')).total,1);assert.ok((await row()).follow_up_at);
   await denied(()=>update('mexico',r,'resume'),'PT409');
   await update('mexico',await row(),'schedule');assert.equal((await list('mexico','due')).total,0);
  });
  await t.test('waiting and resume do not approve or complete an outstanding review',async()=>{
   await update('mexico',await row(),'waiting');assert.equal((await list('mexico','waiting')).total,1);
   assert.equal((await list()).total,1);await update('mexico',await row(),'resume');assert.equal((await list('mexico','waiting')).total,0);
  });
  await t.test('handoff checks current independent decision rights and blocks stealing',async()=>{
   const r=await row();await denied(()=>update('colleague',r),'PT409');
   for(const user of ['reader','germany','outsider'])await denied(()=>update('mexico',r,'handoff',user),'PT409');
   const names=await rpc('admin_work_candidates',['mexico',false,'person','actor',['root']]);
   assert.deepEqual([...names].sort(),['colleague','mexico','root']);
   await update('mexico',r,'handoff','colleague');assert.equal((await list('colleague','mine')).total,1);
   await denied(async()=>update('mexico',await row()),'PT409');await update('root',await row('root'),'handoff',null);
  });
  await t.test('erasing targets and actors cannot receive or write tasks',async()=>{
   await grant('blocked','MX','people');await denied(async()=>update('mexico',await row(),'handoff','blocked'),'PT409');await denied(async()=>update('blocked',await row()));
   const r=await row();await denied(()=>rpc('admin_work_update',['mexico',null,r.kind,r.id,r.revision,r.work_revision,'take',null,false,null]));
  });
  await t.test('source changes invalidate pending input and old follow-up timing',async()=>{
   await update('mexico',await row(),'schedule',null,'2026-01-01T10:00:00Z');const old=await row();
   await pg.exec("update profiles set display_name='Changed synthetic member' where user_id='actor'");
   await denied(()=>update('mexico',old),'PT409');assert.equal((await list('mexico','due')).total,0);
  });
  await t.test('country move cannot move previous notes or follow-up into the new team',async()=>{
   await pg.exec("update country_admin_work set note='Private Mexico note' where source_id='actor';update profiles set place_country_code='DE' where user_id='actor'");
   assert.equal((await list()).total,0);const r=(await list('germany')).rows.find(r=>r.id==='actor');assert.equal(r.assigned_to,null);assert.equal(r.follow_up_at,null);
   assert.ok(!JSON.stringify(await history('germany')).includes('Private Mexico note'));
   await pg.exec("update profiles set place_country_code='MX' where user_id='actor'");
  });
  await t.test('history combines ledgers without exposing foreign or global events to country staff',async()=>{
   await pg.exec("insert into admin_audit_log(actor_user_id,action,entity_type,entity_id,reason,outcome) values('root','profile_verify','profile','actor','Synthetic verification','failed');insert into country_admin_events(country,area,kind,source_id,actor,action,reason) values('DE','people','person','peer','germany','edit','Private DE reason')");
   const mx=await history();assert.ok(mx.rows.some(r=>r.action==='task.take'));assert.ok(mx.rows.every(r=>r.country==='MX'&&r.area==='people'));
   const all=await history('root');assert.ok(all.rows.some(r=>r.outcome==='failed'));assert.ok(all.rows.some(r=>r.reason==='Private DE reason'));
   assert.ok((await history('root','MX','people','mexico')).rows.every(r=>r.actor==='mexico'));
   assert.ok(!JSON.stringify(mx).includes('Private DE reason'));
  });
  await t.test('completed manual profile work leaves open filters and cannot be confused with verification',async()=>{
   const s=await rpc('country_admin_source',['mexico',false,'person','actor',true]);
   await rpc('country_admin_save_work',['mexico',false,'person','actor',s.item.revision,s.work.revision,'reviewed',false,s.work.note]);
   assert.equal((await list()).total,0);assert.equal((await list('mexico','done')).total,1);
   assert.equal((await pg.query("select verified from profiles where user_id='actor'")).rows[0].verified,false);
  });
  await t.test('a revoked member receives neither names nor events or writes',async()=>{
   await grant('mexico','MX','people',true,false);await denied(()=>list());await denied(()=>history());
   await denied(()=>rpc('admin_work_candidates',['mexico',false,'person','actor',['root']]));await grant('mexico','MX','people');
  });
  await t.test('stable paging retains events with equal times and includes total beyond one page',async()=>{
   await pg.exec("insert into country_admin_events(country,area,kind,source_id,actor,action,reason) select 'MX','people','person','actor','pager','edit','Synthetic history '||i from generate_series(1,65)i");
   const a=await history('root',null,null,'pager',0),b=await history('root',null,null,'pager',1),c=await history('root',null,null,'pager',2);
   assert.equal(a.total,65);assert.equal(a.rows.length,30);assert.equal(new Set([...a.rows,...b.rows,...c.rows].map(r=>r.id)).size,65);
  });
  await t.test('app reviews respect country, draft and blocked-owner boundaries; publication closes the task',async()=>{
   await grant('apps-mx','MX','apps');await grant('apps-de','DE','apps');
   const id=randomUUID(),draft=randomUUID(),blocked=randomUUID();
   await pg.query("insert into app_catalog_entries(id,owner_user_id,content,status) values($1,'owner',jsonb_build_object('name','Test App','publisherCountry','MX'),'pending'),($2,'owner',jsonb_build_object('name','Private Draft','publisherCountry','MX'),'draft'),($3,'blocked',jsonb_build_object('name','Blocked App','publisherCountry','MX'),'pending')",[id,draft,blocked]);
   assert.equal((await list('apps-mx')).total,1);assert.equal((await list('apps-de')).total,0);
   const app=(await list('apps-mx')).rows[0];await update('apps-mx',app,'take');
   await denied(()=>update('apps-de',app));
   await pg.query("update app_catalog_entries set status='approved',revision=revision+1 where id=$1",[id]);
   assert.equal((await list('apps-mx')).total,0);assert.equal((await list('apps-mx','done')).total,1);
   await denied(async()=>update('apps-mx',(await list('apps-mx','done')).rows[0]),'PT409');
  });
  await t.test('service tasks retain scoped cases, notes, handoff and the existing case editor',async()=>{
   const cmd=(who,admin,action,scope=null,payload={})=>rpc('service_command',[who,admin,action,scope,payload]);
   const mx=(await cmd('root',true,'openScope',null,{country:'MX',service:'location'})).id;
   const market=(await cmd('root',true,'openScope',null,{country:'MX',service:'market'})).id;
   for(const [who,scope]of[['service-mx',mx],['service-peer',mx],['service-market',market]])await cmd('root',true,'member',scope,{userId:who,active:true});
   const id=randomUUID();await pg.query("insert into conversations(id,sender_id,receiver_id,listing_title) values($1,'customer','cinegenius-support','Test rental')",[id]);
   await pg.query("insert into service_cases(id,scope_id,requester_id,listing_title,notes) values($1,$2,'customer','Test rental','PRIVATE NOTES')",[id,mx]);
   assert.equal((await list('service-mx')).total,1);assert.equal((await list('service-market')).total,0);
   const task=(await list('service-mx')).rows[0];assert.ok(!JSON.stringify(task).includes('PRIVATE NOTES'));
   await denied(()=>rpc('admin_work_case_detail',['mexico',false,id]));await denied(()=>rpc('admin_work_case_detail',['service-market',false,id]));
   const detail=await rpc('admin_work_case_detail',['service-mx',false,id]);assert.equal(detail.row.notes,'PRIVATE NOTES');assert.equal(detail.row.title,'Test rental');
   await update('service-mx',task,'take');await denied(()=>update('service-mx',task,'waiting'),'PT409');
   await update('service-mx',(await list('service-mx')).rows[0],'waiting');assert.equal((await list('service-mx','waiting')).total,1);
   await update('service-mx',(await list('service-mx')).rows[0],'handoff','service-peer');assert.equal((await list('service-peer','mine')).total,1);
   await denied(async()=>update('service-peer',(await list('service-peer')).rows[0],'handoff','service-market'),'PT409');
   await update('service-peer',(await list('service-peer')).rows[0],'schedule',null,'2026-01-01T10:00:00Z');assert.equal((await list('service-peer','due')).total,1);
   const latest=await rpc('admin_work_case_detail',['service-peer',false,id]);
   await cmd('service-peer',false,'case',mx,{id,revision:latest.row.revision,status:'completed',notes:latest.row.notes,take:false});
   assert.equal((await list('service-peer')).total,0);assert.equal((await list('service-peer','done')).total,1);
   assert.equal((await rpc('admin_work_case_detail',['service-peer',false,id])).row.notes,'PRIVATE NOTES');
   assert.ok((await history('service-peer')).rows.some(r=>r.action==='task.handoff'&&r.title==='Test rental'));
   assert.ok(!(await history('service-market')).rows.some(r=>r.source_id===id));
   await cmd('root',true,'member',mx,{userId:'service-peer',active:false});await denied(()=>rpc('admin_work_case_detail',['service-peer',false,id]));
  });
  await t.test('existing account erasure removes source work and anonymizes departed staff without dropping follow-ups for others',async()=>{
   const before=(await pg.query("select count(*) n from country_admin_work where source_id='actor'")).rows[0].n;assert.ok(Number(before)>0);
   await rpc('country_admin_erase_account',['actor']);assert.equal(Number((await pg.query("select count(*) n from country_admin_work where source_id='actor'")).rows[0].n),0);
   await rpc('country_admin_erase_account',['mexico']);assert.equal(Number((await pg.query("select count(*) n from country_admin_events where actor='mexico'")).rows[0].n),0);
  });
  await t.test('new private functions are not callable by browser database roles',async()=>{
   for(const role of ['anon','authenticated']){
    const rows=await pg.query("select proname,has_function_privilege($1,p.oid,'EXECUTE') allowed from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname like 'admin_work_%'",[role]);
    assert.ok(rows.rows.length>=5);assert.ok(rows.rows.every(r=>!r.allowed));
   }
  });
 }finally{await pg.close();}
});

import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {emptyAppContent,appIdentities} from './app-catalog.ts';
let pg;
const company='c0000000-0000-4000-8000-000000000001',other='c0000000-0000-4000-8000-000000000002';
let sequence=1;
const id=()=>`a0000000-0000-4000-8000-${String(sequence++).padStart(12,'0')}`;
before(async()=>{
 pg=new PGlite();
 await pg.exec(`create role anon;create role authenticated;create role service_role;
 create table blocked(actor text primary key);
 create function workspace_team_file_actor_blocked(p_actor text) returns boolean language sql stable as $$ select exists(select 1 from blocked where actor=p_actor) $$;
 create table companies(id uuid primary key,owner_user_id text,name text,published boolean);
 create table company_members(company_id uuid,user_id text,role text,status text);
 create table profiles(user_id text primary key);
 create table media_assets(storage_path text primary key,reference_url text,owner_user_id text,source_type text,source_id text,mime_type text,constraint media_assets_source_type_check check(source_type in('profile')));
 create table service_review_grants(user_id text,kind text,country text,active boolean,can_decide boolean,constraint service_review_grants_kind_check check(kind in('support')));
 create table service_audit(actor text,action text,entity_id text);
 create function service_review_access(p_actor text,p_admin boolean,p_country text,p_kind text,p_decide boolean) returns boolean language sql stable as $$ select p_kind in('people','profile','company','location','market','job','project','news','community','report','support') and (p_admin or exists(select 1 from service_review_grants where user_id=p_actor and kind=p_kind and country=p_country and active and (not p_decide or can_decide))) $$;
 insert into companies values('${company}','owner','Own company',true),('${other}','other-owner','Other company',false);
 insert into profiles values('owner'),('editor'),('stranger');`);
 // Run the original catalog tables and complete command/browse bodies, not copies.
 const original=readFileSync(new URL('../supabase/migrations/20261204231021_apps_tools_catalog.sql',import.meta.url),'utf8');
 await pg.exec(original.split('-- Every asset request')[0]+'\nCOMMIT;');
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261205082509_app_catalog_profile_links.sql',import.meta.url),'utf8'));
});
after(()=>pg?.close());
async function tx(fn){await pg.exec('begin');try{await fn();}finally{await pg.exec('rollback');}}
async function command(actor,action,p={},admin=false){return (await pg.query('select app_catalog_command($1,$2,$3,$4) r',[actor,admin,action,JSON.stringify(p)])).rows[0].r;}
async function save(actor,association={kind:'person'},existing=null){const content={...emptyAppContent(),profileAssociation:association,name:'Test app',publisher:'Test publisher',summary:'Test summary',description:'Test description',publisherCountry:'DE',languages:['de'],links:{web:`https://example.com/${existing?.id||id()}`}};return command(actor,'save',{id:existing?.id||id(),revision:existing?.revision||0,content,submit:true,rights:true,identities:appIdentities(content)});}
const approve=app=>command('admin','review',{id:app.id,revision:app.revision,status:'approved',reviewed:true},true);
async function shelf(user=null,co=null){return (await pg.query('select app_catalog_profile($1,$2) r',[user,co])).rows[0].r;}
async function denied(fn,code){await pg.exec('savepoint denied');await assert.rejects(fn,{code});await pg.exec('rollback to savepoint denied');}

test('personal app appears only after approval, solely on its owner, with no identity payload',()=>tx(async()=>{
 let app=await save('owner');assert.equal((await shelf('owner')).total,0);
 app=await approve(app);const shown=await shelf('owner');assert.equal(shown.total,1);assert.equal(shown.rows[0].id,app.id);assert.equal(shown.rows[0].content.profileAssociation,undefined);assert.equal(shown.rows[0].owner_user_id,undefined);
 assert.equal((await shelf('stranger')).total,0);assert.equal((await shelf('owner',company)).total,0);
 const edited=await save('owner',null,app);assert.equal(edited.status,'pending');assert.equal((await shelf('owner')).total,0);await approve(edited);assert.equal((await shelf('owner')).total,0);
}));
test('an account without a profile can submit; personal placement activates only when that profile exists',()=>tx(async()=>{
 await approve(await save('no-profile'));assert.equal((await shelf('no-profile')).total,0);
 await pg.exec("insert into profiles values('no-profile')");assert.equal((await shelf('no-profile')).total,1);
}));
test('historical entries stay unlinked and catalog never discloses association identifiers',()=>tx(async()=>{
 const app=await save('owner',{kind:'company',companyId:company});await approve(app);
 const catalog=(await pg.query('select app_catalog_browse($1) r',[JSON.stringify({id:app.id})])).rows[0].r;
 assert.equal(catalog.rows[0].content.profileAssociation,undefined);assert.equal((await shelf(null,company)).total,1);assert.equal((await shelf('owner')).total,0);
 await pg.query("update app_catalog_entries set content=content-'profileAssociation' where id=$1",[app.id]);assert.equal((await shelf('owner')).total,0);assert.equal((await shelf(null,company)).total,0);
}));
test('company options and saves allow owners and accepted editors, not pending members or fake owner roles',()=>tx(async()=>{
 for(const [role,status,allowed] of [['admin','accepted',true],['editor','accepted',true],['manager','accepted',true],['member','accepted',false],['owner','accepted',false],['admin','pending',false],['admin','rejected',false]]){
  await pg.exec('delete from company_members');await pg.query('insert into company_members values($1,$2,$3,$4)',[company,'editor',role,status]);
  const options=await command('editor','profileOptions');assert.equal(options.companies.some(c=>c.id===company),allowed,role+status);
  if(allowed){const app=await approve(await save('editor',{kind:'company',companyId:company}));assert.ok((await shelf(null,company)).rows.some(row=>row.id===app.id));}
  else await denied(()=>save('editor',{kind:'company',companyId:company}),'PT422');
 }
 assert.deepEqual((await command('owner','profileOptions')).companies.map(c=>c.id),[company]);
 await denied(()=>save('owner',{kind:'company',companyId:other}),'PT422');
}));
test('revoked company permission blocks approval and removes previously approved placement on the next read',()=>tx(async()=>{
 await pg.query("insert into company_members values($1,'editor','admin','accepted')",[company]);
 const approved=await approve(await save('editor',{kind:'company',companyId:company}));const pending=await save('editor',{kind:'company',companyId:company});
 await pg.exec('delete from company_members');assert.equal((await shelf(null,company)).total,0);await denied(()=>approve(pending),'PT422');
 // Explicitly switching to own placement can recover an entry; no data-loss dead end.
 assert.equal((await save('editor',{kind:'person'},approved)).status,'pending');
}));
test('hidden or removed companies and erased actors cannot produce a profile shelf',()=>tx(async()=>{
 await approve(await save('owner',{kind:'company',companyId:company}));
 await pg.query('update companies set published=false where id=$1',[company]);assert.equal((await shelf(null,company)).total,0);
 await pg.query('update companies set published=true where id=$1',[company]);assert.equal((await shelf(null,company)).total,1);
 await pg.exec("insert into blocked values('owner')");assert.equal((await shelf(null,company)).total,0);await denied(()=>command('owner','profileOptions'),'42501');
 await pg.exec('delete from blocked');await pg.query('delete from companies where id=$1',[company]);assert.equal((await shelf(null,company)).total,0);
}));
test('association shape cannot target another person or smuggle extra IDs, including direct database commands',()=>tx(async()=>{
 for(const association of [{kind:'person',userId:'stranger'},{kind:'company',companyId:company,userId:'stranger'},{kind:'company',companyId:'invalid'},{kind:'other'},'person',[],true])await denied(()=>save('owner',association),'PT422');
}));
test('profile slots remain bounded and every nonapproved state remains hidden',()=>tx(async()=>{
 for(let i=0;i<8;i++)await approve(await save('owner'));
 assert.equal((await shelf('owner')).total,8);assert.equal((await shelf('owner')).rows.length,6);
 for(const status of ['draft','pending','changes_requested','rejected','hidden']){await pg.query('update app_catalog_entries set status=$1',[status]);assert.equal((await shelf('owner')).total,0);}
}));
test('anonymous/authenticated database roles have no direct access to profile lookups or choices',()=>tx(async()=>{
 for(const role of ['anon','authenticated'])for(const signature of ['app_catalog_profile(text,uuid)','app_catalog_company_access(text,uuid)','app_catalog_profile_association_valid(text,jsonb)']){
  assert.equal((await pg.query('select has_function_privilege($1,$2,\'EXECUTE\') allowed',[role,signature])).rows[0].allowed,false);
 }
 for(const signature of ['app_catalog_profile(text,uuid)','app_catalog_company_access(text,uuid)','app_catalog_profile_association_valid(text,jsonb)'])assert.equal((await pg.query('select has_function_privilege(\'service_role\',$1,\'EXECUTE\') allowed',[signature])).rows[0].allowed,true);
}));

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentFixture,bridgeSQL} from './test-support/account-shots-active-fixture.mjs';
const sql=n=>readFileSync(new URL('../supabase/migrations/'+n,import.meta.url),'utf8');
test('migration preserves existing OIDs/ACLs/owners, tables, guards and runtime settings; full rollback restores the catalog',async()=>{
 const h=await currentFixture();try{
  await h.pg.exec('CREATE TABLE IF NOT EXISTS projects(id uuid PRIMARY KEY,title text,created_by text);ALTER TABLE conversations ALTER COLUMN receiver_id DROP NOT NULL;');
  await h.pg.exec(bridgeSQL());for(const f of ['20261207170529_account_personal_cleanup.sql','20261207174500_account_unaccepted_team_invites.sql'])await h.pg.exec(sql(f));await h.approve();
  const functions=()=>h.rows("SELECT p.oid::text id,p.oid::regprocedure::text name,p.proowner::text owner,p.proacl::text acl,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('public','account_erasure_private','workspace_team_file_purge_private') AND p.prokind='f' ORDER BY p.oid");
  const tables=()=>h.rows("SELECT oid::text id,relname,relowner::text owner,relacl::text acl,relrowsecurity,relforcerowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY oid");
  const guards=()=>h.rows("SELECT oid::text id,tgenabled,pg_get_triggerdef(oid) definition FROM pg_trigger ORDER BY oid");
  const runtime=async()=>{const result={};for(const t of ['account_erasure_private.policy','account_erasure_private.active_runtime','account_erasure_private.team_runtime','workspace_team_file_working_runtime','workspace_team_file_purge_private.runtime'])result[t]=await h.rows('SELECT * FROM '+t);return result;};
  const before={functions:await functions(),tables:await tables(),guards:await guards(),runtime:await runtime()};
  await h.pg.exec('BEGIN');await h.pg.exec(sql('20261209225331_browser_workspace_projects.sql').replace(/^BEGIN;$/m,'').replace(/COMMIT;\s*$/,''));
  const after=await functions(),changed=[];
  for(const f of before.functions){const next=after.find(x=>x.id===f.id);assert.ok(next,f.name);assert.equal(next.owner,f.owner);assert.equal(next.acl,f.acl);if(next.definition!==f.definition)changed.push(f.name);}
  assert.deepEqual(changed.sort(),['workspace_team_file_working_v1(text,text,text,jsonb)','workspace_teams_v1(text,text,jsonb)','account_erasure_private.personal_cleanup(uuid,uuid)','workspace_team_file_purge_worker(text,uuid,uuid,jsonb)','account_erasure_private.fingerprint()','workspace_team_file_purge_private.fingerprint()'].sort());
  const afterTables=await tables(),afterGuards=await guards();for(const t of before.tables)assert.deepEqual(afterTables.find(x=>x.id===t.id),t);for(const g of before.guards)assert.deepEqual(afterGuards.find(x=>x.id===g.id),g);
  assert.deepEqual(await runtime(),before.runtime);assert.equal(await h.value('SELECT account_erasure_private.active_ready() v'),false,'unreviewed catalog must fail closed');
  for(const role of ['anon','authenticated'])assert.equal(await h.value("SELECT bool_or(has_table_privilege($1,oid,'SELECT,INSERT,UPDATE,DELETE')) v FROM pg_class WHERE relnamespace='public'::regnamespace AND relname LIKE 'workspace_team_browser_%' AND relkind='r'",[role]),false);
  const fp=await h.value('SELECT workspace_team_file_browser_fingerprint() v');await h.pg.exec("ALTER TABLE workspace_team_browser_projects ALTER COLUMN title SET DEFAULT 'SYNTHETIC changed'");assert.notEqual(await h.value('SELECT workspace_team_file_browser_fingerprint() v'),fp);
  await h.pg.exec('ROLLBACK');assert.deepEqual(await functions(),before.functions);assert.deepEqual(await tables(),before.tables);assert.deepEqual(await guards(),before.guards);assert.deepEqual(await runtime(),before.runtime);
 }finally{await h.close();}
});

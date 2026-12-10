/** Real local migration/rollback against synthetic reconstructed current schema. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
test('migration preserves existing identities/ACLs/runtime pins and rolls back fully',async()=>{
 const f=await createWorkspaceBrowserFixture({library:true,collaboration:false}),h=f.h;
 const fn=()=>h.rows("SELECT p.oid::int, p.proname, p.proowner::int, p.proacl::text, md5(pg_get_functiondef(p.oid)) body FROM pg_proc p WHERE p.pronamespace IN('public'::regnamespace,'account_erasure_private'::regnamespace,'workspace_team_file_purge_private'::regnamespace) AND p.prokind='f' ORDER BY p.oid");
 const tables=()=>h.rows("SELECT c.oid::int,c.relname,c.relowner::int,c.relacl::text,c.relrowsecurity FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind IN('r','v') ORDER BY c.oid");
 const policy=()=>Promise.all(['account_erasure_private.active_runtime','account_erasure_private.team_runtime','workspace_team_file_purge_private.runtime','workspace_team_file_working_runtime','account_erasure_private.team_review','account_erasure_private.shot_review'].map(t=>h.rows('SELECT to_jsonb(t) row FROM '+t+' t')));
 const before=await fn(),beforeTables=await tables(),beforePolicy=await policy();await h.pg.exec('BEGIN');
 try{const sql=readFileSync('supabase/migrations/20261210142248_workspace_project_collaboration_context.sql','utf8').replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');await h.pg.exec(sql);const after=new Map((await fn()).map(r=>[r.oid,r])),changed=[];
  for(const old of before){const row=after.get(old.oid);assert.ok(row,old.proname);for(const key of ['proname','proowner','proacl'])assert.equal(row[key],old[key],old.proname+':'+key);if(row.body!==old.body)changed.push(old.proname);}
  assert.deepEqual(changed.sort(),['workspace_team_files_v1','workspace_team_file_working_v1','workspace_team_file_purges_v1','workspace_team_file_browser_project','workspace_team_file_browser_v1','workspace_teams_v1','workspace_team_file_reconcile_v2','workspace_team_upload_disposition','workspace_team_file_working_disposition','workspace_team_file_restore_scope','workspace_team_file_restore_ack','workspace_team_draft_access','workspace_team_file_browser_account_cleanup'].sort());
  const afterTables=new Map((await tables()).map(r=>[r.oid,r]));for(const old of beforeTables)assert.deepEqual(afterTables.get(old.oid),old);
  assert.deepEqual(await policy(),beforePolicy);
  for(const role of ['anon','authenticated'])assert.equal(await h.value("SELECT count(*)::int v FROM pg_proc p WHERE p.proname LIKE 'workspace_team_file_browser_collaboration_%' AND has_function_privilege($1,p.oid,'EXECUTE')",[role]),0);
 }finally{await h.pg.exec('ROLLBACK');}
 assert.deepEqual(await fn(),before);assert.deepEqual(await tables(),beforeTables);assert.deepEqual(await policy(),beforePolicy);await f.close();
});

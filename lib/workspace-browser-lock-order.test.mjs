/** Synthetic PostgreSQL fixture; no hosted/customer calls. Real cross-session
 * scheduling is recorded separately in the linked incident report. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';

test('lock-order migration changes one body, preserves authority and fully rolls back',async()=>{
 const f=await createWorkspaceBrowserFixture({library:true,collaboration:true,planning:true}),h=f.h;
 const functions=()=>h.rows("SELECT oid::int,proname,proowner::int,proacl::text,prosecdef,proconfig,pg_get_functiondef(oid) body FROM pg_proc WHERE pronamespace IN('public'::regnamespace,'account_erasure_private'::regnamespace,'workspace_team_file_purge_private'::regnamespace) AND prokind='f' ORDER BY oid");
 const tables=()=>h.rows("SELECT oid::int,relname,relowner::int,relacl::text,relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace ORDER BY oid");
 const controls=()=>Promise.all(['account_erasure_private.active_runtime','account_erasure_private.team_runtime','workspace_team_file_purge_private.runtime','workspace_team_file_working_runtime','account_erasure_private.schema_review','account_erasure_private.team_review','account_erasure_private.policy'].map(t=>h.rows('SELECT to_jsonb(t) row FROM '+t+' t')));
 try{
  const old=await functions(),oldTables=await tables(),oldControls=await controls();
  await h.pg.exec('BEGIN');
  try{
   await h.pg.exec(readFileSync('supabase/migrations/20261210220531_workspace_browser_project_lock_order.sql','utf8').replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,''));
   const after=await functions(),changed=[];assert.equal(after.length,old.length);
   for(let i=0;i<old.length;i++){
    const {body:beforeBody,...beforeMeta}=old[i],{body:afterBody,...afterMeta}=after[i];
    assert.deepEqual(afterMeta,beforeMeta);if(beforeBody!==afterBody)changed.push(after[i].proname);
   }
   assert.deepEqual(changed,['workspace_team_file_browser_project']);
   assert.deepEqual(await tables(),oldTables);assert.deepEqual(await controls(),oldControls);
   await assert.rejects(()=>h.value('SELECT to_jsonb(workspace_team_file_browser_project($1,$2)) v',['user_Synthetic','ffffffff-ffff-4fff-8fff-ffffffffffff']),e=>e.code==='PT404');
  }finally{await h.pg.exec('ROLLBACK');}
  assert.deepEqual(await functions(),old);assert.deepEqual(await tables(),oldTables);assert.deepEqual(await controls(),oldControls);
 }finally{await f.close();}
});

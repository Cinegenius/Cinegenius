import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServiceOffersDb} from './test-support/service-offers-fixture.mjs';

test('service access: busy admission is distinct from revocation, with unchanged bodies and rights',async t=>{
 const h=await createServiceOffersDb({accessFix:false}),pg=h.pg;
 const functions=['service_access','service_command','service_offer_command'];
 const snapshot=async()=> (await pg.query("select proname,pg_get_functiondef(oid) definition,proacl::text acl,prosecdef,proconfig from pg_proc where pronamespace='public'::regnamespace and proname=any($1) order by proname",[functions])).rows;
 const before=await snapshot();
 const old='IF NOT pg_try_advisory_xact_lock_shared(hashtextextended(\'account-erasure:\'||p_actor,0)) OR public.workspace_team_file_actor_blocked(p_actor) THEN ';
 const replacement='IF NOT pg_try_advisory_xact_lock_shared(hashtextextended(\'account-erasure:\'||p_actor,0)) THEN RAISE EXCEPTION \'service_busy\' USING errcode=\'55P03\'; END IF; IF public.workspace_team_file_actor_blocked(p_actor) THEN ';
 const execute=async sql=>{await pg.exec('SET ROLE service_role');try{return await pg.exec(sql);}finally{await pg.exec('RESET ROLE');}};
 try{
  await pg.exec(readFileSync('supabase/migrations/20261204161646_service_access_busy.sql','utf8'));
  await t.test('only admission error classification changes; grants and security remain exact',async()=>{
   const after=await snapshot();assert.equal(after.length,3);
   assert.deepEqual(after,before.map(row=>({...row,definition:row.definition.replace(old,replacement)})));
  });
  await t.test('contended reads cannot run and return retryable 55P03, never a false permission denial',async()=>{
   // Isolated PGlite cannot provide separate concurrent sessions. Force only the
   // real PostgreSQL lock-acquisition boundary to fail, then run the real bodies.
   await pg.exec("CREATE OR REPLACE FUNCTION pg_catalog.pg_try_advisory_xact_lock_shared(bigint) RETURNS boolean LANGUAGE sql VOLATILE AS $$ SELECT coalesce(current_setting('test.service_lock_busy',true),'false') <> 'true' $$; SET test.service_lock_busy='true';");
   for(const sql of ["select service_command('root',true,'overview',null,'{}')","select service_offer_command('root',true,'list','{}')","select service_access('root',true,null)"]){
    await assert.rejects(()=>execute(sql),e=>e.code==='55P03'&&e.message==='service_busy');
   }
   await pg.exec("SET test.service_lock_busy='false';");
   await execute("select service_command('root',true,'overview',null,'{}');select service_offer_command('root',true,'list','{}');");
  });
  await t.test('blocked accounts and unassigned staff are still rejected',async()=>{
   for(const actor of ['erased-team-actor','unassigned']){
    await assert.rejects(()=>execute(`select service_offer_command('${actor}',${actor==='erased-team-actor'},'list','{}')`),e=>e.code==='42501');
   }
   await assert.rejects(()=>execute("select service_command('erased-team-actor',true,'overview',null,'{}')"),e=>e.code==='42501');
   assert.equal(await h.value("select service_access('erased-team-actor',true,null) v"),false);
  });
  await t.test('anonymous and authenticated callers cannot invoke private service RPCs',async()=>{
   for(const role of ['anon','authenticated']){
    await pg.exec('SET ROLE '+role);
    try{await assert.rejects(()=>pg.exec("select service_command('root',true,'overview',null,'{}')"),e=>e.code==='42501');}
    finally{await pg.exec('RESET ROLE');}
   }
  });
 }finally{await h.close();}
});

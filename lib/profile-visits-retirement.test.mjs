import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextResponse} from 'next/server.js';
import {PGlite} from '@electric-sql/pglite';

test('old profile-visit requests disclose no visit information and never access auth or storage',async()=>{
 const code=ts.transpileModule(readFileSync(new URL('../app/api/profile-views/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',code)(name=>{assert.equal(name,'next/server');return {NextResponse};},mod,mod.exports);
 for(let i=0;i<3;i++) {const response=await mod.exports.GET();assert.equal(response.status,410);assert.deepEqual(await response.json(),{code:'profile_views_retired'});assert.match(response.headers.get('cache-control'),/no-store/);}
});

test('visit retirement removes both histories, prevents old writers and preserves erasure references and other data',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(`create role anon; create role authenticated; create role service_role;
   create table public.profile_views(id int,profile_id text,viewer_id text,viewed_at timestamptz);
   create table public.profile_view_daily(profile_id text,viewer_id text,viewed_on date);
   create table public.profile_image_likes(profile_id text,liker_id text);
   insert into profile_views values(1,'owner','visitor',now()),(2,'other','visitor',now());
   insert into profile_view_daily values('owner','visitor',current_date);
   insert into profile_image_likes values('owner','visitor');
   grant all on profile_views,profile_view_daily to service_role;
   alter table profile_views enable row level security;
   alter table profile_view_daily enable row level security;`);
  const before=(await pg.query("select oid,relname,relacl::text,relrowsecurity from pg_class where relname in ('profile_views','profile_view_daily') order by relname")).rows;
  const sql=readFileSync(new URL('../supabase/migrations/20261208082551_retire_profile_visits.sql',import.meta.url),'utf8');
  for(let i=0;i<2;i++){
   await pg.exec(sql);
   await pg.exec(`set role service_role; insert into profile_views values(3,'owner','cached-client',now()); insert into profile_view_daily values('owner','cached-client',current_date); reset role;`);
   for(const table of ['profile_views','profile_view_daily'])assert.equal((await pg.query(`select count(*)::int as n from ${table}`)).rows[0].n,0);
  }
  const after=(await pg.query("select oid,relname,relacl::text,relrowsecurity from pg_class where relname in ('profile_views','profile_view_daily') order by relname")).rows;
  assert.deepEqual(after,before);
  assert.equal((await pg.query('select count(*)::int as n from profile_image_likes')).rows[0].n,1);
  assert.equal((await pg.query("select has_function_privilege('anon','public.discard_retired_profile_visit()','execute') as allowed")).rows[0].allowed,false);
  // The existing erasure worker's DELETEs continue to be safe and idempotent.
  await pg.exec("delete from profile_views where viewer_id='visitor'; delete from profile_view_daily where profile_id='owner';");
 }finally{await pg.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";

test("Spotlight blog permissions, moderation, private replies and bounded pages in isolated PostgreSQL",async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema storage; create table storage.objects(bucket_id text,name text);
    create table profiles(user_id text primary key, display_name text, slug text unique);
    create table user_settings(user_id text primary key, ghost_mode boolean, profile_visibility text);
    create table blocks(blocker_id text,blocked_id text);
    create table media_assets(storage_path text primary key,reference_url text,owner_user_id text,source_id text,source_type text);
    create table projects(id uuid primary key,created_by text,poster_url text);
    create table private_form_drafts(user_id text,form_key text,draft_data jsonb);
    create table admin_audit_log(actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
    create function project_media_has_rights(jsonb,text) returns boolean language sql as $$ select true $$;
    create function readable_media_asset(text,text) returns table(storage_path text) language sql as $$ select $1 $$;
  `);
  for (const migration of [
    "20261228161638_focus_media",
    "20261228161703_focus_submissions",
    "20261228161750_focus_unused_upload",
    "20261228173255_focus_references",
    "20261228221346_focus_other_kind",
    "20261228233628_focus_blog",
  ]) {
    await db.exec(readFileSync(new URL("../supabase/migrations/"+migration+".sql",import.meta.url),"utf8"));
  }
  await db.exec(readFileSync(new URL("../supabase/tests/focus_blog.sql",import.meta.url),"utf8"));
  const result = await db.query("select count(*)::int as remaining from profiles");
  assert.equal(result.rows[0].remaining,0,"the entire probe must roll back");
});

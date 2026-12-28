import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const sql = name => readFileSync(new URL("../supabase/migrations/" + name + ".sql", import.meta.url), "utf8");
const details = sql("20261223193348_showreel_details");
const detailsBody = details.replace(/^begin;\s*/, "").replace(/\s*commit;\s*$/, "");
const metadata = {
  description: "Une journée à Lyon.\nAu crépuscule.", project: "La ville", role: "Lumière", year: "2026", coverTime: 0.25,
  credits: [{ name: "Alex" }, { name: "Luz", href: "/profile/user_A-b" }, { name: "Film", href: "/companies/film-production" }],
};
let pg;
const one = async (query, args = []) => (await pg.query(query, args)).rows[0];
const id = randomUUID(), other = randomUUID();
const posterMissing = "/api/media/owner/"+"f".repeat(32)+".webp";
before(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema storage;
    create table storage.objects(bucket_id text, name text, primary key(bucket_id,name));
    create table companies(id uuid primary key,owner_user_id text,published boolean,logo_url text,cover_url text,portfolio_images text[],website text,social_links jsonb);
    create table profiles(user_id text primary key, display_name text, avatar_url text, cover_image_url text, profile_images jsonb, portfolio_images text[],
      website_url text,updated_at timestamptz default now(),video_links text[] not null default '{}',reel_url text,showreel_url text);
    create table company_equipment(id uuid primary key);
    create table company_members(company_id uuid,user_id text,role text,status text);
    create table organizations(id uuid primary key,owner_user_id text,moderation_status text);
    create table organization_members(organization_id uuid,user_id text,role text,status text);
    create table user_settings(user_id text primary key,ghost_mode boolean, profile_visibility text);
    create table friendships(sender_id text,receiver_id text,status text);
    create table blocks(blocker_id text,blocked_id text);
    grant usage on schema storage to service_role;
    grant select,insert,update,delete on all tables in schema public, storage to service_role;`);
  // Install the real media ledger, current projector, binder, privacy reader
  // and both later projector patches. No network, live objects or real users.
  const media = sql("20261027180000_protected_media");
  const org = sql("20261103170000_organizations_and_news");
  const privacy = sql("20261118205822_member_profile_visibility");
  const news = sql("20261120230314_news_gallery_and_legacy_expiry");
  await pg.exec(media.slice(media.indexOf("create table if not exists public.media_assets"), media.indexOf("create or replace function public.bind_media_source")));
  await pg.exec(org.slice(org.indexOf("create or replace function public.source_image_urls"), org.indexOf("do $$declare relation text;", org.indexOf("create or replace function public.source_image_urls"))));
  await pg.exec("create trigger bind_private_media after insert or update on companies for each row execute function bind_media_source()");
  await pg.exec("create trigger bind_private_media after insert or update on profiles for each row execute function bind_media_source()");
  await pg.exec(privacy.slice(privacy.indexOf("create or replace function public.readable_media_asset"), privacy.indexOf("create or replace view public.public_community_media")));
  await pg.exec(news.slice(news.indexOf("do $patch$"), news.indexOf("end $patch$;") + "end $patch$;".length));
  await pg.exec(sql("20261208104331_schools_and_academies"));
  for (const name of ["20261118012642_profile_art_reservations_foundation", "20261118131126_profile_art_atomic_profile_save",
    "20261118133702_profile_art_canonical_image_refs", "20261118140047_profile_art_permanent_deletion"]) await pg.exec(sql(name));
  const links = sql("20261216081419_profile_external_links");
  await pg.exec(links.slice(0, links.indexOf("-- Catalogue save")) + "commit;");
  await pg.query("insert into companies(id,owner_user_id,published) values ($1,'owner',true),($2,'owner',true)", [id,other]);
  const art = async () => (await pg.query("select oid,proname,proacl,proowner from pg_proc where proname in ('profile_art_save_profile','profile_art_save_profile_v2') order by proname")).rows;
  const previous = await art();
  await pg.exec(sql("20261223185644_company_portfolio_videos"));
  const guard = () => one("select oid,proacl,proowner,proconfig,prosecdef,prosrc from pg_proc where oid='public.guard_portfolio_videos()'::regprocedure");
  const original = await guard();
  // Rehearse the incremental migration over an actual old-format pair.
  await pg.exec("begin");
  try {
    const legacy = { title: "Before upgrade", after: await upload(), before: await upload("owner","b") };
    await save([legacy]);
    await pg.exec(detailsBody);
    assert.deepEqual((await one("select portfolio_videos from companies where id=$1",[id])).portfolio_videos,[legacy]);
    await save([{...legacy,...metadata}]);
    assert.equal(await read(legacy.after),800);
  } finally { await pg.exec("rollback"); }
  assert.deepEqual(await guard(), original);
  await pg.exec(details);
  const current = await guard();
  assert.notEqual(current.prosrc,original.prosrc);
  assert.deepEqual({...current,prosrc:original.prosrc},original);
  assert.deepEqual(await art(),previous);
  await pg.query("update companies set social_links=$1 where id=$2", [{vimeo_showreel:"https://vimeo.com/321", instagram:"channel"},id]);
  await pg.exec(sql("20261228230350_profile_company_video_reels"));
  assert.deepEqual(await art(),previous);
  assert.deepEqual(await guard(),current);
  assert.deepEqual(await one("select video_reels,social_links from companies where id=$1",[id]),
    {video_reels:null,social_links:{vimeo_showreel:"https://vimeo.com/321",instagram:"channel"}});
});
after(async () => pg?.close());
const fixture = run => async () => {
  await pg.exec("begin;set local role service_role");
  try { await run(); } finally { await pg.exec("rollback"); }
};
async function denied(action, expected = ["PT400","PT403","23514"]) {
  await pg.exec("savepoint rejected");
  try { await assert.rejects(action, err => expected.includes(err.code)); }
  finally { await pg.exec("rollback to savepoint rejected; release savepoint rejected"); }
}
async function upload(user = "owner", digest = "a", present = true, scope = "company") {
  const path = user + "/" + randomUUID().replaceAll("-", "") + ".webp", poster = "/api/media/" + path;
  await pg.query(`insert into media_assets(storage_path, reference_url, owner_user_id, mime_type, portfolio_clip_sha256, portfolio_clip_bytes, portfolio_clip_scope)
      values($1,$2,$3,'image/webp',$4,$5,$6)`, [path, poster, user, digest?.repeat(64), digest ? 800 : null, digest ? scope : null]);
  await pg.query("insert into storage.objects values('protected-media',$1)", [path]);
  if (present) await pg.query("insert into storage.objects values('school-clips-v1',$1)", [path.slice(0,-5) + ".mp4"]);
  return poster;
}
const save = (videos, company = id) => pg.query("update companies set portfolio_videos=$1::jsonb where id=$2", [JSON.stringify(videos), company]);
const read = async (poster, viewer = null) => {
  const row = await one(`select readable_portfolio_clip($1,$2) bytes,
    exists(select 1 from readable_media_asset(substr($1,12),$2)) visible`, [poster,viewer]);
  assert.equal(row.visible, row.bytes !== null, "poster and clip permissions differ");
  return row.bytes;
};

test("additive upgrade keeps existing companies, unrelated media projections and server-only grants", fixture(async () => {
  assert.deepEqual((await one("select portfolio_videos from companies limit 1")).portfolio_videos, []);
  for (const [kind,item,expected] of [
    ["company",{logo_url:"L",cover_url:"C",portfolio_images:["P"],portfolio_videos:[{before:"B",after:"A"}]},["A","B","C","L","P"]],
    ["organization",{logo_url:"L",school_details:{cover:"C",images:["I"]}},["C","I","L"]],
    ["organization_entry",{image_url:"I",image_gallery:["G"]},["G","I"]],
    ["profile",{avatar_url:"A",profile_images:[{url:"P"}],portfolio_videos:[{after:"V"}]},["A","P","V"]],
  ]) assert.deepEqual((await one("select source_image_urls($1,$2) result", [kind,item])).result.sort(),expected);
  for (const actor of ["anon","authenticated","service_role"]) for (const fn of ["guard_portfolio_videos()","readable_portfolio_clip(text,text)"]) {
    assert.equal((await one("select has_function_privilege($1,$2,'execute') ok",[actor,fn])).ok, actor === "service_role");
  }
}));

test("unbound videos are private, both sides track publication, blocking, removal and deletion", fixture(async () => {
  const after = await upload(), before = await upload("owner","b");
  const pair = [{ title:"", before, after }];
  assert.equal(await read(after), null);
  assert.equal(await read(after,"other"), null);
  assert.equal(await read(after,"owner"), 800);
  await save(pair);
  for (const p of [after,before]) assert.equal(await read(p),800);
  await pg.exec("insert into blocks values('owner','blocked')");
  assert.equal(await read(after,"blocked"),null);
  await pg.query("update companies set published=false where id=$1",[id]);
  assert.equal(await read(before),null);
  assert.equal(await read(before,"owner"),800);
  await pg.query("update companies set published=true where id=$1",[id]);
  await save([{title:"Single",after}]);
  assert.equal(await read(before,"owner"),null);
  assert.equal(await read(after),800);
  await denied(() => save(pair,other));
  await denied(() => save(pair));
  await pg.query("delete from companies where id=$1",[id]);
  assert.equal(await read(after),null);
}));

test("only an authorized uploader can contribute a new clip, a retained clip keeps its company", fixture(async () => {
  const after = await upload("peer"), pair = [{title:"",after}];
  await denied(() => save(pair));
  await pg.query("insert into company_members values($1,'peer','manager','accepted')",[id]);
  await save(pair);
  assert.deepEqual(await one("select source_type,source_id from media_assets where reference_url=$1",[after]), {source_type:"company",source_id:id});
  await pg.exec("delete from company_members");
  await save([{title:"Updated",after}]);
  await denied(() => save(pair,other));
  await denied(() => pg.query("update companies set portfolio_images=array[$1] where id=$2",[after,id]));
  await denied(() => pg.query("update companies set logo_url=$1 where id=$2",[after,id]));
  await denied(() => pg.query("update media_assets set source_type='profile',source_id='owner' where reference_url=$1",[after]));
  assert.equal(await read(after),800);
}));

test("new companies bind both clips on insert and keep regular portfolio images in the same statement", fixture(async () => {
  const after = await upload(), before = await upload("owner","b"), photo = await upload("owner",null,false);
  await pg.query("insert into companies(id,owner_user_id,published,portfolio_videos,portfolio_images) values($1,'owner',true,$2,array[$3])",
    [randomUUID(), JSON.stringify([{title:"Test",after,before}]), photo]);
  assert.equal((await one("select count(*)::int n from media_assets where source_type='company'")).n, 3);
  assert.equal(await read(after),800);
  assert.equal(await read(before),800);
}));

test("missing files, regular images, same video uploaded twice and malformed entries never bind", fixture(async () => {
  const after = await upload(), duplicate = await upload(), missing = await upload("owner","b",false), image = await upload("owner",null);
  const item = {title:"",after};
  for (const payload of [[{...item,after:image}], [{...item,after:missing}], [{...item,before:duplicate}],
    [{...item,before:after}], [{...item,before:null}], [{...item,after:"https://example.org/x"}], [{...item,extra:"x"}],
    [{...item,title:"t".repeat(101)}], [item,item], Array(7).fill(item), [{after}], [null]]) {
    await denied(() => save(payload));
  }
  assert.equal((await one("select count(*)::int n from media_assets where source_type is not null")).n,0);
}));

const upsert = (videos, user = "owner") => pg.query(`
  insert into profiles(user_id,display_name,portfolio_videos) values ($1,'Name',$2)
  on conflict(user_id) do update set portfolio_videos=excluded.portfolio_videos`, [user, JSON.stringify(videos)]);

test("metadata updates preserve private ownership, visibility and the exact original clip pair", fixture(async () => {
  for (const scope of ["profile","company"]) {
    const after = await upload("owner","a",true,scope), before = await upload("owner","b",true,scope);
    const write = scope === "profile" ? upsert : save;
    const legacy = {title:"",after,before};
    const entry = {...legacy,...metadata};
    await write([legacy]);
    await write([entry]);
    const row = scope === "profile" ? await one("select portfolio_videos from profiles where user_id='owner'")
      : await one("select portfolio_videos from companies where id=$1",[id]);
    assert.deepEqual(row.portfolio_videos,[entry]);
    assert.equal(await read(before),800);
    assert.equal(await read(after),800);
    await pg.exec("insert into blocks values('owner','viewer')");
    assert.equal(await read(before,"viewer"),null);
    await pg.exec("delete from blocks");
    await write([{...legacy,coverTime:0}]);
    await write([{...legacy,coverTime:60}]);
    await write([legacy]);
    await write([]);
    assert.equal(await read(before,"owner"),null);
    assert.equal(await read(after),null);
    await denied(() => write([entry]));
  }
}));

test("invalid details and noncanonical links are refused by the database without binding uploads", fixture(async () => {
  const after = await upload(), base = {title:"",after};
  for (const change of [
    {project:"x".repeat(121)}, {project:[]}, {project:"a\nb"}, {role:"x".repeat(101)}, {role:"a\tb"}, {role:null},
    {description:"x".repeat(601)}, {description:"x\ty"}, {description:{}}, {year:2025}, {year:null}, {year:"abcd"}, {year:"200"},
    {coverTime:"5"}, {coverTime:null}, {coverTime:-1}, {coverTime:60.001}, {credits:null}, {credits:{}}, {credits:[null]},
    {credits:Array(9).fill({name:"A"})}, {credits:[{}]}, {credits:[{name:" "}]}, {credits:[{name:"x".repeat(101)}]},
    {credits:[{name:"A",extra:true}]}, {credits:[{name:"A",href:null}]}, {credits:[{name:"A",href:123}]},
    ...["https://cinegenius.co/profile/name","/profile/name/","/profile/..","//evil.invalid","/companies/x?y","/profile/a%2fb",
      "/companies/x#link","/companies/a/b","/profile/"+"a".repeat(129)].map(href => ({credits:[{name:"A",href}]})),
  ]) await denied(() => save([{...base,...change}]),["PT400"]);
  assert.equal((await one("select source_type from media_assets where reference_url=$1",[after])).source_type,null);
  await denied(() => pg.exec(detailsBody),["P0001"]);
  await save([{...base,project:"p".repeat(120),role:"r".repeat(100),description:"d".repeat(600),credits:Array(8).fill({name:"a".repeat(100)})}]);
}));

test("private owner previews and profile upserts inherit current visibility, friendship, ghost and blocks", fixture(async () => {
  const after = await upload("owner","a",true,"profile"), before = await upload("owner","b",true,"profile");
  const pair = [{ title:"", before, after }];
  assert.equal(await read(after,"owner"),800);
  assert.equal(await read(after),null);
  await upsert(pair);
  await upsert([{...pair[0],title:"Updated"}]);
  assert.equal(await read(after),800);
  assert.equal(await read(before),800);
  await pg.exec("insert into user_settings values('owner',false,'members')");
  assert.equal(await read(after),null);
  assert.equal(await read(after,"viewer"),800);
  await pg.exec("update user_settings set profile_visibility='private'; insert into friendships values('viewer','owner','pending')");
  assert.equal(await read(after,"viewer"),null);
  await pg.exec("update friendships set status='accepted'");
  assert.equal(await read(after,"viewer"),800);
  await pg.exec("insert into blocks values('viewer','owner')");
  assert.equal(await read(before,"viewer"),null);
  await pg.exec("delete from blocks; update user_settings set ghost_mode=true");
  assert.equal(await read(after,"viewer"),null);
  assert.equal(await read(after,"owner"),800);
  await pg.exec("update user_settings set ghost_mode=false,profile_visibility='public'; update profiles set display_name=' '");
  assert.equal(await read(after),null);
  await upsert([]);
  assert.equal(await read(after,"owner"),null);
  await denied(() => upsert(pair));
}));

test("personal clips cannot cross profiles, company or ordinary photo fields even before assignment", fixture(async () => {
  const after = await upload("owner","a",true,"profile"), item = [{title:"",after}];
  await denied(() => save(item));
  await denied(() => upsert(item,"peer"));
  const company = await upload();
  await denied(() => upsert([{title:"",after:company}]));
  await upsert(item);
  await denied(() => save(item));
  await denied(() => pg.query("update profiles set avatar_url=$1",[after]));
  await denied(() => pg.query("update profiles set profile_images=$1",[JSON.stringify([{url:after}])]));
  assert.equal(await read(after),800);
  await pg.exec("delete from profiles");
  assert.equal(await read(after),null);
}));

for (const version of [1,2]) test("avatar writer v" + version + " atomically saves videos, links and a single claim", fixture(async () => {
  const after = await upload("owner","b",true,"profile");
  const entry = [{title:"Test",after,...metadata}];
  const art = randomUUID(), media = randomUUID(), request = randomUUID();
  await pg.exec("reset role; update profile_art_private.settings set enabled=true");
  await pg.query(`insert into profile_art_private.artworks(id,kind,illustration_key,source_sha256,media_key,state,identity_review,identity_reviewed_at)
    values($1,'avatar',$2,$3,$4,'ready','synthetic fixture only',now())`,[art,"a".repeat(64),"b".repeat(64),media]);
  const lease=(await one("select profile_art_lease('owner','avatar',$1,0,$2) result",[art,request])).result;
  await pg.exec("set local role service_role");
  const choices=[{kind:"avatar",token:lease.token,revision:lease.revision,requestKey:randomUUID()}];
  const query=version===1 ? "select profile_art_save_profile($1,$2,$3,null,$4,true) result" :
    "select profile_art_save_profile_v2($1,$2,$3,null,$4,true,'[]'::jsonb) result";
  const url = "https://www.youtube.com/watch?v=AbCdEF_0-12";
  const payload = {display_name:"Test", portfolio_videos:entry, profile_links:[{label:"Site",url:"https://example.org/"}],
    video_reels:[{url,title:"Version "+version}], video_links:[url], reel_url:url, showreel_url:url};
  const args=["owner",payload,choices,request];
  await denied(() => one(query,["owner",{...payload,portfolio_videos:[{title:"",after:posterMissing}]},choices,request]));
  assert.equal(await read(after),null);
  const {result}=await one(query,args);
  assert.equal(result.avatar_url,"/profile-art/v2/avatar-"+media+".webp");
  assert.deepEqual(result.portfolio_videos,entry);
  assert.deepEqual(result.profile_links,payload.profile_links);
  assert.deepEqual(result.video_reels,payload.video_reels);
  assert.deepEqual(result.video_links,[url]);
  assert.equal(result.showreel_url,url);
  assert.equal(result.reel_url,url);
  assert.equal(await read(after),800);
  assert.deepEqual((await one(query,args)).result,result);
  await denied(() => one(query,["owner",payload,choices,randomUUID()]),["PT409"]);
  await pg.exec("reset role");
  assert.equal((await one("select count(*)::int n from profile_art_private.claims where user_id='owner'")).n,1);
}));

test("legacy writes stay intact until conversion and cannot restore a removed reel", fixture(async () => {
  const youtube = {url:"https://www.youtube.com/watch?v=AbCdEF_0-12",title:"First"};
  const vimeo = {url:"https://vimeo.com/5678/privateHash",title:""};
  const reels = [youtube,vimeo,{url:"https://vimeo.com/42",title:"Third"}];
  const saveProfile = value => pg.query("update profiles set video_reels=$1 where user_id='owner'",[JSON.stringify(value)]);
  const saveCompany = value => pg.query("update companies set video_reels=$1 where id=$2",[JSON.stringify(value),id]);
  const person = () => one("select video_reels,video_links,reel_url,showreel_url from profiles where user_id='owner'");
  const company = () => one("select video_reels,social_links from companies where id=$1",[id]);
  await pg.exec("insert into profiles(user_id,showreel_url) values('owner','old-profile')");
  assert.deepEqual(await person(), {video_reels:null,video_links:[],reel_url:null,showreel_url:"old-profile"});
  await saveProfile(reels);
  await saveCompany(reels);
  assert.deepEqual(await person(), {video_reels:reels,video_links:reels.map(reel=>reel.url),reel_url:youtube.url,showreel_url:youtube.url});
  assert.deepEqual(await company(), {video_reels:reels,social_links:{instagram:"channel",vimeo_showreel:vimeo.url}});
  await saveProfile([]);
  await saveCompany([youtube]);
  await pg.exec("update profiles set showreel_url='old-profile',video_links=array['stale'],reel_url='old'");
  await pg.query("update companies set social_links=$1 where id=$2",[{instagram:"new",vimeo_showreel:"stale"},id]);
  assert.deepEqual(await person(), {video_reels:[],video_links:[],reel_url:null,showreel_url:null});
  assert.deepEqual(await company(), {video_reels:[youtube],social_links:{instagram:"new"}});
  await saveCompany([]);
  assert.deepEqual(await company(), {video_reels:[],social_links:{instagram:"new"}});
  await denied(()=>pg.exec("update profiles set video_reels=null"),["23514"]);
  for (const role of ["anon","authenticated","service_role"]) {
    assert.equal((await one("select has_function_privilege($1,'public.sync_video_reels()','execute') ok",[role])).ok, role==="service_role");
  }
}));

test("database rejects malformed media, arbitrary destinations, duplicates and excess links for both writers", fixture(async () => {
  await pg.exec("insert into profiles(user_id) values('owner')");
  const reel = {url:"https://vimeo.com/5678",title:"A"};
  const boundary = Array.from({length:12}, (_,index) => ({url:"https://vimeo.com/"+(index+1), title:"x".repeat(100)}));
  for (const table of ["profiles","companies"]) {
    const write = value => pg.query("update "+table+" set video_reels=$1",[JSON.stringify(value)]);
    for (const value of [null,{},[null],[{}],[{url:reel.url}],[{...reel,extra:"x"}],[{...reel,title:"x".repeat(101)}],
      [{...reel,title:"line\nbreak"}],[{...reel,title:3}],[reel,reel],[...boundary,reel],
      ...["javascript:alert(1)","https://vimeo.com/channel","https://vimeo.com/01","https://vimeo.com/9?foo=1",
        "https://vimeo.com/1/"+"a".repeat(65),"https://www.youtube.com/watch?v=tooShort","https://vimeo.com.evil.invalid/123"]
        .map(url=>[{...reel,url}])]) await denied(()=>write(value),["23514"]);
    await write(boundary);
  }
}));

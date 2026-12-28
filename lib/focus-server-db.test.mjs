import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";

const original = {kind:"script",title:"A title",intro:"An idea",body:"",paypal:"https://paypal.me/MyFilm"};
const project = "10000000-0000-4000-8000-000000000002";
const portrait = "/api/media/author/"+"a".repeat(32)+".webp";
const photo = "/api/media/focus/author/"+"b".repeat(32)+".webp";
const video = "/api/media/focus/author/"+"c".repeat(32)+".mp4";

test("submission, publication and revocation in isolated PostgreSQL", async t => {
  const db = new PGlite();
  t.after(()=>db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema storage; create table storage.objects(bucket_id text,name text);
    create table profiles(user_id text primary key, display_name text, slug text);
    create table user_settings(user_id text primary key, ghost_mode boolean, profile_visibility text);
    create table blocks(blocker_id text, blocked_id text);
    create table media_assets(storage_path text primary key, reference_url text, owner_user_id text, source_id text, source_type text, readable boolean);
    create table projects(id uuid primary key, created_by text, poster_url text);
    create table private_form_drafts(user_id text,form_key text,draft_data jsonb);
    create table admin_audit_log(actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
    create function project_media_has_rights(jsonb,text) returns boolean language sql as $$ select true $$;
    create function readable_media_asset(text,text) returns table(storage_path text) language sql as $$
      select a.storage_path from public.media_assets a where a.storage_path=$1 and a.readable;
    $$;
    insert into profiles values('author','A member','member'),('other','Another member','other');
    insert into user_settings values('author',false,'public');
    insert into projects values('${project}','author',null);
    insert into media_assets values('${portrait.slice(11)}','${portrait}','author','author','profile',true);
  `);
  for (const file of ["20261228161638_focus_media","20261228161703_focus_submissions","20261228161750_focus_unused_upload"]) {
    await db.exec(readFileSync(new URL("../supabase/migrations/"+file+".sql",import.meta.url),"utf8"));
  }
  await db.exec(`
    insert into focus_media(owner_id,reference_url,storage_path,mime_type,byte_size) values
      ('author','${photo}','author/${"3".repeat(32)}.webp','image/webp',30),
      ('author','${video}','author/${"4".repeat(32)}.mp4','video/mp4',30);
  `);
  const query=async(sql,...params)=>(await db.query(sql,params)).rows;
  const send=async(actor,editor,command)=>(await query("select apply_focus_command($1,$2,$3) entry",actor,editor,command))[0].entry;
  const change=(row,status,editor,extra={},actor=editor?"admin":"author")=>
    send(actor,editor,{id:row.id,revision:row.revision,status,...extra});
  const create=(content=original,extra={})=>send("author",false,{status:"new",rights:true,content,...extra});
  const visible=(id,viewer=null,highlights=false)=>query("select * from focus_publications($1,$2,$3)",viewer,id,highlights);
  const open=async(reference,viewer=null,admin=false)=>(await query("select focus_media_visible('author',$1,$2,$3) ok",reference,viewer,admin))[0].ok;
  const fail=(promise,code)=>assert.rejects(promise,error => error.code===code);
  const approve=async row=>{
    row=await change(row,"review",true);
    row=await change(row,"sent",true);
    row=await change(row,"pending",false);
    return change(row,"ok",false,{rights:true});
  };

  await t.test("no anonymous, normal member or service can directly edit the protected tables",async()=>{
    for (const role of ["anon","authenticated","service_role"]) {
      await db.exec("set role "+role);
      try {
        await fail(query("select * from focus_submissions"),"42501");
        await fail(query("update focus_submissions set status='live'"),"42501");
        await fail(query("select * from focus_history"),"42501");
        if (role!=="service_role") {
          await fail(create(),"42501");
          await fail(visible(null),"42501");
          await fail(query("select * from focus_queue('other',true)"),"42501");
          await fail(query("select * from focus_private.focus_queue('other',true)"),"42501");
          await fail(open(photo),"42501");
        } else assert.deepEqual(await visible(null),[]);
      } finally { await db.exec("reset role"); }
    }
  });

  await t.test("a private preview is shown only to its author and editorial staff",async()=>{
    await fail(create(original,{rights:false}),"PT422");
    await fail(create(original,{projectId:"22222222-0000-4000-8000-000000000000"}),"PT422");
    await db.exec("set role service_role");
    try {
      let row=await create();
      assert.equal((await create()).id,row.id);
      assert.deepEqual(await visible(row.id),[]);
      assert.deepEqual(await query("select * from focus_queue('other',false)"),[]);
      assert.equal((await query("select * from focus_queue('admin',true)")).length,1);
      await fail(change(row,"review",true,{},"author"),"PT403");
      await fail(change(row,"archive",false,{},"other"),"PT403");
      await fail(change(row,"live",true),"PT403");
      await fail(change(row,"live",false),"PT403");
      row=await change(row,"review",true);
      await fail(change(row,"question",true),"PT422");
      row=await change(row,"question",true,{message:"A private editor question"});
      row=await change(row,"review",false,{message:"Private member reply"});
      row=await change(row,"edit",true);
      row=await change(row,"edit",true,{content:{...original,title:"Edited version"}});
      row=await change(row,"sent",true);
      assert.equal(row.messages.length,2);
      const previous=await change(row,"pending",false);
      await fail(change(previous,"ok",false,{rights:true,content:{...original,paypal:"https://paypal.me/His"}}),"PT422");
      await fail(change(previous,"ok",true),"PT403");
      await fail(change(previous,"ok",false),"PT403");
      row=await change(previous,"review",false,{message:"Requested change"});
      row=await change(row,"sent",true);
      row=await change(row,"pending",false);
      await fail(change(previous,"ok",false,{rights:true}),"PT409");
      row=await change(row,"ok",false,{rights:true});
      assert.ok(row.approved_at);
      assert.deepEqual(await visible(row.id),[]);
      await fail(change(row,"live",false),"PT403");
      await fail(change(row,"live",true,{},"author"),"PT403");
      await fail(change(row,"live",true,{content:{...original,paypal:"https://paypal.me/TheirFilm"}}),"PT422");
      row=await change(row,"live",true,{highlight:true});
      const [post]=await visible(row.id);
      assert.equal(post.content.title,"Edited version");
      assert.equal(post.content.paypal,original.paypal);
      assert.deepEqual(Object.keys(post).sort(),["author","content","highlight","id","published_at","slug"]);
      assert.ok(!JSON.stringify(post).includes("private"));
      row=await change(row,"edit",true);
      assert.equal(row.approved_at,null);
      assert.deepEqual(await visible(row.id),[]);
      await fail(change(row,"live",true),"PT403");
      row=await change(row,"archive",false);
      await fail(change(row,"review",true),"PT422");
    } finally { await db.exec("reset role"); }
    const history=await query("select * from focus_history where status='ok'");
    assert.equal(history[0].acknowledged_content.title,"Edited version");
    assert.ok(!(JSON.stringify(await query("select * from admin_audit_log"))).includes("private"));
  });

  await t.test("scheduled stories respect server time, user blocks, privacy and later changes of project ownership",async()=>{
    let row=await approve(await create({...original,title:"Timed edition",image:portrait},{projectId:project}));
    await fail(change(row,"planned",false,{scheduledAt:"2099-01-01T00:00:00Z"}),"PT403");
    await fail(change(row,"planned",true,{scheduledAt:"2001-01-01T00:00:00Z"}),"PT422");
    row=await change(row,"planned",true,{scheduledAt:"2099-01-01T00:00:00Z"});
    assert.deepEqual(await visible(row.id),[]);
    await query("update focus_submissions set release_at=now()-interval '1 minute' where id=$1",row.id);
    assert.equal((await visible(row.id)).length,1);
    assert.equal((await query("select status from focus_queue('author',false,$1)",row.id))[0].status,"live");
    await db.exec("update user_settings set ghost_mode=true");
    assert.deepEqual(await visible(row.id),[]);
    await db.exec("update user_settings set ghost_mode=false,profile_visibility='members'");
    assert.deepEqual(await visible(row.id,"author"),[]);
    await db.exec("update user_settings set profile_visibility='public'; insert into blocks values('blocked','author'),('author','other')");
    for (const viewer of ["other","blocked"]) assert.deepEqual(await visible(row.id,viewer),[]);
    assert.equal((await visible(row.id,"reader")).length,1);
    await db.exec("update media_assets set readable=false");
    assert.deepEqual(await visible(row.id),[]);
    await db.exec("update media_assets set readable=true; update projects set created_by='another'");
    assert.deepEqual(await visible(row.id),[]);
    await change(row,"archive",false);
  });

  await t.test("editors may select a cover from this submission's gallery, never from a separate private upload",async()=>{
    const unsubmitted="/api/media/focus/author/"+"d".repeat(32)+".webp";
    await query("insert into focus_media(owner_id,reference_url,storage_path,mime_type,byte_size) values('author',$1,$2,'image/webp',40)",
      unsubmitted,"author/"+"6".repeat(32)+".webp");
    const content={...original,title:"Cover selection",photos:[photo]};
    let row=await create(content);
    row=await change(row,"review",true);
    row=await change(row,"edit",true);
    await fail(change(row,"edit",true,{content:{...content,image:unsubmitted}}),"PT422");
    await fail(change(row,"sent",true,{content:{...content,image:unsubmitted,photos:[photo,unsubmitted]}}),"PT422");
    row=await change(row,"sent",true,{content:{...content,image:photo}});
    assert.equal(row.content.image,photo);
    assert.equal(await open(unsubmitted,"admin",true),false);
    assert.deepEqual(await visible(row.id),[]);
    row=await change(row,"pending",false);
    row=await change(row,"ok",false,{rights:true});
    row=await change(row,"live",true);
    assert.equal((await visible(row.id))[0].content.image,photo);
    await change(row,"archive",false);
  });

  await t.test("only matching and active uploads enter a preview, public access follows the exact approved edition",async()=>{
    await fail(create({...original,clip:photo}),"PT422");
    await fail(create({...original,photos:[photo.replace("author","other")]}),"PT422");
    await fail(send("other",false,{status:"new",rights:true,content:{...original,image:photo}}),"PT422");
    assert.equal(await open(video,"admin",true),false);
    const submitted=await create({kind:"film",title:"Film",intro:"Intro",body:"Film synopsis",clip:video,photos:[photo]});
    assert.equal(await open(video,"admin",true),true);
    assert.equal(await open(video),false);
    let row=await approve(submitted);
    assert.equal(await open(video),false);
    await db.exec("update user_settings set profile_visibility='private'");
    await fail(change(row,"live",true),"PT422");
    await db.exec("update user_settings set profile_visibility='public'");
    row=await change(row,"live",true);
    assert.equal(await open(video),true);
    assert.equal(await open(photo),true);
    assert.equal(await open(photo,"blocked"),false);
    await db.exec("update focus_media set retired_at=now()");
    assert.deepEqual(await visible(row.id),[]);
    assert.equal(await open(photo),false);
    await db.exec("update focus_media set retired_at=null");
    await change(row,"archive",false);
    assert.equal(await open(video,"admin",true),false);
    assert.equal(await open(photo),false);
  });

  await t.test("only unbound uploads can be removed, and stale drafts cannot restore a retired file",async()=>{
    const fresh="/api/media/focus/author/"+"e".repeat(32)+".webp";
    const privatePath="author/"+"7".repeat(32)+".webp";
    const retire=async(url,confirm=false,author="author")=>
      (await query("select retire_focus_upload($1,$2,$3) path",author,url,confirm))[0].path;
    const save=(user,url)=>query("insert into private_form_drafts values($1,'focus:new',$2)",user,{photos:[url],image:url,clip:""});
    await query("insert into storage.objects values('protected-media',$1)",privatePath);
    await query("insert into focus_media(owner_id,reference_url,storage_path,mime_type,byte_size) values('author',$1,$2,'image/webp',40)",fresh,privatePath);
    for (const role of ["anon","authenticated"]) {
      await db.exec("set role "+role);
      try {
        await fail(retire(fresh),"42501");
        await fail(query("select * from focus_media"),"42501");
      } finally {await db.exec("reset role");}
    }
    await fail(save("other",fresh),"PT409");
    await save("author",fresh);
    assert.equal(await retire(fresh),null);
    await db.exec("update private_form_drafts set draft_data=null where form_key='focus:new'");
    await db.exec("set role service_role");
    try {
      assert.equal(await retire(photo),null); // still attached to an archived article
      assert.equal(await retire(video),null);
      assert.equal(await retire(fresh,false,"other"),null);
      assert.equal(await retire(fresh,true),null);
      assert.equal(await retire(fresh),privatePath);
      assert.equal(await retire(fresh,true),null); // object still present in private Storage
      assert.equal(await retire(fresh),privatePath);
    } finally {await db.exec("reset role");}
    await fail(save("author",fresh),"PT409");
    await fail(create({...original,image:fresh}),"PT422");
    await query("delete from storage.objects where name=$1",privatePath); // stand in for Storage API
    assert.equal(await retire(fresh,true),privatePath);
    assert.deepEqual(await query("select * from focus_media where reference_url=$1",fresh),[]);
  });

  await t.test("a failed audit prevents release, and the homepage only sees four highlighted stories",async()=>{
    for (let i=0;i<6;i++) {
      const row=await approve(await create({...original,title:"Spotlight "+i}));
      if (i===0) {
        await db.exec("alter table admin_audit_log add constraint reject_release check(action<>'focus.live') not valid");
        await fail(change(row,"live",true),"23514");
        assert.deepEqual(await visible(row.id),[]);
        await db.exec("alter table admin_audit_log drop constraint reject_release");
      }
      await change(row,"live",true,{highlight:i<5});
    }
    assert.equal((await visible(null)).length,6);
    const highlights=await visible(null,null,true);
    assert.equal(highlights.length,4);
    assert.ok(highlights.every(row=>row.highlight));
    await db.exec("delete from profiles where user_id='author'");
    assert.deepEqual(await visible(null),[]);
    assert.deepEqual(await query("select * from focus_history"),[]);
  });
});

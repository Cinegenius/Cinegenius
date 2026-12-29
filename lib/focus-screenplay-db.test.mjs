import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";

test("Spotlight screenplay permissions and lifecycle in isolated PostgreSQL",async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema storage; create table storage.objects(bucket_id text,name text);
    create table profiles(user_id text primary key, display_name text, slug text unique, positions text[], crew jsonb);
    create table user_settings(user_id text primary key, ghost_mode boolean, profile_visibility text);
    create table blocks(blocker_id text,blocked_id text);
    create table message_attachments(storage_path text);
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
  const rows=async(sql,...params)=>(await db.query(sql,params)).rows;
  const execAs=async(role,run)=>{
    await db.exec("set role "+role);
    try { return await run(); } finally { await db.exec("reset role"); }
  };
  const send=async(actor,editor,cmd)=>(await rows("select apply_focus_command($1,$2,$3) r",actor,editor,cmd))[0].r;
  const create=(content,actor="author")=>send(actor,false,{status:"new",rights:true,content});
  const step=(s,status,editor=true,extras={})=>send(editor?"staff":"author",editor,{id:s.id,revision:s.revision,status,...extras});
  const visible=async(s,viewer=null,feature=false)=>
    (await rows("select content from focus_publications($1,$2,$3)",viewer,s.id,feature))[0]?.content;
  const open=async(link,viewer=null,admin=false)=>
    (await rows("select focus_media_visible('author',$1,$2,$3) ok",link,viewer,admin))[0].ok;
  const retire=async(link,confirm=false)=>
    (await rows("select retire_focus_upload('author',$1,$2) path",link,confirm))[0].path;
  const fail=(promise,code)=>assert.rejects(promise,e=>e.code===code);
  const approve=async s=>{
    s=await step(s,"review");
    s=await step(s,"sent");
    s=await step(s,"pending",false);
    return step(s,"ok",false,{rights:true});
  };
  const publish=async content=>step(await approve(await create(content)),"live",true,{highlight:true});
  const media=(reference,path,mime="application/pdf",size=4194304)=>
    rows("insert into focus_media(owner_id,reference_url,storage_path,mime_type,byte_size) values('author',$1,$2,$3,$4)",reference,path,mime,size);
  let id=0;
  const hex=()=> (++id).toString(16).padStart(32,"0");
  const ref=(ext="pdf")=>"/api/media/focus/author/"+hex()+"."+ext;
  const path=(ext="pdf")=>"author/"+hex()+"."+ext;
  const pdf=async(audience="private")=>{
    const screenplay=ref(), storage=path();
    await media(screenplay,storage);
    return {screenplay,screenplayAudience:audience};
  };
  const script={kind:"script",title:"Script",body:"",intro:"A story"};
  await db.exec(`
    insert into profiles(user_id,display_name,slug) values ('author','A','a'),('reader','B','b'),('staff','C','c');
    insert into user_settings values ('author',false,'public'),('reader',false,'public');
  `);
  const photo=ref("webp"), clip=ref("mp4");
  await media(photo,path("webp"),"image/webp");
  await media(clip,path("mp4"),"video/mp4",3145728);
  const existing=await publish({...script,image:photo,photos:[photo],clip});
  const before=await visible(existing);
  await fail(media(ref(),path()),"23514");
  await db.exec(readFileSync(new URL("../supabase/migrations/20261229074751_focus_screenplay.sql",import.meta.url),"utf8"));
  await t.test("existing editions, WebP, MP4 and grants survive the migration",async()=>{
    await execAs("service_role",async()=>{
      assert.deepEqual(await visible(existing),before);
      assert.equal(await open(photo),true);
      assert.equal(await open(clip),true);
    });
    await fail(media(ref("mp4"),path("mp4"),"video/mp4",3145729),"23514");
    await fail(media(ref("webp"),path("webp"),"image/webp",4194305),"23514");
  });
  await t.test("the equipment kind preserves existing PDFs and keeps restricted downloads out of mixed stories",async()=>{
    const equipment={kind:"equipment",title:"On set",intro:"Costumes",body:"Repairing a seam"};
    await fail(create(equipment),"23514");
    const before={...script,...await pdf("private")};
    const edition=await publish(before);
    await db.exec(readFileSync(new URL("../supabase/migrations/20261229093000_focus_equipment_kind.sql",import.meta.url),"utf8"));
    assert.deepEqual(await visible(edition,"author"),before);
    assert.deepEqual(await visible(edition),script);
    await step(edition,"archive",false);
    const attachment=await pdf("members");
    await fail(create({...equipment,...attachment}),"23514");
    const mixed={...equipment,kind:"script",kinds:["equipment","script"],sections:{equipment:"Sewing machine"}};
    const live=await publish({...mixed,...attachment});
    assert.deepEqual(await visible(live),mixed);
    assert.deepEqual(await visible(live,"reader"),{...mixed,...attachment});
    assert.equal(await open(attachment.screenplay),false);
    assert.equal(await open(attachment.screenplay,"reader"),true);
    await step(live,"archive",false);
    await db.exec(readFileSync(new URL("../supabase/tests/focus_equipment.sql",import.meta.url),"utf8"));
    assert.equal((await rows("select * from profiles")).length,3);
  });
  await db.exec(readFileSync(new URL("../supabase/migrations/20261229133000_focus_submission_consent.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/20261229134600_focus_public_author.sql",import.meta.url),"utf8"));
  await t.test("only visible publications resolve to a profile and only signed-in readers get a recipient",async()=>{
    const lookup=(item,viewer=null)=>rows("select * from focus_public_author($1,$2)",viewer,item.id);
    const draft=await create({...script,title:"Hidden"});
    assert.deepEqual(await lookup(draft),[]);
    for(const role of ["anon","authenticated"]) await execAs(role,()=>fail(lookup(existing,"reader"),"42501"));
    await execAs("service_role",async()=>{
      assert.deepEqual(await lookup(existing),[{profile_key:"a",recipient:null}]);
      assert.deepEqual(await lookup(existing,"reader"),[{profile_key:"a",recipient:"author"}]);
      assert.deepEqual(await lookup(existing,"author"),[{profile_key:"a",recipient:null}]);
    });
    await db.exec("update profiles set slug=null where user_id='author'");
    assert.deepEqual(await lookup(existing),[{profile_key:"author",recipient:null}]);
    await db.exec("update profiles set slug='author' where user_id='reader'");
    assert.deepEqual(await lookup(existing),[{profile_key:null,recipient:null}]);
    await db.exec("update profiles set slug='b' where user_id='reader'; update profiles set slug='a' where user_id='author'");
    await db.exec("insert into blocks values('author','reader')");
    assert.deepEqual(await lookup(existing,"reader"),[]);
    await db.exec("delete from blocks; update user_settings set ghost_mode=true where user_id='author'");
    assert.deepEqual(await lookup(existing),[]);
    await db.exec("update user_settings set ghost_mode=false where user_id='author'");
    await step(draft,"archive",false);
  });
  await t.test("explicit submission consent still requires a separate editor and binds only this edition",async()=>{
    const content={...script,title:"Direct",...await pdf("members")};
    const cmd={status:"new",rights:true,publicationConsent:true,content};
    const consent=()=>send("author",false,cmd);
    for(const value of [false,null,"true"])
      await fail(send("author",false,{...cmd,publicationConsent:value}),"PT422");
    const entry=await consent();
    assert.equal(entry.status,"ok");
    assert.equal(entry.revision,2);
    assert.ok(entry.approved_at && entry.highlight);
    assert.equal((await consent()).id,entry.id);
    assert.deepEqual(await rows("select status,actor_id,editorial from focus_history where submission_id=$1 order by revision",entry.id),
      ["new","ok"].map(status=>({status,actor_id:"author",editorial:false})));
    assert.equal(await visible(entry),undefined);
    assert.equal(await visible(entry,null,true),undefined);
    await fail(step(entry,"live",false),"PT403");
    await fail(send("author",true,{id:entry.id,status:"live",revision:entry.revision}),"PT403");
    await fail(step(entry,"live",true,{publicationConsent:true}),"PT422");
    const live=await step(entry,"live");
    assert.equal((await visible(live)).title,content.title);
    assert.equal((await visible(live,null,true)).title,content.title);
    assert.equal(await open(content.screenplay),false);
    assert.equal(await open(content.screenplay,"reader"),true);
    await step(live,"archive",false);
    const legacy=await create({...script,title:"Review only"});
    assert.equal(legacy.status,"new");
    await fail(step(legacy,"live"),"PT403");
    const another=await send("author",false,{...cmd,content:{...script,title:"Review only"}});
    assert.notEqual(legacy.id,another.id);
    const edited=await step(await step(another,"edit"),"edit",true,{content:{...script,title:"Changed"}});
    assert.equal(edited.approved_at,null);
    await fail(step(edited,"live"),"PT403");
    assert.equal(await visible(edited),undefined);
  });
  await t.test("rollback-only SQL checks for all six audiences, download and moderation",async()=>{
    await db.exec(readFileSync(new URL("../supabase/tests/focus_screenplay.sql",import.meta.url),"utf8"));
    assert.equal((await rows("select * from profiles")).length,3);
  });
  await t.test("the text blog and its moderation remain independent of PDF permissions",async()=>{
    await db.exec(readFileSync(new URL("../supabase/tests/focus_blog.sql",import.meta.url),"utf8"));
    assert.equal((await rows("select * from profiles")).length,3);
  });
  await t.test("only the server can request a projection or assert an editor identity",async()=>{
    for (const role of ["anon","authenticated"]) await execAs(role,async()=>{
      await fail(open(photo,"staff",true),"42501");
      await fail(visible(existing,"author"),"42501");
      await fail(rows("select * from focus_media"),"42501");
      await fail(rows("select * from focus_queue('staff',true)"),"42501");
      await fail(create(script),"42501");
    });
    await execAs("service_role",async()=>{
      await fail(rows("select * from focus_submissions"),"42501");
      await fail(rows("select * from focus_private.focus_publications(null)"),"42501");
      await fail(rows("select focus_private.focus_screenplay_reader('reader','members')"),"42501");
    });
  });
  await t.test("reject malformed, mismatched, oversized or non-independent file names",async()=>{
    for (const args of [[ref(),path(),"application/pdf",4194305],[ref(),path(),"application/pdf",0],
      [ref(),path(),"application/msword"],[ref("webp"),path()],[ref(),path("webp")],
      [ref().replace("author","reader"),path()],[ref(),path().replace("author","reader")],
      [ref()+"?x=1",path()],[ref(),path().replace("author/","author/../")]]) {
      await fail(media(...args),"23514");
    }
    const same=path();
    await fail(media("/api/media/focus/"+same,same),"23514");
  });
  await t.test("PDF needs both fields, the script option, owner, correct MIME and an active record",async()=>{
    const attachment=await pdf();
    const item={...script,...attachment};
    for (const invalid of [
      {...script,screenplay:attachment.screenplay},{...script,screenplayAudience:"public"},
      {...item,screenplay:null},{...item,screenplay:""},{...item,screenplayAudience:null},
      {...item,screenplayAudience:["public"]},{...item,screenplayAudience:"everyone"},
      {...item,screenplay:photo},{...item,screenplay:clip},{...item,screenplay:attachment.screenplay+"?x=1"},
      {...item,kind:"self",body:"A writer"},{...item,kind:"self",body:"A writer",kinds:{script:true}},
      {...item,kind:"idea",kinds:["idea","other"]},
    ]) await fail(create(invalid),"23514");
    await fail(create(item,"reader"),"23514");
    await fail(create({...item,screenplay:ref()}),"PT422");
    for(const misused of [{image:attachment.screenplay},{clip:attachment.screenplay},{photos:[attachment.screenplay]}]) {
      await fail(create({...script,...misused}),"PT422");
    }
    assert.equal(await open(attachment.screenplay,"staff",true),false);
    await retire(attachment.screenplay);
    await fail(create(item),"PT422");
  });
  await t.test("editor can remove both fields but cannot add, replace, reattach or expand an audience",async()=>{
    const item={...script,...await pdf("writers")}, other=await pdf("writers");
    let row=await create(item);
    assert.equal((await create(item)).id,row.id);
    await fail(create({...item,screenplayAudience:"public"}),"PT422");
    await fail(create({...item,title:"Another presentation"}),"PT422");
    row=await step(await step(row,"review"),"edit");
    for (const content of [
      {...item,...other},{...item,screenplayAudience:"public"},{...item,screenplayAudience:"private"},
      {...script,screenplay:item.screenplay},{...script,screenplayAudience:"producers"},
    ]) await fail(step(row,"edit",true,{content}),"PT422");
    await fail(step(row,"edit",true,{content:{...item,kind:"idea"}}),"23514");
    row=await step(row,"edit",true,{content:{...item,title:"Edited title"}});
    assert.equal(row.content.screenplayAudience,"writers");
    row=await step(row,"edit",true,{content:script});
    assert.equal(await open(item.screenplay,"staff",true),false);
    assert.equal(await retire(item.screenplay),null);
    await fail(step(row,"edit",true,{content:item}),"PT422");
    await fail(step(row,"edit",true,{content:{...item,...other}}),"PT422");
    await fail(create({...item,screenplayAudience:"public"}),"PT422");
  });
  await t.test("role audiences require exact public occupation IDs with corresponding titles on every read",async()=>{
    const editions={};
    for (const group of ["writers","directors","producers"]) {
      editions[group]=await publish({...script,...await pdf(group),kind:"idea",kinds:["idea","script"]});
    }
    const setRole=(positions,crew)=>rows("update profiles set positions=$1,crew=$2 where user_id='reader'",positions,crew);
    const check=async allowed=>{
      for (const [group,row] of Object.entries(editions)) {
        const mayRead=allowed.includes(group);
        const result=await visible(row,"reader",true);
        assert.ok(result);
        assert.equal("screenplay" in result,mayRead,group);
        assert.equal("screenplayAudience" in result,mayRead,group);
        assert.equal(await open(row.content.screenplay,"reader"),mayRead,group);
      }
    };
    const writer={departmentId:"drehbuch",roleId:"drehbuch/Drehbuchautor*in"};
    const director={departmentId:"regie",roleId:"regie/Regisseur%2Fin"};
    const producer={departmentId:"produktion",roleId:"produktion/Produzent%2Fin"};
    await setRole(["Regisseur/in","Produzent/in"],{primaryOccupation:director,occupations:[producer]});
    await check(["directors","producers"]);
    await setRole(["Drehbuchautor*in"],{occupations:[writer]});
    await check(["writers"]);
    for (const settings of ["ghost_mode=true","ghost_mode=false,profile_visibility='private'"]) {
      await db.exec("update user_settings set "+settings+" where user_id='reader'");
      await check([]);
    }
    await db.exec("update user_settings set profile_visibility='public' where user_id='reader'");
    for (const crew of [
      {},null,{occupations:writer},{occupations:[{...writer,departmentId:"regie"}]},
      {occupations:[{...writer,roleId:"drehbuch/Drehbuchlektor*in"}]},
      {primaryOccupation:{...director,roleId:"regie/1.%20Regieassistenz"}},
      {occupations:[{...producer,roleId:"produktion/Casting%20Director"}]},
    ]) {
      await setRole(["Drehbuchautor*in","Drehbuchlektor*in","1. Regieassistenz","Casting Director"],crew);
      await check([]);
    }
    await setRole(["Catering"],{occupations:[director,producer,writer]});
    await check([]);
    await setRole(["Drehbuchautor*in"],{primaryOccupation:writer});
    await check(["writers"]);
    await setRole(["Drehbuchautor*in"],{});
    await check([]);
  });
  await t.test("permission changes affect direct URLs, featured projections, blocks and private profiles immediately",async()=>{
    const item={...script,...await pdf("members"),image:photo};
    const row=await execAs("service_role",()=>publish(item));
    const guest=await visible(row,null,true);
    assert.deepEqual(guest,{...script,image:photo});
    assert.equal(await open(photo),true);
    assert.equal(await open(item.screenplay,""),false);
    assert.equal(await open(item.screenplay,"  "),false);
    assert.equal(await open(item.screenplay,"reader"),true);
    assert.equal(await open(item.screenplay+"?viewer=author","reader"),false);
    assert.equal((await rows("select focus_media_visible('reader',$1,'reader',true) ok",item.screenplay))[0].ok,false);
    for (const pair of [["author","reader"],["reader","author"]]) {
      await rows("insert into blocks values ($1,$2)",...pair);
      assert.equal(await visible(row,"reader"),undefined);
      assert.equal(await open(item.screenplay,"reader"),false);
      await db.exec("delete from blocks");
    }
    await db.exec("update user_settings set ghost_mode=true where user_id='author'");
    assert.equal(await visible(row,"reader"),undefined);
    assert.equal(await open(item.screenplay,"reader"),false);
    await db.exec("update user_settings set ghost_mode=false where user_id='author'");
    assert.equal(await open(item.screenplay,"reader"),true);
    const edited=await step(row,"edit");
    assert.equal(await visible(edited,"reader"),undefined);
    assert.equal(await open(item.screenplay,"reader"),false);
    await fail(step(edited,"live"),"PT403");
    await fail(step(edited,"review",false,{content:item,message:"Test"}),"PT422");
    await step(edited,"no",true,{message:"Not selected"});
    assert.equal(await open(item.screenplay,"staff",true),false);
  });
  await t.test("the planned publication time and two approvals gate an explicitly public file",async()=>{
    const item={...script,...await pdf("public")};
    let row=await create(item);
    await fail(step(row,"live"),"PT403");
    await fail(send("author",true,{id:row.id,revision:row.revision,status:"review"}),"PT403");
    row=await approve(row);
    assert.equal(await open(item.screenplay),false);
    row=await step(row,"planned",true,{scheduledAt:new Date(Date.now()+86400000).toISOString()});
    assert.equal(await open(item.screenplay),false);
    assert.equal(await visible(row),undefined);
    await rows("update focus_submissions set release_at=now()-interval '1 second' where id=$1",row.id);
    assert.equal(await open(item.screenplay),true);
    await rows("update focus_media set retired_at=now() where reference_url=$1",item.screenplay);
    assert.equal(await open(item.screenplay),false);
    assert.equal(await visible(row),undefined);
  });
  await t.test("draft binding, unrelated message documents and storage tombstones are protected",async()=>{
    const link=ref(),storage=path();
    await media(link,storage);
    const save=(draft,owner="author")=>rows("insert into private_form_drafts values($1,'focus:new',$2)",owner,draft);
    const draft={screenplay:link,screenplayAudience:"private"};
    await save({screenplay:"",screenplayAudience:"private"});
    await save({title:"Older draft"});
    await save(draft);
    await fail(save(draft,"reader"),"PT409");
    await fail(save({screenplay:link}),"PT409");
    await fail(save({screenplayAudience:"public"}),"PT409");
    await fail(save({...draft,screenplayAudience:"everyone"}),"PT409");
    await fail(save({...draft,screenplay:photo}),"PT409");
    await fail(save({...draft,screenplay:ref()}),"PT409");
    assert.equal(await retire(link),null);
    assert.equal(await open(link,"staff",true),false);
    await db.exec("delete from private_form_drafts");
    await rows("insert into message_attachments values ($1)",storage);
    assert.equal(await retire(link),null);
    await db.exec("delete from message_attachments");
    await rows("insert into storage.objects values ('message-documents',$1)",storage);
    assert.equal(await retire(link,true),null);
    assert.equal(await retire(link),storage);
    await fail(save(draft),"PT409");
    assert.equal(await retire(link,true),null);
    await db.exec("delete from storage.objects");
    assert.equal(await retire(link,true),storage);
    assert.equal(await retire(link),null);
  });
  await t.test("profile deletion cascades through media, submissions and one-time bindings",async()=>{
    await db.exec("delete from profiles where user_id='author'");
    for (const table of ["focus_history","focus_media","focus_submissions"]) {
      assert.deepEqual(await rows("select 1 from "+table),[]);
    }
  });
});

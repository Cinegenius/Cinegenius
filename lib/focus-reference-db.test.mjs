import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";

function profile(id, role) {
  return {kind:"profile",id:id+"."+createHash("sha256").update("spotlight-profile:"+id).digest("hex"),label:id,role};
}
const self=profile("author","Writer"), camera=profile("guest","Camera"), edit=profile("editor","Editing");
const site={kind:"external",url:"https://cinema.org/films",label:"Website"};
const app={kind:"app",id:"movie",label:"Tool"}, animal={kind:"animal",id:"sheep",label:"Sheep"};
const content={kind:"script",title:"Moon",intro:"Sample",body:"",references:[self,site,camera,edit,app,animal]};

test("Spotlight profile consent and changes to links in isolated PostgreSQL",async t=>{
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
    insert into profiles select n,n,n from unnest(array['author','guest','editor','visitor']) n;
    insert into user_settings select user_id,false,'public' from profiles;
  `);
  for(const file of ["20261228161638_focus_media","20261228161703_focus_submissions","20261228161750_focus_unused_upload","20261228173255_focus_references"]){
    await db.exec(readFileSync(new URL("../supabase/migrations/"+file+".sql",import.meta.url),"utf8"));
  }
  const rows=async (sql,...args)=>(await db.query(sql,args)).rows;
  const fail=(promise,code)=>assert.rejects(promise,e=>e.code===code);
  const as=async(role,run)=>{
    await db.exec("set role "+role);
    try{return await run();}finally{await db.exec("reset role");}
  };
  const send=async(actor,admin,data)=>(await rows("select apply_focus_command($1,$2,$3) r",actor,admin,data))[0].r;
  const create=(item=content)=>send("author",false,{status:"new",rights:true,content:item});
  const step=(s,status,editor=true,extras={})=>send(editor?"staff":"author",editor,{id:s.id,revision:s.revision,status,...extras});
  async function publish(s,when){
    if(s.status!=="review")s=await step(s,"review");
    s=await step(s,"sent");
    s=await step(s,"pending",false);
    s=await step(s,"ok",false,{rights:true});
    return when?step(s,"planned",true,{scheduledAt:when}):step(s,"live",true,{highlight:true});
  }
  const mentions=(who="guest")=>rows("select * from focus_profile_mentions($1)",who);
  const stories=(who="guest",viewer=null)=>rows("select * from focus_profile_stories($1,$2)",who,viewer);
  const visible=async(s,viewer=null)=>(await rows("select * from focus_publications($1,$2,false)",viewer,s.id))[0]?.content;
  const decide=async(s,accept,who="guest")=>(await rows("select decide_focus_mention($1,$2,$3,$4) ok",who,s.id,s.revision,accept))[0].ok;
  const revise=async(s,refs,who="author")=>(await rows("select change_focus_references($1,$2,$3,$4::jsonb) ok",who,s.id,s.revision,JSON.stringify(refs)))[0].ok;
  const queue=async s=>(await rows("select * from focus_queue('author',false,$1)",s.id))[0];

  const other={kind:"other",title:"Open studio",intro:"An invitation",body:"Visit our workshop"};
  const existing=await create({...content,title:"Before the new kind"});
  const before=await queue(existing);
  await fail(create(other),"23514");
  await db.exec(readFileSync(new URL("../supabase/migrations/20261228221346_focus_other_kind.sql",import.meta.url),"utf8"));
  await t.test("the ninth kind preserves existing stories and still requires editorial and member approval",async()=>{
    assert.deepEqual(await queue(existing),before);
    await as("service_role",async()=>{
      for(const item of [other,{...other,kinds:["other","self"],sections:{other:"Our open studio"}},
        {...other,kinds:["other","film"],vimeo:"https://vimeo.com/123"},
        {...other,kind:"project",kinds:["other","project"],goal:500}]){
        const row=await create(item);
        assert.equal(await visible(row),undefined);
        await fail(step(row,"live"),"PT403");
        const published=await publish(row);
        assert.deepEqual(await visible(published),item);
        await step(published,"archive",false);
      }
    });
  });
  await t.test("other cannot bypass text, film, video-first, size or funding rules",async()=>{
    await as("service_role",async()=>{
      for(const patch of [{kind:"unknown"},{body:""},{kinds:["other","film"]},{videoFirst:true},
        {credits:"x".repeat(40000)},{goal:500},{raised:20},{purpose:"Studio"},{campaign:"https://example.org"},
        {paypal:"https://paypal.me/studio"},{until:"2027-02-01"}]){
        await fail(create({...other,...patch}),"23514");
      }
    });
  });
  await t.test("a film with only a named, dated screening can be approved, published and returned to review",async()=>{
    await as("service_role",async()=>{
      const showing={type:"screening",name:"Studio",date:"2028-02-29",time:"19:30"};
      const film={kind:"film",title:"On screen",intro:"A premiere",body:"A short film",
        facts:[{type:"award",name:"Festival",date:"2026"},showing]};
      const published=await publish(await create(film));
      assert.deepEqual(await visible(published),film);
      assert(await revise(published,[site]));
      assert.deepEqual((await queue(published)).content,{...film,references:[site]});
      assert.equal(await visible(published),undefined);
      const mixed={...film,kind:"project",kinds:["project","film"],goal:500};
      const other=await publish(await create(mixed));
      assert.deepEqual(await visible(other),mixed);
      await step(other,"archive",false);
      const video={kind:"film",title:"Video",intro:"Vimeo",body:"A film",vimeo:"https://vimeo.com/123"};
      const original=await publish(await create(video));
      assert.deepEqual(await visible(original),video);
      await step(original,"archive",false);
    });
  });
  await t.test("incomplete or impossible dates cannot waive film requirements, video priority or earlier content guards",async()=>{
    const film={kind:"film",title:"Cinema",intro:"A premiere",body:"A film"};
    const showing={type:"screening",name:"Cinema",date:"2028-02-29"};
    const rejected=[
      {},{facts:[]},{facts:showing},{facts:null},{facts:[null]},
      {facts:[{...showing,type:"agency"}]},{facts:[{...showing,type:"award"}]},
      {facts:[{...showing,name:""},{...showing,date:""}]},
      ...[" ","\t\n",123,null].map(name=>({facts:[{...showing,name}]})),
      ...["2027-02-29","2027-02-30","2027-13-01","2028","29.02.2028",null,20280229].map(date=>({facts:[{...showing,date}]})),
      {kind:"project",kinds:["project","film"]},
      {videoFirst:true,facts:[showing]},{kind:"self",videoFirst:true,facts:[showing]},
      {title:"",facts:[showing]},{intro:" ",facts:[showing]},{body:"",facts:[showing]},
      {goal:100,facts:[showing]},{body:"x".repeat(3001),facts:[showing]},
      {facts:[showing],credits:"x".repeat(40000)},
    ];
    await as("service_role",async()=>{
      for (const patch of rejected) await fail(create({...film,...patch}),"23514");
    });
  });
  await t.test("definers are private, all four entry points are server only, direct table access remains denied",async()=>{
    const s={id:"00000000-0000-4000-8000-000000000000",revision:1};
    for(const role of ["anon","authenticated","service_role"])await as(role,async()=>{
      await fail(rows("select * from focus_profile_decisions"),"42501");
      await fail(rows("delete from focus_profile_decisions"),"42501");
      await fail(rows("select * from focus_private.focus_publications(null,null,false)"),"42501");
      if(role==="service_role"){
        assert.deepEqual(await mentions(),[]);
        assert.deepEqual(await stories(),[]);
        await fail(revise(s,[]),"PT403");
        await fail(decide(s,true),"PT403");
      }else{
        await fail(mentions(),"42501");
        await fail(stories(),"42501");
        await fail(revise(s,[]),"42501");
        await fail(decide(s,true),"42501");
        await fail(visible(s),"42501");
      }
    });
  });
  await t.test("scheduled, archived and private versions never invite a participant",async()=>{
    let row=await create({...content,title:"Later"});
    await fail(decide(row,true),"PT403");
    row=await publish(row,"2099-01-01T00:00:00Z");
    assert.deepEqual(await mentions(),[]);
    assert.deepEqual(await stories("author"),[]);
    await fail(decide(row,true),"PT403");
    row=await step(row,"archive",false);
    await fail(revise(row,[]),"PT403");
    let denied=await step(await create({...content,title:"Denied"}),"review");
    denied=await step(denied,"no",true,{message:"Not accepted"});
    await fail(revise(denied,[]),"PT403");
  });
  await t.test("a third party can approve, decline and revoke only their own role on the exact public version",async()=>{
    await as("service_role",async()=>{
      let row=await publish(await create());
      assert.deepEqual((await visible(row)).references,[self,site,app,animal]);
      assert.deepEqual(await mentions(),[{id:row.id,author:"author",role:"Camera",revision:row.revision,title:"Moon",decision:"pending"}]);
      assert.deepEqual(await mentions("author"),[]);
      assert.deepEqual(await stories("author"),[{id:row.id,title:"Moon",role:"Writer"}]);
      assert.deepEqual(await stories(),[]);
      await fail(decide(row,true,"visitor"),"PT403");
      await fail(decide(row,true,"author"),"PT403");
      await fail(decide({...row,revision:row.revision-1},true),"PT409");
      await fail(decide(row,null),"PT422");
      assert(await decide(row,false));
      assert.equal((await mentions())[0].decision,"declined");
      assert.deepEqual((await visible(row)).references,[self,site,app,animal]);
      assert(await decide(row,true));
      assert.deepEqual((await visible(row)).references,[self,site,camera,app,animal]);
      assert.deepEqual(await stories(),[{id:row.id,title:"Moon",role:"Camera"}]);
      row=await step(row,"live",true,{highlight:false});
      assert.equal((await mentions())[0].decision,"accepted");
      assert(await decide(row,false));
      assert.deepEqual(await stories(),[]);
      assert.deepEqual((await visible(row)).references,[self,site,app,animal]);
      assert(await decide(row,true));
    });
  });
  await t.test("visibility, reused slugs and blocks in either direction apply on every read",async()=>{
    const [row]=await mentions();
    for(const [a,b] of [["visitor","guest"],["guest","visitor"],["guest","author"],["author","guest"]]){
      await rows("insert into blocks values($1,$2)",a,b);
      assert.deepEqual(await stories("guest","visitor"),[]);
      assert.deepEqual((await visible(row,"visitor")).references,[self,site,app,animal]);
      if(a==="author"||b==="author"){
        assert.deepEqual(await mentions(),[]);
        await fail(decide(row,true),"PT403");
      }
      await db.exec("delete from blocks");
    }
    await db.exec("update user_settings set ghost_mode=true where user_id='guest'");
    assert.deepEqual(await stories(),[]);
    assert.deepEqual((await visible(row)).references,[self,site,app,animal]);
    await db.exec("update user_settings set ghost_mode=false;update user_settings set profile_visibility='private' where user_id='author'");
    assert.deepEqual(await mentions(),[]);
    assert.deepEqual(await stories(),[]);
    assert.equal(await visible(row),undefined);
    await db.exec("update user_settings set profile_visibility='public';update profiles set slug='new-slug' where user_id='guest';update profiles set slug='guest' where user_id='visitor'");
    assert.deepEqual(await mentions(),[]);
    assert.deepEqual(await mentions("visitor"),[]);
    assert.deepEqual((await visible(row)).references,[self,site,app,animal]);
    await db.exec("update profiles set slug='visitor' where user_id='visitor';update profiles set slug='guest' where user_id='guest'");
  });
  await t.test("authors can change only their links and changes atomically withdraw the edition and approvals",async()=>{
    const [row]=await mentions();
    const before=await queue(row);
    assert.equal(await revise(row,content.references),false);
    assert.deepEqual(await queue(row),before);
    await fail(revise(row,[],"guest"),"PT403");
    await fail(revise({...row,revision:row.revision-1},[]),"PT409");
    const next=[{...camera,role:"Director"}];
    assert(await revise(row,next));
    await fail(revise(row,[]),"PT409");
    const revised=await queue(row);
    assert.deepEqual(revised.content,{...content,references:next});
    assert.equal(revised.status,"review");
    assert.equal(revised.revision,row.revision+1);
    assert.equal(revised.approved_at,null);
    assert.equal(revised.highlight,false);
    assert.equal(await visible(row),undefined);
    assert.deepEqual(await stories(),[]);
    assert.deepEqual(await mentions(),[]);
    await fail(step(revised,"live"),"PT403");
    const published=await publish(revised);
    assert.equal((await mentions())[0].decision,"pending");
    assert.equal((await visible(published)).references,undefined);
    const history=await rows("select acknowledged_content from focus_history where submission_id=$1 and status='ok' and not editorial order by revision",row.id);
    assert.deepEqual(history.map(h=>h.acknowledged_content.references),[content.references,next]);
    assert(await decide(published,true));
    assert.deepEqual((await visible(published)).references,next);
    const edited=await step(published,"edit");
    const updated=await step(edited,"review",true,{content:{...revised.content,title:"Changed by editor"}});
    const newer=await publish(updated);
    assert.equal((await mentions())[0].decision,"pending");
    assert.equal((await visible(newer)).references,undefined);
  });
  await t.test("malformed and duplicate targets or injected links are rejected without any publication changes",async()=>{
    const [s]=await mentions();
    for(const refs of [null,{},[null],["one"],[{...site,label:""}],[{...site,role:17}],[site,site],
      [{...camera,decision:"accepted"}],[{...self,id:"author"}],[{...site,url:"javascript:alert(1)"}],
      [{...site,url:"https://www.cinegenius.co/profile/foo"}],[{kind:"spotlight",label:"Link",id:s.id}],
      [camera,{...camera,role:"Another role"}],Array.from({length:31},(_,i)=>({...app,id:String(i)}))]){
      await fail(revise(s,refs),"PT422");
    }
    await fail(create({...content,references:[self,self]}),"23514");
    assert.equal((await queue(s)).revision,s.revision);
    assert(await decide(s,true));
    assert.equal((await visible(s)).references[0].role,"Director");
  });
  await t.test("removing a link moves the story back to review and preserves attachments",async()=>{
    const photo="/api/media/focus/author/"+"b".repeat(32)+".webp";
    await rows("insert into focus_media(owner_id,reference_url,storage_path,mime_type,byte_size) values ('author',$1,$2,'image/webp',12)",photo,"author/"+"c".repeat(32)+".webp");
    const row=await publish(await create({...content,title:"Photos",photos:[photo],image:photo}));
    assert(await revise(row,[]));
    const updated=await queue(row);
    assert.equal(updated.content.references,undefined);
    assert.equal(updated.content.image,photo);
    assert.deepEqual(updated.content.photos,[photo]);
    assert.equal(updated.highlight,false);
    assert.equal(await visible(row),undefined);
    assert.equal((await rows("select focus_media_visible('author',$1,null,false) ok",photo))[0].ok,false);
    assert.equal((await rows("select retire_focus_upload('author',$1,false) ref",photo))[0].ref,null);
  });
  await t.test("deleting either account cascades to its decisions, leaving no dangling backlink",async()=>{
    await db.exec("delete from profiles where user_id='guest'");
    assert.deepEqual(await rows("select * from focus_profile_decisions"),[]);
    const other=await publish(await create({...content,title:"With editor",references:[edit]}));
    assert(await decide(other,true,"editor"));
    assert.equal((await stories("editor")).length,1);
    await db.exec("delete from profiles where user_id='author'");
    assert.deepEqual(await rows("select * from focus_profile_decisions"),[]);
    assert.deepEqual(await stories("editor"),[]);
    assert.deepEqual(await mentions("editor"),[]);
  });
});

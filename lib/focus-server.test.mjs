import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import ts from "typescript";
import { NextResponse } from "next/server.js";
import * as validation from "./focus-server-validation.ts";
import * as origin from "./request-origin.ts";
import * as phase from "./project-phase.ts";
import * as reels from "./profile-reels.ts";
import * as boundedError from "./genie-error.ts";
import { ALL_ROLES } from "./filmRoles.ts";
const require=createRequire(import.meta.url);

const id="11111111-1111-4111-8111-111111111111";
const actor="member";
const paid={need:ALL_ROLES[0].id,pay:"paid"};
const content={kind:"project",title:"In production",intro:"An introduction",body:"Behind the scenes"};
const upload=ext=>"/api/media/focus/member/"+"f".repeat(32)+"."+ext;
const film={...content,kind:"film",clip:upload("mp4")};
const row={id,content,author:"Member",slug:"member",highlight:true,published_at:"2026-01-01T00:00:00Z",
  revision:7,messages:[{text:"Private question",admin:true}],owner_id:"hidden",approved_at:"private",project_id:id};
const create={status:"new",accountId:actor,rights:true,content};

test("all project phases, with optional team and funding, preserve only approved fields",()=>{
  for (const kind of ["idea","script","project","funding"]) {
    const value={...content,kind,...paid,body:["idea","script"].includes(kind)?"":content.body,
      paypal:"https://paypal.me/Team",campaign:"https://kickstarter.com/projects/team/film",until:"2028-02-29"};
    assert.deepEqual(validation.parseFocusContent(value),value);
    assert.ok(validation.parseFocusContent({...value,goal:2000,raised:500}));
  }
  for (const kind of ["self","company","set","equipment","film","other"]) {
    assert.equal(validation.parseFocusContent({...film,kind,goal:100}),null);
  }
  assert.ok(validation.parseFocusContent({...content,kind:"idea",body:undefined}));
  assert.equal(validation.parseFocusContent({...content,body:""}),null);
  for (const item of ALL_ROLES) assert.ok(validation.parseFocusContent({...content,need:item.id,pay:"partner"}));
});

test("reject unknown fields, contact overrides, malformed amounts, payment and media destinations",()=>{
  for (const extra of [
    {email:"private"},{author:"spoofed"},{kind:"news"},{grant:"hidden"},{intro:" "},{body:"a".repeat(3001)},
    {title:"a".repeat(121)},{title:"ab\0c"},{minutes:0},{year:"2025"},{phase:"invalid"},{need:"constructor",pay:"paid"},
    {need:paid.need},{pay:"paid"},{goal:0},{raised:1},{goal:1,raised:2},{goal:10.1},{goal:-1},{until:"2027-02-29"},
    {paypal:"https://paypal.me/Team/500"},{campaign:"https://kickstarter.com.invalid/projects/team/a"},
    {vimeo:"https://player.vimeo.com/video/123?h=secret"},{vimeo:"https://vimeo.com/123/secret"},
    {vimeo:"https://example.com/123"},{vimeo:"https://youtube.com/watch?v=12345678910"},
    {image:"https://example.com/file.png"},{image:upload("webp")+"?key=anything"},{image:upload("mp4")},
    {photos:[upload("mp4")]},{photos:[upload("webp"),upload("webp")]},{photos:Array(7).fill(upload("webp"))},
    {clip:upload("webp")},{clip:"/api/media/other/clip.mp4"},{kind:"film"},
  ]) assert.equal(validation.parseFocusContent({...content,...extra}),null,JSON.stringify(extra));
  assert.deepEqual(validation.parseFocusContent(film),film);
  assert.equal(validation.parseFocusContent({...film,vimeo:"https://player.vimeo.com/video/12345"})?.vimeo,"https://vimeo.com/12345");
  assert.ok(validation.parseFocusContent({...content,image:upload("webp"),photos:[upload("webp")]}));
});

test("an approval references exactly one revision; spoofed actors and editor-controlled fields fail validation",()=>{
  const approve={id,revision:1,status:"ok",rights:true,accountId:actor};
  assert.deepEqual(validation.parseFocusCommand(approve,actor,false),approve);
  for (const extra of [{revision:0},{content},{id:"x"},{rights:false},{highlight:true},{rights:"true"},{approvedAt:"now"},
    {projectId:id},{accountId:"other"},{admin:true},{status:"another"}]) {
    assert.equal(validation.parseFocusCommand({...approve,...extra},actor,false),null);
  }
  assert.equal(validation.parseFocusCommand(create,actor,true),null);
  assert.equal(validation.parseFocusCommand({...create,rights:undefined},actor,false),null);
  assert.deepEqual(validation.parseFocusCommand(create,actor,false),create);
  const consent={...create,publicationConsent:true};
  assert.deepEqual(validation.parseFocusCommand(consent,actor,false),consent);
  for(const publicationConsent of [false,"true",1,null])
    assert.equal(validation.parseFocusCommand({...create,publicationConsent},actor,false),null);
  assert.equal(validation.parseFocusCommand({...consent,rights:false},actor,false),null);
  assert.equal(validation.parseFocusCommand(consent,actor,true),null);
  assert.equal(validation.parseFocusCommand({...approve,publicationConsent:true},actor,false),null);
});

test("public output has no internal identifiers, private messages or approval records",()=>{
  const expected={...content,id,author:row.author,profileSlug:row.slug,highlight:true,publishedAt:row.published_at};
  assert.deepEqual(validation.publicFocusProjection(row),expected);
  assert.equal(validation.publicFocusProjection({...row,content:{...content,editorNotes:"hidden"}}),null);
  assert.equal(validation.publicFocusProjection({...row,content:{...content,paypal:"https://example.com"}}),null);
  assert.equal(validation.publicFocusProjection({...row,slug:"javascript:alert(1)"}).profileSlug,"");
});

function load(file,deps) {
  const source=ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"),
    {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const mod={exports:{}};
  new Function("require","module","exports",source)(name=>Object.hasOwn(deps,name)?deps[name]:require(name),mod,mod.exports);
  return mod.exports;
}
function api(result=row) {
  const calls=[];
  const state={user:actor,admin:false,rate:true,uploads:true,dbError:null,visible:false};
  const auth={
    getCurrentUser:async()=>state.user?{userId:state.user}:null,
    isAdminSession:async()=>state.admin,
    requireAuth:async()=>state.user?{userId:state.user}:NextResponse.json({},{status:401}),
    requireAdmin:async()=>state.admin?{userId:state.user}:NextResponse.json({code:"admin_password_required"},{status:403}),
  };
  const db={from(table) {
    return {select(fields) {return {eq(column,value) {
      calls.push({table,fields,column,value});
      if(table==="profiles") return {maybeSingle:()=>({data:{display_name:"Mila",slug:"mila"}})};
      return {order:()=>({data:state.projects})};
    }}}};
  },rpc(name,params) {
    calls.push({name,params});
    if(name==="focus_source_images")return {data:[]};
    if(name==="focus_media_visible")return {data:state.visible || params.p_editor,error:state.dbError};
    if(name==="apply_focus_command")return {data:result,error:state.dbError};
    return {range:()=>({data:[result],error:state.dbError})};
  }};
  const deps={
    "server-only":{},"next/server":{NextResponse},"@/lib/db":{db},"@/lib/auth":auth,"@/lib/focus-server-validation":validation,
    "@/lib/project-phase":phase,"@/lib/profile-reels":reels,"@/lib/linked-profile-access":{visibleLinkedProfileIds:async()=>new Set()},"@/lib/request-origin":origin,
    "@/lib/focus-reference-server":{verifyFocusReferences:async()=>false},
    "@/lib/focus-upload-server":{verifyFocusUploads:async()=>state.uploads},
    "@/lib/rateLimit":{rateLimit:async()=>({allowed:state.rate})},"@/lib/genie-error":boundedError,
  };
  deps["@/lib/bounded-request"]=load("./bounded-request.ts",deps);
  const server=deps["@/lib/focus-server"]=load("./focus-server.ts",deps);
  const route=load("../app/api/focus/route.ts",deps);
  const get=(scope,account=state.user)=>route.GET(new Request("https://www.cinegenius.co/api/focus?scope="+scope,{headers:{"X-Focus-Account":account}}));
  const post=(body,scope="mine",extra={})=>route.POST(new Request("https://www.cinegenius.co/api/focus?scope="+scope,{
    method:"POST",headers:{"Content-Type":"application/json",origin:"https://www.cinegenius.co",...extra},body:JSON.stringify(body)}));
  return {state,server,calls,get,post};
}

test("entry form reads only the author's projects and takes the production phase from project metadata",async()=>{
  const {state,calls,get}=api();
  state.projects=[
    {id,title:"A",phase:"dreh",legacy_phase:"vorbereitung"},
    {id,title:"B",phase:null,legacy_phase:"entwicklung"},
    {id,title:"C",phase:"not-a-phase",status:"approved"},
  ];
  const response=await get("sources");
  assert.equal(response.status,200);
  assert.deepEqual(calls.find(call=>call.table==="projects"),{
    table:"projects",column:"created_by",value:actor,
    fields:"id,title,description,phase:metadata->project_details->>status,legacy_phase:metadata->>status",
  });
  assert.deepEqual((await response.json()).sources.projects.map(project=>project.phase),["dreh","entwicklung",undefined]);
});

test("the private queue validates sign-in, current account and editorial password before reads or writes",async()=>{
  const {state,calls,get,post}=api();
  assert.equal((await get("mine","another")).status,403);
  assert.equal((await get("admin")).status,403);
  const edit={accountId:actor,status:"review",id,revision:1};
  assert.equal((await post(edit,"admin")).status,403);
  assert.equal((await post(create,"mine",{"X-Focus-Account":"previous"})).status,403);
  assert.equal((await post({...edit,status:"live"})).status,422);
  assert.equal((await post(edit,"mine",{origin:"https://invalid.test"})).status,403);
  assert.equal((await post(edit,"mine",{"Content-Type":"text/plain"})).status,422);
  assert.equal((await post({...create,notes:"x".repeat(42_000)})).status,422);
  state.user=null;
  assert.equal((await get("mine")).status,401);
  assert.equal((await post(create)).status,401);
  assert.deepEqual(calls,[]);
  state.user=actor;
  state.admin=true;
  const response=await get("admin");
  assert.equal(response.status,200);
  assert.match(response.headers.get("Cache-Control"),/private, no-store/);
  assert.equal(response.headers.get("Vercel-CDN-Cache-Control"),"no-store");
  assert.equal((await response.json()).entries[0].owner_id,undefined);
  assert.equal(calls[0].params.p_editor,true);
  assert.equal((await post(edit,"admin")).status,200);
  assert.equal(calls[1].params.p_editor,true);
  assert.equal((await post(create)).status,201);
  assert.equal(calls[2].params.p_editor,false);
});

test("admin queue and command responses omit withdrawn media while members keep their own originals",async()=>{
  const script={...content,kind:"script"};
  const media={...script,screenplay:upload("pdf"),screenplayAudience:"private",image:upload("webp"),photos:[upload("webp")],clip:upload("mp4"),vimeo:"https://vimeo.com/123"};
  for (const status of ["no","archive","review"]) {
    const {state,get,post}=api({...row,status,content:{...media}});
    state.user="editor";
    state.admin=true;
    const expected=status==="review" ? media : script;
    const command={accountId:state.user,id,revision:6,status,...(status==="no" && {message:"Not selected"})};
    assert.deepEqual((await (await get("admin")).json()).entries[0].content,expected);
    assert.deepEqual((await (await post(command,"admin")).json()).entry.content,expected);
    state.user=actor;
    state.admin=false;
    assert.deepEqual((await (await get("mine")).json()).entries[0].content,media);
    if (status==="archive") assert.deepEqual((await (await post({...command,accountId:actor})).json()).entry.content,media);
  }
});

test("rate limits, ownership and RPC checks fail closed without leaking database information",async()=>{
  const {state,calls,post}=api();
  state.rate=false;
  assert.equal((await post(create)).status,429);
  state.rate=true;
  state.uploads=false;
  assert.equal((await post(create)).status,422);
  assert.deepEqual(calls,[]);
  state.uploads=true;
  for (const [code,status] of [["PT409",409],["PT422",422],["PT403",403],["XX000",503]]) {
    state.dbError={code,message:"PRIVATE diagnostic error"};
    const result=await post(create);
    assert.equal(result.status,status);
    assert.ok(!(await result.text()).includes("PRIVATE"));
  }
});

test("public reads pass the actual viewer, validate ids and check admin media credentials independently",async()=>{
  const {state,calls,server}=api();
  assert.equal(await server.getPublicFocus("bad-id"),null);
  assert.equal(calls.length,0);
  state.user=null;
  assert.equal((await server.listPublicFocus(true)).length,1);
  assert.deepEqual(calls[0].params,{p_viewer:null,p_id:null,p_highlights:true});
  assert.equal(await server.canReadFocusUpload(actor,upload("mp4"),null),false);
  state.user="editor";
  assert.equal((await server.getPublicFocus(id)).id,id);
  assert.equal(calls.at(-1).params.p_viewer,"editor");
  assert.equal(await server.canReadFocusUpload(actor,upload("mp4"),"editor"),false);
  state.admin=true;
  assert.equal(await server.canReadFocusUpload(actor,upload("mp4"),"other"),false);
  assert.equal(await server.canReadFocusUpload(actor,upload("mp4"),"editor"),true);
  state.dbError={code:"XX000"};
  await assert.rejects(server.getPublicFocus(id));
  await assert.rejects(server.listPublicFocus());
  await assert.rejects(server.canReadFocusUpload(actor,upload("mp4"),null));
});

test("only a script may pair one canonical PDF with a selected download audience",()=>{
  const script={...content,kind:"script",screenplay:upload("pdf"),screenplayAudience:"private"};
  for (const screenplayAudience of ["private","public","members","producers","writers","directors"]) {
    const item={...script,screenplayAudience,kinds:["self","script"]};
    assert.deepEqual(validation.parseFocusContent(item),item);
  }
  for(const invalid of [{kind:"self"},{screenplay:undefined},{screenplayAudience:undefined},{screenplayAudience:"all"},
    {screenplay:upload("mp4")},{screenplay:"https://example.org/a.pdf"},{screenplay:upload("pdf")+"?v=1"},
    {clip:script.screenplay},{photos:[script.screenplay]},{image:script.screenplay}]){
    assert.equal(validation.parseFocusContent({...script,...invalid}),null);
  }
});

test("the public editorial context follows just the reviewed edition, never a later publication",()=>{
  const row={id:"12b46f47-c2b6-4f5a-95ff-ab766eaa79e3",content:{...content,kind:"funding"},
    published_at:"2026-12-29T13:28:30.152762+00:00",author:"Writer",slug:""};
  assert.equal(validation.publicFocusProjection(row)?.editorial?.project,"horrorFilm");
  assert.equal(validation.publicFocusProjection({...row,published_at:"2027-01-01T00:00:00Z"})?.editorial,undefined);
  assert.equal(validation.publicFocusProjection({...row,id})?.editorial,undefined);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { NextResponse } from "next/server.js";
import * as origin from "./request-origin.ts";
import * as boundedError from "./genie-error.ts";

const require = createRequire(import.meta.url);
const compiled = new Map();
function load(file, deps) {
  if (!compiled.has(file)) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    compiled.set(file, ts.transpileModule(source, {
      compilerOptions:{target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS},
    }).outputText);
  }
  const mod = {exports:{}};
  new Function("require","module","exports",compiled.get(file))(name => {
    if (name === "node:crypto" || name === "node:net") return require(name);
    assert.ok(Object.hasOwn(deps,name), "Unexpected dependency "+name);
    return deps[name];
  },mod,mod.exports);
  return mod.exports;
}
import * as validation from "./focus-blog-validation.ts";
import { validFormDraftKey } from "./form-draft.ts";

const id="bcded099-f5cb-4260-bd1c-5c4c66a9b100", post="be48001a-f38f-4bd5-8b07-4793bdfc4b4f";
const text={action:"submit",spotlightId:id,title:"Am Kai",body:"EXT. HAFEN – NACHT\n\n             RIA\n    Bis morgen.",kind:"screenplay",rights:true};
const reply={...text,title:"",body:"Und was wird aus Ria?",postId:post,kind:"reply"};
const query="?spotlightId="+id;
const site="https://www.cinegenius.co";
const messages = [];
function api(userId="writer",editor=false,ok=true,err) {
  messages.length=0;
  const user=userId ? {userId}:null;
  const deps={
    "server-only":{},"next/server":{NextResponse},"@/lib/genie-error":boundedError,
    "@/lib/auth":{getCurrentUser:async()=>user,requireAuth:async()=>user||NextResponse.json({},{status:401}),
      requireAdmin:async()=>editor ? user : NextResponse.json({},{status:403})},
    "@/lib/focus-blog-validation":validation,"@/lib/request-origin":origin,
    "@/lib/db":{db:{rpc:async(name,args)=>{
      messages.push({name,args});
      return err ? {error:{code:err,message:"secret"}}:{data:name==="focus_blog"?{canPost:false,canReply:false,entries:[],hasMore:false}:{id:post}};
    }}},
    "@/lib/rateLimit":{rateLimit:async()=>({allowed:ok})},
  };
  deps["@/lib/bounded-request"]=load("./bounded-request.ts",deps);
  const route=load("../app/api/focus/blog/route.ts",deps);
  return (params="",body,account=userId||"guest",originHeader=site)=>{
    const method=body===undefined?"GET":"POST";
    return route[method](new Request(site+"/api/focus/blog"+params,{
      method,headers:{origin:originHeader,"Content-Type":"application/json","X-Focus-Account":account},
      body:JSON.stringify(body),
    }));
  };
}

test("story, screenplay, update and reply keep lines, indent, Unicode and the exact parent",async()=>{
  const call=api();
  for (const data of [text,reply,{...text,kind:"story",body:"가".repeat(60000)},{...text,kind:"update"}]) {
    const response=await call("",data);
    assert.equal(response.status,201);
    assert.deepEqual(await response.json(),{id:post});
    assert.deepEqual(messages.at(-1),{name:"apply_focus_blog",args:{p_actor:"writer",p_editor:false,p_command:data}});
  }
  assert.ok(validFormDraftKey("focus-blog:post:"+id));
  assert.ok(validFormDraftKey("focus-blog:reply:"+post));
  assert.ok(!validFormDraftKey("focus-blog:post:other"));
});
test("no entitlement is inferred from the UI or a caller-supplied id",async()=>{
  const call=api();
  for (const data of [{...text,kind:"other"},{...text,rights:false},{...text,postId:post},{...text,body:""},
    {...text,title:"a".repeat(141)},{...text,body:"a".repeat(60001)},{...reply,body:"x".repeat(2001)},
    {...reply,postId:null},{...reply,title:"extra"},{...text,body:"\0"},{...text,body:"\ud800"},
    {...text,author:"forged"},{...text,status:"live"},{action:"approve",id},{action:"reject",id},{action:"unpublish",id}]) {
    assert.equal((await call("",data)).status,422);
  }
  assert.equal((await call("?scope=admin",text)).status,403);
  assert.equal((await call("",text,"different")).status,403);
  assert.equal((await call("",text,"writer","https://example.org")).status,403);
  assert.equal((await call("",{...text,body:"x".repeat(251000)})).status,422);
  assert.equal(messages.length,0);
});
test("public GET, paging and sorting are scoped to current viewer, never cached",async()=>{
  const guest=api("");
  const response=await guest(query+"&offset=100&oldest=1&postId="+post);
  assert.equal(response.status,200);
  for (const key of ["Cache-Control","CDN-Cache-Control","Vercel-CDN-Cache-Control"]) assert.match(response.headers.get(key),/no-store/);
  assert.deepEqual(messages,[{name:"focus_blog",args:{p_scope:"thread",p_spotlight:id,p_viewer:null,p_post:post,p_offset:100,p_oldest:true}}]);
  for (const params of ["","?scope=invalid",query+"&oldest=true",query+"&offset=-1",query+"&postId=a",query+"&scope=mine"])
    assert.equal((await guest(params)).status,422);
  assert.equal((await guest("?scope=mine")).status,401);
  assert.equal((await guest("?scope=admin")).status,403);
  assert.equal((await guest("",reply)).status,401);
  assert.equal((await guest(query,undefined,"writer")).status,403);
  assert.equal(messages.length,1);
});
test("review commands use an unlocked admin session and only submitters can request a withdrawal",async()=>{
  const editor=api("staff",true);
  for (const action of ["approve","reject","unpublish"]) {
    assert.equal((await editor("?scope=admin",{action,id})).status,200);
    assert.deepEqual(messages.at(-1).args,{p_actor:"staff",p_editor:true,p_command:{action,id}});
  }
  assert.equal((await editor("?scope=admin",{action:"withdraw",id})).status,422);
  assert.equal((await editor("?scope=admin",text)).status,422);
  assert.equal((await editor("?scope=admin")).status,200);
  assert.equal((await api()("",{action:"withdraw",id})).status,200);
  assert.equal(messages.at(-1).args.p_editor,false);
});
test("mutation limit, stale decision, hidden parent and database failures stay private",async()=>{
  assert.equal((await api("writer",false,false)("",text)).status,429);
  assert.equal(messages.length,0);
  for (const [code,status] of [["PT403",403],["PT409",409],["23514",422],["unknown",503]]) {
    const response=await api("writer",false,true,code)("",reply);
    assert.equal(response.status,status);
    assert.doesNotMatch(await response.text(),/secret/);
  }
  assert.equal((await api("",false,true,"PT403")(query)).status,404);
});

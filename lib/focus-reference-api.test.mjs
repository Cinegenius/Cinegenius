import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { NextResponse } from "next/server.js";
import * as origin from "./request-origin.ts";
import * as references from "./focus-references.ts";
import * as validation from "./focus-server-validation.ts";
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

const site = "https://www.cinegenius.co";
const actor = "member";
const id = "11111111-1111-4111-8111-111111111111";
const company = {kind:"company", id:"22222222-2222-4222-8222-222222222222", label:"Studio"};
const crew = {kind:"profile", id:"ada."+"a".repeat(64), label:"Ada"};
const web = {kind:"external", url:"https://cinema.org/", label:"Film"};
const story = {id, revision:3};
const edit = {...story, references:[company]};
const decision = {...story, accept:true};
const invite = {...story, title:"Moon", author:"Cam", role:"Sound", decision:"pending"};
const open = "targets/open?kind=company&id="+company.id;
const privateData = "private-test-diagnostic";

function api() {
  const calls = [], limits = [];
  const state = {
    user:actor, allowed:true,
    targets:[{...crew,href:"/profile/ada"},{...company,href:"/companies/studio"}],
    entry:{id, revision:4, status:"review", author:"Cam", slug:"cam", highlight:false,
      content:{kind:"script",title:"Moon",intro:"Sample",body:"",references:[company]},
      messages:[], owner_id:privateData, approved_content:{internal:privateData}},
    mentions:[{...invite, user_id:privateData, email:privateData}],
    results:{}, ranges:[],
  };
  const targets = {
    async searchFocusTargets(kind,query,viewer) {
      calls.push({search:kind,query,viewer});
      if (state.failLookup) throw Error(privateData);
      return state.targets.filter(t=>t.kind===kind && t.label.includes(query));
    },
    async selfFocusTarget(viewer) {
      calls.push({self:viewer});
      return state.targets.find(t=>t.kind==="profile")??null;
    },
    async resolveFocusTargets(refs,viewer) {
      calls.push({resolve:refs,viewer});
      if (state.failLookup) throw Error(privateData);
      return state.override ?? state.targets.filter(t=>refs.some(ref=>ref.kind===t.kind && ref.id===t.id));
    },
  };
  const db = {
    rpc(name,params) {
      calls.push({name,params});
      if (state.failRpc) throw Error(privateData);
      const result = state.results[name] ?? {
        change_focus_references:{data:true}, focus_queue:{data:[state.entry]},
        focus_profile_mentions:{data:state.mentions}, decide_focus_mention:{data:true},
      }[name];
      assert.ok(result,"Unexpected RPC "+name);
      if (name==="focus_profile_mentions") return {
        ...result,
        data:Array.isArray(result.data)?result.data.slice(0,100):result.data,
        range(from,to) {
          state.ranges.push([from,to]);
          if (from===state.failPage) return {error:{message:privateData}};
          return Array.isArray(result.data) ? {...result,data:result.data.slice(from,to+1)} : result;
        },
      };
      return result;
    },
  };
  const deps = {
    "server-only":{}, "next/server":{NextResponse},
    "@/lib/db":{db}, "@/lib/request-origin":origin, "@/lib/genie-error":boundedError,
    "@/lib/focus-references":references, "@/lib/focus-server-validation":validation,
    "@/lib/focus-targets-server":targets, "@/lib/profile-reels":{}, "@/lib/project-phase":{},
    "@/lib/linked-profile-access":{},
    "@/lib/auth":{requireAuth:async()=>state.user?{userId:state.user}:NextResponse.json({code:"guest"},{status:401})},
    "@/lib/rateLimit":{rateLimit:async(...args)=>{limits.push(args);return {allowed:state.allowed};}},
  };
  deps["@/lib/bounded-request"] = load("./bounded-request.ts",deps);
  deps["@/lib/focus-server"] = load("./focus-server.ts",deps);
  const server = deps["@/lib/focus-reference-server"] = load("./focus-reference-server.ts",deps);
  const routes = {};
  for (const path of ["targets","targets/open","mentions"]) {
    routes[path] = load("../app/api/focus/"+path+"/route.ts",deps);
  }
  function send(path, body, headers={}) {
    const method = body===undefined ? "GET" : "POST";
    const init = {method,headers:new Headers({"X-Focus-Account":actor})};
    if (method==="POST") {
      init.headers.set("Origin",site);
      init.headers.set("Content-Type","application/json");
      init.body = typeof body==="string"?body:JSON.stringify(body);
    }
    for (const [key,value] of Object.entries(headers)) {
      if (value===null) init.headers.delete(key);
      else init.headers.set(key,value);
    }
    return routes[path.split("?")[0]][method](new Request(site+"/api/focus/"+path,init));
  }
  return {send,state,server,calls,limits};
}

async function check(request,status,expected) {
  const response=await request;
  assert.equal(response.status,status);
  assert.match(response.headers.get("Cache-Control"),/private, no-store/);
  assert.equal(response.headers.get("CDN-Cache-Control"),"no-store");
  assert.equal(response.headers.get("Vercel-CDN-Cache-Control"),"no-store");
  if (status===303) return response;
  assert.equal(response.headers.get("Location"),null);
  const body=await response.json();
  assert.ok(!JSON.stringify(body).includes(privateData));
  if (expected!==undefined) assert.deepEqual(body,typeof expected==="string"?{code:expected}:expected);
  return body;
}

const requests = [["targets?kind=profile&q=Ada"],[open],["mentions"],["targets",edit],["mentions",decision]];
test("all link management endpoints require a session and disable private response caching",async()=>{
  const {send,state,calls,limits}=api();
  state.user=null;
  for (const args of requests) await check(send(...args),401,"guest");
  assert.deepEqual(calls,[]);
  assert.deepEqual(limits,[]);
});
test("missing or stale account context prevents reading suggestions, decisions or writing after account switches",async()=>{
  const {send,state,calls}=api();
  for (const [path,body] of requests.filter(([path])=>path!==open)) {
    await check(send(path,body,{"X-Focus-Account":null}),403,"forbidden");
    await check(send(path,body,{"X-Focus-Account":"previous"}),403,"forbidden");
  }
  assert.deepEqual(calls,[]);
  state.user="new-member";
  await check(send("mentions",decision),403,"forbidden");
  await check(send(open,undefined,{"X-Focus-Account":null}),303);
  assert.deepEqual(calls,[{resolve:[{kind:company.kind,id:company.id}],viewer:"new-member"}]);
});
test("read limits use the active viewer, both mutations share a stricter limit and hostile origins never reach either RPC",async()=>{
  const {send,state,calls,limits}=api();
  for (const [path,body] of requests.filter(([,body])=>body)) {
    await check(send(path,body,{Origin:"https://elsewhere.invalid",Referer:site+"/"}),403,"forbidden");
    await check(send(path,body,{Origin:null}),403,"forbidden");
  }
  assert.deepEqual(limits,[]);
  state.allowed=false;
  for (const args of requests) await check(send(...args),429,"rate_limited");
  assert.deepEqual(limits,["lookup","open","mentions","change","change"].map(scope=>
    ["focus:references:"+scope+":"+actor,scope==="change"?30:90,60]));
  assert.deepEqual(calls,[]);
});
test("search bounds, active viewer and own-profile selection are independent of supplied account IDs",async()=>{
  const {send,state,calls}=api();
  for (const params of ["","kind=external&q=Film","kind=profile&q=x","kind=company&q=a%00b",
    "kind=profile&q="+"x".repeat(101),"kind=project&self=1"]) {
    await check(send("targets?"+params),422,"invalid");
  }
  assert.deepEqual(calls,[]);
  await check(send("targets?kind=company&q=%20Stu%20&viewer=someone"),200,{targets:[state.targets[1]]});
  await check(send("targets?kind=profile&self=1&user=someone"),200,{targets:[state.targets[0]]});
  state.targets=[];
  await check(send("targets?kind=profile&self=1"),200,{targets:[]});
  await check(send("targets?kind=company&q=Stu"),200,{targets:[]});
  assert.deepEqual(calls,[{search:"company",query:"Stu",viewer:actor},{self:actor},{self:actor},{search:"company",query:"Stu",viewer:actor}]);
  state.failLookup=true;
  await check(send("targets?kind=company&q=Stu"),503,"unavailable");
});
test("opening a selection resolves it again, redirects only to that exact internal target and suppresses the referrer",async()=>{
  const {send,state,calls}=api();
  for (const params of ["kind=external&id=foo","kind=profile&id=ada","kind=company&id=../other","kind=company"]) {
    await check(send("targets/open?"+params),422,"invalid");
  }
  assert.deepEqual(calls,[]);
  const target=state.targets[1];
  const result=await check(send(open+"&href=https://elsewhere.invalid"),303);
  assert.equal(result.headers.get("Location"),target.href);
  assert.equal(result.headers.get("Referrer-Policy"),"no-referrer");
  assert.equal(await result.text(),"");
  state.targets=[];
  await check(send(open),404,"unavailable");
  for (const patch of [{kind:"school"},{id},...["//elsewhere.invalid","https://elsewhere.invalid/","/a\\bad","/a b","/a\nother"].map(href=>({href}))]) {
    state.override=[{...target,...patch}];
    await check(send(open),404,"unavailable");
  }
  state.failLookup=true;
  await check(send(open),503,"unavailable");
});
test("public destinations follow current visibility and approved labels, excluding self-links and stale text",async()=>{
  const {state,server,calls}=api();
  const refs=[{...company,role:"Partner"},web,{...crew,role:"Sound"}];
  assert.deepEqual(await server.focusDestinations(refs,null,id),[
    {kind:"company",label:"Studio",role:"Partner",href:"/companies/studio"},
    {kind:"external",label:"Film",href:web.url,role:undefined},
    {kind:"profile",label:"Ada",role:"Sound",href:"/profile/ada"},
  ]);
  assert.equal(calls[0].viewer,null);
  assert.deepEqual(calls[0].resolve,[refs[0],refs[2]]);
  state.targets[1].label="Changed";
  state.targets.shift();
  assert.deepEqual(await server.focusDestinations(refs,actor,id),[{kind:"external",label:"Film",href:web.url,role:undefined}]);
  assert.equal(await server.verifyFocusReferences(refs,actor,id),false);
  const count=calls.length;
  assert.deepEqual(await server.focusDestinations([
    {kind:"spotlight",id,label:"Recursive"}, {...web,url:"https://www.cinegenius.co/profile/ada"},
  ],actor,id),[]);
  assert.equal(calls.length,count);
});
test("both writes validate byte limits, content type, exact fields, UUID and revision before reading or writing",async()=>{
  const {send,calls}=api();
  for (const [path,body] of [["targets",edit],["mentions",decision]]) {
    for (const patch of [{actor:"other"},{id:"not-a-story"},{revision:0},{revision:1.5},{revision:"3"},{revision:2147483647}]) {
      await check(send(path,{...body,...patch}),422,"invalid");
    }
    for (const invalid of [null,[],"{",{}, {...body,extra:"x".repeat(42000)}]) await check(send(path,invalid),422,"invalid");
    await check(send(path,body,{"Content-Type":"text/plain"}),422,"invalid");
    await check(send(path,body,{"Content-Length":"50000"}),422,"invalid");
  }
  for (const accept of [null,"true",0,1,undefined]) await check(send("mentions",{...story,accept}),422,"invalid");
  assert.deepEqual(calls,[]);
});
test("the content budget also counts UTF-8 bytes after link normalization",async()=>{
  const {send,calls}=api();
  const refs=Array.from({length:30},(_,i)=>({...web,url:web.url+"x".repeat(460)+i,label:"影".repeat(180),role:"光".repeat(80)}));
  assert.ok(references.parseFocusReferences(refs));
  assert.equal(references.focusContentFits(refs),false);
  assert.ok(Buffer.byteLength(JSON.stringify({...story,references:refs})) < 40*1024);
  await check(send("targets",{...story,references:refs}),422,"invalid");
  assert.deepEqual(calls,[]);
});
test("link changes reject injected, duplicate, excessive, payment and disguised local URLs before RPC",async()=>{
  const {send,calls}=api();
  for (const refs of [
    null, {}, [null], [{...crew,id:"ada"}], [{...company,href:"/admin"}], [{...crew,accepted:true}],
    [company,{...company,role:"Another role"}], [web,{...web,url:"https://CINEMA.org"}],
    [{...web,url:"https://www.paypal.com/checkout"}], [{...web,url:"https://cinegenius.co/profile/ada"}],
    [{...web,url:"https://cinema.org/%0d%0a"}], [{...web,url:"javascript:alert(1)"}],
    Array.from({length:31},(_,i)=>({...web,url:web.url+i})),
  ]) await check(send("targets",{...story,references:refs}),422,"invalid");
  assert.deepEqual(calls,[]);
});
test("private, blocked, changed and recursive targets cannot be submitted, including as part of a mixed batch",async()=>{
  const {send,state,calls}=api();
  state.targets.shift();
  for (const refs of [[crew],[company,web,crew],[{...company,label:"Other"}],[{kind:"spotlight",id,label:"Recursive"}]]) {
    await check(send("targets",{...story,references:refs}),422,"source_unavailable");
  }
  state.failLookup=true;
  await check(send("targets",edit),503,"unavailable");
  assert.ok(calls.every(call=>call.resolve && call.viewer===actor));
});
test("author changes send only normalized links and read back just the owner's matching private version",async()=>{
  const {send,state,calls}=api();
  const refs=[company,{...crew,role:"Sound"},web];
  state.entry.content.references=refs;
  const result=await check(send("targets",{...story,references:[company,{...crew,role:" Sound "},{...web,url:"https://CINEMA.org"}]}),200);
  assert.deepEqual(result.entry.content.references,refs);
  assert.equal(result.entry.status,"review");
  assert.equal(result.entry.revision,4);
  assert.equal(result.entry.owner_id,undefined);
  assert.equal(result.entry.approved_content,undefined);
  assert.deepEqual(calls,[
    {resolve:refs.slice(0,2),viewer:actor},
    {name:"change_focus_references",params:{p_actor:actor,p_id:id,p_revision:3,p_references:refs}},
    {name:"focus_queue",params:{p_actor:actor,p_editor:false,p_id:id}},
  ]);
  calls.length=0;
  delete state.entry.content.references;
  state.results.change_focus_references={data:false};
  await check(send("targets",{...story,references:[]}),200);
  assert.deepEqual(calls[0].params.p_references,[]);
  assert.equal(calls[1].name,"focus_queue");
});
test("rights, stale editions and constraint errors return only public error codes, without reading the queue",async()=>{
  for (const [path,body,rpc] of [["targets",edit,"change_focus_references"],["mentions",decision,"decide_focus_mention"]]) {
    const {send,state,calls}=api();
    for (const [code,status,publicCode] of [["PT403",403,"forbidden"],["PT409",409,"conflict"],["PT422",422,"invalid"],
      ["XX000",503,"unavailable"],...(path==="targets"?[["23514",422,"invalid"]]:[])]) {
      state.results[rpc]={error:{code,message:privateData}};
      await check(send(path,body),status,publicCode);
    }
    assert.ok(!calls.some(call=>call.name==="focus_queue"));
    state.failRpc=true;
    await check(send(path,body),503,"unavailable");
  }
});
test("a change requires an explicit boolean RPC result before the private queue is accessed",async()=>{
  const {send,state,calls}=api();
  for (const data of [null,undefined,"true",{}]) {
    state.results.change_focus_references={data};
    await check(send("targets",edit),503,"unavailable");
  }
  assert.ok(!calls.some(call=>call.name==="focus_queue"));
});
test("missing, mismatched and failed read-back never disclose a different entry",async()=>{
  const {send,state}=api();
  for (const data of [null,[],[{...state.entry,id:company.id}]]) {
    state.results.focus_queue={data};
    await check(send("targets",edit),503,"unavailable");
  }
  state.results.focus_queue={data:[state.entry],error:{message:privateData}};
  await check(send("targets",edit),503,"unavailable");
});
test("mention inbox returns just the decision fields and the signed-in member can accept and withdraw",async()=>{
  const {send,state,calls}=api();
  await check(send("mentions?actor=other"),200,{mentions:[invite]});
  assert.deepEqual(calls[0],{name:"focus_profile_mentions",params:{p_actor:actor}});
  for (const accept of [true,false]) {
    await check(send("mentions",{...story,accept}),200,{ok:true});
    assert.deepEqual(calls.at(-1),{name:"decide_focus_mention",params:{p_actor:actor,p_id:id,p_revision:3,p_accept:accept}});
  }
  state.mentions=[];
  await check(send("mentions"),200,{mentions:[]});
});
test("older mentions remain available for withdrawal, and a failed page cannot yield a partial inbox",async()=>{
  const {send,state,calls}=api();
  const messages=Array.from({length:201},(_,i)=>({
    ...invite,id:id.slice(0,-12)+String(i).padStart(12,"0"),decision:i===200?"accepted":"pending",
  }));
  state.mentions=messages.map(row=>({...row,user_id:privateData}));
  await check(send("mentions"),200,{mentions:messages});
  assert.deepEqual(state.ranges,[[0,99],[100,199],[200,299]]);
  assert.deepEqual(calls,Array.from({length:3},()=>({name:"focus_profile_mentions",params:{p_actor:actor}})));
  await check(send("mentions",{...story,id:messages[200].id,accept:false}),200,{ok:true});
  assert.equal(calls.at(-1).params.p_id,messages[200].id);
  state.failPage=100;
  await check(send("mentions"),503,"unavailable");
});
test("an unavailable inbox and unconfirmed decisions cannot be mistaken for success",async()=>{
  const {send,state}=api();
  for (const result of [{data:null},{data:{}},{data:[invite],error:{message:privateData}}]) {
    state.results.focus_profile_mentions=result;
    await check(send("mentions"),503,"unavailable");
  }
  for (const data of [false,null,undefined]) {
    state.results.decide_focus_mention={data};
    await check(send("mentions",decision),503,"unavailable");
  }
});

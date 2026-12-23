import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as fundus from "./fundus.ts";
import * as categories from "./marketplaceCategories.ts";

const source = readFileSync(new URL("../app/api/inventory-review/route.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const actor = "test-owner", company = "10000000-0000-4000-8000-000000000000";
const personal = {account:actor,companyId:null,version:"a".repeat(32),remove:[]};
const base = "https://fixture.test/api/inventory-review";
class Reply extends Response {
  static json(data, init) { return new Reply(JSON.stringify(data),init); }
}

function fixture({user=actor,allowed=true,data,error,failCache=false}={}) {
  const calls=[],cache=[];
  const invalidate = key => {cache.push(key);if(failCache)throw Error("fixture");};
  const mocks = {
    "next/server": { NextResponse:Reply },
    "next/cache": { revalidateTag:invalidate,revalidatePath:invalidate },
    "@/lib/auth": { requireAuth:async()=>user?{userId:user}:Reply.json({},{status:401}) },
    "@/lib/rateLimit": { rateLimit:async()=>({allowed}) },
    "@/lib/fundus":fundus,
    "@/lib/marketplaceCategories":categories,
    "@/lib/db": {db:{rpc:async(name,params)=>{
      calls.push({name,params});
      return {data,error};
    }}},
  };
  const handlers={};
  new Function("require","exports",compiled)(name=>{assert.ok(Object.hasOwn(mocks,name));return mocks[name];},handlers);
  return {
    calls, cache, get:(query="")=>handlers.GET(new Request(base+query)),
    post:body=>handlers.POST(new Request(base,{method:"POST",body:typeof body==="string"?body:JSON.stringify(body)})),
  };
}

test("inventory review requires a session on every path and binds writes to that account", async()=>{
  const f=fixture({user:null});
  assert.equal((await f.get()).status,401);
  assert.equal((await f.post(personal)).status,401);
  assert.equal(f.calls.length,0);
  const g=fixture({user:"new-account"});
  assert.equal((await g.post(personal)).status,403);
  assert.equal(g.calls.length,0);
});

test("the bell gets only private no-store summaries, never inventory rows",async()=>{
  const f=fixture({data:{scopes:[],review:{items:[{}]}}});
  const response=await f.get();
  assert.match(response.headers.get("cache-control"),/no-store/);
  assert.deepEqual(await response.json(),{account:actor,scopes:[]});
  const {name,params}=f.calls[0];
  assert.equal(name,"inventory_review_read");
  assert.equal(params.p_actor,actor);
  assert.equal(params.p_detail,false);
  assert.equal(params.p_kinds["kostuem-kleidung"],"costume");
  assert.equal(params.p_kinds["requisiten-hand"],"props");
  assert.equal(params.p_kinds["kostüme"],"costume");
  assert.equal(params.p_kinds.kamera,"equipment");
});

test("explicit company and personal reads are unambiguous and never accept an actor override",async()=>{
  const f=fixture({data:{review:{items:[]}}});
  for(const query of ["?personal=0","?actor=someone","?company=","?company=not-an-id","?personal=1&personal=1",
      "?personal=1&company="+company,"?company="+company+"&actor=someone"]) {
    assert.equal((await f.get(query)).status,400);
  }
  assert.equal(f.calls.length,0);
  for(const [query,id] of [["?personal=1",null],["?company="+company,company]]) {
    const r=await f.get(query);
    assert.equal(r.status,200);
    assert.equal(f.calls.at(-1).params.p_detail,true);
    assert.equal(f.calls.at(-1).params.p_company,id);
    assert.equal(f.calls.at(-1).params.p_actor,actor);
  }
  assert.equal((await fixture({data:null}).get("?company="+company)).status,404);
});

test("invalid tokens, malformed selection, oversized writes and rate limits cause no inventory mutation",async()=>{
  const f=fixture();
  for (const change of [{version:null},{version:"a"},{companyId:[]},{companyId:""},{companyId:undefined},
      {remove:null},{remove:["unknown:"+company]},{remove:["catalog:"+company,"catalog:"+company]},
      {remove:[company]},{remove:[{}]}]) assert.equal((await f.post({...personal,...change})).status,400);
  for (const raw of ["{",JSON.stringify({...personal,padding:" ".repeat(530000)})]) {
    assert.ok((await f.post(raw)).status>=400);
  }
  assert.equal(f.calls.length,0);
  const limited=fixture({allowed:false});
  assert.equal((await limited.get("?personal=1")).status,429);
  assert.equal((await limited.post(personal)).status,429);
  assert.equal(limited.calls.length,0);
});

const receipt = {ok:true,confirmedAt:"2026-12-23",dueAt:"2027-12-23",removed:0};
test("one confirmation per scope, without publishing or invalidating unrelated public pages", async()=>{
  const f=fixture({data:receipt});
  assert.deepEqual(await (await f.post({...personal,p_actor:"other",p_kinds:{},published:true})).json(),receipt);
  assert.equal(f.calls.length,1);
  const {name,params}=f.calls[0];
  assert.equal(name,"inventory_review_confirm");
  assert.equal(params.p_actor,actor);
  assert.equal(params.p_company,null);
  assert.equal(params.p_kinds["kostuem-kleidung"],"costume");
  assert.deepEqual(params.p_remove,[]);
  assert.deepEqual(f.cache,[]);
});

test("only marked IDs reach the RPC, including selection beyond the first 200 results",async()=>{
  const remove=Array.from({length:208},(_,i)=>"catalog:"+company.slice(0,-4)+String(i).padStart(4,"0"));
  const f=fixture({data:{...receipt,removed:208}});
  assert.equal((await f.post({...personal,companyId:company,remove})).status,200);
  assert.deepEqual(f.calls[0].params.p_remove,remove);
  assert.equal(f.calls[0].params.p_company,company);
  assert.ok(f.cache.includes("/companies") && f.cache.includes("/props"));
  const g=fixture({data:{...receipt,removed:1}});
  assert.equal((await g.post({...personal,remove:["personal:"+company]})).status,200);
  assert.ok(g.cache.includes("profiles") && !g.cache.includes("/companies"));
});

test("stale snapshots and read errors stay distinct from a confirmed transaction",async()=>{
  for(const [args,status] of [[{error:{code:"PT409"}},409],[{error:{code:"XX000"}},503],
      [{data:{...receipt,removed:1}},503],[{data:null},503]]){
    const f=fixture(args);
    assert.equal((await f.post(personal)).status,status);
    assert.deepEqual(f.cache,[]);
  }
  const f=fixture({data:{...receipt,removed:1},failCache:true});
  assert.equal((await f.post({...personal,remove:["listing:"+company]})).status,200);
  assert.equal(f.calls.length,1);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {PGlite} from "@electric-sql/pglite";
import {createClient} from "@supabase/supabase-js";
import * as catalog from "./company-catalog.ts";
import {decodeCatalogFile} from "./company-catalog-file.ts";
import * as services from "./company-service-import.ts";

const {parseServiceCsv:parse,serviceTemplate:header,isServiceCsv}=services;
const sample=header+'A;2D;Animation Production;ZAR;5600,25;"Line one\nLine two";4K\r\nB;Design;Creative Development;;;"Script; storyboard";PDF\r\nC;Finish;Post-Production;USD;700;;UHD\r\nD;Partner;Collaborations;;On request;;';
test("studio services retain category, description, technical data and project amount or quote",()=>{
  const result=parse(sample);
  assert.deepEqual(result.issues,[]);
  assert.equal(isServiceCsv(sample),true);
  assert.deepEqual(result.rows.map(r=>r.type),["animation_production","creative_development","post_production","collaborations"]);
  assert.deepEqual(result.rows.map(r=>r.amount),[5600.25,null,700,null]);
  assert.equal(result.rows[0].description,"Line one\nLine two\n\n4K");
  assert.equal(result.rows[1].description,"Script; storyboard\n\nPDF");
  assert.equal(result.rows[1].line,4);
});
test("existing template, French Excel, UTF-16 and tab-delimited files",()=>{
  const old=catalog.CATALOG_COLUMNS.join(";")+"\nA;Test;Post-Production;service;ZAR;12.123456;;;;;;Details";
  assert.equal(isServiceCsv(old),true);
  assert.equal(parse(old).rows[0].amount,12.123456);
  assert.equal(parse(old.replace("service;ZAR;12.123456;;;","rent;ZAR;45;;project;")).rows[0].amount,45);
  const fr="sep=;\r\nUGS;Titre du produit;Catégorie;Devise;Prix forfaitaire\r\na;Scène;Animation;EUR;123,50";
  for(const bytes of [Buffer.from(fr,"latin1"),Buffer.from("\uFEFF"+fr,"utf16le")]){
    const [row]=parse(decodeCatalogFile(bytes)).rows;
    assert.equal(row.title,"Scène");assert.equal(row.line,3);assert.equal(row.amount,123.5);
  }
  assert.equal(parse("reference\tname\tcategory\na\tStory\tAnimation").rows.length,1);
  assert.equal(parse('sku,title,category\na,"Intro, ""2""",Creative Development').rows[0].title,'Intro, "2"');
});
test("equipment, including a generic Price column, and mixed catalogues stay on the existing path",()=>{
  for(const file of [catalog.catalogTemplate(),"sku,title,category,Price\na,Lens,kamera-kameras,12","sku,title,category\na,FX,Animation\nb,Light,Licht"])assert.equal(isServiceCsv(file),false);
});
test("reject invalid rows atomically, with physical lines and bounded file sizes",()=>{
  for(const price of ["-","-12","0","1e3","2+3","Infinity","42,05.3","1000001","1.1234567","1 000"])
    assert.equal(parse(header+"a;FX;Animation;ZAR;"+price+";;").issues[0].field,"project_price",price);
  for(const bad of [sample+"\ne;X;unknown;;;;",sample+"\nA;Y;Animation;;;;",sample+"\ne;X;Animation;;1;;",sample+"\ne;X;Animation;ZZZ;123;;",sample+"\ne;X;Animation;;;;\"open",sample+"\nx;y",sample+"\u0000",header,header+";X;Animation;;;;","sku,reference,name,category\na,a,X,Animation"]){
    assert.deepEqual(parse(bad).rows,[]);assert.ok(parse(bad).issues.length);
  }
  assert.equal(parse(sample+"\nx;y").issues[0].row,7);
  const full=header+Array.from({length:200},(_,i)=>i+";Art;Animation;;;;").join("\n");
  assert.equal(parse(full).rows.length,200);assert.equal(parse(full+"\nextra;Art;Animation;;;;").issues[0].code,"tooLarge");
});
test("legacy rental and sale values cannot silently become project fees",()=>{
  for(const fields of ["rent;15;day;","rent;15;;;",";15;;","sale;;;25","service;25;hour;","both;15;project;20","rent;15;;"]){
    const file="reference;name;category;currency;mode;rent_price;unit;sale_price\na;FX;Animation;ZAR;"+fields;
    assert.ok(parse(file).issues.length,fields);
  }
});

const company="00000000-0000-4000-8000-000000000001";
const secondCompany=company.slice(0,-1)+"2";
const serviceId="20000000-0000-8000-a000-000000000001";
const compiled=new Map();
function load(file,mocks) {
  if(!compiled.has(file)){
    const js=ts.transpileModule(readFileSync("app/api/company-services/"+file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    compiled.set(file,new Function("require","exports",js));
  }
  const exports={};
  compiled.get(file)(name=>{assert.ok(mocks[name],name);return mocks[name];},exports);
  return exports;
}
function harness({actor="owner",edit=true,allowed=true,insert}={}){
  const calls=[],invalidated=[];
  class Reply extends Response {static json(body,init){return new Reply(JSON.stringify(body),init);}}
  const mocks={
    "node:crypto":cryptoModule,"next/server":{NextResponse:Reply},"next/cache":{revalidatePath:path=>invalidated.push(path)},
    "@/lib/auth":{requireAuth:async()=>actor?{userId:actor}:Reply.json({}, {status:401})},
    "@/lib/company-access":{hasCompanyCapability:async(id,user,cap)=>{assert.equal(cap,"edit_offers");return edit;}},
    "@/lib/company-catalog":catalog,"@/lib/company-service-import":services,
    "@/lib/rateLimit":{rateLimit:async()=>({allowed})},
    "@/lib/db":{db:{from:table=>{assert.equal(table,"company_services");return {insert:async (rows,options)=>{assert.deepEqual(options,{count:"exact"});calls.push(rows);return insert?insert(rows):{error:null,count:rows.length};}};}}},
  };
  const api=load("import/route.ts",{...mocks,"../write":load("write.ts",mocks)});
  return {calls,invalidated,post:(body=sample,headers={})=>api.POST(new Request("https://example.test/api/company-services/import",{method:"POST",body,headers:{"x-company-id":company,"x-account-id":"owner","x-service-action":"publish",...headers}}))};
}
import * as cryptoModule from "node:crypto";
test("no writes without fresh account, edit rights, explicit confirmation, valid rows and capacity",async()=>{
  for(const [opts,status] of [[{actor:null},401],[{actor:"other"},403],[{edit:false},403],[{allowed:false},429]]){
    const h=harness(opts);assert.equal((await h.post()).status,status);assert.equal(h.calls.length,0);
  }
  const h=harness();
  assert.equal((await h.post(sample,{"x-service-action":"preview"})).status,400);
  assert.equal((await h.post(sample,{"x-company-id":"bad"})).status,403);
  for(const invalid of [sample+"\na;b",new Uint8Array([255]),"a".repeat(catalog.COMPANY_CATALOG_FILE_BYTES+1)])assert.equal((await h.post(invalid)).status,400);
  const ignored="reference;name;category;notes\na;X;Animation;internal";
  assert.equal((await h.post(ignored)).status,400);assert.equal(h.calls.length,0);
  assert.equal((await h.post(ignored,{"x-accept-ignored":"yes"})).status,201);
  assert.equal(h.calls[0][0].description,null);
  assert.equal((await harness({insert:()=>({error:{code:"57014"}})}).post()).status,503);
});
test("only parsed rows explicitly selected by zero-based index reach the marketplace",async()=>{
  const h=harness();
  for(const [selection,expected] of [[null,[]],["[]",[]],["[3, 0]",[0,3]],["[1,2]",[1,2]]]){
    const res=await h.post(sample,selection===null?{}:{"X-Service-Marketplace":selection});
    assert.equal(res.status,201);
    assert.deepEqual(h.calls.at(-1).map(r=>r.marketplace_visible),[0,1,2,3].map(i=>expected.includes(i)));
  }
  assert.deepEqual(h.invalidated.slice(-3),["/props","/marketplace","/companies"]);
});
test("invalid marketplace selections reject the entire file before insertion",async()=>{
  const h=harness();
  for(const value of ["","true","null","1","{}","[4]","[-1]","[1,1]","[1,2,1]","[1.3]","[1e-99]","[0, 1,]","[false]","[null]","[[1]]",'["2"]',"[0],[1]","[9007199254740993]"]){
    assert.equal((await h.post(sample,{"X-Service-Marketplace":value})).status,400,value);
  }
  assert.deepEqual(h.calls,[]);
  assert.deepEqual(h.invalidated,[]);
});
test("only recognized marketplace failures identify the correction needed, and missing insert counts fail closed",async()=>{
  for(const [message,code] of [["catalog_marketplace_limit","marketplace_limit"],["marketplace_place","marketplace_place"]]){
    const h=harness({insert:()=>({error:{code:"PT422",message,details:"private"}})});
    const res=await h.post(sample,{"X-Service-Marketplace":"[1]"});
    assert.equal(res.status,422);assert.deepEqual(await res.json(),{code});assert.deepEqual(h.invalidated,[]);
  }
  for(const result of [{error:null},{error:null,count:3},{error:{code:"PT422",message:"private"}}]){
    const h=harness({insert:()=>result});const res=await h.post();
    assert.equal(res.status,503);assert.deepEqual(await res.json(),{count:0});assert.deepEqual(h.invalidated,[]);
  }
});
test("Postgres stores one batch per company, duplicate references roll back the entire retry",async()=>{
  const pg=new PGlite();
  try{
    await pg.exec('create table company_services(id uuid primary key,company_id uuid,type text,title text,description text,use_cases text[],price_on_request boolean,price_note text,"order" int,marketplace_visible boolean not null default false)');
    const h=harness({insert:async rows=>{
      try{const result=await pg.query("insert into company_services select * from jsonb_populate_recordset(null::company_services,$1::jsonb)",[JSON.stringify(rows)]);return {error:null,count:result.affectedRows};}
      catch(error){return {error};}
    }});
    const result=await h.post(sample,{"X-Service-Marketplace":"[0,2]"});assert.equal(result.status,201);assert.deepEqual(await result.json(),{count:4});
    assert.equal(h.calls.length,1);
    assert.equal(h.calls[0][0].price_note,"5600.25 ZAR / project");assert.equal(h.calls[0][1].price_on_request,true);
    assert.equal((await h.post(header+"new;New;Animation;;;;\nA;Changed;Animation;;;;")).status,409);
    assert.equal((await h.post(sample,{"x-company-id":company.slice(0,-1)+"2"})).status,201);
    assert.equal((await pg.query("select count(*) as n from company_services")).rows[0].n,8);
    assert.deepEqual((await pg.query('select title from company_services where marketplace_visible order by "order"')).rows.map(r=>r.title),["2D","Finish"]);
    assert.deepEqual((await pg.query("select title from company_services where company_id=$1 order by \"order\"",[company])).rows.map(r=>r.title),["2D","Design","Finish","Partner"]);
  }finally{await pg.close();}
});

function manual({actor="owner",edit=true,reply}={}){
  const calls=[],invalidated=[];
  class Reply extends Response {static json(body,init){return new Reply(JSON.stringify(body),init);}}
  // Exercise the SDK's actual write filters and single-row handling against a local stub.
  const db=createClient("https://example.invalid","fixture",{auth:{persistSession:false},global:{fetch:async (input,init)=>{
    const url=new URL(input),method=init.method;
    const body=init.body?JSON.parse(init.body):undefined;
    calls.push({url,method,body});
    if(reply)return reply();
    const record={...body,id:serviceId,company_id:company};
    return Response.json(method==="POST"?record:[record]);
  }}});
  const mocks={
    "next/server":{NextResponse:Reply},"next/cache":{revalidatePath:path=>invalidated.push(path)},
    "next-intl/server":{getTranslations:async()=>key=>key},
    "@/lib/auth":{requireAuth:async()=>actor?{userId:actor}:Reply.json({},{status:401})},
    "@/lib/company-access":{hasCompanyCapability:async(id,user,cap)=>edit&&id===company&&user===actor&&cap==="edit_offers"},
    "@/lib/db":{db},
  };
  const api=load("route.ts",{...mocks,"./write":load("write.ts",mocks)});
  return {calls,invalidated,send(method,body={},headers={}){
    const url=new URL("https://example.test/api/company-services");
    if(method==="DELETE")url.searchParams.set("id",body.id??serviceId);
    const req=new Request(url,{method,headers:{"X-Account-Id":"owner","X-Company-Id":company,...headers},
      body:method==="DELETE"?undefined:JSON.stringify(body)});
    req.nextUrl=url;
    return api[method](req);
  }};
}
const service={company_id:company,type:"creative_development",title:" Storyboard "};
test("manual services default to profile only, strip extra properties and preserve omitted selections during edits",async()=>{
  const h=manual();
  const created=await h.send("POST",{...service,id:"not-allowed",published:true,order:40,user_id:"someone"});
  assert.equal(created.status,200);
  assert.deepEqual(h.calls.at(-1).body,{company_id:company,title:"Storyboard",type:"creative_development",order:0,
    marketplace_visible:false,price_on_request:true,use_cases:[]});
  assert.equal((await h.send("POST",{...service,marketplace_visible:true})).status,200);
  assert.equal(h.calls.at(-1).body.marketplace_visible,true);
  assert.equal((await h.send("PATCH",{id:serviceId,title:"Other",published:true,user_id:"someone"})).status,200);
  assert.deepEqual(h.calls.at(-1).body,{title:"Other"});
  for(const marketplace_visible of [false,true]){
    assert.equal((await h.send("PATCH",{id:serviceId,marketplace_visible})).status,200);
    assert.deepEqual(h.calls.at(-1).body,{marketplace_visible});
  }
  assert.deepEqual(await (await h.send("DELETE")).json(),{success:true});
  for(const call of h.calls.filter(row=>row.method!=="POST")){
    assert.equal(call.url.searchParams.get("company_id"),"eq."+company);
    assert.equal(call.url.searchParams.get("id"),"eq."+serviceId);
  }
});
test("manual publication rejects invalid selections, switched accounts, foreign companies and missing permissions",async()=>{
  for(const method of ["POST","PATCH","DELETE"]){
    const body=method==="POST"?service:{id:serviceId};
    for(const [opts,headers,status] of [[{actor:null},{},401],[{edit:false},{},403],[{actor:"another"},{},403],
      [{},{"X-Account-Id":""},403],[{},{"X-Company-Id":secondCompany},403],[{},{"X-Company-Id":""},403]]){
      const h=manual(opts);
      assert.equal((await h.send(method,{...body,marketplace_visible:true},headers)).status,status);
      assert.deepEqual(h.calls,[]);
    }
    if(method==="DELETE")continue;
    const h=manual();
    assert.equal((await h.send(method,{...body,company_id:secondCompany,marketplace_visible:true})).status,403);
    for(const marketplace_visible of [1,0,"false","true",null,{},[]]){
      assert.equal((await h.send(method,{...body,marketplace_visible})).status,400);
    }
    assert.deepEqual(h.calls,[]);
  }
});
test("manual service failures never imply a write and never echo database details",async()=>{
  for(const method of ["POST","PATCH","DELETE"]){
    const body=method==="POST"?service:{id:serviceId,title:"Test"};
    for(const [message,code] of [["catalog_marketplace_limit","marketplace_limit"],["marketplace_place","marketplace_place"]]){
      const h=manual({reply:()=>Response.json({message,code:"PT422",details:"private"},{status:422})});
      const res=await h.send(method,body);
      assert.equal(res.status,422);assert.deepEqual(await res.json(),{code});
      assert.deepEqual(h.invalidated,[]);
    }
    for(const result of [[],[{id:"unrelated",company_id:secondCompany}],{company_id:secondCompany}]){
      const h=manual({reply:()=>Response.json(result)});const res=await h.send(method,body);
      assert.equal(res.ok,false);assert.doesNotMatch(await res.text(),/unrelated|000000000002/);
      assert.deepEqual(h.invalidated,[]);
    }
  }
});

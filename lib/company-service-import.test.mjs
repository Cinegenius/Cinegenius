import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {PGlite} from "@electric-sql/pglite";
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
function harness({actor="owner",edit=true,allowed=true,insert}={}){
  const calls=[];
  class Reply extends Response {static json(body,init){return new Reply(JSON.stringify(body),init);}}
  const mocks={
    "node:crypto":cryptoModule,"next/server":{NextResponse:Reply},
    "@/lib/auth":{requireAuth:async()=>actor?{userId:actor}:Reply.json({}, {status:401})},
    "@/lib/company-access":{hasCompanyCapability:async(id,user,cap)=>{assert.equal(cap,"edit_offers");return edit;}},
    "@/lib/company-catalog":catalog,"@/lib/company-service-import":services,
    "@/lib/rateLimit":{rateLimit:async()=>({allowed})},
    "@/lib/db":{db:{from:table=>{assert.equal(table,"company_services");return {insert:async rows=>{calls.push(rows);return insert?insert(rows):{error:null};}};}}},
  };
  const js=ts.transpileModule(readFileSync("app/api/company-services/import/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const api={};
  new Function("require","exports",js)(name=>{assert.ok(mocks[name],name);return mocks[name];},api);
  return {calls,post:(body=sample,headers={})=>api.POST(new Request("https://example.test/api/company-services/import",{method:"POST",body,headers:{"x-company-id":company,"x-account-id":"owner","x-service-action":"publish",...headers}}))};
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
test("Postgres stores one batch per company, duplicate references roll back the entire retry",async()=>{
  const pg=new PGlite();
  try{
    await pg.exec('create table company_services(id uuid primary key,company_id uuid,type text,title text,description text,use_cases text[],price_on_request boolean,price_note text,"order" int)');
    const h=harness({insert:async rows=>{
      try{await pg.query("insert into company_services select * from jsonb_populate_recordset(null::company_services,$1::jsonb)",[JSON.stringify(rows)]);return {error:null};}
      catch(error){return {error};}
    }});
    const result=await h.post();assert.equal(result.status,201);assert.deepEqual(await result.json(),{count:4});
    assert.equal(h.calls.length,1);
    assert.equal(h.calls[0][0].price_note,"5600.25 ZAR / project");assert.equal(h.calls[0][1].price_on_request,true);
    assert.equal((await h.post(header+"new;New;Animation;;;;\nA;Changed;Animation;;;;")).status,409);
    assert.equal((await h.post(sample,{"x-company-id":company.slice(0,-1)+"2"})).status,201);
    assert.equal((await pg.query("select count(*) as n from company_services")).rows[0].n,8);
    assert.deepEqual((await pg.query("select title from company_services where company_id=$1 order by \"order\"",[company])).rows.map(r=>r.title),["2D","Design","Finish","Partner"]);
  }finally{await pg.close();}
});

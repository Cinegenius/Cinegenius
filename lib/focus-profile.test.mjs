import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import ts from "typescript";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import * as validation from "./focus-server-validation.ts";
import * as browse from "./focus-browse.ts";

const require=createRequire(import.meta.url);
const link={default:({href,children})=>React.createElement("a",{href},children)};
const ids=["11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222","12b46f47-c2b6-4f5a-95ff-ab766eaa79e3"];
const story=(index,role)=>({id:ids[index],title:"Title "+index,role});
const upload=letter=>"/api/media/focus/owner/"+letter.repeat(32)+".webp";
const entry=(index,values={})=>({
  id:ids[index],author:"Member",slug:"member",published_at:"2026-12-29T13:28:30.152Z",
  content:{kind:"self",title:story(index).title,intro:"Intro",body:"Full text",...values},
});
function component(name,mocks) {
  const source=readFileSync(new URL("../components/focus/"+name+".tsx",import.meta.url),"utf8");
  const {outputText}=ts.transpileModule(source,{compilerOptions:{
    jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
  }});
  const mod={exports:{}};
  new Function("require","module","exports",outputText)(
    key=>key.endsWith(".module.css")?{default:{}}:mocks[key]??require(key),mod,mod.exports);
  return mod.exports;
}
const picture=component("ProfileStoryImage",{
  "@/components/MediaImage":{default:({src,alt,mediaSize,loading})=>React.createElement("img",{src,alt,loading,"data-size":mediaSize})},
});
async function render(stories,publications,viewer=null) {
  const calls=[];
  const db={rpc(name,params){
    const c={name,params};calls.push(c);
    if(name==="focus_profile_stories") return {data:stories};
    return {in(column,ids){
      c.filter=[column,ids];
      if(publications instanceof Error) throw publications;
      return {data:publications};
    }};
  }};
  const {profileSpotlight}=component("StoryLinks",{
    "next/link":link,"next-intl/server":{getTranslations:()=>key=>key},
    "@/lib/db":{db},"@/lib/auth":{},"@/lib/focus-reference-server":{},
    "@/lib/focus-browse":browse,"@/lib/focus-server-validation":validation,"./ProfileStoryImage":picture,
  });
  return {calls,html:renderToStaticMarkup(await profileSpotlight("member",viewer))};
}

test("profile cards batch only approved IDs for the same viewer, retaining order, explicit covers and credited roles",async()=>{
  const {html,calls}=await render([story(1,"Sound"),story(0)],[entry(0,{photos:[upload("a")]}),
    entry(1,{image:upload("b"),photos:[upload("c")],vimeo:"https://vimeo.com/1234"}),entry(2)],"viewer");
  assert.deepEqual(calls,[
    {name:"focus_profile_stories",params:{p_owner:"member",p_viewer:"viewer"}},
    {name:"focus_publications",params:{p_viewer:"viewer",p_id:null,p_highlights:false},filter:["id",[ids[1],ids[0]]]},
  ]);
  assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),[1,0].map(i=>"/spotlight/"+ids[i]));
  assert.deepEqual([...html.matchAll(/src="([^"]+)"/g)].map(m=>m[1]),[upload("b"),upload("a")]);
  assert.match(html,/kind.self.*Title 1.*Sound.*Title 0/);
  assert.match(html,/loading="lazy" data-size="thumbnail"/);
  assert.doesNotMatch(html,/Title 2|Full text|vimeo.com|Intro/);
});
test("a guest sees the funding request without turning other works into a poster",async()=>{
  const {html,calls}=await render([story(2)],[entry(2,{kind:"funding",image:upload("b"),photos:[upload("a")]})]);
  assert.deepEqual(calls[1].params,{p_viewer:null,p_id:ids[2],p_highlights:false});
  assert.match(html,/seekingFunding.*Title 2/);
  assert.doesNotMatch(html,/<img/);
});
test("absent consent skips the second query, and withdrawn or replaced items cannot contribute images",async()=>{
  const empty=await render([{id:"invalid"}],[]);
  assert.equal(empty.calls.length,1);
  assert.equal(empty.html,"");
  const result=await render([story(0),story(1),story(2)],[entry(0,{image:upload("a")+"?token=private"}),entry(1,{title:"Changed"})]);
  assert.equal(result.html,"");
});
test("an unavailable preview service leaves only the approved links and role",async()=>{
  for(const problem of [null,Error("unavailable")]){
    const {html}=await render([story(0,"Camera")],problem);
    assert.ok(html.includes("/spotlight/"+ids[0]));
    assert.match(html,/Title 0.*Camera/);
    assert.doesNotMatch(html,/<img|unavailable/);
  }
});

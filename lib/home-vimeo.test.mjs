import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import sharp from "sharp";
import * as privacy from "./profile-privacy.ts";
import * as links from "./profile-reels.ts";
import * as companies from "./home-company-selection.ts";

function load(path, mocks, fetch) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const api = {};
  new Function("exports", "require", "fetch", code)(api, name => mocks[name], fetch);
  return api;
}
const valid = "https://vimeo.com/123";
const person = (user_id, link = valid) => ({user_id, display_name:user_id, video_links:[link]});
const company = { id:"company", owner_user_id:"admin", published:true, name:"Company", logo_url:"/logo.svg", vimeo:"https://vimeo.com/456" };
const photo = await sharp({create:{width:80,height:60,channels:3,background:"#ff0011"}}).jpeg().toBuffer();
function fixture({profiles=[], offices=[], settings=[], blocked=[], failure, overrides={}, broken=false}={}) {
  const calls=[];
  const db={from(table) {
    let data={profiles, companies:offices, user_settings:settings}[table];
    return {
      select(){return this;},or(){return this;},not(){return this;},order(){return this;},limit(){return this;},in(){return this;},
      eq(key,value){data=data.filter(row=>row[key]===value);return this;},
      abortSignal(){return {data,error:failure===table?{}:null};},
    };
  }};
  const mocks={
    "server-only":{}, "next/cache":{unstable_cache:fn=>fn}, sharp:{default:sharp},
    "@/lib/profile-reels":links, "@/lib/home-company-selection":companies, "@/lib/db":{db},
    "@/lib/profile-privacy":privacy, "@/lib/linked-profile-access":{blockedMediaOwnerIds:async()=>blocked},
    "@/lib/bounded-request":{GenieError:Error,readBoundedBytes:async r=>new Uint8Array(await r.arrayBuffer()),readBoundedJson:r=>r.json()},
  };
  const api=load("./home-vimeo.ts",mocks,async(url,options)=>{
    assert.equal(options.redirect,"error");
    calls.push(String(url));
    if(typeof url==="string")return new Response(broken?"invalid":photo,{headers:{"content-type":"image/jpeg"}});
    const video_id=Number(url.searchParams.get("url").split("/").pop());
    return Response.json({video_id,type:"video",provider_name:"Vimeo",title:"Film",author_name:"Author",duration:45,
      html:'<iframe src="https://player.vimeo.com/video/'+video_id+'?app_id=12"></iframe>',thumbnail_url:"https://i.vimeocdn.com/video/4321-d_960?region=us",...overrides});
  });
  return {calls, run:gallery=>api.homeVimeoReels("viewer",new AbortController().signal,gallery)};
}
test("only public work with a real first-party preview reaches Fresh Frames",async()=>{
  const offices=[company,{...company,published:false,vimeo:"https://vimeo.com/777"},{...company,logo_url:null,vimeo:"https://vimeo.com/888"}];
  const {calls,run}=fixture({profiles:[person("artist"),person("duplicate")],offices});
  const items=await run();
  assert.deepEqual(items.map(i=>i.href).sort(),["/companies/company","/profile/artist"]);
  assert.equal(calls.length,4);
  for(const item of items) {
    assert.match(item.vimeo.image,/^data:image\/webp;base64,/);
    assert.doesNotMatch(JSON.stringify(item),/iframe|vimeocdn|owner_user_id/);
  }
});
test("private, opted-out, blocked, channel and unlisted links never reach Vimeo",async()=>{
  const profiles=["private","ghost","out","block","members"].map(k=>person(k)).concat([
    person("hash",valid+"/abcdef"),person("hidden","https://player.vimeo.com/video/123?h=abcdef"),
    person("channel","https://vimeo.com/channels/staffpicks"),person("other","https://vimeo.com.example.org/123")]);
  const settings=[{user_id:"private",profile_visibility:"private"},{user_id:"members",profile_visibility:"members"},
    {user_id:"ghost",ghost_mode:true},{user_id:"out",show_in_home_crew:false}];
  const {run,calls}=fixture({profiles,settings,offices:[company],blocked:["admin","block"]});
  assert.deepEqual(await run(),[]);assert.deepEqual(calls,[]);
});
test("permission lookup failures do not request previews",async()=>{
  const {run,calls}=fixture({profiles:[person("artist")],failure:"user_settings"});
  await assert.rejects(run());assert.deepEqual(calls,[]);
});
test("restricted, mismatched or missing previews and invalid images are skipped",async()=>{
  for(const overrides of [{html:""},{video_id:456},{author_name:null},{thumbnail_url:"https://i.vimeocdn.com.example.org/video/123"},{thumbnail_url:""}]) {
    const {run,calls}=fixture({profiles:[person("artist")],overrides});
    assert.deepEqual(await run(),[]);assert.equal(calls.length,1);
  }
  assert.deepEqual(await fixture({profiles:[person("artist")],broken:true}).run(),[]);
});
test("the endpoint uses the current viewer, ignores submitted URLs and never shares responses",async()=>{
  for(const fail of [false,true]){
    let viewer;
    const route=load("../app/api/home/vimeo/route.ts",{"@clerk/nextjs/server":{auth:async()=>({userId:"viewer"})},
      "@/lib/home-vimeo":{homeVimeoReels:async id=>{viewer=id;if(fail)throw Error("internal");return [];}}});
    const response=await route.GET(new Request("https://example.org/api/home/vimeo?url=https://untrusted.invalid"));
    assert.equal(viewer,"viewer");assert.equal(response.status,fail?503:200);
    assert.match(response.headers.get("Cache-Control"),/private, no-store/);
    assert.deepEqual(await response.json(),[]);
  }
});
test("a public company Vimeo clip keeps its own title even after an unlisted first clip and YouTube",async()=>{
  const {run,calls}=fixture({offices:[{...company,vimeo:valid+"/hidden",video_reels:[
    {url:valid+"/hidden",title:"Unlisted"},
    {url:"https://youtu.be/abcDEf0_1-2",title:"Channel trailer"},
    {url:"https://vimeo.com/765",title:"New cut"},
  ]}]});
  const items=await run();
  assert.deepEqual(items.map(item=>[item.title,item.poster]),[["New cut","vimeo:765"]]);
  assert.equal(calls.length,2);
  assert.doesNotMatch(JSON.stringify(calls),/hidden|youtu|123/);
});

test("only the gallery expands its rotating mix to eight different authors",async()=>{
  const profiles=Array.from({length:12},(_,i)=>person("artist"+i,"https://vimeo.com/"+(500+i)));
  const home=await fixture({profiles}).run();
  const gallery=await fixture({profiles}).run(true);
  assert.equal(home.length,2);
  assert.deepEqual(gallery.slice(0,2),home);
  assert.equal(gallery.length,8);
  assert.equal(new Set(gallery.map(item=>item.author)).size,8);
});

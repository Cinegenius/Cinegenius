import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import sharp from "sharp";
import * as media from "./company-video.ts";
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
function fixture({profiles=[], offices=[], settings=[], blocked=[], blocks=[], denied=[], failure, overrides={}, broken=false}={}) {
  const calls=[], clips=[], ranges=[], filters=[];
  const db={from(table) {
    let data={profiles, companies:offices, user_settings:settings, blocks}[table];
    return {
      select(){return this;},not(){return this;},order(){return this;},limit(n){data=data.slice(0,n);return this;},
      or(value){filters.push([table,value]);return this;},
      in(key,values){data=data.filter(row=>values.includes(row[key]));return this;},
      range(start,end){ranges.push([table,start,end]);data=data.slice(start,end+1);return this;},
      eq(key,value){data=data.filter(row=>row[key]===value);return this;},
      abortSignal(){return {data,error:failure===table?{}:null};},
    };
  }, rpc(name,{p_poster,p_viewer}) {
    assert.equal(name,"readable_portfolio_clip");
    assert.equal(p_viewer,null);
    clips.push(p_poster);
    return {abortSignal:()=>({data:denied.includes(p_poster)?null:2048,error:failure==="rpc"?{}:null})};
  }};
  const mocks={
    "server-only":{}, "next/cache":{unstable_cache:fn=>fn}, sharp:{default:sharp},
    "@/lib/company-video":media, "@/lib/profile-reels":links, "@/lib/home-company-selection":companies, "@/lib/db":{db},
    "@/lib/profile-privacy":privacy, "@/lib/linked-profile-access":{blockedMediaOwnerIds:async()=>blocked},
    "@/lib/bounded-request":{GenieError:Error,readBoundedBytes:async r=>new Uint8Array(await r.arrayBuffer()),readBoundedJson:r=>r.json()},
  };
  mocks["@/lib/home-showreels"]=load("./home-showreels.ts",mocks);
  mocks["@/lib/video-preview"]=load("./video-preview.ts",mocks,async(url,options)=>{
    assert.equal(options.redirect,"error");
    calls.push(String(url));
    if(typeof url==="string")return new Response(broken?"invalid":photo,{headers:{"content-type":"image/jpeg"}});
    const video_id=Number(url.searchParams.get("url").split("/").pop());
    return Response.json({video_id,type:"video",provider_name:"Vimeo",title:"Film",author_name:"Author",duration:45,
      html:'<iframe src="https://player.vimeo.com/video/'+video_id+'?app_id=12"></iframe>',thumbnail_url:"https://i.vimeocdn.com/video/4321-d_960?region=us",...overrides});
  });
  const api=load("./home-vimeo.ts",mocks);
  const route=load("../app/api/home/vimeo/route.ts",{
    "@clerk/nextjs/server":{auth:async()=>({userId:"viewer"})},"@/lib/home-vimeo":api,
  });
  return {calls, clips, ranges, filters, run:gallery=>api.homeVimeoReels("viewer",new AbortController().signal,gallery),
    page:(page, viewer="viewer")=>api.galleryReelPage(viewer,new AbortController().signal,page),
    request:query=>route.GET(new Request("https://example.org/api/home/vimeo?"+query))};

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

const link = id => ({url:"https://vimeo.com/"+id,title:"Film "+id});
const poster = (id, digit) => "/api/media/"+id+"/"+digit.repeat(32)+".webp";
const clip = (id, digit) => ({title:"Clip "+digit,after:poster(id,digit)});

test("gallery keeps all works, including a whole new-format list without any legacy links",async()=>{
  const profiles=[{user_id:"A",display_name:"Anne",slug:"anne",video_reels:Array.from({length:12},(_,i)=>link(i+100)),
    portfolio_videos:[{...clip("A","a"),before:poster("A","d"),description:"private"},clip("A","b"),clip("A","c")]}];
  const offices=[{...company,vimeo:null,video_reels:[link(100),link(200),link(201)],portfolio_videos:[clip("admin","f")]}];
  const {request,filters,calls,clips}=fixture({profiles,offices,denied:[poster("A","b")]});
  let next=0;
  const rows=[];
  do {
    const response=await request("gallery=1&page="+next);
    assert.equal(response.status,200);
    assert.match(response.headers.get("Cache-Control"),/private, no-store/);
    const page=await response.json();
    assert.ok(page.reels.length<=8);
    assert.ok(page.next===null || page.next>next);
    rows.push(...page.reels);
    next=page.next;
  } while(next!==null);
  assert.equal(rows.length,17);
  assert.deepEqual(rows.map(r=>r.title),["Clip a","Clip c",...profiles[0].video_reels.map(l=>l.title),"Clip f","Film 200","Film 201"]);
  assert.equal(rows[0].href,"/profile/anne");
  assert.equal(rows.at(-1).href,"/companies/company");
  assert.equal(clips.length,4);
  assert.ok(!clips.includes(poster("A","d")));
  assert.equal(calls.length,28);
  assert.doesNotMatch(JSON.stringify(rows),/private|before|description|vimeocdn|iframe/);
  for (const table of ["profiles","companies"]) {
    assert.ok(filters.some(([name,filter])=>name===table && filter.includes("video_reels.neq.[]") && filter.includes("portfolio_videos.neq.[]")));
  }
});

test("bounded gallery windows continue beyond 80 sources and completely invisible pages",async()=>{
  const profiles=Array.from({length:82},(_,i)=>person("member"+i,"https://vimeo.com/"+(200+i)));
  const settings=profiles.slice(0,81).map(({user_id})=>({user_id,show_in_home_crew:false}));
  const {page,ranges,calls}=fixture({profiles,settings});
  const rows=[];
  let cursor=0;
  for(let count=0;cursor!==null;count++){
    assert.ok(count<82);
    const {reels,next}=await page(cursor,null);
    assert.ok(next===null || Number.isSafeInteger(next) && next>cursor);
    rows.push(...reels);
    cursor=next;
  }
  assert.deepEqual(rows.map(r=>r.poster),["vimeo:281"]);
  assert.equal(calls.length,2);
  assert.ok(ranges.length>2 && ranges.every(([,start,end])=>end-start<=16));
  assert.ok(ranges.some(([table,start])=>table==="profiles" && start>=80));
});

test("current grants are enforced before previews for opt-outs, blocks in both directions and nonpublic work",async()=>{
  const profiles=["ghost","members","private","out","outgoing","incoming"].map(user_id=>({
    ...person(user_id),portfolio_videos:[clip(user_id,"a")],
  })).concat([
    {...person("removed"),video_reels:[]},person("hidden",valid+"/hidden"),
    person("hash","https://player.vimeo.com/video/123?h=abcdef"),person("youtube","https://youtu.be/abcDEf0_1-2"),
  ]);
  const settings=[{user_id:"ghost",ghost_mode:true},{user_id:"members",profile_visibility:"members"},
    {user_id:"private",profile_visibility:"private"},{user_id:"out",show_in_home_crew:false}];
  const blocks=[{blocker_id:"viewer",blocked_id:"outgoing"},{blocker_id:"incoming",blocked_id:"viewer"},
    {blocker_id:"admin",blocked_id:"viewer"}];
  const offices=[company,{...company,owner_user_id:"office",published:false},{...company,owner_user_id:"office",logo_url:null}];
  const {page,calls,clips}=fixture({profiles,offices,settings,blocks});
  assert.deepEqual(await page(0),{reels:[],next:null});
  assert.deepEqual(calls,[]);
  assert.deepEqual(clips,[]);
});

test("a restricted Vimeo preview does not hide a checked upload and a revoked clip disappears immediately",async()=>{
  const denied=[];
  const profiles=[{...person("crew"),portfolio_videos:[clip("crew","a")]}];
  const {page}=fixture({profiles,denied,overrides:{html:""}});
  assert.deepEqual((await page(0)).reels.map(r=>r.poster),[poster("crew","a")]);
  denied.push(poster("crew","a"));
  assert.deepEqual(await page(0),{reels:[],next:null});
});

test("invalid and ambiguous gallery cursors make no requests, legacy clients still receive arrays",async()=>{
  const {request,calls,ranges}=fixture({profiles:[person("crew")]});
  for(const query of ["page=0","gallery=1&page=-1","gallery=1&page=0.2","gallery=1&page=0&page=1",
    "gallery=1&page=9007199254740992","gallery=1&page=00","gallery=1&page=0&url=https://vimeo.com/123"]){
    assert.equal((await request(query)).status,400);
  }
  assert.deepEqual(calls,[]);
  assert.deepEqual(ranges,[]);
  for(const query of ["","gallery=1"])assert.equal((await (await request(query)).json())[0].poster,"vimeo:123");
});

test("a failed source or permission lookup does not advance the gallery cursor",async()=>{
  for(const failure of ["profiles","companies","user_settings","blocks","rpc"]){
    const {request,calls}=fixture({profiles:[{...person("crew"),video_links:[],portfolio_videos:[clip("crew","a")]}],failure});
    const response=await request("gallery=1&page=0");
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{reels:[],next:null});
    assert.deepEqual(calls,[]);
  }
});

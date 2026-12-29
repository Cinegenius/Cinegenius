import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import sharp from "sharp";
import * as privacy from "./profile-privacy.ts";
import * as reels from "./profile-reels.ts";
import * as companies from "./home-company-selection.ts";

const compiled = new Map();
function load(path, mocks, fetch) {
  if (!compiled.has(path)) compiled.set(path,ts.transpileModule(readFileSync(new URL(path,import.meta.url),"utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText);
  const result={};
  new Function("exports","require","fetch",compiled.get(path))(result,key=>mocks[key],fetch);
  return result;
}

const companyId="11111111-2222-4333-8444-555555555555";
const publicLink="https://vimeo.com/123";
const poster=await sharp({create:{width:120,height:80,channels:3,background:"#876543"}}).jpeg().toBuffer();
function fixture({viewer=null, profile={}, company={}, prefs={}, blocks=[], friends=[], failure, overrides={}, image=poster}={}) {
  const tables={
    profiles:[{user_id:"author",reel_url:publicLink,...profile}],
    companies:[{id:companyId,owner_user_id:"author",published:true,vimeo:publicLink,...company}],
    user_settings:[{user_id:"author",...prefs}],blocks,friendships:friends,
  };
  const queries=[], requests=[];
  const db={from(table) {
    queries.push(table);
    let records=tables[table],single=false;
    return {
      select(){return this;},abortSignal(){return this;},
      eq(key,value){records=records.filter(row=>row[key]===value);return this;},
      in(key,values){records=records.filter(row=>values.includes(row[key]));return this;},
      limit(n){records=records.slice(0,n);return this;},maybeSingle(){single=true;return this;},
      then(resolve){resolve({data:single?records[0]??null:records,error:failure===table?{}:null});},
    };
  }};
  const mocks={
    "server-only":{}, sharp:{default:sharp}, "next/cache":{unstable_cache:fn=>fn},
    "@clerk/nextjs/server":{auth:async()=>({userId:viewer})},
    "@/lib/db":{db}, "@/lib/profile-reels":reels, "@/lib/profile-privacy":privacy,
    "@/lib/home-company-selection":companies, "@/lib/genie-error":{GenieError:Error},
  };
  const fetch=async(url,options)=>{
    requests.push({url:String(url),options});
    if(typeof url==="string") return new Response(image,{headers:{"content-type":"image/jpeg"}});
    const video_id=Number(url.searchParams.get("url").split("/").pop());
    return Response.json({
      video_id,type:"video",provider_name:"Vimeo",title:"Public title",author_name:"Filmmaker",duration:62,
      html:'<iframe src="https://player.vimeo.com/video/'+video_id+'?app_id=1"></iframe>',
      thumbnail_url:"https://i.vimeocdn.com/video/123-d_960?region=us",
      ...(typeof overrides==="function"?overrides(video_id):overrides),
    });
  };
  mocks["@/lib/bounded-request"]=load("./bounded-request.ts",mocks);
  mocks["@/lib/profile-privacy-server"]=load("./profile-privacy-server.ts",mocks);
  mocks["@/lib/home-vimeo"]=load("./home-vimeo.ts",mocks,fetch);
  mocks["@/lib/profile-vimeo"]=load("./profile-vimeo.ts",mocks);
  const {GET}=load("../app/api/profile/vimeo/route.ts",mocks);
  const run=async(query="profile=author",status=200)=>{
    const response=await GET(new Request("https://example.org/api/profile/vimeo?"+query,{
      headers:{cookie:"private=visitor",referer:"https://example.org/profile/author"}
    }));
    assert.equal(response.status,status);
    assert.equal(response.headers.get("cache-control"),"private, no-store");
    assert.equal(response.headers.get("cdn-cache-control"),"no-store");
    assert.equal(response.headers.get("vercel-cdn-cache-control"),"no-store");
    return (await response.json()).videos;
  };
  return {run,tables,requests,queries};
}

test("the route accepts exactly one canonical source and never a submitted video, URL or viewer",async()=>{
  const {run,requests,queries}=fixture();
  for(const query of ["","profile=","url=https://vimeo.com/123","id=123","profile=../author",
    "company=author","profile=author&company="+companyId,"profile=author&profile=other",
    "profile=author&viewer=author","profile=author&url=https://vimeo.com/888"]) {
    assert.deepEqual(await run(query,400),[]);
  }
  assert.deepEqual(queries,[]);
  assert.deepEqual(await run("profile=123"),[]);
  assert.deepEqual(await run("company=11111111-2222-4333-8444-111111111111"),[]);
  assert.deepEqual(requests,[]);
});

test("only current public Vimeo videos return normalized WebP data, own titles and seconds, in order",async()=>{
  const {run,requests,tables}=fixture({profile:{video_reels:[
    {url:"https://vimeo.com/123/hidden",title:"Hidden"},
    {url:"https://player.vimeo.com/video/456?h=secret",title:"Hidden player"},
    {url:"https://youtu.be/abcDEf0_1-2",title:"Other service"},
    {url:"https://vimeo.com/789",title:"Member title"},
    {url:"https://vimeo.com/333",title:"Restricted"},
    {url:"https://player.vimeo.com/video/222",title:""},
  ]},overrides:id=>id===333?{author_name:""}:{}});
  const videos=await run();
  assert.deepEqual(videos.map(({href,title,duration})=>[href,title,duration]),[
    ["https://vimeo.com/789","Member title",62],["https://vimeo.com/222","Public title",62]
  ]);
  for(const {image} of videos) {
    assert.match(image,/^data:image\/webp;base64,/);
    assert.equal((await sharp(Buffer.from(image.split(",")[1],"base64")).metadata()).format,"webp");
  }
  assert.doesNotMatch(JSON.stringify(videos),/iframe|vimeocdn|owner_user_id|Hidden|secret/);
  assert.equal(requests.length,5);
  for(const {url,options} of requests) {
    assert.equal(options.redirect,"error");
    assert.equal(options.cache,"no-store");
    assert.equal(options.headers,undefined);
    assert.doesNotMatch(url,/author|hidden|secret|youtu|%2F123&|%2F456&/);
    assert.ok(["vimeo.com","i.vimeocdn.com"].includes(new URL(url).hostname));
  }
  tables.profiles[0].video_reels=[];
  assert.deepEqual(await run(),[]);
  assert.equal(requests.length,5);
});

test("current profile privacy, friendship and both block directions gate every provider request",async()=>{
  for (const config of [
    {prefs:{ghost_mode:true}}, {prefs:{profile_visibility:"members"}}, {prefs:{profile_visibility:"private"},viewer:"friend"},
    {viewer:"reader",blocks:[{blocker_id:"author",blocked_id:"reader"}]},
    {viewer:"reader",blocks:[{blocker_id:"reader",blocked_id:"author"}]},
  ]) {
    const {run,requests}=fixture(config);
    assert.deepEqual(await run(),[]);
    assert.deepEqual(requests,[]);
  }
  for (const config of [
    {viewer:"author",prefs:{ghost_mode:true}}, {viewer:"reader",prefs:{profile_visibility:"members"}},
    {viewer:"reader",prefs:{profile_visibility:"private"},friends:[{sender_id:"reader",receiver_id:"author",status:"accepted"}]},
    {viewer:"reader",prefs:{profile_visibility:"private"},friends:[{sender_id:"author",receiver_id:"reader",status:"accepted"}]},
  ]) assert.equal((await fixture(config).run()).length,1);
  const {run,tables,requests}=fixture();
  assert.equal((await run()).length,1);
  tables.user_settings[0].ghost_mode=true;
  assert.deepEqual(await run(),[]);
  assert.equal(requests.length,2);
});

test("company previews require publication, matching ownership and an unblocked viewer",async()=>{
  const query="company="+companyId;
  for(const config of [{company:{published:false}},{company:{owner_user_id:null}},
    {company:{video_reels:[]}},{company:{vimeo:publicLink+"/hidden"}},
    {viewer:"reader",blocks:[{blocker_id:"reader",blocked_id:"author"}]},
    {viewer:"reader",blocks:[{blocker_id:"author",blocked_id:"reader"}]},
    {viewer:"reader",failure:"blocks"},
  ]) {
    const {run,requests}=fixture(config);
    assert.deepEqual(await run(query),[]);
    assert.deepEqual(requests,[]);
  }
  const {run,tables}=fixture({viewer:"reader"});
  assert.equal((await run(query))[0].href,publicLink);
  tables.companies[0].video_reels=[{url:"https://vimeo.com/428",title:"Company title"}];
  assert.equal((await run(query))[0].title,"Company title");
});

test("incomplete or private provider responses, foreign thumbnails and invalid binary data never appear",async()=>{
  for(const overrides of [
    {duration:0},{duration:"NaN"},{title:" "},{video_id:444},{author_name:null},{html:""},
    {html:'<iframe src="https://player.vimeo.com/video/123?app_id=1&amp;h=hidden">'},
    {thumbnail_url:"https://i.vimeocdn.com.fake/video/1"},{thumbnail_url:"https://example.org/1"},
    {description:"a".repeat(100000)},
  ]) {
    const {run,requests}=fixture({overrides});
    assert.deepEqual(await run(),[]);
    assert.equal(requests.length,1);
  }
  for (const image of ["Invalid",new Uint8Array(1500001)]) assert.deepEqual(await fixture({image}).run(),[]);
});

test("unavailable permissions or sources fail closed before oEmbed and leave no cached response",async()=>{
  for (const failure of ["profiles","user_settings","blocks","friendships","companies"]) {
    const {run,requests}=fixture({viewer:"reader",failure});
    assert.deepEqual(await run(failure==="companies"?"company="+companyId:"profile=author",503),[]);
    assert.deepEqual(requests,[]);
  }
});

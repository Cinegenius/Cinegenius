import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import sharp from "sharp";
import * as privacy from "./profile-privacy.ts";
import * as reels from "./profile-reels.ts";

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
const youtubeId="abcDEf0_1-2";
const youtubeLink="https://www.youtube.com/watch?v="+youtubeId;
const youtubeReel={url:"https://youtu.be/"+youtubeId+"?si=private",title:""};
const maxres="https://i.ytimg.com/vi/"+youtubeId+"/maxresdefault.jpg";
const hq="https://i.ytimg.com/vi/"+youtubeId+"/hqdefault.jpg";
const poster=await sharp({create:{width:120,height:80,channels:3,background:"#876543"}}).jpeg().toBuffer();
const wide=await sharp({create:{width:1280,height:720,channels:3,background:"#45789a"}}).jpeg().toBuffer();
const standard=await sharp({create:{width:480,height:360,channels:3,background:"#228855"}}).jpeg().toBuffer();
const jpeg=image=>new Response(image,{headers:{"content-type":"image/jpeg"}});
function youtubeInfo(id) {
  return {
    type:"video",provider_name:"YouTube",title:"Studio film",author_name:"Example Studio",
    author_url:"https://www.youtube.com/@example",provider_url:"https://www.youtube.com/",version:"1.0",
    width:200,height:113,thumbnail_width:480,thumbnail_height:360,
    thumbnail_url:"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg",
    html:'<iframe width="200" height="113" src="https://www.youtube.com/embed/'+id+'?feature=oembed" frameborder="0" allowfullscreen title="Studio film"></iframe>',
  };
}
function fixture({viewer=null, profile={}, company={}, prefs={}, blocks=[], friends=[], failure, overrides={}, image=poster, intercept}={}) {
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
    "@/lib/genie-error":{GenieError:Error},
  };
  const fetch=async(input,options)=>{
    const url=new URL(input);
    requests.push({url:url.href,options});
    const custom=intercept?.(url,options);
    if(custom) return custom;
    if(url.hostname==="i.vimeocdn.com")return jpeg(image);
    if(url.hostname==="i.ytimg.com")return jpeg(url.pathname.endsWith("/maxresdefault.jpg")?wide:standard);
    if(url.origin+url.pathname==="https://www.youtube.com/oembed"){
      const id=new URL(url.searchParams.get("url")).searchParams.get("v");
      return Response.json({...youtubeInfo(id),...(typeof overrides==="function"?overrides(id):overrides)});
    }
    if(url.origin+url.pathname!=="https://vimeo.com/api/oembed.json")throw Error("Unexpected provider URL");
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
  mocks["@/lib/video-preview"]=load("./video-preview.ts",mocks,fetch);
  mocks["@/lib/profile-vimeo"]=load("./profile-vimeo.ts",mocks);
  const {GET}=load("../app/api/profile/vimeo/route.ts",mocks);
  const run=async(query="profile=author",status=200,signal)=>{
    const response=await GET(new Request("https://example.org/api/profile/vimeo?"+query,{
      headers:{cookie:"private=visitor",referer:"https://example.org/profile/author"},signal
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

test("mixed reels keep member titles and order, returning only resized public images and available durations",async()=>{
  const {run,requests,tables}=fixture({profile:{video_reels:[
    {url:"https://vimeo.com/123/hidden",title:"Hidden"},
    {url:"https://player.vimeo.com/video/456?h=secret",title:"Hidden player"},
    {...youtubeReel,title:"Member showreel"},
    {url:"https://vimeo.com/789",title:"Member title"},
    {url:"https://vimeo.com/333",title:"Restricted"},
    {url:"https://player.vimeo.com/video/222",title:""},
  ]},overrides:id=>id===333?{author_name:""}:{}});
  const videos=await run();
  assert.deepEqual(videos.map(({href,title,duration})=>[href,title,duration]),[
    [youtubeLink,"Member showreel",undefined],
    ["https://vimeo.com/789","Member title",62],["https://vimeo.com/222","Public title",62]
  ]);
  assert.deepEqual(Object.keys(videos[0]).sort(),["href","image","title"]);
  for(const {image} of videos) {
    assert.match(image,/^data:image\/webp;base64,/);
    assert.equal((await sharp(Buffer.from(image.split(",")[1],"base64")).metadata()).format,"webp");
  }
  assert.doesNotMatch(JSON.stringify(videos),/iframe|vimeocdn|ytimg|owner_user_id|Hidden|secret|private/);
  assert.equal(requests.length,7);
  for(const {url,options} of requests) {
    assert.equal(options.redirect,"error");
    assert.equal(options.cache,"no-store");
    assert.equal(options.headers,undefined);
    assert.ok(options.signal instanceof AbortSignal);
    assert.doesNotMatch(url,/author|hidden|secret|private|%2F123&|%2F456&/);
    assert.ok(["vimeo.com","i.vimeocdn.com","www.youtube.com","i.ytimg.com"].includes(new URL(url).hostname));
  }
  tables.profiles[0].video_reels=[];
  assert.deepEqual(await run(),[]);
  assert.equal(requests.length,7);
});

test("company YouTube reels use canonical metadata, a full-size film still, and a descriptive title",async()=>{
  const query="company="+companyId;
  const {run,requests,tables}=fixture({company:{video_reels:[{...youtubeReel,title:"Showreel"}]}});
  const videos=await run(query);
  assert.equal(videos.length,1);
  const [{image,...metadata}]=videos;
  assert.deepEqual(metadata,{href:youtubeLink,title:"Studio film"});
  const bitmap=await sharp(Buffer.from(image.split(",")[1],"base64")).metadata();
  assert.equal(bitmap.format,"webp");
  assert.ok(bitmap.width<=960 && bitmap.width>=320);
  assert.equal(bitmap.width*9,bitmap.height*16);
  assert.equal(requests.length,2);
  const oembed=new URL(requests[0].url);
  assert.equal(oembed.origin+oembed.pathname,"https://www.youtube.com/oembed");
  assert.deepEqual([...oembed.searchParams].sort(),[["format","json"],["url",youtubeLink]]);
  assert.equal(requests[1].url,maxres);
  tables.companies[0].video_reels=[];
  assert.deepEqual(await run(query),[]);
  assert.equal(requests.length,2);
});

test("YouTube requires the exact provider, video, thumbnail and player identities before requesting a still",async()=>{
  for(const overrides of [
    {type:"link"},{provider_name:"Vimeo"},{title:" "},{author_name:""},{html:null},
    {html:youtubeInfo("otherFILM_1").html},{html:youtubeInfo(youtubeId).html.replace("youtube.com","youtube.com.example.org")},
    {thumbnail_url:hq.replace(youtubeId,"otherFILM_1")},{thumbnail_url:hq+"?redirect=1"},
    {thumbnail_url:hq.replace("ytimg.com","ytimg.com.example.org")},{thumbnail_url:hq.replace("https:","http:")},
    {description:"x".repeat(100000)},
  ]) {
    const {run,requests}=fixture({profile:{video_reels:[youtubeReel]},overrides});
    assert.deepEqual(await run(),[]);
    assert.equal(requests.length,1);
  }
});

test("legacy YouTube video links still require a successful oEmbed response and never follow redirects",async()=>{
  const profile={reel_url:youtubeLink};
  for(const status of [302,403,404,503]) {
    const {run,requests}=fixture({profile,intercept:()=>Response.json(youtubeInfo(youtubeId),{
      status,headers:{location:"https://untrusted.invalid/redirect"},
    })});
    assert.deepEqual(await run(),[]);
    assert.equal(requests.length,1);
    assert.equal(requests[0].options.redirect,"error");
    assert.equal(new URL(requests[0].url).searchParams.get("url"),youtubeLink);
  }
  const {run,requests,tables}=fixture({profile});
  assert.deepEqual((await run()).map(item=>item.href),[youtubeLink]);
  tables.profiles[0].reel_url="https://www.youtube.com/@example";
  assert.deepEqual(await run(),[]);
  assert.equal(requests.length,2);
});

test("a missing or placeholder maxres still falls back only to the same video's hqdefault image",async()=>{
  for(const first of [new Response(null,{status:404}),jpeg(poster)]) {
    const {run,requests}=fixture({profile:{video_reels:[youtubeReel]},intercept:url=>url.href===maxres?first:null});
    const videos=await run();
    assert.deepEqual(requests.slice(1).map(r=>r.url),[maxres,hq]);
    assert.equal(videos.length,1);
    assert.equal(videos[0].title,"Studio film");
    assert.match(videos[0].image,/^data:image\/webp;base64,/);
    const result=await sharp(Buffer.from(videos[0].image.split(",")[1],"base64")).metadata();
    assert.ok(result.width>=320 && result.height>=180);
  }
});

test("invalid YouTube stills never expose broken thumbnails or suppress a valid Vimeo neighbour",async()=>{
  for(const broken of [
    ()=>jpeg(poster),()=>jpeg("not an image"),()=>jpeg(new Uint8Array(1500001)),
    ()=>new Response(wide,{headers:{"content-type":"text/html"}}),
    ()=>new Response(null,{status:404}),()=>Response.redirect("https://untrusted.invalid/cover"),
  ]) {
    const {run,requests}=fixture({profile:{video_reels:[youtubeReel,{url:publicLink,title:"Neighbour"}]},
      intercept:url=>url.hostname==="i.ytimg.com"?broken():null});
    assert.deepEqual((await run()).map(video=>video.href),[publicLink]);
    assert.ok(requests.some(r=>r.url===maxres));
    assert.ok(!requests.some(r=>r.url.includes("untrusted.invalid")));
  }
});

test("a provider timeout only drops the affected reel and cancellation prevents subsequent image work",async()=>{
  const {run,requests}=fixture({profile:{video_reels:[youtubeReel,{url:publicLink,title:"Neighbour"}]},
    intercept:url=>{if(url.hostname==="www.youtube.com")throw new DOMException("Timed out","TimeoutError");}});
  assert.deepEqual((await run()).map(video=>video.href),[publicLink]);
  assert.ok(requests.some(r=>r.url.startsWith("https://www.youtube.com/oembed?")));
  assert.ok(!requests.some(r=>r.url.includes("ytimg.com")));

  const controller=new AbortController();
  const cancelled=fixture({profile:{video_reels:[youtubeReel]},intercept:()=>{controller.abort();}});
  assert.deepEqual(await cancelled.run("profile=author",200,controller.signal),[]);
  assert.equal(cancelled.requests.length,1);
  assert.equal(cancelled.requests[0].options.signal.aborted,true);
});

test("current profile privacy, friendship and both block directions gate every provider request",async()=>{
  const profile={video_reels:[youtubeReel,{url:publicLink,title:"Film"}]};
  for (const config of [
    {prefs:{ghost_mode:true}}, {prefs:{profile_visibility:"members"}}, {prefs:{profile_visibility:"private"},viewer:"friend"},
    {viewer:"reader",blocks:[{blocker_id:"author",blocked_id:"reader"}]},
    {viewer:"reader",blocks:[{blocker_id:"reader",blocked_id:"author"}]},
  ]) {
    const {run,requests}=fixture({...config,profile});
    assert.deepEqual(await run(),[]);
    assert.deepEqual(requests,[]);
  }
  for (const config of [
    {viewer:"author",prefs:{ghost_mode:true}}, {viewer:"reader",prefs:{profile_visibility:"members"}},
    {viewer:"reader",prefs:{profile_visibility:"private"},friends:[{sender_id:"reader",receiver_id:"author",status:"accepted"}]},
    {viewer:"reader",prefs:{profile_visibility:"private"},friends:[{sender_id:"author",receiver_id:"reader",status:"accepted"}]},
  ]) assert.equal((await fixture({...config,profile}).run()).length,2);
  const {run,tables,requests}=fixture({profile});
  assert.equal((await run()).length,2);
  tables.user_settings[0].ghost_mode=true;
  assert.deepEqual(await run(),[]);
  assert.equal(requests.length,4);
});

test("company previews require publication, matching ownership and an unblocked viewer",async()=>{
  const query="company="+companyId;
  for(const config of [{company:{published:false}},{company:{owner_user_id:null}},
    {company:{video_reels:[]}},{company:{video_reels:null,vimeo:publicLink+"/hidden"}},
    {viewer:"reader",blocks:[{blocker_id:"reader",blocked_id:"author"}]},
    {viewer:"reader",blocks:[{blocker_id:"author",blocked_id:"reader"}]},
    {viewer:"reader",failure:"blocks"},
  ]) {
    const company={video_reels:[youtubeReel,{url:publicLink,title:"Film"}],...config.company};
    const {run,requests}=fixture({...config,company});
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

import * as crypto from "node:crypto";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import sharp from "sharp";
import ts from "typescript";
import * as company from "./company-video.ts";
import * as media from "./protected-media.ts";
import * as origin from "./request-origin.ts";
import * as school from "./school-video.ts";
import * as shots from "./shots-video.ts";
import * as uploads from "./uploadGuard.ts";

const poster = (letter, owner = "actor") => "/api/media/" + owner + "/" + letter.repeat(32) + ".webp";
const after = poster("a"), before = poster("b"), pair = { title:"", before, after };
const site = "https://www.cinegenius.co";
const mp4 = readFileSync(new URL("./fixtures/shots/synthetic-lime.mp4",import.meta.url));
const photo = await sharp({ create: { width:16,height:16,channels:3,background:"lime" } }).jpeg().toBuffer();
function compile(file) {
  const compiled = ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"),
    { compilerOptions: { module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022 } }).outputText;
  return mocks => {
    const output = {};
    new Function("require","exports",compiled)(name => { assert.ok(Object.hasOwn(mocks,name),name); return mocks[name]; },output);
    return output;
  };
}
const load = compile("../app/api/media/company-video/route.ts");
const persist = compile("./company-video-server.ts");

test("six single or paired clips, optional empty title, unique protected posters, no external paths", () => {
  assert.equal(company.MAX_COMPANY_VIDEOS,6);
  const six = [..."abcdef"].map(letter => ({title:"Test",after:poster(letter)}));
  assert.deepEqual(company.parseCompanyVideos(six),six);
  assert.deepEqual(company.parseCompanyVideos([{...pair,title:" trimmed "}]),[{...pair,title:"trimmed"}]);
  assert.deepEqual(company.parseCompanyVideos([]),[]);
  assert.deepEqual(company.parseCompanyVideos([pair]),[pair]);
  assert.equal(company.companyClipUrl(after),"/api/media/company-video?poster="+encodeURIComponent(after));
  for (const bad of ["https://example.org"+after,after+"?x",after+"#x",poster("X"),poster("a",".."),after+".mp4",after+"\n"]) {
    assert.equal(company.companyClipUrl(bad),"");
    assert.equal(company.parseCompanyVideos([{...pair,before:bad}]),null);
  }
  for (const bad of [null,{},[null],[{before,title:""}],[{after}],[{...pair,extra:true}],[{...pair,before:after}],
    [{...pair,before:null}],[pair,pair],[...six,{title:"",after:poster("1")}],[{...pair,title:"x".repeat(101)}]]) {
    assert.equal(company.parseCompanyVideos(bad),null);
  }
});

test("one batched ledger lookup verifies scope, uploader, retained parent and actual clip identities", async () => {
  const assets = [after,before].map((reference_url,index) => ({
    reference_url, owner_user_id:"actor",source_type:null,source_id:null,
    portfolio_clip_scope:"company",portfolio_clip_sha256:String(index).repeat(64),
  }));
  let reads = 0;
  const db = {from(table) {
    assert.equal(table,"media_assets");
    return {select(){return this;},in(column,values) {
      reads++; assert.equal(column,"reference_url"); assert.deepEqual(values,[after,before]); return {data:assets};
    }};
  }};
  const { canPersistCompanyVideos: save, canPersistProfileVideos: personal } =
    persist({"server-only":{}, "@/lib/db":{db},"@/lib/company-video":company});
  assert.ok(await save([],[],"actor"));
  assert.equal(reads,0);
  assert.ok(await save([pair],[],"actor"));
  assert.equal(reads,1);
  assert.ok(!await personal([pair],[],"actor"));
  assert.ok(!await save([pair],[],"peer"));
  Object.assign(assets[0],{source_type:"company",source_id:"company",owner_user_id:"peer"});
  assert.ok(!await save([pair],[],"actor","company"));
  assert.ok(!await save([pair],[pair],"actor","other"));
  assert.ok(await save([pair],[{title:"",after}],"actor","company"));
  for (const asset of assets) Object.assign(asset,{source_type:"profile",source_id:"actor",portfolio_clip_scope:"profile"});
  assert.ok(!await personal([pair],[pair],"actor"));
  assets[0].owner_user_id="actor";
  assert.ok(await personal([pair],[pair],"actor"));
  assert.ok(!await save([pair],[pair],"actor","actor"));
  assets[0].portfolio_clip_sha256=assets[1].portfolio_clip_sha256;
  assert.ok(!await personal([pair],[pair],"actor"));
  assets[0].portfolio_clip_sha256=null;
  assert.ok(!await personal([pair],[pair],"actor"));
  assets.pop();
  assert.ok(!await personal([pair],[pair],"actor"));
});

function api() {
  const state = {actor:"actor",allowed:true,readable:true,rpc:0,reads:0,uploads:[],cleanup:[],marked:[],posters:[]};
  const db = {
    from(table) {
      assert.equal(table,"media_assets");
      return {
        update(data){state.marked.push(data);return this;},
        eq(key,val){if(key==="storage_path")this.path=val;else assert.equal(val,"actor");return this;},
        is(key,val){assert.ok(["source_type","portfolio_clip_bytes"].includes(key));assert.equal(val,null);return this;},
        select(){return this;},single(){return state.failMark?{error:true}:{data:{storage_path:this.path}};},
      };
    },
    async rpc(fn,args) {
      assert.equal(fn,"readable_portfolio_clip");
      assert.equal(args.p_viewer,state.actor); assert.equal(args.p_poster,after);
      state.rpc++;
      return {data:state.readable?mp4.length:null};
    },
    storage:{from(name){
      assert.equal(name,school.SCHOOL_VIDEO_BUCKET);
      return {
        async upload(key,bytes,opts){
          assert.deepEqual(bytes,shots.normalizeShotVideo(state.input,company.PORTFOLIO_VIDEO_MAX_SIDE));assert.equal(opts.upsert,false);
          state.uploads.push(key);return {error:state.failClip};
        },
        async remove(keys){state.cleanup.push(...keys);},
        setHeader(key,value){assert.equal(key,"Range");this.range=value;},
        async download(key,opts,request){
          assert.equal(key,company.companyClipKey(after));assert.equal(request.cache,"no-store");state.reads++;
          state.forwarded=this.range;if(state.withdraw)state.readable=false;
          const portion=this.range?.match(/^bytes=(\d+)-(\d+)$/);
          return {data:new Blob([portion&&!state.ignoreRange ? mp4.subarray(Number(portion[1]),Number(portion[2])+1):mp4])};
        },
      };
    }},
  };
  const route = load({
    "@/lib/auth":{getCurrentUser:async()=>state.actor?{userId:state.actor}:null},
    "@/lib/db":{db},"@/lib/company-video":company,"@/lib/protected-media":media,"@/lib/school-video":school,
    "@/lib/rateLimit":{rateLimit:async()=>({allowed:state.allowed})},"@/lib/request-origin":origin,
    "@/lib/shots-video":shots,"@/lib/uploadGuard":uploads,"node:crypto":crypto,
    "@/lib/protected-media-server":{
      storeProtectedMedia:async(owner,path,buffer,mime)=>{
        assert.equal(owner,"actor"); assert.equal(mime,"image/webp");assert.equal((await sharp(Buffer.from(buffer)).metadata()).format,"webp");
        if(state.failPoster)throw Error("unavailable");
        state.posters.push(path);return media.protectedMediaUrl(path);
      },
      removeUnusedProtectedMedia:async(owner,path)=>{assert.equal(owner,"actor");state.cleanup.push(path);},
    },
  });
  const url = site+company.companyClipUrl(after);
  return {
    state,
    get:(range,path=url,method="GET")=>route[method](new Request(path,{method,headers:range?{range}:{}})),
    post:async({video=mp4,poster=photo,scope,source=site,account,length=String(video.length+poster.length+1000),extra=false}={})=>{
      state.input=video;
      const body=new FormData();
      body.set("video",new Blob([video],{type:"video/mp4"}),"demo.mp4");
      body.set("poster",new Blob([poster],{type:"image/jpeg"}),"demo.jpg");
      if(scope) body.set("scope",scope);
      if(extra) body.append("poster","another");
      return route.POST(new Request(url,{method:"POST",body,headers:{origin:source,"content-length":length,
        ...(account !== undefined && {"X-Profile-Account": account})}}));
    },
  };
}

test("unauthorized, untrusted, throttled, malformed or oversized uploads stop before storage", async () => {
  const {state,post}=api();
  state.actor=null; assert.equal((await post()).status,401); state.actor="actor";
  for(const scope of ["company","profile"])assert.equal((await post({account:"stale",scope})).status,409);
  assert.equal((await post({source:"https://example.org"})).status,403);
  state.allowed=false;assert.equal((await post()).status,429);state.allowed=true;
  for(const length of ["", "-1",String(shots.SHOT_VIDEO_MAX_BYTES+20000)])assert.equal((await post({length})).status,413);
  for(const args of [{video:photo},{poster:mp4},{extra:true},{scope:"school"}])assert.equal((await post(args)).status,400);
  assert.deepEqual(state.uploads,[]);
});

test("Full HD in either orientation is specific to portfolios, with unchanged byte and duration limits", async () => {
  const {post,state}=api();
  const side=company.PORTFOLIO_VIDEO_MAX_SIDE;
  assert.equal(side,1920);
  // Exercise container bounds by changing the synthetic fixture's AVC sample
  // description. Browser decoding is checked separately with real H.264 clips.
  const dimension=(w,h)=>{
    const copy=Buffer.from(mp4), entry=copy.indexOf(Buffer.from("avc1"),40);
    assert.ok(entry>40);
    copy.writeUInt16BE(w,entry+28);copy.writeUInt16BE(h,entry+30);return copy;
  };
  assert.equal(shots.inspectShotVideo(dimension(1600,900)).width,1600);
  assert.throws(()=>shots.inspectShotVideo(dimension(1601,900)));
  for(const [width,height] of [[1920,1080],[1080,1920]]){
    const video=dimension(width,height);
    assert.throws(()=>shots.normalizeShotVideo(video));
    assert.deepEqual(shots.inspectShotVideo(shots.normalizeShotVideo(video,side),side),{width,height,seconds:1});
    for(const scope of ["profile","company"])assert.equal((await post({video,scope,account:"actor"})).status,200);
  }
  const long=Buffer.from(mp4);long.writeUInt32BE(100000000,long.indexOf(Buffer.from("mvhd"))+20);
  for(const video of [dimension(1921,1080),dimension(1080,1921),long]) {
    assert.throws(()=>shots.normalizeShotVideo(video,side));
    assert.equal((await post({video})).status,400);
  }
  assert.throws(()=>shots.inspectShotVideo(Buffer.alloc(shots.SHOT_VIDEO_MAX_BYTES+1),side));
  assert.equal(state.uploads.length,4);
});

test("validated uploads register matching WebP and normalized MP4 without exposing storage paths", async () => {
  for(const scope of [undefined,"company","profile"]){
    const {state,post}=api();
    const result=await post({scope});
    assert.equal(result.status,200);
    const {url}=await result.json();
    assert.deepEqual(state.uploads,[company.companyClipKey(url)]);
    assert.deepEqual(state.posters,[media.protectedMediaKey(url)]);
    assert.equal(state.marked[0].portfolio_clip_scope,scope??"company");
    assert.equal(state.marked[0].portfolio_clip_bytes,mp4.length);
    assert.equal(state.marked[0].portfolio_clip_sha256,crypto.createHash("sha256").update(shots.normalizeShotVideo(mp4)).digest("hex"));
    assert.deepEqual(state.cleanup,[]);
  }
});

test("failure of either file or its registration never returns a reusable URL",async()=>{
  for(const stage of ["failClip","failPoster","failMark"]){
    const {state,post}=api();state[stage]=true;
    const response=await post();assert.equal(response.status,503);assert.equal(await response.text(),"");
    if(stage==="failClip")assert.deepEqual(state.cleanup,[]);
    else assert.deepEqual(state.cleanup,[state.uploads[0],state.uploads[0].replace(".mp4",".webp")]);
  }
});

test("HEAD, malformed requests, unavailable posters and invalid ranges never download a clip",async()=>{
  const {state,get}=api();
  for (const url of [site+"/api/media/company-video?poster=https://example.org",site+company.companyClipUrl(after)+"&poster=x"]) {
    assert.equal((await get(null,url)).status,404);
  }
  assert.equal(state.rpc,0);
  state.actor=null;state.readable=false;assert.equal((await get()).status,404);state.readable=true;
  const head=await get(null,undefined,"HEAD");assert.equal(head.headers.get("content-length"),String(mp4.length));
  for(const range of ["bytes=2-1","bytes=0-1,4-5","invalid","bytes=-0","bytes=99999999999999999999-"]) {
    assert.equal((await get(range)).status,416);
  }
  assert.equal(state.reads,0);
});

test("range probes transfer only their interval and revocation during the download denies playback",async()=>{
  const {state,get}=api();
  for(const [range,start,end] of [["bytes=0-1",0,1],["bytes=-5",mp4.length-5,mp4.length-1],["bytes=50-",50,mp4.length-1]]) {
    const response=await get(range);
    assert.equal(response.status,206);assert.equal(state.forwarded,"bytes="+start+"-"+end);
    assert.equal(response.headers.get("content-range"),"bytes "+start+"-"+end+"/"+mp4.length);
    assert.match(response.headers.get("cache-control"),/no-store/);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),mp4.subarray(start,end+1));
  }
  state.ignoreRange=true;
  assert.deepEqual(Buffer.from(await (await get("bytes=2-8")).arrayBuffer()),mp4.subarray(2,9));
  assert.deepEqual(Buffer.from(await (await get()).arrayBuffer()),mp4);
  state.withdraw=true;assert.equal((await get()).status,404);
});

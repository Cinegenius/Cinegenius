import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import sharp from "sharp";
import * as crypto from "node:crypto";
import * as jsx from "react/jsx-runtime";
import * as origin from "./request-origin.ts";
import * as company from "./company-video.ts";
import * as clips from "./school-video.ts";
import * as shots from "./shots-video.ts";
import * as uploads from "./uploadGuard.ts";
import * as profiles from "./profile-media.ts";
import * as media from "./protected-media.ts";
import * as pdf from "./focus-pdf.ts";
import * as focus from "./focus-media.ts";
import * as previews from "./community-preview-server.ts";
import * as genie from "./genie-error.ts";

const site = "https://www.cinegenius.co";
const mp4 = readFileSync(new URL("./fixtures/shots/synthetic-lime.mp4",import.meta.url));
const photo = sharp({create:{width:1280,height:720,channels:3,background:"lime"}});
const jpeg = await photo.jpeg().toBuffer();
const reference = "/api/media/focus/author/"+"a".repeat(32)+".webp";
function compile(file) {
  const source = readFileSync(new URL(file,import.meta.url),"utf8");
  const {outputText} = ts.transpileModule(source,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,
  }});
  return mocks => {
    const output = {};
    new Function("require","exports",outputText)(key=>{
      assert.ok(Object.hasOwn(mocks,key),key);
      return mocks[key];
    },output);
    return output;
  };
}
const bounded = compile("./bounded-request.ts")({"server-only":{}, "@/lib/genie-error":genie,
  "node:crypto":await import("node:crypto"),"node:net":await import("node:net")});
const loadServer = compile("./focus-upload-server.ts");
const loadPost = compile("../app/api/upload/focus/route.ts");
const loadGet = compile("../app/api/media/focus/[owner]/[file]/route.ts");

function fixture() {
  const rows=[], files=new Map();
  const state={actor:"author",visible:false,reads:0,allow:true,canRemove:false,registrationFailure:false};
  const db={
    from(table) {
      assert.equal(table,"focus_media");
      let results=rows;
      return {
        async insert(row) {
          if(state.registrationFailure) return {error:true};
          rows.push({...row, retired_at:null});return {};
        },
        select(){return this;},
        eq(key,value){results=results.filter(r=>r[key]===value);return this;},
        is(key,value){return this.eq(key,value);},
        async in(key,values){return {data:results.filter(r=>values.includes(r[key]))};},
        async maybeSingle(){return {data:results[0]};},
      };
    },
    async rpc(fn,args) {
      assert.equal(fn,"retire_focus_upload");
      const row=rows.find(r=>r.owner_id===args.p_owner && r.reference_url===args.p_url);
      if(!state.canRemove || !row) return {data:null};
      row.retired_at="retired";
      if(args.p_confirm) assert.ok(!files.has(row.storage_path));
      return {data:row.storage_path};
    },
    storage:{from(bucket){return {
      async upload(path,bytes,opts) {
        assert.equal(bucket,path.endsWith(".pdf") ? "message-documents" : path.endsWith(".mp4") ? clips.SCHOOL_VIDEO_BUCKET : media.PROTECTED_MEDIA_BUCKET);
        assert.equal(opts.upsert,false);assert.equal(opts.cacheControl,"0");
        files.set(path,new Blob([bytes],{type:opts.contentType}));return {};
      },
      async download(path) {state.reads++;return {data:files.get(path)};},
      async remove(paths) {for(const path of paths)files.delete(path);return {};},
    };}},
  };
  const server=loadServer({"server-only":{},"node:crypto":crypto,
    "@/lib/team-file-media-write-server":{withTeamFileMediaWrite:(path,sha,mime,write)=>{
      assert.equal(mime,"image/webp");assert.match(sha,/^[a-f0-9]{64}$/);assert.ok(path.endsWith(".webp"));return write();
    }},"@/lib/db":{db},"@/lib/focus-media":focus,
    "@/lib/school-video":clips,"@/lib/protected-media":media,"@/lib/uploadGuard":uploads,
    "@/lib/focus-server":{canReadFocusUpload:async()=>state.visible}});
  const shared={"@/lib/auth":{getCurrentUser:async()=>state.actor?{userId:state.actor}:null},"@/lib/focus-upload-server":server};
  const post=loadPost({...shared,"@/lib/focus-pdf":pdf,"@/lib/bounded-request":bounded,"@/lib/request-origin":origin,
    "@/lib/rateLimit":{rateLimit:async()=>({allowed:state.allow})},"@/lib/company-video":company,
    "@/lib/profile-media":profiles,"@/lib/shots-video":shots,"@/lib/uploadGuard":uploads});
  const get=loadGet({...shared,"@/lib/focus-media":focus,"@/lib/school-video":clips,"@/lib/community-preview-server":previews});
  const auth={origin:site,"X-Focus-Account":"author"};
  const endpoint=site+"/api/upload/focus";
  return {rows,files,state,server,
    upload(bytes=jpeg,type="image/jpeg",headers={},name="do-not-share.txt") {
      const body=new FormData();body.set("file",new File([bytes],name,{type}));
      return post.POST(new Request(endpoint,{method:"POST",headers:{...auth,...headers},body}));
    },
    remove(url){return post.DELETE(new Request(endpoint,{method:"DELETE",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify({url})}));},
    read(url,headers={}) {
      const request=new Request(site+url,{headers});
      const [owner,file]=new URL(request.url).pathname.split("/").slice(-2);
      return get.GET(request,{params:Promise.resolve({owner,file})});
    },
  };
}

test("Focus media cannot be published through ordinary profile or listing uploads, nor cached by Next",()=>{
  assert.deepEqual(focus.parseFocusUpload(reference),{ownerId:"author",mime:"image/webp"});
  for(const url of [reference+"?v=1",reference+"#h",site+reference,reference.replace("author",".."),reference+"\n",reference.replace(".webp",".jpg")])
    assert.equal(focus.parseFocusUpload(url),null);
  assert.equal(media.protectedMediaKey(reference),null);
  assert.equal(media.isOwnedProtectedMedia(reference,"author"),false);
  assert.ok(media.isProtectedMediaOptimizerSource(reference,site));
  const Image=compile("../components/MediaImage.tsx")({"@/lib/protected-media":media,"react/jsx-runtime":jsx,"next/image":{default:()=>null}}).default;
  const props=Image({src:reference,width:160,height:90,alt:""}).props;
  assert.equal(props.src,reference+"?size=thumbnail");assert.equal(props.unoptimized,true);
});

test("upload authentication, origin, account, limits and binary validation precede storage",async()=>{
  const f=fixture();f.state.actor=null;
  assert.equal((await f.upload()).status,401);
  f.state.actor="author";
  assert.equal((await f.upload(jpeg,"image/jpeg",{origin:"https://example.invalid"})).status,403);
  assert.equal((await f.upload(jpeg,"image/jpeg",{"X-Focus-Account":"other"})).status,409);
  f.state.allow=false;assert.equal((await f.upload()).status,429);f.state.allow=true;
  assert.equal((await f.upload(Buffer.from("<svg/>"),"image/png")).status,415);
  assert.equal((await f.upload(jpeg,"video/mp4")).status,415);
  assert.equal((await f.upload(Buffer.alloc(shots.SHOT_VIDEO_MAX_BYTES+1),"video/mp4")).status,413);
  assert.equal((await f.upload(Buffer.alloc(uploads.MAX_UPLOAD_BYTES+16385))).status,413);
  assert.equal(f.files.size,0);
  f.state.registrationFailure=true;
  assert.equal((await f.upload()).status,503);assert.equal(f.files.size,0);
});

test("isolated private images, restored permissions before thumbnail cache access and owner-only removal",async()=>{
  const f=fixture();
  for (const bytes of [await photo.png().toBuffer(),await photo.webp().toBuffer(),jpeg]) {
    const result=await f.upload(bytes);
    assert.equal(result.status,200);
    const {url}=await result.json();
    assert.notEqual(url,"/api/media/focus/"+f.rows.at(-1).storage_path);
    assert.equal(focus.parseFocusUpload(url).mime,"image/webp");
  }
  const url=f.rows[0].reference_url;
  const preview=url+"?size=thumbnail";
  assert.equal(await f.server.verifyFocusUploads("author",{image:url,photos:[url]}),true);
  assert.equal(await f.server.verifyFocusUploads("author",{clip:url}),false);
  assert.equal(await f.server.verifyFocusUploads("other",{image:url}),false);
  assert.equal(await f.server.verifyFocusUploads("author",{image:url+"?size=thumbnail"}),false);
  const response=await f.read(preview);
  assert.equal(response.headers.get("content-type"),"image/webp");
  assert.match(response.headers.get("cache-control"),/private, no-store/);
  assert.equal((await sharp(await response.arrayBuffer()).metadata()).width,640);
  f.state.actor=null;
  assert.equal((await f.read(preview)).status,404);assert.equal(f.state.reads,1);
  f.state.visible=true;
  assert.equal((await f.read(preview)).status,200);assert.equal(f.state.reads,1);
  f.state.visible=false;
  assert.equal((await f.read(preview)).status,404);assert.equal(f.state.reads,1);
  f.state.actor="author";
  assert.equal((await f.remove(url)).status,409);assert.equal(f.files.size,3);
  f.state.canRemove=true;
  assert.equal((await f.remove(url)).status,204);assert.equal(f.files.size,2);
  assert.equal((await f.read(preview)).status,404);
  assert.equal(await f.server.verifyFocusUploads("author",{photos:[url]}),false);
});

test("verified MP4 serves Safari byte probes and refuses image transforms and revoked access",async()=>{
  const f=fixture();
  const {url}=await (await f.upload(mp4,"video/mp4")).json();
  assert.equal(focus.parseFocusUpload(url).mime,"video/mp4");
  assert.equal(await f.server.verifyFocusUploads("author",{clip:url}),true);
  assert.equal(await f.server.verifyFocusUploads("author",{photos:[url]}),false);
  const response=await f.read(url,{range:"bytes=0-1"});
  assert.equal(response.status,206);assert.equal(response.headers.get("content-type"),"video/mp4");
  assert.equal(response.headers.get("content-range"),"bytes 0-1/"+mp4.length);
  assert.equal((await response.arrayBuffer()).byteLength,2);
  assert.equal((await f.read(url+"?size=thumbnail")).status,404);
  assert.equal((await f.read(url,{range:"bytes=9999999-"})).status,416);
  f.state.actor="viewer";assert.equal((await f.read(url)).status,404);
});

function screenplay(extra="") {
  let bytes="%PDF-1.4\n";
  const offsets=[];
  for(const obj of ["/Type /Catalog /Pages 2 0 R "+extra,"/Type /Pages /Kids [3 0 R] /Count 1","/Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources <<>>"]){
    offsets.push(bytes.length);
    bytes+=offsets.length+" 0 obj\n<< "+obj+" >>\nendobj\n";
  }
  const xref=bytes.length;
  bytes+="xref\n0 4\n0000000000 65535 f \n"+offsets.map(offset=>String(offset).padStart(10,"0")+" 00000 n \n").join("");
  return Buffer.from(bytes+"trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n"+xref+"\n%%EOF\n");
}
test("script PDF remains a private attachment with fresh permissions on every read",async()=>{
  const f=fixture(), input=screenplay();
  const res=await f.upload(input,"application/pdf",{},"Private Filename.PDF");
  assert.equal(res.status,200);
  const {url}=await res.json();
  assert.match(url,/^\/api\/media\/focus\/author\/[a-f0-9]{32}\.pdf$/);
  assert.equal(media.protectedMediaKey(url),null);
  assert.ok(!url.endsWith(f.rows[0].storage_path));
  assert.ok(await f.server.verifyFocusUploads("author",{screenplay:url}));
  assert.equal(await f.server.verifyFocusUploads("other",{screenplay:url}),false);
  assert.equal(await f.server.verifyFocusUploads("author",{screenplay:url,photos:[url]}),false);
  const own=await f.read(url);
  assert.equal(own.status,200);
  assert.equal(own.headers.get("content-disposition"),'attachment; filename="Spotlight.pdf"');
  assert.equal(own.headers.get("content-type"),"application/pdf");
  assert.match(own.headers.get("cache-control"),/no-store/);
  assert.match(own.headers.get("content-security-policy"),/sandbox/);
  assert.deepEqual(Buffer.from(await own.arrayBuffer()),input);
  f.state.actor=null;
  assert.equal((await f.read(url)).status,404);
  f.state.visible=true;
  assert.equal((await f.read(url+"?size=detail")).status,404);
  assert.equal((await f.read(url)).status,200);
  f.state.visible=false;
  assert.equal((await f.read(url)).status,404);
  assert.equal(f.state.reads,2);
  f.state.actor="author";f.state.canRemove=true;
  assert.equal((await f.remove(url)).status,204);
  assert.equal((await f.read(url)).status,404);
});
test("invalid, protected, active, mislabelled and oversized screenplays do not reach storage",async()=>{
  const f=fixture();
  for(const [input,type,name] of [
    [jpeg],[Buffer.from("%PDF-1.4\nmissing objects\nstartxref\n1\n%%EOF")],[screenplay().subarray(0,42)],
    [screenplay("/Encrypt 5 0 R")],[screenplay("/OpenAction << /S /JavaScript /JS (test) >>")],
    [screenplay(),"image/jpeg"],[screenplay(),"application/pdf","misleading.mp4"],
  ])assert.equal((await f.upload(input,type??"application/pdf",{},name??"test.pdf")).status,415);
  assert.equal((await f.upload(Buffer.alloc(4194305),"application/pdf",{},"test.pdf")).status,413);
  assert.equal(f.files.size,0);
  assert.equal((await f.upload(screenplay(),"application/octet-stream",{},"sample.pdf")).status,200);
});

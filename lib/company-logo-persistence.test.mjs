import { portfolioDependencies } from "./test-fixtures/portfolio-routes.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import {createClient} from '@supabase/supabase-js';
import {createTranslator} from 'next-intl';
const raw=readFileSync(new URL('../app/api/companies/route.ts',import.meta.url),'utf8');
const syntax=ts.createSourceFile('route.ts',raw,ts.ScriptTarget.Latest,true),libs={};
const mocked=['@/lib/company-video-server','@/lib/company-directory','@/lib/db','@/lib/auth','@/lib/company-access','@/lib/responsible-person-server'];
for(const node of syntax.statements){if(ts.isImportDeclaration(node)&&node.moduleSpecifier.text.startsWith('@/lib/')&&!mocked.includes(node.moduleSpecifier.text))libs[node.moduleSpecifier.text]=await import(new URL('../'+node.moduleSpecifier.text.slice(2)+'.ts',import.meta.url));}
const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const t=createTranslator({locale:'de',messages:JSON.parse(readFileSync(new URL('../messages/de.json',import.meta.url),'utf8'))});
function fixture({role='owner',signedIn=true,fail=false,validateVideos}={}){
 let row={id:'own-company',slug:'own-studio',owner_user_id:'own-user',name:'Own Studio',city:'Berlin',logo_url:null,cover_url:null,portfolio_images:[],logo_background:'dark',published:true};
 const calls=[];
 const db=createClient('https://fixture.invalid','test-only-key',{auth:{persistSession:false},global:{fetch:async(input,init)=>{
  const url=new URL(input),table=url.pathname.split('/').at(-1),method=init?.method??'GET',body=init?.body?JSON.parse(init.body):null;calls.push({table,method,body,select:url.searchParams.get('select')});
  if(fail)return Response.json({code:'42703',message:'Fixture missing column'},{status:400});
  if(table==='companies'){
   if(method==='PATCH'||method==='POST'){row={...row,...body};return Response.json(row);}
   if(url.searchParams.has('id'))return Response.json(row);
   return Response.json([]);
  }
  return Response.json([]);
 }}});
 const mocks={...libs,...portfolioDependencies,'@/lib/company-directory':{getDirectoryCompanies:async()=>{throw Error('Unexpected public directory read in private logo fixture');}},'@/lib/db':{db},'@/lib/auth':{requireAuth:async()=>signedIn?{userId:'own-user'}:NextResponse.json({error:'Sign in'},{status:401})},'@/lib/company-access':{getCompanyAccess:async()=>role?{role}:null},'@/lib/responsible-person-server':{responsibleForCompany:async()=>null,accountResponsiblePerson:async()=>null,validateResponsiblePerson:async()=>({person:null})},'next/server':{NextRequest,NextResponse},'next/cache':{revalidateTag(){},revalidatePath(){}},'next-intl/server':{getTranslations:async()=>t}};
 if (validateVideos) mocks['@/lib/company-video-server'] = {canPersistCompanyVideos: validateVideos};
 const m={exports:{}};new Function('require','module','exports',code)(name=>{assert.ok(Object.hasOwn(mocks,name),name);return mocks[name]},m,m.exports);
 return {calls,row:()=>row,post:body=>m.exports.POST(new NextRequest('https://cinegenius.co/api/companies',{method:'POST',body:JSON.stringify({name:'Own Studio',city:'Berlin',...body})})),get:()=>m.exports.GET(new NextRequest('https://cinegenius.co/api/companies?company_id=own-company'))};
}
test('each allowed choice saves through the actual authorized company route and can be read again',async()=>{
 for(const value of ['auto','light','dark','none']){const f=fixture();const r=await f.post({id:'own-company',logo_background:value});assert.equal(r.status,200);assert.equal((await r.json()).data.logo_background,value);assert.equal(f.row().logo_url,null);const read=await f.get();assert.equal((await read.json()).data[0].logo_background,value);assert.ok(f.calls.find(c=>c.method==='GET'&&c.select?.includes('logo_background')));}
});
test('old clients preserve a manually chosen background and new companies default to auto',async()=>{
 const f=fixture();assert.equal((await f.post({id:'own-company'})).status,200);assert.equal(f.row().logo_background,'dark');assert.ok(!Object.hasOwn(f.calls.find(c=>c.method==='PATCH').body,'logo_background'));
 const create=fixture();assert.equal((await create.post({})).status,200);assert.equal(create.calls.find(c=>c.table==='companies'&&c.method==='POST').body.logo_background,'auto');
});
test('null or invalid preferences fail before any query; denied, non-editor and signed-out users cannot save',async()=>{
 for(const value of [null,'',false,{},'white']){const f=fixture();const r=await f.post({id:'own-company',logo_background:value});assert.equal(r.status,400);assert.equal((await r.json()).field,'logo_background');assert.equal(f.calls.length,0);}
 for(const role of [null,'member']){const f=fixture({role});assert.equal((await f.post({id:'own-company',logo_background:'light'})).status,403);assert.equal(f.calls.filter(c=>c.method!=='GET').length,0);}
 const f=fixture({signedIn:false});assert.equal((await f.post({id:'own-company',logo_background:'light'})).status,401);assert.equal(f.calls.length,0);
});
test('missing schema does not pretend success or overwrite companies',async()=>{const f=fixture({fail:true});assert.notEqual((await f.post({id:'own-company',logo_background:'light'})).status,200);assert.equal(f.calls.filter(c=>c.method!=='GET').length,0);});

test('company setup reports the editable field before any write and never echoes private values', async () => {
  for (const [field, value] of [
    ['name', '  '], ['name', 123], ['city', 'DE'],
    ['profile_links', [{label: 'Website', url: 'not a domain'}]],
    ['location_settings', {version: 1, primary: {label: '', mapVisible: false}, additional: [
      {id: 'one', label: '', kind: 'branch', location: ', , DE', selectedCityId: '', mapVisible: false},
    ]}],
    ['logo_url', 'https://fixture.invalid/unowned.png'],
    ['cover_url', 'https://fixture.invalid/unowned.png'],
    ['portfolio_images', ['https://fixture.invalid/unowned.png']],
  ]) {
    const f = fixture();
    const response = await f.post({[field]: value});
    assert.equal(response.status, 400, field);
    const body = await response.json();
    assert.equal(body.field, field);
    assert.deepEqual(Object.keys(body).sort(), ['error', 'field']);
    assert.equal(f.calls.length, 0);
  }
});

test("company videos require editor access and valid clip ownership, preserve old clients and allow deliberate removal", async () => {
  const after = "/api/media/own-user/" + "a".repeat(32) + ".webp";
  const before = "/api/media/own-user/" + "b".repeat(32) + ".webp";
  const portfolio_videos = [{project:"Blaue Stunde", role:"Licht", year:"2026", description:"Ein Test.\nBei Nacht.", credits:[{name:"Alex",href:"/profile/alex"}], coverTime:0.52, title:"Grade", after, before}];
  const checked = [];
  const f = fixture({validateVideos: (...args) => { checked.push(args); return true; }});
  assert.equal((await f.post({portfolio_videos})).status, 200);
  assert.deepEqual(checked[0], [portfolio_videos, [], "own-user"]);
  assert.deepEqual((await (await f.get()).json()).data[0].portfolio_videos, portfolio_videos);
  assert.equal((await f.post({id:"own-company", logo_background:"light"})).status, 200);
  assert.deepEqual(f.row().portfolio_videos, portfolio_videos);
  assert.equal((await f.post({id:"own-company", portfolio_videos:[]})).status, 200);
  assert.deepEqual(checked[1], [[], portfolio_videos, "own-user", "own-company"]);
  assert.deepEqual(f.row().portfolio_videos, []);
  const denied = fixture({role:"member"});
  assert.equal((await denied.post({id:"own-company", portfolio_videos})).status, 403);
  const rejected = fixture({validateVideos: () => false});
  for (const value of [null, [{title:"",after,before:after}], [{title:"",after:"https://example.invalid"}], portfolio_videos]) {
    for (const id of [undefined, "own-company"]) {
      const res = await rejected.post({id, portfolio_videos:value});
      assert.equal(res.status, 400);
      assert.equal((await res.json()).field, "portfolio_videos");
    }
  }
  assert.equal(rejected.calls.filter(call => call.method !== "GET").length, 0);
});

test("company reels retain titles and order, mirror the first Vimeo link and preserve unrelated contacts", async () => {
  const f = fixture();
  const youtube = {url:"https://www.youtube.com/watch?v=AbCdEF_0-12",title:"Trailer"};
  const vimeo = {url:"https://vimeo.com/123/unlisted",title:"Film"};
  const third = {url:"https://vimeo.com/124",title:""};
  const other = {youtube:"https://youtube.com/@channel",vimeo:"https://vimeo.com/channel",instagram:"channel"};
  const response = await f.post({social_links:{...other,vimeo_showreel:"stale"},
    video_reels:[{url:"https://youtu.be/AbCdEF_0-12",title:" Trailer "},{url:"https://player.vimeo.com/video/123?h=unlisted",title:"Film"},third]});
  assert.equal(response.status,200);
  const actual = (await (await f.get()).json()).data[0];
  assert.ok(f.calls.some(call=>call.method==="GET" && call.select?.includes("video_reels")));
  assert.deepEqual(actual.video_reels,[youtube,vimeo,third]);
  assert.deepEqual(actual.social_links,{...other,vimeo_showreel:vimeo.url});
  const edit = patch => f.post({id:"own-company",...patch});
  assert.equal((await edit({})).status,200);
  assert.deepEqual(f.row().video_reels,[youtube,vimeo,third]);
  assert.deepEqual(f.row().social_links,actual.social_links);
  assert.equal((await edit({video_reels:[third,youtube]})).status,200);
  assert.deepEqual(f.row().social_links,{...other,vimeo_showreel:third.url});
  assert.equal((await edit({video_reels:[youtube]})).status,200);
  assert.deepEqual(f.row().social_links,other);
  assert.equal((await edit({video_reels:[],social_links:{...other,vimeo_showreel:"stale"}})).status,200);
  assert.deepEqual(f.row().video_reels,[]);
  assert.deepEqual(f.row().social_links,other);
});

test("company video links require valid values and edit rights on existing companies", async () => {
  const reel = {url:"https://vimeo.com/12",title:"Film"};
  const f = fixture();
  for (const id of [undefined,"own-company"]) {
    for (const video_reels of [null,{},[reel,reel],[{...reel,title:"n".repeat(101)}],[{...reel,url:"https://example.invalid/12"}]]) {
      const res = await f.post({id,video_reels});
      assert.equal(res.status,400);
      assert.equal((await res.json()).field,"video_reels");
    }
  }
  assert.equal(f.calls.length,0);
  const denied = fixture({role:"member"});
  assert.equal((await denied.post({id:"own-company",video_reels:[reel]})).status,403);
  assert.equal(denied.calls.filter(call=>call.method!=="GET").length,0);
});

test("public company detail returns named reels with the existing publication and preview checks", async () => {
  const video_reels = [{url:"https://vimeo.com/123",title:"Film"}];
  const company = {id:"own-company",owner_user_id:"own-user",slug:"studio",published:true,portfolio_videos:[],video_reels};
  const queries = [];
  const db = createClient("https://fixture.invalid","test-only-key",{auth:{persistSession:false},global:{fetch:async input=>{
    const url = new URL(input);
    queries.push(url.searchParams);
    if (url.pathname.endsWith("/listings")) return Response.json([]);
    const fields = url.searchParams.get("select").split(",").map(s=>s.trim());
    return Response.json(Object.fromEntries(fields.filter(key=>Object.hasOwn(company,key)).map(key=>[key,company[key]])));
  }}});
  const detail = readFileSync(new URL("../app/api/companies/[slug]/route.ts",import.meta.url),"utf8");
  const source = ts.transpileModule(detail,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const deps = {...portfolioDependencies, "@/lib/db":{db}, "next/server":{NextRequest,NextResponse},
    "next-intl/server":{getTranslations:async()=>t,getLocale:async()=>"de"},
    "@/lib/profile-locations-server":{publicLocationFields:()=>({})},
    "@/lib/responsible-person-server":{publicResponsiblePerson:async()=>null,responsibleForCompany:async()=>null},
    "@/lib/guards":{requireAuth:async()=>NextResponse.json({}, {status:401})}};
  const exports = {};
  new Function("require","exports",source)(name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]},exports);
  const get = suffix => exports.GET(new NextRequest("https://fixture.invalid/api/companies/studio"+suffix),{params:Promise.resolve({slug:"studio"})});
  assert.equal((await get("?preview=true")).status,401);
  assert.equal(queries.length,0);
  const response = await get("");
  assert.equal(response.status,200);
  const result = (await response.json()).company;
  assert.deepEqual(result.video_reels,video_reels);
  assert.ok(!Object.hasOwn(result,"owner_user_id"));
  assert.equal(queries[0].get("published"),"eq.true");
});

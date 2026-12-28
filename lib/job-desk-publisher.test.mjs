import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {randomBytes} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {api,basis,deskPath,signature,site,verifyAd} from "./job-desk-source.ts";
import {publishRequest} from "./job-desk-publisher.ts";
import {publisher,run} from "../scripts/job-agent/run.mjs";
const pg=new PGlite();
const key=randomBytes(32).toString("hex");
const future=days=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
const env={JOB_DESK_SIGNING_KEY:key,EXTERNAL_JOB_NOTICES_ENABLED:"1",JOB_DESK_PUBLISH:"se-jobsearch-v1",JOB_DESK_SE_UNTIL:future(14)+"T00:00:00Z"};
const id="40123456";
const make=(num=id)=>({
  id:num,removed:false,headline:"Digital mediaproducent",description:{text:"Production"},
  employer:{organization_number:"2021003062",name:"Stockholms Universitet"},
  occupation:{concept_id:"JEfK_mkY_bp1"},salary_type:{concept_id:"oG8G_9cW_nRf"},
  workplace_address:{municipality:"Stockholm",city:"Stockholm",country_code:"199"},
  webpage_url:"https://arbetsformedlingen.se/platsbanken/annonser/"+num,
  application_details:{url:"https://su.varbi.com/se/what:job/jobID:"+num+"/type:job/where:125/apply:1"},
  application_deadline:future(3)+"T23:59:59"
});
const read=async(sql,args=[])=>(await pg.query(sql,args)).rows;
const store={
  managed:async()=>(await read("select source_key from job_proposals where status='approved' and auto_until is not null")).map(x=>x.source_key),
  sync:async(num,data,until)=>(await read("select sync_jobsearch_notice($1,$2,$3) val",[num,data,until]))[0].val
};
const html=text=>new Response(text,{headers:{"Content-Type":"text/html"}});
function fixture(ad=make()) {
  return async url=>{
    if (url===basis) return html("Datatjänst JobSearch Bra att veta Licens: Creative Commons CC0 Format: application/json");
    if (url===api+"/ad/"+ad.id) return Response.json(ad);
    if (url===ad.application_details.url) return html(ad.headline+" Sök jobbet Sista ansökningsdag "+ad.application_deadline.slice(0,10));
    if (url.startsWith(site+"/api/places/")) return Response.json({countries:[{id:"SE"},{id:"BR"}]});
    if (url.endsWith("?geo=off")) return html("[]");
    if (url.startsWith(api+"/search?")) return Response.json({total:{value:1},hits:[ad]});
    if (url.startsWith(site+"/jobs/external?")) return html("<main><h1>Jobs</h1>"+(await read("select * from external_job_notices")).map(j=>'<article><a href="'+j.source_url+'"></a><a href="'+j.apply_url+'"></a></article>').join("")+"</main>");
    throw Error("unexpected_request");
  };
}
const postFor=load=>publisher(key,(url,init)=>publishRequest(new Request(url,init),store,env,load));
before(async()=>{
  await pg.exec("create role anon;create role authenticated;create role service_role bypassrls;");
  for(const name of ["20261228102500_external_job_proposals","20261228111500_job_desk_context","20261228164000_job_desk_publisher"])
    await pg.exec(readFileSync(new URL("../supabase/migrations/"+name+".sql",import.meta.url),"utf8"));
  await pg.exec("set role service_role");
});
after(()=>pg.close());
test("ordinary users cannot invoke the publisher",async()=>{
  for(const role of ["anon","authenticated"]) {
    await pg.exec("reset role;set role "+role);
    await assert.rejects(store.sync(id,null,env.JOB_DESK_SE_UNTIL),/permission denied/);
  }
  await pg.exec("reset role;set role service_role");
});
test("signed, short-lived, scoped requests only",async()=>{
  const stamp=String(Date.now()), mac=signature(key,stamp,"managed","list");
  const req=(headers={})=>new Request(site+deskPath,{method:"POST",headers:{Origin:site,"x-job-id":"managed","x-job-check":"list","x-job-signature":mac,"x-job-time":stamp,...headers}});
  for (const k of Object.keys(env)) assert.equal((await publishRequest(req(),store,{...env,[k]:""})).status,503);
  for (const h of [{cookie:"test"},{Origin:"https://other.example"},{"x-job-signature":"invalid"},{"x-job-time":"1000000000000"},{"x-job-id":id},{"x-job-check":"closed"}])
    assert.equal((await publishRequest(req(h),store,env)).status,403);
  assert.equal((await publishRequest(req(),store,env)).status,200);
  await assert.rejects(postFor(fixture())(id,"closed"));
  assert.deepEqual(await store.managed(),[]);
});
test("closed and untrusted sources never fetch arbitrary destinations",async()=>{
  for (const changes of [{removed:true},{webpage_url:"https://example.test"},{salary_type:null},{employer:null},{occupation:null},
    {description:{text:"Crew United"}},{description:{text:"Obetald"}},{application_deadline:future(-1)+"T23:59:59"},
    ...["https://su.varbi.com.invalid","https://su.varbi.com/other","https://crew-united.com","https://hasab.varbi.com/se/what:job/jobID:123/type:job/where:125/apply:1"].map(url=>({application_details:{url}}))]) {
    let count=0;
    assert.equal(await verifyAd(id,async()=>{count++;return Response.json({...make(),...changes});}),null);
    assert.equal(count,1);
  }
});
test("redirect, wrong deadline, outage and missing licence fail closed",async()=>{
  const load=fixture();
  for(const res of [Response.redirect("https://elsewhere.example"),html("Digital mediaproducent Sök jobbet Sista ansökningsdag "+future(8))])
    assert.equal(await verifyAd(id,url=>url.startsWith(api)?load(url):res),null);
  await assert.rejects(verifyAd(id,async()=>new Response("",{status:503})));
  await assert.rejects(postFor(async()=>html("CC0"))(id,"closed"));
});
test("worker to independent verifier to database to public readback, repeat, withdrawal and veto",async()=>{
  const ad=make(),load=fixture(ad),logs=[];
  const cycle=()=>run({post:postFor(load),load,log:r=>logs.push(r),pause:async()=>{}});
  assert.ok(await cycle()); assert.ok(logs.some(r=>r.status==="published"));assert.equal(logs.at(-1).visible,1);
  assert.ok(await cycle());assert.ok(logs.some(r=>r.status==="confirmed"));
  assert.equal((await read("select * from external_job_notices")).length,1);
  assert.deepEqual((await read("select actor from job_proposal_log order by revision")).map(x=>x.actor),["service:job-search-se","policy:jobsearch-se-v1"]);
  ad.removed=true;
  assert.ok(await cycle());assert.ok(logs.some(r=>r.status==="hidden"));
  ad.removed=false;
  assert.ok(await cycle());assert.equal(logs.at(-2).status,"blocked");
  assert.deepEqual(await read("select * from external_job_notices"),[]);
});
test("manual decisions, pending proposals and earlier rejections are never overwritten",async()=>{
  const ad=make("40123457"),load=fixture(ad),post=postFor(load);
  const {digest,proposal}=await verifyAd(ad.id,load);
  const [row]=await read("select submit_job_proposal($1,'editor',false) id",[{...proposal,source_identity:proposal.source_url}]);
  assert.equal(await post(ad.id,digest),"blocked");
  await read("select review_job_proposal($1,1,'reject','reviewer','not eligible',null)",[row.id]);
  assert.equal(await post(ad.id,digest),"blocked");
  assert.equal(await post(ad.id,"closed").catch(()=>"conflict"),"conflict");
});
test("lease expiration hides stale jobs, renewal requires recheck, changed deadline hides",async()=>{
  const ad=make("40123458"),load=fixture(ad),post=postFor(load);
  ad.application_deadline=future(5)+"T23:59:59";
  const {digest}=await verifyAd(ad.id,load);
  assert.equal(await post(ad.id,digest),"published");
  await pg.exec("reset role;update job_proposals set auto_until=now()-interval '1 minute' where auto_until is not null;set role service_role");
  assert.deepEqual(await read("select * from external_job_notices"),[]);
  assert.equal(await post(ad.id,digest),"confirmed");
  ad.application_deadline=future(6)+"T23:59:59";
  assert.equal(await post(ad.id,(await verifyAd(ad.id,load)).digest),"hidden");
  assert.deepEqual(await read("select * from external_job_notices"),[]);
});
test("editor can revoke a notice and a new agent run cannot restore it",async()=>{
  const ad=make("40123459"),load=fixture(ad),post=postFor(load);
  ad.application_deadline=future(7)+"T23:59:59";
  const {digest}=await verifyAd(ad.id,load);
  assert.equal(await post(ad.id,digest),"published");
  await read("select review_job_proposal(id,2,'revoke','editor','wrong destination',null) from job_proposals where source_key=$1",[ad.id]);
  assert.equal(await post(ad.id,digest),"blocked");
  assert.deepEqual(await read("select * from external_job_notices"),[]);
});
test("no publication from a stale check, changed evidence or expired grant",async()=>{
  const ad=make("40123460"),load=fixture(ad),{proposal}=await verifyAd(ad.id,load);
  const job={...proposal,source_identity:ad.webpage_url};
  for(const fields of [{permission:"required"},{evidence:null},{country:"US"},{apply_url:"https://other.example"},{last_checked_at:future(-1)+"T00:00:00Z"}])
    await assert.rejects(store.sync(ad.id,{...job,...fields},env.JOB_DESK_SE_UNTIL),/invalid_notice/);
  await assert.rejects(store.sync(ad.id,job,future(-1)+"T00:00:00Z"),/invalid_grant/);
});

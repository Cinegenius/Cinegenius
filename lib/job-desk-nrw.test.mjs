import {test, before, after} from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {openData, nrwBasis, nrwApi, nrwRules, nrwSource} from "./job-desk-nrw.ts";
import {site,readText} from "./job-desk-source.ts";
import {publishRequest} from "./job-desk-publisher.ts";
import {run,publisher} from "../scripts/job-agent/run.mjs";

const key=randomBytes(32).toString("hex");
const future=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
const date=future.split("-").reverse().join(".");
const env={JOB_DESK_SIGNING_KEY:key,EXTERNAL_JOB_NOTICES_ENABLED:"1",JOB_DESK_PUBLISH:"se-jobsearch-v1",JOB_DESK_NRW_UNTIL:future+"T22:00:00Z"};
const pg=new PGlite();
const query=async(sql,args=[])=>(await pg.query(sql,args)).rows;
const store={
  async managed(isNRW){
    assert.equal(isNRW,true);
    return (await query("select source_key from job_proposals where status='approved' and created_by='service:job-search-nrw'")).map(j=>j.source_key);
  },
  async sync(id,data,until){return (await query("select sync_nrw_notice($1,$2,$3) val",[id,data,until]))[0].val}
};
before(async()=>{
  await pg.exec("create role anon;create role authenticated;create role service_role bypassrls;");
  for(const name of ["20261228102500_external_job_proposals","20261228111500_job_desk_context","20261228164000_job_desk_publisher","20261229160655_job_desk_open_data"])
    await pg.exec(readFileSync(new URL("../supabase/migrations/"+name+".sql",import.meta.url),"utf8"));
  await pg.exec("set role service_role");
});
after(()=>pg.close());
const uuid=i=>"efc051c3-89cd-4a01-822b-"+String(i+1).padStart(12,"0");
const id=i=>"nrw:"+uuid(i);
const html=t=>new Response(t,{headers:{"Content-Type":"text/html"}});
function fixture({override={},pay="TVöD",withdraw=false,license=true,badJump=false}={}) {
  return async url=>{
    if(url===nrwBasis) return html(license?'Die Daten stehen unter der Lizenz Datenlizenz Deutschland – Namensnennung 2.0 <a href="https://www.govdata.de/dl-de/by-2-0"></a>https://open.nrw/dataset/stellenangebote_des_stellenmarkt_nrw_1':"");
    if(url.startsWith(site+"/api/places/")) return Response.json({countries:[{id:"DE"}]});
    if(url.endsWith("?geo=off")) return html("[]");
    if(url.startsWith(site+"/jobs/external?page=")) return html("<main><h1>Jobs</h1>"+(await query("select * from external_job_notices")).map(j=>'<article><a href="'+j.source_url+'"></a><a href="'+j.apply_url+'"></a></article>').join("")+"</main>");
    if(url.startsWith(nrwApi+"suche?"))return Response.json({count:nrwRules.length,items:nrwRules.map((r,i)=>({title:r.role,uuid:uuid(i),authority:r.employer}))});
    for (const [i,rule] of nrwRules.entries()){
      const base="https://"+rule.host, path="/jobposting/"+"e".repeat(40), apply=base+"/de"+path+"/apply";
      if(url===nrwApi+"stellenausschreibungen/"+uuid(i)+"/"){
        if(withdraw) return new Response(null,{status:410});
        return Response.json({uuid:uuid(i),titel_der_stelle:rule.role,stellenbeschreibung:"Stelle",ausschreibende_behoerde:rule.employer,
          ort:rule.location,url:nrwSource+uuid(i),bewerbungsfrist:future,jetzt_bewerben:rule.ref?"https://kdn-dachverband-kommunale.contactrh.com/jobs/14239/"+rule.ref+"/de_DE":base+"/abc12",...override});
      }
      if(url===rule.target)return html(rule.role+" "+pay+" Jetzt bewerben Bewerbungsfrist: "+date);
      if(url===base+"/abc12")return new Response(null,{status:302,headers:{location:(badJump?"https://example.org":base)+path+"?ref=other"}});
      if(url===base+path)return html(rule.role+" "+pay+" "+date+' Videoclips <a href="'+apply+'">Formular</a>');
      if(url===apply)return html(rule.role);
    }
    throw Error("unexpected destination");
  };
}
const sender=(load,vars=env)=>publisher(key,(url,init)=>publishRequest(new Request(url,init),store,vars,load));
for(const [label,params] of Object.entries({host:{badJump:true},licenceDomain:{override:{url:"https://example.org"}},country:{override:{ort:"Bern"}},
  pay:{pay:""},expired:{override:{bewerbungsfrist:"2000-12-12"}},wrongDate:{override:{bewerbungsfrist:"2100-01-01"}},
  applicant:{override:{jetzt_bewerben:"https://example.org"}},invalid:{override:{bewerbungsfrist:"2099-02-30"}},unpaid:{pay:"unbezahlt"},withdrawn:{withdraw:true}})){
  test("rejects "+label,async()=>assert.equal(await openData(fixture(params),readText).verify(id(2)),null));
}
test("cannot invoke the DE policy with the SE grant or a missing licence",async()=>{
  await assert.rejects(sender(fixture(),{...env,JOB_DESK_NRW_UNTIL:undefined})("nrw:managed","list"),/503/);
  await assert.rejects(sender(fixture({license:false}))(id(0),"closed"),/503/);
  await assert.rejects(sender(fixture())(id(0),"closed"),/409/);
});
test("all approved hosts publish, reconcile, expire and respect subsequent vetoes",async()=>{
  const log=[];
  const cycle=load=>run({nrw:true,post:sender(load),load,pause:async()=>{},log:r=>log.push(r)});
  assert.equal(await cycle(fixture()),true);
  assert.equal(log.filter(r=>r.status==="published").length,5);
  assert.equal(await cycle(fixture()),true);
  assert.equal(log.filter(r=>r.status==="confirmed").length,5);
  const rows=await query("select * from external_job_notices");
  assert.equal(rows.length,5);
  assert(rows.every(j=>j.country==="DE" && j.pay==="paid" && !j.apply_url.includes("?") && !("evidence" in j)));
  const data=(await openData(fixture(),readText).verify(id(2))).proposal;
  for(const change of [{country:"SE"},{pay:"unknown"},{apply_url:"https://example.org"},{evidence:"wrong"}]){
    await assert.rejects(store.sync(id(2),{...data,source_identity:data.source_url,...change},env.JOB_DESK_NRW_UNTIL),/invalid_notice/);
  }
  await pg.exec("reset role;update job_proposals set auto_until=now()-interval '1 minute';set role service_role");
  assert.equal((await query("select * from external_job_notices")).length,0);
  assert.equal(await cycle(fixture({withdraw:true})),true);
  assert.equal(log.filter(r=>r.status==="hidden").length,5);
  assert.equal(await cycle(fixture()),true);
  assert.equal(log.filter(r=>r.status==="blocked").length,5);
  assert.equal((await query("select * from external_job_notices")).length,0);
});

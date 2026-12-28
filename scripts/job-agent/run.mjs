import {readFileSync,appendFileSync} from "node:fs";
import {setTimeout as sleep} from "node:timers/promises";
import {api,deskPath,get,jobId,licenseCurrent,readText,rules,signature,site,verifyAd} from "../../lib/job-desk-source.ts";

async function markets(load) {
  const codes=new Set();
  const patterns={projects:/"place_country_code":"([A-Z]{2})"/g,schools:/option value="([A-Z]{2})"/g,
    news:/"country":"([A-Z]{2})"/g,organizations:/"country":"([A-Z]{2})"/g};
  for (const area of ["crew","companies","locations","marketplace","jobs",...Object.keys(patterns)]) {
    const path=patterns[area] ? area+"?geo=off" : "api/places/discovery?mode=countries&surface=directory&areas="+area;
    let text=await readText(await load(site+"/"+path),5_000_000);
    if (!patterns[area]) {
      for (const row of JSON.parse(text).countries) if (/^[A-Z]{2}$/.test(row.id)) codes.add(row.id);
      continue;
    }
    text=text.replaceAll('\\"','"');
    if (area==="news") text=text.split('"facets":[').at(-1).split('],"count":')[0];
    for (const hit of text.matchAll(patterns[area])) codes.add(hit[1]);
  }
  if (!codes.size) throw Error("countries_unavailable");
  return [...codes].sort();
}

export async function discover(load=get) {
  const ids=new Set();
  for (const rule of rules) {
    for (let offset=0; ; offset+=25) {
      if (offset>=250) throw Error("search_limit");
      const url=api+"/search?q="+encodeURIComponent(rule.phrase)+"&limit=25&offset="+offset;
      const data=JSON.parse(await readText(await load(url,"total{value},hits{id,employer{organization_number}}")));
      if (!Array.isArray(data.hits) || !Number.isInteger(data.total?.value)) throw Error("search_failed");
      for (const ad of data.hits) {
        if (ad.employer?.organization_number===rule.org && jobId.test(ad.id)) ids.add(ad.id);
      }
      if (offset+data.hits.length>=data.total.value) break;
      if (data.hits.length!==25) throw Error("incomplete_page");
    }
  }
  return [...ids];
}

export function publisher(key,send=fetch) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("invalid_key");
  return async (id,digest)=>{
    const stamp=String(Date.now());
    const res=await send(site+deskPath,{method:"POST",redirect:"error",signal:AbortSignal.timeout(50_000),
      headers:{Origin:site,"x-job-id":id,"x-job-check":digest,"x-job-time":stamp,"x-job-signature":signature(key,stamp,id,digest)}});
    if (res.status===403 || res.status===401) throw Error("unauthorized");
    if (!res.ok) throw Error("response_"+res.status);
    const result=JSON.parse(await readText(res,32_000));
    if (id==="managed") {
      if (!Array.isArray(result.ids) || result.ids.length>500 || !result.ids.every(v=>typeof v==="string" && jobId.test(v))) throw Error("invalid_list");
      return result.ids;
    }
    if (result.id!==id || !["published","confirmed","blocked","skipped","hidden","expired"].includes(result.status)) throw Error("invalid_receipt");
    return result.status;
  };
}

export async function visible(load=get) {
  const links=new Map();
  for (let page=0; page<100; page++) {
    const html=await readText(await load(site+"/jobs/external?page="+page),5_000_000);
    if (!html.includes("<main") || !html.includes("<h1")) throw Error("page_missing");
    const cards=[...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)];
    for (const [,card] of cards) {
      const [source,apply]=[...card.matchAll(/<a\b[^>]* href="([^"]+)"/g)].map(m=>m[1].replaceAll("&amp;","&"));
      if (source && apply) links.set(source,apply);
    }
    if (cards.length<20) return links;
  }
  throw Error("visibility_limit");
}

export async function run({post,load=get,log=console.log,pause=sleep}={}) {
  const active=new Set(post ? await post("managed","list") : []);
  let failed=false, candidates=[];
  if (!await licenseCurrent(load)) throw Error("source_license_unconfirmed");
  try {
    const countries=await markets(load);
    log({mode:post?"publish":"dry",countries:countries.length,withoutSource:countries.filter(v=>v!=="SE")});
    if (countries.includes("SE")) candidates=await discover(load);
    log({source:"SE-JobSearch",language:"sv",license:"CC0",found:candidates.length,managed:active.size});
  } catch { log({error:"discovery_incomplete"}); failed=true; }
  const pending=new Map();
  for (const id of new Set([...active,...candidates])) {
    try {
      const checked=await verifyAd(id,load);
      if (!checked && !active.has(id)) { log({id,status:"filtered"}); continue; }
      const status=post ? await post(id,checked?.digest??"closed") : "eligible";
      log({id,status});
      if (checked && ["published","confirmed","eligible"].includes(status)) pending.set(id,checked.proposal);
    } catch (err) {
      if (err.message==="unauthorized") throw err;
      log({id,error:/^response_\d{3}$/.test(err.message)?err.message:"reconcile"}); failed=true;
    }
    await pause(1100);
  }
  const links=await visible(load);
  let verified=0;
  for (const [id,job] of pending) {
    const seen=links.get(job.source_url)===job.apply_url;
    if (seen) verified++;
    else if (post) { log({id,error:"visibility_unconfirmed"}); failed=true; }
  }
  log({checked:pending.size,visible:verified,failed});
  return !failed;
}

if (import.meta.main) {
  const publish=process.argv.length===3 && process.argv[2]==="--publish";
  const log=row=>{
    const line=JSON.stringify({at:new Date().toISOString(),...row});
    if (publish) appendFileSync(process.env.STATE_DIRECTORY+"/runs.jsonl",line+"\n",{mode:0o600});
    console.log(line);
  };
  try {
    if (process.argv.length>2 && !publish) throw Error("invalid_mode");
    const post=publish ? publisher(readFileSync(process.env.CREDENTIALS_DIRECTORY+"/job-key","utf8").trim()) : undefined;
    if (!await run({post,log})) process.exitCode=1;
  } catch (err) { log({error:/^(response_\d{3}|unauthorized|source_license_unconfirmed)$/.test(err.message)?err.message:"run_interrupted"}); process.exitCode=1; }
}

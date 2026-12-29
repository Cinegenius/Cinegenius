// No credentials or database imports. Both the collector and the website fetch
// fresh evidence. Only canonical, independently reconstructed facts may cross.
import {createHash, createHmac} from "node:crypto";

export const deskPath = "/api/job-desk";
export const site = "https://www.cinegenius.co";
export const basis = "https://data.arbetsformedlingen.se/dataset/job-ads/";
export const api = "https://jobsearch.api.jobtechdev.se";
export const jobId = /^[1-9]\d{6,9}$/;
export const rules = [
  {org:"5560261553", employer:"Kulturhuset Stadsteatern AB", city:"Stockholm", locality:"Skärholmen",
    occupation:"aGMK_AH5_Khi", phrase:"teatertekniker", title:"Theatertechnik in Skärholmen", trade:"veranstaltungstechnik", portal:"talentech"},
  {org:"2120001355", employer:"Göteborgs kommun", city:"Göteborg", locality:"Göteborg",
    occupation:"WBAb_PN5_jJo", phrase:"kostymassistent", title:"Kostümassistenz", trade:"kostuem", portal:"goteborgsstad"},
  {org:"2021003062", employer:"Stockholms universitet", city:"Stockholm", locality:"Stockholm",
    occupation:"JEfK_mkY_bp1", phrase:"digital mediaproducent", title:"Digitale Medienproduktion", trade:"content-creation", portal:"su"},
  {org:"5568707607", employer:"Helsingborg Arena och Scen AB", city:"Helsingborg", locality:"Helsingborg",
    occupation:"Yor6_rWe_Mos", phrase:"konserthuset", title:"Bühnentechnik im Konzerthaus", trade:"veranstaltungstechnik", portal:"hasab"},
  {org:"2321000057", employer:"Region Jönköpings län", city:"Jönköping", locality:"Jönköping",
    occupation:"Y5A4_9s7_HtL", phrase:"scenmästare", title:"Bühnenmeisterei", trade:"theater", portal:"rjl"}
] as const;

export function signature(key:string, stamp:string, id:string, digest:string) {
  return createHmac("sha256",key).update(["POST",site+deskPath,id.startsWith("nrw:")?"de-nrw-v1":"se-jobsearch-v1",stamp,id,digest].join("\n")).digest("hex");
}

export async function readText(res:Response, limit=512_000) {
  if (!res.ok || !res.body || Number(res.headers.get("content-length"))>limit) throw Error("unavailable");
  const reader=res.body.getReader(), decoder=new TextDecoder("utf-8",{fatal:true});
  let text="", size=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if (done) return text+decoder.decode();
      if ((size+=value.length)>limit) throw Error("oversized");
      text+=decoder.decode(value,{stream:true});
    }
  } finally { await reader.cancel(); }
}

export async function get(url:string, fields?:string) {
  return fetch(url,{cache:"no-store", redirect:"manual",signal:AbortSignal.timeout(8000),
    headers:fields==="json" ? {Accept:"application/json"} : fields ? {"X-Fields":fields,Accept:"application/json"} : {Accept:"text/html"}});
}

function plain(html:string) {
  return html.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
    .replace(/<[^>]*>/g," ").replace(/&#(\d{1,5});/g,(_,n)=>String.fromCharCode(Number(n)))
    .replace(/&nbsp;/gi," ").replace(/\s+/g," ").trim().toLowerCase();
}
export async function licenseCurrent(load=get) {
  const text=plain(await readText(await load(basis)));
  return text.includes("datatjänst jobsearch bra att veta licens: creative commons cc0 format: application/json");
}

type Ad = {
  id:string; removed:boolean; webpage_url:string; headline:string; application_deadline:string;
  employer:{organization_number:string;name:string}; application_details:{url:string};
  workplace_address:{municipality:string;city:string;country_code:string};
  salary_type:{concept_id:string}; occupation:{concept_id:string}; description:{text:string};
};
const fields="id,removed,webpage_url,headline,application_deadline,employer{organization_number,name},application_details{url},workplace_address{municipality,city,country_code},salary_type{concept_id},occupation{concept_id},description{text}";
type Rule = typeof rules[number];

function destination(rule:Rule, raw:string) {
  if (typeof raw!=="string" || raw.length>500) return null;
  if (rule.portal==="talentech") {
    const match=/^https:\/\/candidate\.hr-manager\.net\/ApplicationInit\.aspx\?cid=2003&ProjectId=(\d+)&DepartmentId=18992&MediaId=4639(?:&utm_medium=talentech_publishing&utm_source=jobtip)?$/.exec(raw);
    return match && {url:raw.split("&utm_")[0],ref:"",details:""};
  }
  if (rule.portal==="rjl") {
    const match=/^https:\/\/bmc\.rjl\.se\/Modules\/Recruitments\/Public\/\?JobPositionId=(\d+)&RefNo=(U\d+)%2[fF](\d{2})$/.exec(raw);
    return match && {url:raw,ref:match[2].toLowerCase()+"/"+match[3],details:"https://www.rjl.se/jobb-och-karriar/Lediga-jobb/details?jobid="+match[1]};
  }
  const prefix="https://"+rule.portal+".varbi.com/se/what:job/jobID:";
  return raw.startsWith(prefix) && /^\d+\/type:job\/where:125\/apply:1$/.test(raw.slice(prefix.length))
    ? {url:raw,ref:"",details:""} : null;
}

async function page(url:string, load:typeof get) {
  const res=await load(url);
  if ([404,410].includes(res.status) || (res.status>=300 && res.status<400)) return "";
  if (!res.headers.get("content-type")?.includes("text/html")) throw Error("portal_unavailable");
  return plain(await readText(res));
}

const months="januari februari mars april maj juni juli augusti september oktober november december".split(" ");
export async function verifyAd(id:string, load=get, now=new Date()) {
  if (!jobId.test(id)) throw Error("invalid_id");
  const response=await load(api+"/ad/"+id,fields);
  if ([404,410].includes(response.status)) return null;
  const ad:Ad=JSON.parse(await readText(response));
  if (ad?.id!==id || typeof ad.removed!=="boolean") throw Error("invalid_feed");
  if (ad.removed) return null;
  const source="https://arbetsformedlingen.se/platsbanken/annonser/"+id;
  const rule=rules.find(r=>r.org===ad.employer?.organization_number && r.occupation===ad.occupation?.concept_id);
  const address=ad.workplace_address;
  if (!rule || ad.webpage_url!==source || ad.employer.name?.toLowerCase()!==rule.employer.toLowerCase()
    || address?.country_code!=="199" || address.municipality!==rule.city || address.city!==rule.locality
    || ad.salary_type?.concept_id!=="oG8G_9cW_nRf" || !ad.headline?.toLowerCase().includes(rule.phrase)
    || !ad.description?.text || /crew[\s.-]*united|\b(?:obetald|oavlönad|ideellt|unpaid)\b/i.test(JSON.stringify(ad))
    || !/^\d{4}-\d\d-\d\dT23:59:59$/.test(ad.application_deadline)) return null;
  const deadline=ad.application_deadline.slice(0,10);
  if (deadline<now.toLocaleDateString("sv-SE",{timeZone:"Europe/Stockholm"})
    || !Number.isFinite(Date.parse(deadline)) || new Date(deadline).toISOString().slice(0,10)!==deadline) return null;
  const dest=destination(rule,ad.application_details?.url);
  if (!dest) return null;
  const apply=await page(dest.url,load);
  if (!apply || !apply.slice(0,300).includes(rule.phrase) && !dest.ref) return null;
  const details=dest.details ? await page(dest.details,load) : apply;
  if (!details.slice(0,300).includes(rule.phrase) || /annonsen har utgått|ansökningstiden har gått ut|tjänsten är tillsatt|crew[\s.-]*united/i.test(details+apply)) return null;
  if (dest.ref) {
    const [year,month,day]=deadline.split("-");
    if (!apply.includes(rule.phrase+" ("+dest.ref+")") || !details.includes("sista ansökningsdag är den "+Number(day)+" "+months[Number(month)-1]+" "+year)) return null;
  } else if (rule.portal==="talentech") {
    if (!apply.includes("application due "+deadline) || !apply.includes("skärholmen")) return null;
  } else if (!apply.includes("sök jobbet") || !apply.includes("sista ansökningsdag "+deadline)) return null;
  const facts={title:rule.title,employer:rule.employer,city:rule.city,country:"SE",trade:rule.trade,language:"sv",
    source_url:source,source_key:id,apply_url:dest.url,deadline,pay:"paid",permission:"link",evidence:basis};
  const digest=createHash("sha256").update(JSON.stringify(facts)).digest("hex");
  return {digest,proposal:{...facts,last_checked_at:now.toISOString(),review_note:"JobSearch CC0 · SE v1 · "+rule.org+" · "+rule.occupation}};
}

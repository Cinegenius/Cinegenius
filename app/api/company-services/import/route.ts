import {createHash} from "node:crypto";
import {NextResponse} from "next/server";
import {requireAuth} from "@/lib/auth";
import {hasCompanyCapability} from "@/lib/company-access";
import {db} from "@/lib/db";
import {rateLimit} from "@/lib/rateLimit";
import {COMPANY_CATALOG_FILE_BYTES} from "@/lib/company-catalog";
import {parseServiceCsv} from "@/lib/company-service-import";

const respond = (status:number, count=0) => NextResponse.json({count}, {status,headers:{"Cache-Control":"private, no-store"}});

// Stable per company and reference. A single insert is atomic, including concurrent retries.
// Never upsert a service that someone may have edited manually since the original import.
function serviceId(company:string, reference:string) {
  const hex=createHash("sha256").update(JSON.stringify(["company-service-v1",company,reference])).digest("hex");
  return [hex.slice(0,8),hex.slice(8,12),"8"+hex.slice(13,16),"a"+hex.slice(17,20),hex.slice(20,32)].join("-");
}

async function readFile(req:Request) {
  const reader=req.body?.getReader();
  if(!reader)throw new Error("empty");
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let bytes=0, text="";
  try {
    for(;;){
      const {done,value}=await reader.read();
      if(done)return text+decoder.decode();
      bytes+=value.byteLength;
      if(bytes>COMPANY_CATALOG_FILE_BYTES){await reader.cancel();throw new Error("size");}
      text+=decoder.decode(value,{stream:true});
    }
  } finally { reader.releaseLock(); }
}

export async function POST(req:Request) {
  const auth=await requireAuth();
  if(auth instanceof NextResponse)return auth;
  const company=req.headers.get("x-company-id")?.toLowerCase();
  if(!company || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(company)
    || req.headers.get("x-account-id")!==auth.userId
    || !await hasCompanyCapability(company,auth.userId,"edit_offers"))return respond(403);
  if(req.headers.get("x-service-action")!=="publish")return respond(400);
  if(!(await rateLimit("company-service-import:"+auth.userId,10,60)).allowed)return respond(429);
  let text;
  try {text=await readFile(req);} catch {return respond(400);}
  const {rows,issues,ignored}=parseServiceCsv(text);
  if(issues.length || !rows.length || (ignored.length && req.headers.get("x-accept-ignored")!=="yes"))return respond(400);
  const entries=rows.map(({reference,type,title,description,amount,currency},order)=>({
    id:serviceId(company,reference),company_id:company,type,title,description,order,
    use_cases:[],price_on_request:amount===null,
    price_note:amount===null ? null : amount+" "+currency+" / project",
  }));
  const {error}=await db.from("company_services").insert(entries);
  if(error)return respond(error.code==="23505"?409:503);
  return respond(201,entries.length);
}

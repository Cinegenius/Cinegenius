import {createHash} from "node:crypto";
import {NextResponse} from "next/server";
import {refreshPublicServices,serviceEditor,serviceFailure,serviceReply} from "../write";
import {db} from "@/lib/db";
import {rateLimit} from "@/lib/rateLimit";
import {COMPANY_CATALOG_FILE_BYTES} from "@/lib/company-catalog";
import {parseServiceCsv} from "@/lib/company-service-import";

const respond = (status:number, count=0) => serviceReply({count},status);

// Indexes refer to parsed rows, never to physical lines (quoted cells can span lines).
function marketplaceRows(header:string|null, rowCount:number) {
  const selected = new Set<number>();
  if (header === null) return selected;
  // Refuse fractional, exponential and negative literals before JSON can round them.
  if (!/^[\[\],\d\s]+$/.test(header)) return null;
  let indexes: unknown;
  try { indexes = JSON.parse(header); } catch { return null; }
  if (!Array.isArray(indexes) || indexes.length > rowCount) return null;
  for (const index of indexes) {
    if (!Number.isSafeInteger(index) || index < 0 || index >= rowCount || selected.has(index)) return null;
    selected.add(index);
  }
  return selected;
}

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
  const auth=await serviceEditor(req);
  if(auth instanceof NextResponse)return auth;
  const {company}=auth;
  if(req.headers.get("x-service-action")!=="publish")return respond(400);
  if(!(await rateLimit("company-service-import:"+auth.userId,10,60)).allowed)return respond(429);
  let text;
  try {text=await readFile(req);} catch {return respond(400);}
  const {rows,issues,ignored}=parseServiceCsv(text);
  if(issues.length || !rows.length || (ignored.length && req.headers.get("x-accept-ignored")!=="yes"))return respond(400);
  const selected=marketplaceRows(req.headers.get("x-service-marketplace"),rows.length);
  if(!selected)return respond(400);
  const entries=rows.map(({reference,type,title,description,amount,currency},order)=>({
    id:serviceId(company,reference),company_id:company,type,title,description,order,
    marketplace_visible:selected.has(order),
    use_cases:[],price_on_request:amount===null,
    price_note:amount===null ? null : amount+" "+currency+" / project",
  }));
  const {error,count}=await db.from("company_services").insert(entries,{count:"exact"});
  if(error || count!==entries.length)return serviceFailure(error);
  refreshPublicServices();
  return respond(201,entries.length);
}

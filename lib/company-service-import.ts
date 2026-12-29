import {catalogColumnForHeader, readCatalogMappingRows, type CatalogIssue} from "./company-catalog";
import {isCurrencyCode} from "./currency";
import {SERVICE_TYPES} from "./equipment-categories";

export const SERVICE_LIMIT = 200;
export const SERVICE_COLUMNS = ["reference","name","category","currency","project_price","description","technical_details"];
export const serviceTemplate = "\uFEFF" + SERVICE_COLUMNS.join(";") + "\r\n";
const fold = (s:string) => s.trim().normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[\s_-]+/g,"");
const aliases = new Map<string,string>();
for (const [key, names] of Object.entries({
  project_price:["price","project price","fixed price","flat rate","project fee","projektpreis","pauschalpreis","prix forfaitaire"],
  technical_details:["technical details","technical specifications","specs","technische details","details techniques"],
  name:["service","service name","service title","prestation","leistung"],
  category:["service category","service type","category name"],
  reference:["service id","service reference"],
})) for(const name of names) aliases.set(fold(name),key);
function column(name:string){return aliases.get(fold(name)) ?? catalogColumnForHeader(name);}
const types = new Map(SERVICE_TYPES.flatMap(({id,label})=>[[fold(id),id],[fold(label),id]] as const));
for(const [name,id] of Object.entries({
  animation:"animation_production", animationsproduktion:"animation_production", kreativentwicklung:"creative_development",
  collaboration:"collaborations", kooperationen:"collaborations", other:"custom", services:"custom",
  "dienstleistungen-postproduktion":"post_production","dienstleistungen-sonstige":"custom"
})) types.set(fold(name),id);
const studioTypes=new Set(["animation_production","creative_development","post_production","collaborations"]);

// Only route an unambiguous service file away from the equipment workflow. Never infer from a title.
export function isServiceCsv(text:string) {
  try {
    const [header,...rows]=readCatalogMappingRows(text,false);
    if(!header || !rows.length)return false;
    const names=header.values.map(column), category=names.indexOf("category"), mode=names.indexOf("mode");
    return header.values.some(name=>fold(name)==="projectprice") || rows.every(({values})=>
      fold(values[mode]??"")==="service" || studioTypes.has(types.get(fold(values[category]??""))??""));
  } catch {return false;}
}

export type ServiceRow = {
  reference:string; type:string; title:string; description:string|null;
  amount:number|null; currency:string; line:number;
};
const requestPrices=["","onrequest","priceonrequest","aufanfrage","surdemande","quote","poa"];
export function parseServiceCsv(text:string) {
  const rows:ServiceRow[]=[], issues:CatalogIssue[]=[], ignored=new Set<string>();
  const result=()=>({rows:issues.length?[]:rows,issues,ignored:[...ignored]});
  function fail(row:number,field:string,code:CatalogIssue["code"]="invalid"){
    if(issues.length<50)issues.push({row,field,code});
  }
  if (/(?![\t\r\n])\p{Cc}|[\uFFFD-\uFFFF]/u.test(text)) {
    fail(1,"CSV","format");
    return result();
  }
  let records;
  try { records=readCatalogMappingRows(text,false); }
  catch(e) {
    fail(e instanceof Error && "line" in e ? Number(e.line):1,"CSV",e instanceof Error && e.message==="tooLarge"?"tooLarge":"format");
    return result();
  }
  const [header,...data]=records;
  if(!header || !data.length || data.length>SERVICE_LIMIT){
    fail(header?.line??1,"CSV",data.length>SERVICE_LIMIT?"tooLarge":"format");return result();
  }
  const fields=header.values.map(column);
  for(const required of ["reference","name","category"])if(!fields.includes(required))fail(header.line,required,"required");
  fields.forEach((key,i)=>{if(key && fields.indexOf(key)!==i)fail(header.line,key,"duplicate");});
  if(issues.length)return result();
  const seen=new Set<string>();
  for(const {line,values} of data){
    if(values.length!==fields.length){fail(line,"CSV","format");continue;}
    const get=(key:string)=>values[fields.indexOf(key)]?.trim()??"";
    const reference=get("reference"), title=get("name"), type=types.get(fold(get("category")));
    if(!reference || reference.length>120)fail(line,"reference",reference?"invalid":"required");
    else if(seen.has(reference))fail(line,"reference","duplicate");
    seen.add(reference);
    if(!title || title.length>200)fail(line,"name",title?"invalid":"required");
    if(!type)fail(line,"category");
    const mode=fold(get("mode")), unit=fold(get("unit"));
    const project=["project","perproject","projekt","proprojekt","projet","flat","fixed","flatrate","pauschal","forfait"];
    const legacy=["rent","miete","location"].includes(mode);
    if(!legacy && !["","service","dienstleistung","prestation","services",...project].includes(mode)) fail(line,"mode");
    if(unit && !project.includes(unit) && !(legacy && unit==="day" && !get("rent_price")))fail(line,"unit");
    // Never silently reinterpret a daily rental or sale as a project fee.
    if(get("sale_price"))fail(line,"sale_price");
    if(get("rent_price") && (get("project_price") || ((legacy || !mode) && !project.includes(unit))))fail(line,"rent_price");
    const raw=get("project_price") || get("rent_price");
    const amount=requestPrices.includes(raw.toLowerCase().replace(/\s+/g,"")) ? null : Number(raw.replace(",","."));
    const currency=get("currency").toUpperCase();
    if(amount!==null && (!/^\d+(?:[.,]\d{1,6})?$/.test(raw) || amount<=0 || amount>1_000_000))fail(line,"project_price");
    if((amount!==null || currency) && !isCurrencyCode(currency))fail(line,"currency");
    const description=[get("description"),get("technical_details")].filter(Boolean).join("\n\n")||null;
    if(description && description.length>6000)fail(line,"description");
    fields.forEach((key,i)=>{
      if((!key || ["brand","model","quantity"].includes(key)) && values[i].trim() && !(key==="quantity" && values[i].trim()==="1"))
        ignored.add(header.values[i].trim().slice(0,80)||"#"+(i+1));
    });
    if(type)rows.push({reference,type,title,description,amount,currency,line});
  }
  return result();
}

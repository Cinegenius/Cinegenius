import { exportCategory, exportSaleCategory } from './company-catalog-import';
import { DEPARTMENTS } from './marketplaceCategories';
import { isCurrencyCode } from './currency';

export const COMPANY_CATALOG_LIMIT = 200;
export const COMPANY_MARKETPLACE_LIMIT = 50;
export const COMPANY_CATALOG_STORAGE_LIMIT = 5000;
export const COMPANY_CATALOG_FILE_BYTES = 3 * 1024 * 1024;
export const COMPANY_CATALOG_FIELD_LIMIT = 12000;
export const CATALOG_COLUMNS = ['reference','name','category','mode','currency','rent_price','sale_price','unit','quantity','brand','model','description'] as const;
export type CatalogColumn = typeof CATALOG_COLUMNS[number];
export type CatalogRow = {
  catalog_reference:string; name:string; category:string; catalog_mode:'rent'|'sale'|'both';
  currency:string; price_day:number|null; catalog_sale_price:number|null; catalog_rent_unit:'hour'|'day'|'week'|'month'|'project';
  quantity:number; brand:string|null; model:string|null; description:string|null; price_on_request:boolean;
};
export type CatalogIssue = {row:number;field:string;code:'required'|'invalid'|'duplicate'|'format'|'tooLarge'};
export const catalogCategoryIds:ReadonlySet<string> = new Set(DEPARTMENTS.filter(d => d.id !== 'dienstleistungen').flatMap(d=>d.groups.map(g=>g.id)));
const normalize = (value:string) => value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[\s_-]+/g,'');
const modes = new Map<string,CatalogRow['catalog_mode']>([
  ['rent','rent'], ['miete','rent'], ['location','rent'], ['sale','sale'],
  ['kauf','sale'], ['vente','sale'], ['both','both'], ['beides','both'],
]);
const aliases:Record<string,CatalogColumn> = Object.create(null);
for (const [key, values] of Object.entries({reference:['reference','ref','sku','ugs','article_number','artikelnummer','reference_produit'],name:['name','title','titel','nom','nom_produit','titre du produit'],category:['category','kategorie','categorie','categories'],mode:['mode','offer_type','angebotsart','type_offre'],currency:['currency','waehrung','devise'],rent_price:['rent_price','price_day','mietpreis','prix_location'],sale_price:['sale_price','kaufpreis','prix_vente'],unit:['unit','zeiteinheit','unite'],quantity:['quantity','qty','stueckzahl','quantite'],brand:['brand','marke','marque'],model:['model','modell','modele'],description:['description','beschreibung']})) for(const value of values) aliases[normalize(value)] = key as CatalogColumn;
export const requiredCatalogHeaders=['reference','name','category'] as const;

export function catalogColumnForHeader(label:string):CatalogColumn|undefined {
  return aliases[normalize(label)];
}

export function resolveCatalogCategory(source:string,name:string):string|null {
  if(!source)return null;
  if(catalogCategoryIds.has(source))return source;
  // A reviewed category can retain the source's sale marker without adding a mode
  // column to every other row. Explicit offer modes still take precedence below.
  const saleId=source.startsWith('Vente > ')?source.slice('Vente > '.length):'';
  return catalogCategoryIds.has(saleId) ? saleId : exportCategory(source,name);
}

function headerDelimiter(text:string):string {
  const counts:Record<string,number>={';':0,',':0,'\t':0};
  let quoted=false;
  for(const ch of text){
    if(ch==='"')quoted=!quoted;
    else if(!quoted){
      if(ch==='\r'||ch==='\n')break;
      if(ch in counts)counts[ch]++;
    }
  }
  return Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
}

type CsvRecord={line:number;values:string[];spans?:{start:number;end:number}[]};
class CsvReadError extends Error {
  line:number;
  constructor(line:number,code:'format'|'tooLarge'){super(code);this.line=line;}
}

/** Bounded CSV reader. An Excel delimiter directive is valid only before the header. */
function readCsv(input:string,headerOnly=false,trackSpans=false) {
  const source=input.replace(/^\uFEFF/,'').replace(/^(?:[ \t]*(?:\r\n?|\n))+/,'');
  const directive=/^sep=([;,\t])[ \t]*(?:\r\n?|\n)/i.exec(source);
  const text=directive?source.slice(directive[0].length):source;
  const delimiter=directive?.[1]??headerDelimiter(text);
  // Keep the physical start line of each record, including skipped lines and embedded line breaks.
  let physicalLine=1;
  for(let i=0;i<input.length-text.length;i++)if(input[i]==='\n'||input[i]==='\r'&&input[i+1]!=='\n')physicalLine++;
  let recordLine=physicalLine;
  const records:CsvRecord[]=[];let row:string[]=[],field='',quoted=false,closed=false;
  // Only a local, explicitly reviewed mapping needs the original cell boundaries.
  const offset=input.length-text.length;
  let start=0,spans:CsvRecord['spans']=trackSpans?[]:undefined;
  const cell=(end:number)=>{
    spans?.push({start:offset+start,end:offset+end});
    start=end+1;
    row.push(field);field='';closed=false;
    if(row.length>40)throw new CsvReadError(recordLine,'format');
  };
  const line=(end:number)=>{
    cell(end);
    if(row.some(s=>s.trim()))records.push({line:recordLine,values:row,spans});
    if(records.length>COMPANY_CATALOG_STORAGE_LIMIT+1)throw new CsvReadError(recordLine,'tooLarge');
    row=[];
    if(trackSpans)spans=[];
    recordLine=++physicalLine;
  };
  for(let i=0;i<text.length;i++) {
    const ch=text[i];
    if(ch==='\0')throw new CsvReadError(recordLine,'format');
    if(quoted){
      if(ch==='\n'||ch==='\r'&&text[i+1]!=='\n')physicalLine++;
      if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=ch;
    }
    else if(ch===delimiter)cell(i);
    else if(ch==='\n'||ch==='\r'){
      line(i);
      if(ch==='\r'&&text[i+1]==='\n'){i++;start++;}
      if(headerOnly&&records.length)break;
    }
    else if(ch==='"'){if(field.length||closed)throw new CsvReadError(recordLine,'format');quoted=true;}
    else if(closed){if(ch!==' '&&ch!=='\t')throw new CsvReadError(recordLine,'format');}
    else field+=ch;
    if(field.length>COMPANY_CATALOG_FIELD_LIMIT)throw new CsvReadError(recordLine,'tooLarge');
  }
  if(quoted)throw new CsvReadError(recordLine,'format');
  if(field.length||row.length||closed)line(text.length);
  return {records,nextLine:recordLine};
}

export function readCatalogMappingRows(input:string,trackSpans:boolean) {
  if(typeof input!=='string'||new TextEncoder().encode(input).length>COMPANY_CATALOG_FILE_BYTES)throw new Error('format');
  return readCsv(input,false,trackSpans).records;
}

/** Only allow a legacy encoding fallback when the file is recognisably a catalog. */
export function hasCatalogHeaders(text:string):boolean {
  const headers=readCsv(text,true).records[0]?.values??[];
  const mapped=headers.map(catalogColumnForHeader);
  return requiredCatalogHeaders.every(key=>mapped.includes(key));
}

export function parseCatalogCsv(text:unknown, legacyCategory?:string, defaults: {mode?:unknown;currency?:unknown} = {}):{rows:CatalogRow[];issues:CatalogIssue[];ignored:string[]} {
  const rows:CatalogRow[]=[],issues:CatalogIssue[]=[];
  const fail=(row:number,field:string,code:CatalogIssue['code'])=>{if(issues.length<50)issues.push({row,field,code});};
  if(typeof text!=='string'||new TextEncoder().encode(text).length>COMPANY_CATALOG_FILE_BYTES)return {rows,issues:[{row:0,field:'',code:'tooLarge'}],ignored:[]};
  let csv;
  try{csv=readCsv(text);}catch(e){return {rows,issues:[{row:e instanceof CsvReadError?e.line:0,field:'',code:e instanceof Error&&e.message==='tooLarge'?'tooLarge':'format'}],ignored:[]};}
  const cells=csv.records;
  const header=cells.shift();
  const headers=header?.values??[],headerLine=header?.line??csv.nextLine;
  const mapped=headers.map(catalogColumnForHeader);
  const ignored=headers.flatMap((h,i)=>{
    if(mapped[i])return [];
    if(h.trim())return [h.slice(0,100)];
    return cells.some(row=>row.values[i]?.trim())?['#'+(i+1)]:[];
  });
  const used=new Set<string>();
  mapped.forEach(key=>{if(key&&used.has(key))fail(headerLine,key,'duplicate');if(key)used.add(key);});
  for(const key of requiredCatalogHeaders)if(!used.has(key))fail(headerLine,key,'required');
  for(const key of ['mode','currency'] as const)if(!used.has(key)&&typeof defaults[key]!=='string')fail(headerLine,key,'required');
  if(!cells.length)fail(header?csv.nextLine:headerLine+1,'name','required');
  const references=new Set<string>();
  cells.forEach(({values,line:n})=>{
    if(values.length!==headers.length){fail(n,'','format');return;}
    const value=Object.fromEntries(mapped.flatMap((key,i)=>key?[[key,values[i].trim()]]:[])) as Record<CatalogColumn,string>;
    const before=issues.length;
    if(!used.has('mode'))value.mode=exportSaleCategory(value.category??'')?'sale':typeof defaults.mode==='string'?defaults.mode:'';
    if(!used.has('currency'))value.currency=typeof defaults.currency==='string'?defaults.currency:'';
    if(value.category&&value.category!==legacyCategory)value.category=resolveCatalogCategory(value.category,value.name??'')??value.category;
    for(const key of ['reference','name','category','mode','currency'] as const)if(!value[key])fail(n,key,'required');
    for(const [key,max]of [['reference',120],['name',200],['brand',120],['model',120],['description',6000]] as const)if((value[key]??'').length>max)fail(n,key,'invalid');
    if(value.reference&&references.has(value.reference))fail(n,'reference','duplicate');references.add(value.reference);
    if(!catalogCategoryIds.has(value.category)&&value.category!==legacyCategory)fail(n,'category','invalid');
    const mode=modes.get(normalize(value.mode??''));
    if(!mode)fail(n,'mode','invalid');
    const currency=(value.currency??'').toUpperCase();if(!isCurrencyCode(currency))fail(n,'currency','invalid');
    const unit=value.unit||'day';if(!['hour','day','week','month','project'].includes(unit))fail(n,'unit','invalid');
    const amount=(key:'rent_price'|'sale_price')=>{
      const raw=value[key]??'';if(!raw)return null;
      if(!/^\d+(?:[.,]\d{1,6})?$/.test(raw)){fail(n,key,'invalid');return null;}
      const number=Number(raw.replace(',','.'));if(number<=0||number>1000000)fail(n,key,'invalid');return number;
    };
    const rent=amount('rent_price'),sale=amount('sale_price');
    if(mode==='rent'&&sale!==null||mode==='sale'&&rent!==null)fail(n,'mode','invalid');
    const quantity=value.quantity?Number(value.quantity):1;if(value.quantity&&!/^\d+$/.test(value.quantity)||!Number.isSafeInteger(quantity)||quantity<1||quantity>1000000)fail(n,'quantity','invalid');
    if(!mode||issues.length!==before||issues.length>=50)return;
    rows.push({catalog_reference:value.reference,name:value.name,category:value.category,catalog_mode:mode,currency,price_day:rent,catalog_sale_price:sale,catalog_rent_unit:unit as CatalogRow['catalog_rent_unit'],quantity,brand:value.brand||null,model:value.model||null,description:value.description||null,price_on_request:rent===null});
  });
  return {rows,issues,ignored};
}

export function catalogTemplate() {
  return '\uFEFF'+CATALOG_COLUMNS.join(';')+'\r\n'+['DEMO-001','Example camera','kamera-kameras','rent','EUR','50','','day','1','','',''].join(';')+'\r\n';
}

export type CatalogEquipment = {
  profile_links?:import("./profile-links").ProfileLink[]|null;
  id:string;name:string;category:string;brand?:string|null;model?:string|null;description?:string|null;
  images?:string[];currency?:string;price_day?:number|null;price_week?:number|null;price_on_request?:boolean;
  catalog_sale_price?:number|null;catalog_mode?:string;catalog_rent_unit?:string;quantity?:number;available?:boolean;condition?:string|null;
  published?:boolean;moderation_status?:string;content_revision?:number;catalog_reference?:string|null;
};
export function catalogPriceMetadata(item:CatalogEquipment) {
  const mode=item.catalog_mode==='sale'||item.catalog_mode==='both'?item.catalog_mode:'rent';
  return {price_currency:item.currency??'EUR',marketplace:{mode,rent_mode:item.price_on_request||!item.price_day?'request':'fixed',sale_mode:item.catalog_sale_price?'fixed':'request',rent_price:item.price_day??null,sale_price:item.catalog_sale_price??null,unit:item.catalog_rent_unit??'day',bundle:'single',fulfilment:[],specs:{},quantity:String(item.quantity??1)}};
}
export function catalogItemHref(slug:string,id:string){return `/companies/${encodeURIComponent(slug)}/catalog/${encodeURIComponent(id)}`;}

export function catalogRowCsv(values:unknown[]) { return CATALOG_COLUMNS.join(";")+"\r\n"+values.map(value=>`"${String(value??"").replaceAll('"','""')}"`).join(";")+"\r\n"; }

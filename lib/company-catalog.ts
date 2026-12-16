import { exportCategory, exportSaleCategory } from './company-catalog-import';
import { DEPARTMENTS } from './marketplaceCategories';
import { isCurrencyCode } from './currency';

export const COMPANY_CATALOG_LIMIT = 200;
export const COMPANY_MARKETPLACE_LIMIT = 50;
export const COMPANY_CATALOG_STORAGE_LIMIT = 5000;
export const COMPANY_CATALOG_FILE_BYTES = 3 * 1024 * 1024;
export const CATALOG_COLUMNS = ['reference','name','category','mode','currency','rent_price','sale_price','unit','quantity','brand','model','description'] as const;
export type CatalogColumn = typeof CATALOG_COLUMNS[number];
export type CatalogRow = {
  catalog_reference:string; name:string; category:string; catalog_mode:'rent'|'sale'|'both';
  currency:string; price_day:number|null; catalog_sale_price:number|null; catalog_rent_unit:'hour'|'day'|'week'|'month'|'project';
  quantity:number; brand:string|null; model:string|null; description:string|null; price_on_request:boolean;
};
export type CatalogIssue = {row:number;field:string;code:'required'|'invalid'|'duplicate'|'format'|'tooLarge'};
const categories = new Set(DEPARTMENTS.filter(d => d.id !== 'dienstleistungen').flatMap(d=>d.groups.map(g=>g.id)));
const normalize = (value:string) => value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[\s_-]+/g,'');
const aliases:Record<string,CatalogColumn> = Object.create(null);
for (const [key, values] of Object.entries({reference:['reference','ref','sku','ugs','article_number','artikelnummer','reference_produit'],name:['name','title','titel','nom','nom_produit','titre du produit'],category:['category','kategorie','categorie'],mode:['mode','offer_type','angebotsart','type_offre'],currency:['currency','waehrung','devise'],rent_price:['rent_price','price_day','mietpreis','prix_location'],sale_price:['sale_price','kaufpreis','prix_vente'],unit:['unit','zeiteinheit','unite'],quantity:['quantity','qty','stueckzahl','quantite'],brand:['brand','marke','marque'],model:['model','modell','modele'],description:['description','beschreibung']})) for(const value of values) aliases[normalize(value)] = key as CatalogColumn;

/** Bounded RFC4180 reader; quoted separators/newlines and UTF-8 BOM are retained. */
function readCsv(input:string):string[][] {
  const text=input.replace(/^\uFEFF/,'');
  const first=text.split(/\r?\n/,1)[0];
  const delimiter=[';',',','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
  const cell=()=>{row.push(field);field='';closed=false;if(row.length>40)throw new Error('format');};
  const line=()=>{cell();if(row.some(s=>s.trim()))rows.push(row);row=[];if(rows.length>COMPANY_CATALOG_STORAGE_LIMIT+1)throw new Error('tooLarge');};
  for(let i=0;i<text.length;i++) {
    const ch=text[i];
    if(ch==='\0')throw new Error('format');
    if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=ch;}
    else if(ch===delimiter)cell();
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;line();}
    else if(ch==='"'){if(field.length||closed)throw new Error('format');quoted=true;}
    else if(closed){if(ch!==' '&&ch!=='\t')throw new Error('format');}
    else field+=ch;
    if(field.length>12000)throw new Error('tooLarge');
  }
  if(quoted)throw new Error('format');
  if(field.length||row.length||closed)line();
  return rows;
}

export function parseCatalogCsv(text:unknown, legacyCategory?:string, defaults: {mode?:unknown;currency?:unknown} = {}):{rows:CatalogRow[];issues:CatalogIssue[];ignored:string[]} {
  const rows:CatalogRow[]=[],issues:CatalogIssue[]=[];
  const fail=(row:number,field:string,code:CatalogIssue['code'])=>{if(issues.length<50)issues.push({row,field,code});};
  if(typeof text!=='string'||new TextEncoder().encode(text).length>COMPANY_CATALOG_FILE_BYTES)return {rows,issues:[{row:0,field:'',code:'tooLarge'}],ignored:[]};
  let cells:string[][];
  try{cells=readCsv(text);}catch(e){return {rows,issues:[{row:0,field:'',code:e instanceof Error&&e.message==='tooLarge'?'tooLarge':'format'}],ignored:[]};}
  const headers=cells.shift()??[];
  const mapped=headers.map(h=>aliases[normalize(h)]);
  const ignored=headers.filter((_,i)=>!mapped[i]).map(h=>h.slice(0,100));
  const used=new Set<string>();
  mapped.forEach(key=>{if(key&&used.has(key))fail(1,key,'duplicate');if(key)used.add(key);});
  for(const key of ['reference','name','category'])if(!used.has(key))fail(1,key,'required');
  for(const key of ['mode','currency'] as const)if(!used.has(key)&&typeof defaults[key]!=='string')fail(1,key,'required');
  if(!cells.length)fail(2,'name','required');
  const references=new Set<string>();
  cells.forEach((values,index)=>{
    const n=index+2;
    if(values.length!==headers.length){fail(n,'','format');return;}
    const value=Object.fromEntries(mapped.flatMap((key,i)=>key?[[key,values[i].trim()]]:[])) as Record<CatalogColumn,string>;
    const before=issues.length;
    if(!used.has('mode'))value.mode=exportSaleCategory(value.category??'')?'sale':typeof defaults.mode==='string'?defaults.mode:'';
    if(!used.has('currency'))value.currency=typeof defaults.currency==='string'?defaults.currency:'';
    if(value.category&&!categories.has(value.category)&&value.category!==legacyCategory)value.category=exportCategory(value.category,value.name??'')??value.category;
    for(const key of ['reference','name','category','mode','currency'] as const)if(!value[key])fail(n,key,'required');
    for(const [key,max]of [['reference',120],['name',200],['brand',120],['model',120],['description',6000]] as const)if((value[key]??'').length>max)fail(n,key,'invalid');
    if(value.reference&&references.has(value.reference))fail(n,'reference','duplicate');references.add(value.reference);
    if(!categories.has(value.category)&&value.category!==legacyCategory)fail(n,'category','invalid');
    const mode=({rent:'rent',miete:'rent',location:'rent',sale:'sale',kauf:'sale',vente:'sale',both:'both',beides:'both'} as Record<string,CatalogRow['catalog_mode']>)[normalize(value.mode??'')];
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
    if(issues.length!==before||issues.length>=50)return;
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

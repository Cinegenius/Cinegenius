import {serviceUuid, type ServiceScope, type ServiceVendor} from './managed-services';
import {isStoredCurrency} from './currency';
import {productionContext, productionDetailsError} from './listing-production-details';
export const OFFER_TYPES=['location','prop','vehicle','animal'] as const;
export type ServiceOfferType=typeof OFFER_TYPES[number];
export type ServiceOfferRow={id:string;title:string;type:ServiceOfferType;city:string;country:string;service:string;scope_id:string;vendor_id:string;vendor_name:string;contact_complete:boolean;moderation_status:string;published:boolean;revision:string;service_owned:boolean;image_url:string|null};
export type ServiceOfferDetail={listing:{id:string;type:ServiceOfferType;title:string;description:string|null;city:string;category:string|null;price:number;currency:string;image_url:string|null;extra_images:string[]|null;place_country_code:string|null;place_region_name?:string|null;place_city_id:string|null;metadata:Record<string,unknown>|null;moderation_status:string;published:boolean};scope:ServiceScope;vendor:ServiceVendor;revision:string;serviceOwned:boolean};
export const SERVICE_OFFER_HEADERS={'Cache-Control':'private, no-store, max-age=0'};
const text=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v);
/** Server-owned identifiers, scopes, revision and publication flags are never patches. */
export function parseOfferCommand(input:unknown):{action:string;payload:Record<string,unknown>}|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const b=input as Record<string,unknown>,p=b.payload;
 if(!p||typeof p!=='object'||Array.isArray(p)||JSON.stringify(p).length>40000)return null;
 const raw=p as Record<string,unknown>,action=b.action;
 if(action==='list'){
  const result:Record<string,unknown>={};
  for(const k of ['country','scope','service','city','status','q']){if(raw[k]!==undefined&&!text(raw[k],120))return null;result[k]=raw[k]??'';}
  if(raw.page!==undefined&&(!Number.isInteger(raw.page)||Number(raw.page)<0||Number(raw.page)>1000))return null;
  return {action,payload:{...result,page:raw.page??0}};
 }
 if(!serviceUuid(raw.id))return null;
 if(action==='get')return {action,payload:{id:raw.id}};
 if(action==='create'){
  if(!serviceUuid(raw.scope)||(raw.newVendor!==true&&!serviceUuid(raw.vendor))||!OFFER_TYPES.includes(raw.type as ServiceOfferType)||!text(raw.title,200)||!String(raw.title).trim())return null;
  return {action,payload:{id:raw.id,scope:raw.scope,vendor:raw.newVendor===true?raw.id:raw.vendor,type:raw.type,title:String(raw.title).trim(),...(raw.newVendor===true?{newVendor:true}:{})}};
 }
 if(!text(raw.revision,32)||!/^[a-f0-9]{32}$/.test(String(raw.revision)))return null;
 if(action==='submit')return {action,payload:{id:raw.id,revision:raw.revision}};
 if(action!=='save'||!raw.fields||typeof raw.fields!=='object'||Array.isArray(raw.fields))return null;
 const f=raw.fields as Record<string,unknown>;
 if(!text(f.title,200)||!String(f.title).trim()||!text(f.description,5000)||!text(f.city,250)||!text(f.category,160)||!isStoredCurrency(f.currency)||typeof f.price!=='number'||!Number.isFinite(f.price)||f.price<0||f.price>1e9)return null;
 if(!Array.isArray(f.images)||f.images.length>20||f.images.some(i=>!text(i,2000)||!i)||new Set(f.images).size!==f.images.length)return null;
 if(f.priceOnRequest!==undefined&&typeof f.priceOnRequest!=='boolean'||f.priceNegotiable!==undefined&&typeof f.priceNegotiable!=='boolean'||f.priceOnRequest===true&&f.priceNegotiable===true)return null;
 if(f.selectedCityId!==undefined&&f.selectedCityId!==null&&!text(f.selectedCityId,160))return null;
 return {action,payload:{id:raw.id,revision:raw.revision,fields:{title:f.title,description:f.description,city:f.city,category:f.category,price:f.price,currency:f.currency,images:f.images,selectedCityId:f.selectedCityId,production_details:f.production_details??{},priceOnRequest:f.priceOnRequest??false,priceNegotiable:f.priceNegotiable??false,...(f.marketplace!==undefined?{marketplace:f.marketplace}:{})}}};
}
export function validOfferProduction(type:string,category:string,details:unknown){return !productionDetailsError(details,productionContext(type,category));}
export const offerPreview=(id:string,reference:string)=>`/api/managed-services/offers/media?id=${encodeURIComponent(id)}&reference=${encodeURIComponent(reference)}`;

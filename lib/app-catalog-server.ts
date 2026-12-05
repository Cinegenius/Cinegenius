import 'server-only';
import {directorySections,readDirectorySections} from './directory-sections';
import {db} from './db';
import {APP_CATEGORIES,APP_PLATFORMS,APP_PRICING,APP_STATES,appUuid,appIdentities,validateAppContent,type CatalogApp} from './app-catalog';
import {COUNTRY_CODES} from './places/countries';
export const APP_PRIVATE_HEADERS={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'};
export type AppFilters={q:string;category:string;platform:string;country:string;language:string;pricing:string;sort:string;page:number};
export function appFilters(p:Record<string,unknown>):AppFilters {
 const member=(v:unknown,values:readonly string[])=>typeof v==='string'&&values.includes(v)?v:'';
 return {q:typeof p.q==='string'?p.q.slice(0,100).trim():'',category:member(p.category,APP_CATEGORIES),platform:member(p.platform,APP_PLATFORMS),country:member(p.country,COUNTRY_CODES),language:typeof p.language==='string'&&/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(p.language)?p.language:'',pricing:member(p.pricing,APP_PRICING),sort:p.sort==='name'?'name':'newest',page:Math.min(1000,Math.max(0,Math.floor(Number(p.page)||0)))};
}
export async function browseApps(filters:Partial<AppFilters>&{id?:string;limit?:number}={}) {
 if(process.env.NODE_ENV==='development'&&process.env.CINEGENIUS_LOCAL_PREVIEW==='1'&&!process.env.SUPABASE_SERVICE_ROLE_KEY)return {rows:[] as CatalogApp[],total:0};
 const {data,error}=await db.rpc('app_catalog_browse',{p:filters});if(error)throw new Error('apps_unavailable');
 return data as {rows:CatalogApp[];total:number};
}
/** Filter first, then take a bounded preview of every non-empty category. */
export async function browseAppDirectory(filters: AppFilters) {
 const first = await browseApps(filters);
 if(filters.category || filters.q || filters.page>0)return {...first,sections:null};
 const sections = first.total<=24
  ? directorySections(first.rows, row=>row.content.category, APP_CATEGORIES)
  : await readDirectorySections(APP_CATEGORIES, async(category,limit)=>(await browseApps({...filters,category,page:0,limit})).rows);
 return {...first,rows:sections.flatMap(section=>section.rows),sections};
}
export function appManagePayload(raw:unknown):{action:string;payload:Record<string,unknown>;field?:string}|null {
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||JSON.stringify(raw).length>40000)return null;
 const b=raw as Record<string,unknown>;
 if(b.action==='profileOptions')return {action:'profileOptions',payload:{}};
 if(['mine','reviewList'].includes(String(b.action)))return {action:String(b.action),payload:{...appFilters(b),status:APP_STATES.includes(b.status as typeof APP_STATES[number])?b.status:''}};
 if(!appUuid(b.id))return null;
 if(b.action==='stats')return {action:'stats',payload:{id:b.id}};
 if(!Number.isSafeInteger(b.revision)||Number(b.revision)<0)return null;
 if(b.action==='delete')return b.confirmed===true?{action:'delete',payload:{id:b.id,revision:b.revision}}:null;
 if(b.action==='review')return ['approved','changes_requested','rejected','hidden'].includes(String(b.status))&&typeof b.reason==='string'&&b.reason.length<=2000?{action:'review',payload:{id:b.id,revision:b.revision,status:b.status,reason:b.reason.trim(),reviewed:b.reviewed===true}}:null;
 if(b.action==='save'&&typeof b.submit==='boolean'){
  if(b.submit&&b.rights!==true)return {action:'invalid',payload:{},field:'rights'};
  const result=validateAppContent(b.content,b.submit);
  if(!result.content)return {action:'invalid',payload:{},field:result.field};
  return {action:'save',payload:{id:b.id,revision:b.revision,submit:b.submit,rights:b.rights===true,content:result.content,identities:appIdentities(result.content)}};
 }
 return null;
}

import 'server-only';
import {directorySections,readDirectorySections} from './directory-sections';
import {db} from './db';
import {APP_CATEGORIES,APP_PLATFORMS,APP_PRICING,APP_STATES,appUuid,appIdentities,validateAppContent,type CatalogApp} from './app-catalog';
import {COUNTRY_CODES} from './places/countries';
export const APP_PRIVATE_HEADERS={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'};
export type AppFilters={q:string;category:string;platform:string;country:string;language:string;pricing:string;sort:string;page:number};
export function appFilters(p:Record<string,unknown>, multiple=true):AppFilters {
 const member=(v:unknown,values:readonly string[])=>typeof v==='string'&&values.includes(v)?v:'';
 const categories = multiple && typeof p.category === 'string' ? p.category.split(',') : [p.category];
 const category = categories.every(id => member(id,APP_CATEGORIES)) ? [...new Set(categories)].join(',') : '';
 return {q:typeof p.q==='string'?p.q.slice(0,100).trim():'',category,platform:member(p.platform,APP_PLATFORMS),country:member(p.country,COUNTRY_CODES),language:typeof p.language==='string'&&/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(p.language)?p.language:'',pricing:member(p.pricing,APP_PRICING),sort:p.sort==='name'?'name':'newest',page:Math.min(1000,Math.max(0,Math.floor(Number(p.page)||0)))};
}
export async function browseApps(filters:Partial<AppFilters>&{id?:string;limit?:number}={}) {
 if(process.env.NODE_ENV==='development'&&process.env.CINEGENIUS_LOCAL_PREVIEW==='1'&&!process.env.SUPABASE_SERVICE_ROLE_KEY)return {rows:[] as CatalogApp[],total:0};
 const {data,error}=await db.rpc('app_catalog_browse',{p:filters});if(error)throw new Error('apps_unavailable');
 return data as {rows:CatalogApp[];total:number};
}
// The public RPC returns 24 rows in this order. Each approved app belongs to
// exactly one category. Read only these public slices, never the underlying table.
const APP_PAGE_SIZE = 24;
const compare = (a:string,b:string) => a < b ? -1 : a > b ? 1 : 0;
function compareApps(a:CatalogApp,b:CatalogApp,sort:string) {
 return (sort === 'name' ? compare(a.content.name.toLowerCase(),b.content.name.toLowerCase()) : 0)
  || compare(b.updated_at,a.updated_at) || compare(a.id,b.id);
}

async function combinedApps(filters:AppFilters, categories:string[]) {
 const sources = categories.map(category=>({category, cursor:0, total:Infinity, pages:new Map<number,CatalogApp[]>()}));
 type Source = typeof sources[number];
 const read = async (source:Source,index:number) => {
  const page = Math.floor(index / APP_PAGE_SIZE);
  let rows = source.pages.get(page);
  if (!rows) {
   const result = await browseApps({...filters, category:source.category,page});
   if (Number.isFinite(source.total) && source.total !== result.total) throw new Error('apps_unavailable');
   source.total = result.total;
   rows = result.rows;
   source.pages.set(page,rows);
  }
  const row = rows[index % APP_PAGE_SIZE];
  if (!row && index < source.total) throw new Error('apps_unavailable');
  return row;
 };
 async function batch<T>(items:Source[], action:(source:Source)=>Promise<T>) {
  const results:T[]=[];
  for(let i=0;i<items.length;i+=4) results.push(...await Promise.all(items.slice(i,i+4).map(action)));
  return results;
 }
 await batch(sources,source=>read(source,0));
 const total = sources.reduce((sum,source)=>sum+source.total,0);
 let skip = filters.page * APP_PAGE_SIZE;
 const rows:CatalogApp[]=[];
 if (skip >= total) return {rows,total};
 while (rows.length < APP_PAGE_SIZE) {
  const active = sources.filter(source=>source.cursor < source.total);
  if (!active.length) break;
  // To skip k results from n ordered lists we can discard the smallest
  // k/n-th prefix. Power-of-two steps reuse pages even for deep links.
  const step = 2 ** Math.floor(Math.log2(Math.max(1,skip / active.length)));
  const candidates = await batch(active, async source=>{
   const count = Math.min(step,source.total-source.cursor);
   return {source,count,row:await read(source,source.cursor+count-1)};
  });
  const best = candidates.reduce((a,b)=>compareApps(a.row,b.row,filters.sort)<=0 ? a : b);
  best.source.cursor += best.count;
  if (skip) skip -= best.count;
  else rows.push(best.row);
 }
 return {rows,total};
}

export type AppFacets = {
 category: string[]; platform: string[]; pricing: string[];
 language: string[]; country: string[]; worldwide: boolean;
};

/** Only the public RPC can decide which apps are discoverable. Keep its text
 * search intact and evaluate the remaining constraints before slicing previews.
 * Never infer absence from a partial or changing result set. */
async function appDirectoryFacets(filters: AppFilters, first: {rows: CatalogApp[]; total: number}): Promise<AppFacets> {
 const picked = filters.category ? filters.category.split(',') : [];
 const scope = appFilters({q: filters.q, sort: filters.sort});
 const base = filters.page || picked.length || filters.platform || filters.pricing || filters.country || filters.language
  ? await browseApps(scope) : first;
 const {total} = base;
 // app_catalog_browse clamps the page index to 1000.
 if (!Number.isSafeInteger(total) || total < 0 || total > 1001 * APP_PAGE_SIZE) throw new Error('apps_unavailable');
 const seen = new Set<string>();
 const missing = new Set(first.rows.map(row => row.id));
 let matches = 0;
 const category = new Set<string>(), platform = new Set<string>(), pricing = new Set<string>();
 const language = new Set<string>(), country = new Set<string>();
 let worldwide = false;
 function collect(result: typeof base) {
  if (result.total !== total || result.rows.length !== Math.min(APP_PAGE_SIZE, total - seen.size)) throw new Error('apps_unavailable');
  for (const {id,content} of result.rows) {
   if (seen.has(id)) throw new Error('apps_unavailable');
   seen.add(id);
   const platforms = APP_PLATFORMS.filter(key => content.links?.[key]);
   const countries = content.countries ?? [], languages = content.languages ?? [];
   const match = {
    category: !picked.length || picked.includes(content.category),
    platform: !filters.platform || platforms.some(key => key === filters.platform),
    pricing: !filters.pricing || filters.pricing === content.pricing,
    country: !filters.country || content.worldwide || countries.includes(filters.country),
    language: !filters.language || languages.includes(filters.language),
   };
   const misses = Object.values(match).filter(value => !value).length;
   if (misses > 1) continue;
   if (!misses) {
    matches++;
    missing.delete(id);
   }
   if (!misses || !match.category) category.add(content.category);
   if (!misses || !match.pricing) pricing.add(content.pricing);
   if (!misses || !match.platform) for (const value of platforms) platform.add(value);
   if (!misses || !match.language) for (const value of languages) language.add(value);
   if (!misses || !match.country) {
    if (content.worldwide) worldwide = true;
    else for (const value of countries) country.add(value);
   }
  }
 }
 collect(base);
 const pages = Math.ceil(total / APP_PAGE_SIZE);
 for (let start = 1; start < pages; start += 4) {
  const next = Array.from({length: Math.min(4, pages - start)}, (_, index) => browseApps({...scope, page: start + index}));
  for (const result of await Promise.all(next)) collect(result);
 }
 if (matches !== first.total || missing.size) throw new Error('apps_unavailable');
 return {category: [...category], platform: [...platform], pricing: [...pricing], country: [...country], language: [...language], worldwide};
}

/** Filter first, then take a bounded preview of every non-empty category. */
export async function browseAppDirectory(filters: AppFilters, includeFacets = false) {
 const first = filters.category.includes(',') ? await combinedApps(filters,filters.category.split(',')) : await browseApps(filters);
 // Facet refresh failure must not discard successfully read public results.
 const facets = includeFacets ? await appDirectoryFacets(filters, first).catch(() => null) : null;
 if(filters.category || filters.q || filters.page>0)return {...first,sections:null,facets};
 const sections = first.total<=24
  ? directorySections(first.rows, row=>row.content.category, APP_CATEGORIES)
  : await readDirectorySections(APP_CATEGORIES, async(category,limit)=>(await browseApps({...filters,category,page:0,limit})).rows);
 return {...first,rows:sections.flatMap(section=>section.rows),sections,facets};
}
export function appManagePayload(raw:unknown):{action:string;payload:Record<string,unknown>;field?:string}|null {
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||JSON.stringify(raw).length>40000)return null;
 const b=raw as Record<string,unknown>;
 if(b.action==='profileOptions')return {action:'profileOptions',payload:{}};
 if(['mine','reviewList'].includes(String(b.action)))return {action:String(b.action),payload:{...appFilters(b,false),status:APP_STATES.includes(b.status as typeof APP_STATES[number])?b.status:''}};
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

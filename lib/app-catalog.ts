import {profileLinkUrl,validateProfileLinks, type ProfileLink} from './profile-links';
import { COUNTRY_CODES } from './places/countries';
import { protectedMediaKey } from './protected-media';

export const APP_CATEGORIES = ['writing','production','camera','lighting','sound','scouting','art','casting','post','team','stunts','transport'] as const;
export const APP_PLATFORMS = ['ios','android','web','macos','windows','linux'] as const;
export const APP_PRICING = ['free','freemium','paid','subscription'] as const;
export const APP_STATES = ['draft','pending','changes_requested','approved','rejected','hidden'] as const;
export type AppPlatform = typeof APP_PLATFORMS[number];
// A personal association always means the submitting account, never an arbitrary user ID.
export type AppProfileAssociation = {kind:'person'} | {kind:'company';companyId:string} | null;
export type AppContent = {
 name:string; publisher:string; summary:string; description:string; category:typeof APP_CATEGORIES[number];
 publisherCountry:string; worldwide:boolean; countries:string[]; languages:string[];
 pricing:typeof APP_PRICING[number]; priceNote:string; website:string;
 links:Partial<Record<AppPlatform,string>>; logo:string; screenshots:string[];
 profileAssociation?:AppProfileAssociation;
 profileLinks?:ProfileLink[];
};
export type CatalogApp = {id:string; content:AppContent; status:typeof APP_STATES[number]; revision:number; reason:string; created_at:string; updated_at:string; canDecide?:boolean};
export const emptyAppContent = ():AppContent => ({name:'',publisher:'',summary:'',description:'',category:'production',publisherCountry:'',worldwide:true,countries:[],languages:[],pricing:'free',priceNote:'',website:'',links:{},logo:'',screenshots:[],profileAssociation:{kind:'person'}});
export const appUuid = (v:unknown):v is string => typeof v==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const text = (v:unknown,max:number):v is string => typeof v==='string' && v.length<=max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
/** Links are destinations, never fetched by the server or treated as install receipts. */
export function appExternalUrl(v:unknown):string|null {
 if(!text(v,2000))return null;
 try { const u=new URL(v); const host=u.hostname.toLowerCase();
  if(u.protocol!=='https:' || u.username || u.password || u.port && u.port!=='443' || !host.includes('.') || /[\[\]:]/.test(host) || /^\d+(\.\d+){3}$/.test(host) || /(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(host))return null;
  return u.href;
 } catch {return null;}
}
export function appLinkIdentity(platform:AppPlatform,value:string):string|null {
 const safe=appExternalUrl(value);if(!safe)return null;const u=new URL(safe);
 if(platform==='android')return u.hostname==='play.google.com'&&u.pathname==='/store/apps/details'&&/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+$/.test(u.searchParams.get('id')??'')?`android:${u.searchParams.get('id')}`:null;
 if(platform==='ios')return u.hostname==='apps.apple.com'&&/\/id\d+\/?$/.test(u.pathname)?`ios:${u.pathname.match(/\/id(\d+)/)?.[1]}`:null;
 // Desktop and web products can live on the same provider's product URL.
 for(const key of [...u.searchParams.keys()])if(/^utm_/i.test(key)||['ref','fbclid','gclid','mc_cid','mc_eid'].includes(key.toLowerCase()))u.searchParams.delete(key);
 u.searchParams.sort();
 return `url:${u.origin}${u.pathname.replace(/\/$/,'')}${u.search}`;
}
export function validateAppContent(input:unknown,submit=false):{content?:AppContent;field?:string} {
 if(!input||typeof input!=='object'||Array.isArray(input))return {field:'name'};
 const x=input as Record<string,unknown>, out=emptyAppContent();
 // Older entries stay unlinked until their owner explicitly saves a choice.
 const association=x.profileAssociation;
 out.profileAssociation=null;
 if(association!==undefined&&association!==null){
  if(typeof association!=='object'||Array.isArray(association))return {field:'profileAssociation'};
  const a=association as Record<string,unknown>;
  if(a.kind==='person'&&Object.keys(a).length===1)out.profileAssociation={kind:'person'};
  else if(a.kind==='company'&&Object.keys(a).length===2&&appUuid(a.companyId))out.profileAssociation={kind:'company',companyId:a.companyId.toLowerCase()};
  else return {field:'profileAssociation'};
 }
 for(const [key,max] of [['name',100],['publisher',160],['summary',180],['description',6000],['priceNote',160],['website',2000],['logo',250]] as const){if(!text(x[key],max))return {field:key};out[key]=x[key].trim();}
 if(!APP_CATEGORIES.includes(x.category as AppContent['category']))return {field:'category'};
 if(!APP_PRICING.includes(x.pricing as AppContent['pricing']))return {field:'pricing'};
 out.category=x.category as AppContent['category'];out.pricing=x.pricing as AppContent['pricing'];
 if (x.profileLinks !== undefined) {
  const parsed=validateProfileLinks(x.profileLinks,!submit);
  if (!parsed.valid) return {field:"profileLinks"};
  out.profileLinks=parsed.links;out.website=parsed.links[0]?.url??"";
 }
 const countries=COUNTRY_CODES as readonly string[];
 if(typeof x.publisherCountry!=='string'||x.publisherCountry!==''&&!countries.includes(x.publisherCountry))return {field:'publisherCountry'};
 out.publisherCountry=x.publisherCountry;
 if(typeof x.worldwide!=='boolean')return {field:'countries'};out.worldwide=x.worldwide;
 if(!Array.isArray(x.countries)||x.countries.length>countries.length||x.countries.some(v=>typeof v!=='string'||!countries.includes(v)))return {field:'countries'};
 out.countries=[...new Set(x.countries)] as string[];
 if(!Array.isArray(x.languages)||x.languages.length>50||x.languages.some(v=>typeof v!=='string'||!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(v)))return {field:'languages'};
 out.languages=[...new Set(x.languages)] as string[];
 if(!x.links||typeof x.links!=='object'||Array.isArray(x.links)||Object.keys(x.links).some(k=>!(APP_PLATFORMS as readonly string[]).includes(k)))return {field:'links'};
 // Private drafts retain unfinished destinations as text; only submission makes
 // them eligible for review, clickable public output and duplicate identities.
 for(const platform of APP_PLATFORMS){
  const value=(x.links as Record<string,unknown>)[platform];if(value===undefined||value==='')continue;
  if(!text(value,2000))return {field:`links.${platform}`};
  const trimmed=value.trim();if(!trimmed)continue;
  if(submit&&!appLinkIdentity(platform,trimmed))return {field:`links.${platform}`};
  out.links[platform]=appLinkIdentity(platform,trimmed)?appExternalUrl(trimmed)!:trimmed;
 }
 if(submit&&out.website&&!(out.profileLinks ? profileLinkUrl(out.website) : appExternalUrl(out.website)))return {field:'website'};
 if(out.logo&&!protectedMediaKey(out.logo))return {field:'logo'};
 if(!Array.isArray(x.screenshots)||x.screenshots.length>6||x.screenshots.some(v=>typeof v!=='string'||!protectedMediaKey(v)))return {field:'screenshots'};
 out.screenshots=[...new Set(x.screenshots)] as string[];
 if(submit){for(const key of ['name','publisher','summary','description','publisherCountry'] as const)if(!out[key])return {field:key};if(!Object.keys(out.links).length)return {field:'links'};if(!out.worldwide&&!out.countries.length)return {field:'countries'};if(!out.languages.length)return {field:'languages'};}
 return {content:out};
}
export function appMedia(content:AppContent){return [...new Set([content.logo,...content.screenshots].filter(Boolean))];}
export function appIdentities(content:AppContent){return [...new Set(APP_PLATFORMS.flatMap(p=>{const identity=content.links[p]?appLinkIdentity(p,content.links[p]!):null;return identity?[identity]:[];}))];}
export const APP_PUBLIC_COLUMNS='id,content,status,revision,created_at,updated_at';

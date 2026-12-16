import 'server-only';
import {db} from '@/lib/db';
import {fetchWebsite} from './fetch';
import {discoveryLinks,extractWebsite,sameWebsite,type WebsiteEvent,type WebsiteSnapshot} from './source';
export type WebsiteSource = {organization_id:string;source_url:string;approved_website:string;enabled:boolean;revision:number;events:WebsiteEvent[];content_hash:string;webhook_hash:string|null;checked_at:string|null;succeeded_at:string|null;error_code:string|null;lease_id:string|null;lease_until:string|null};
const fields='organization_id,source_url,approved_website,enabled,revision,events,content_hash,webhook_hash,checked_at,succeeded_at,error_code,lease_id,lease_until';
export async function readWebsiteSource(id:string):Promise<WebsiteSource|null> {
 const {data,error}=await db.from('organization_website_sources').select(fields).eq('organization_id',id).maybeSingle();
 if(error)throw new Error('load');return data as WebsiteSource|null;
}
export function sourceView(s:(Omit<WebsiteSource, 'organization_id'> & {interval_days?:number})|null) {
 return s?{sourceUrl:s.source_url,enabled:s.enabled,revision:s.revision,events:s.events,checkedAt:s.checked_at,succeededAt:s.succeeded_at,error:s.error_code,hasWebhook:!!s.webhook_hash,...(s.interval_days?{intervalDays:s.interval_days}:{})}:null;
}
export async function previewWebsite(url:string,website:string,discover=false,providedSignal?:AbortSignal):Promise<WebsiteSnapshot> {
 const signal=providedSignal??AbortSignal.timeout(30_000);const page=await fetchWebsite(url,website,signal);
 try{return extractWebsite(page.text,page.url);}catch(error){
  if(!discover)throw error;
  for(const candidate of discoveryLinks(page.text,page.url)){
   if(signal.aborted)break;
   try{const next=await fetchWebsite(candidate,website,signal);return extractWebsite(next.text,next.url);}catch{/* A bounded candidate list; no external model or unlimited crawl. */}
  }
  throw error;
 }
}
export async function syncWebsite(id:string|null=null,signal?:AbortSignal):Promise<{processed:boolean;ok:boolean}> {
 const {data,error}=await db.rpc('organization_website_claim',{p_org:id});
 if(error)throw new Error('load');const source=(data as WebsiteSource[]|null)?.[0];if(!source)return{processed:false,ok:true};
 let snapshot:WebsiteSnapshot|null=null,errorCode:string|null=null;
 try{snapshot=await previewWebsite(source.source_url,source.approved_website,false,signal);}catch(error){errorCode=error instanceof Error&&/unsupported|ambiguous|invalid/.test(error.message)?'source_unsupported':'source_unavailable';}
 const result=await db.rpc('organization_website_finish',{p_org:source.organization_id,p_revision:source.revision,p_lease:source.lease_id,p_events:snapshot?.events??null,p_hash:snapshot?.hash??null,p_error:errorCode});
 if(result.error)throw new Error('save');return{processed:true,ok:!errorCode&&result.data===true};
}
export async function publicWebsiteEvents(organizationId:string):Promise<{events:WebsiteEvent[];sourceUrl:string;updatedAt:string}|null> {
 // Recheck the parent and connected website every request; withdrawal never serves stale approval.
 const {data:org,error}=await db.from('organizations').select('id,website_url,moderation_status').eq('id',organizationId).eq('moderation_status','approved').maybeSingle();
 if(error)throw new Error('load');if(!org)return null;
 const source=await readWebsiteSource(organizationId);
 if(!source?.enabled||source.approved_website!==org.website_url||!sameWebsite(source.source_url,org.website_url)||!source.succeeded_at)return null;
 return{events:source.events.filter(e=>!e.expires||Date.parse(e.expires)>=Date.now()),sourceUrl:source.source_url,updatedAt:source.succeeded_at};
}

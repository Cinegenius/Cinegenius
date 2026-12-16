import 'server-only';
import {db} from '@/lib/db';
import {previewWebsite, type WebsiteSource} from './server';
import {sameWebsite, type WebsiteEvent} from './source';

export type CompanyWebsiteSource = Omit<WebsiteSource, 'organization_id'> & {company_id:string;interval_days:number};
export async function readCompanyWebsiteSource(id:string):Promise<CompanyWebsiteSource|null> {
 const {data,error}=await db.from('company_website_sources').select('company_id,source_url,approved_website,enabled,revision,events,content_hash,webhook_hash,checked_at,succeeded_at,error_code,lease_id,lease_until,interval_days').eq('company_id',id).maybeSingle();
 if(error)throw new Error('load');return data as CompanyWebsiteSource|null;
}
export async function syncCompanyWebsite(id:string|null=null,signal?:AbortSignal):Promise<{processed:boolean;ok:boolean}> {
 const {data,error}=await db.rpc('company_website_claim',{p_company:id});
 if(error)throw new Error('load');const source=(data as CompanyWebsiteSource[]|null)?.[0];if(!source)return{processed:false,ok:true};
 let events:WebsiteEvent[]|null=null,hash:string|null=null,errorCode:string|null=null;
 try{const snapshot=await previewWebsite(source.source_url,source.approved_website,false,signal);events=snapshot.events;hash=snapshot.hash;}catch(error){errorCode=error instanceof Error&&/unsupported|ambiguous|invalid/.test(error.message)?'source_unsupported':'source_unavailable';}
 const result=await db.rpc('company_website_finish',{p_company:source.company_id,p_revision:source.revision,p_lease:source.lease_id,p_events:events,p_hash:hash,p_error:errorCode});
 if(result.error)throw new Error('save');return{processed:true,ok:!errorCode&&result.data===true};
}
export async function publicCompanyWebsiteEvents(id:string):Promise<{events:WebsiteEvent[];sourceUrl:string;updatedAt:string}|null> {
 const {data:company,error}=await db.from('companies').select('id,website,published').eq('id',id).eq('published',true).maybeSingle();
 if(error)throw new Error('load');if(!company||company.published!==true)return null;
 const source=await readCompanyWebsiteSource(id);
 if(!source?.enabled||source.approved_website!==company.website||!sameWebsite(source.source_url,company.website)||!source.succeeded_at)return null;
 return{events:source.events.filter(e=>!e.expires||Date.parse(e.expires)>=Date.now()),sourceUrl:source.source_url,updatedAt:source.succeeded_at};
}

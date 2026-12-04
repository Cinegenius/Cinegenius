import 'server-only';
import {getTranslations} from 'next-intl/server';
import {adminSupportParticipants} from './admin-support-participants';
import {actorArgs,countryRpc,type CountryActor} from './country-admin-server';
import {ReviewError} from './admin-review-server';
import type {CountryAdminCommand,CountryAdminRow} from './country-admin';

type Identity={user_id:string;display_name:string|null;slug:null;avatar_url:null};
type SupportRow=CountryAdminRow & {support:NonNullable<CountryAdminRow['support']>&{userId:string;memberName:string|null}};
type Result={rows:SupportRow[];total:number;page:number;pageSize:number};

/** Resolve only already-authorized recipients, in bounded batches. Never cache country access. */
export async function countrySupportList(actor:CountryActor,b:CountryAdminCommand){
 let names:Awaited<ReturnType<typeof adminSupportParticipants>>|undefined;
 let matches:string[]=[];
 if(b.search){
  const identities:Identity[]=await countryRpc('country_admin_support_members',{...actorArgs(actor),p_country:b.country});
  names=await adminSupportParticipants(identities.map(p=>p.user_id),identities);
  const query=b.search.toLocaleLowerCase();
  matches=[...names.values()].filter(p=>p.display_name?.toLocaleLowerCase().includes(query)).map(p=>p.user_id);
 }
 const args={...actorArgs(actor),p_country:b.country,p_page:b.page,p_search:b.search,p_filter:b.filter,p_matches:matches};
 const result:Result=await countryRpc('country_admin_support_list',args);
 const identities=result.rows.map(row=>({user_id:row.support.userId,display_name:row.support.memberName,slug:null,avatar_url:null}));
 const unresolved=identities.filter(p=>!names?.has(p.user_id));
 const pageNames=await adminSupportParticipants(unresolved.map(p=>p.user_id),unresolved);
 names??=new Map();for(const [id,name]of pageNames)names.set(id,name);
 // A slow identity lookup must not retain revoked rights or changed conversations.
 const current:Result=await countryRpc('country_admin_support_list',args);
 if(JSON.stringify(current)!==JSON.stringify(result))throw new ReviewError('stale',409);
 const t=await getTranslations('CountryAdmin');
 return {...result,rows:result.rows.map(row=>{
  const {userId,subject,preview,createdAt,fromSupport,hasAttachments}=row.support;
  const support={subject,preview,createdAt,fromSupport,hasAttachments};
  return {...row,title:names.get(userId)?.display_name?.trim()||t('unnamedMember'),support};
 })};
}

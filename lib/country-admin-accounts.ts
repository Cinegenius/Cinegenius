import 'server-only';
import {clerkClient} from '@clerk/nextjs/server';
import {db} from '@/lib/db';
import {accountDirectoryRow,hasUnfinishedProfile} from './admin-account-directory';
import {placeFieldsForId} from './places/catalog';
import {ReviewError} from './admin-review-server';
import {actorArgs,countryRpc,type CountryActor} from './country-admin-server';
import type {CountryAdminAccount,CountryAdminCommand} from './country-admin';

/** No default country, IP location or name is evidence of an account's jurisdiction. */
export function accountCountry(metadata:Record<string,unknown>,profileCountry:string|null,companyCountries:(string|null)[]){
 if(profileCountry)return profileCountry;
 const onboarding=metadata.cinegeniusOnboarding as Record<string,unknown>|undefined;
 const quick=onboarding?.quickStart as Record<string,unknown>|undefined;
 const countries=new Set(companyCountries.filter((v):v is string=>Boolean(v)));
 const ids:unknown[]=[];
 const intents=Array.isArray(quick?.intents)?quick.intents:[];
 if(intents.some(v=>v==='crew'||v==='talent'))ids.push(quick?.personPlaceCityId);
 const sections=quick?.sections&&typeof quick.sections==='object'?quick.sections as Record<string,Record<string,unknown>>:{};
 for(const intent of intents)if(typeof intent==='string')ids.push(sections[intent]?.selected_place_city_id);
 for(const id of ids){if(typeof id!=='string')continue;const place=placeFieldsForId(id,'');if(place?.place_country_code)countries.add(place.place_country_code);}
 return countries.size===1?[...countries][0]:null;
}
export async function currentAccountCountry(id:string){
 const user=await (await clerkClient()).users.getUser(id);
 const profile=await db.from('profiles').select('place_country_code').eq('user_id',id).maybeSingle();
 if(profile.error)throw new ReviewError('loadError',503);
 const countries:(string|null)[]=[];
 for(let page=0;page<10;page++){
  const companies=await db.from('companies').select('id,place_country_code').eq('owner_user_id',id).order('id').range(page*1000,page*1000+999);
  if(companies.error)throw new ReviewError('loadError',503);countries.push(...companies.data.map(c=>c.place_country_code));
  if(companies.data.length<1000)return accountCountry(user.privateMetadata,profile.data?.place_country_code??null,countries);
 }
 throw new ReviewError('loadError',503);
}
export async function countryAccounts(actor:CountryActor,b:CountryAdminCommand,signal:AbortSignal){
 const check=async()=>{if(!await countryRpc('service_review_access',{...actorArgs(actor),p_country:b.country,p_kind:'people',p_decide:false}))throw new ReviewError('forbidden',403);};
 await check();
 const clerk=await clerkClient();let expected:number|undefined;const seen=new Set<string>(),matching:CountryAdminAccount[]=[];
 for(let page=0;page<100;page++){
  if(signal.aborted)throw new ReviewError('loadError',503);
  const batch=await clerk.users.getUserList({limit:100,offset:page*100,orderBy:'-created_at'});
  if(expected!==undefined&&expected!==batch.totalCount||batch.totalCount>10000)throw new ReviewError('stale',409);
  expected=batch.totalCount;
  if(batch.data.length!==Math.min(100,expected-page*100))throw new ReviewError('stale',409);
  const ids=batch.data.map(u=>u.id);
  if(!ids.length)break;
  const [profiles,settings]=await Promise.all([
   db.from('profiles').select('user_id,display_name,slug,avatar_url,location,positions,role,profile_type,profile_types,verified,place_country_code').in('user_id',ids).abortSignal(signal),
   db.from('user_settings').select('user_id,profile_visibility').in('user_id',ids).abortSignal(signal),
  ]);
  if(profiles.error||settings.error)throw new ReviewError('loadError',503);
  const companies:{owner_user_id:string;place_country_code:string|null}[]=[];
  for(let n=0;n<10;n++){
   const part=await db.from('companies').select('id,owner_user_id,place_country_code').in('owner_user_id',ids).order('id').range(n*1000,n*1000+999).abortSignal(signal);
   if(part.error)throw new ReviewError('loadError',503);companies.push(...part.data??[]);if((part.data?.length??0)<1000)break;if(n===9)throw new ReviewError('loadError',503);
  }
  const byId=new Map((profiles.data??[]).map(p=>[p.user_id,p])),visibility=new Map((settings.data??[]).map(s=>[s.user_id,s.profile_visibility]));
  for(const user of batch.data){
   if(seen.has(user.id))throw new ReviewError('stale',409);seen.add(user.id);
   const profile=byId.get(user.id)??null,owned=companies.filter(c=>c.owner_user_id===user.id);
   const country=accountCountry(user.privateMetadata,profile?.place_country_code??null,owned.map(c=>c.place_country_code));
   if(b.country?country!==b.country:!actor.admin)continue;
   const row=accountDirectoryRow(user,profile,visibility.get(user.id)??null,owned.length>0);
   if(!hasUnfinishedProfile(row)||b.search&&!`${row.name??''} ${row.email??''}`.toLocaleLowerCase().includes(b.search.toLocaleLowerCase()))continue;
   matching.push({userId:row.userId,name:row.name,email:row.email,country,needsSetup:row.needsSetup,profileStatus:row.profileStatus,areas:row.areas,createdAt:row.createdAt});
  }
  if(seen.size===expected)break;
 }
 if(seen.size!==expected)throw new ReviewError('loadError',503);
 // Revoked rights cannot survive a slow identity-provider response.
 await check();
 return {rows:matching.slice(b.page*30,b.page*30+30),total:matching.length,page:b.page,pageSize:30};
}

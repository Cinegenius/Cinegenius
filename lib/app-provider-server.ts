import 'server-only';
import {db} from '@/lib/db';
import {profileAccessFor} from '@/lib/profile-privacy-server';
import {appUuid,type CatalogApp} from '@/lib/app-catalog';

/** Only the visible, explicitly associated destination leaves the server.
 * Never cache this decision: membership, publication and privacy can change. */
export async function appProviderHref(app:Pick<CatalogApp,'id'|'revision'>,viewerId:string|null):Promise<string|null> {
 if(!appUuid(app.id)||!Number.isSafeInteger(app.revision)||app.revision<0)return null;
 const signal=AbortSignal.timeout(8000);
 try {
  const {data:entry,error}=await db.from('app_catalog_entries').select('owner_user_id,content')
   .eq('id',app.id).eq('revision',app.revision).eq('status','approved').abortSignal(signal).maybeSingle();
  if(error||!entry||typeof entry.owner_user_id!=='string')return null;
  const association=entry.content?.profileAssociation;
  if(!association||typeof association!=='object'||Array.isArray(association))return null;
  const person=association.kind==='person'&&Object.keys(association).length===1;
  const company=association.kind==='company'&&Object.keys(association).length===2&&appUuid(association.companyId);
  if(!person&&!company)return null;
  const blocked=await db.rpc('workspace_team_file_actor_blocked',{actor:entry.owner_user_id}).abortSignal(signal);
  if(blocked.error||blocked.data!==false)return null;
  if(person){
   const [access,profile]=await Promise.all([
    profileAccessFor([entry.owner_user_id],viewerId,{signal,throwOnError:true}),
    db.from('profiles').select('slug').eq('user_id',entry.owner_user_id).abortSignal(signal).maybeSingle(),
   ]);
   if(!access.get(entry.owner_user_id)?.profile||profile.error||!profile.data)return null;
   const slug=profile.data.slug||entry.owner_user_id;
   return /^[a-zA-Z0-9_-]{1,128}$/.test(slug)?`/profile/${encodeURIComponent(slug)}`:null;
  }
  const [access,profile]=await Promise.all([
   db.rpc('app_catalog_company_access',{p_actor:entry.owner_user_id,p_company:association.companyId}).abortSignal(signal),
   db.from('companies').select('slug').eq('id',association.companyId).eq('published',true).abortSignal(signal).maybeSingle(),
  ]);
  if(access.error||access.data!==true||profile.error||!profile.data)return null;
  return `/companies/${encodeURIComponent(profile.data.slug||association.companyId)}`;
 }catch{return null;}
}

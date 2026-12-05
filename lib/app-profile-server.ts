import 'server-only';
import {db} from '@/lib/db';
import {profileAccessFor} from '@/lib/profile-privacy-server';
import type {CatalogApp} from '@/lib/app-catalog';

export type AppProfileTarget={userId:string;viewerId:string|null}|{companyId:string};
/** Never cached: profile privacy and company rights may change between requests. */
export async function profileApps(target:AppProfileTarget):Promise<{rows:CatalogApp[];total:number}>{
 if('userId' in target){
  const access=await profileAccessFor([target.userId],target.viewerId,{throwOnError:true});
  if(!access.get(target.userId)?.profile)return {rows:[],total:0};
 }
 const {data,error}=await db.rpc('app_catalog_profile',{
  p_user:'userId' in target?target.userId:null,
  p_company:'companyId' in target?target.companyId:null,
 });
 if(error)throw new Error('profile_apps_unavailable');
 return data as {rows:CatalogApp[];total:number};
}

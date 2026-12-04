import 'server-only';
import {db} from '@/lib/db';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {ReviewError} from '@/lib/admin-review-server';
import {serviceReadRetry} from '@/lib/service-read-retry';
export type OfferActor={userId:string;admin:boolean};
export function offerActor(userId:string):OfferActor{return {userId,admin:isConfiguredAdmin(userId,process.env.ADMIN_USER_IDS)};}
export async function serviceOfferRpc<T>(actor:OfferActor,action:string,payload:Record<string,unknown>):Promise<T>{
 const {data,error}=await serviceReadRetry(['list','get'].includes(action),()=>db.rpc('service_offer_command',{p_actor:actor.userId,p_admin:actor.admin,p_action:action,p:payload}));
 if(error)throw new ReviewError(error.code==='42501'?'forbidden':error.code==='PT409'||error.code==='23505'?'stale':['22023','23514','23502','22P02'].includes(error.code)?'sourceMismatch':'loadError',error.code==='42501'?403:error.code==='PT409'||error.code==='23505'?409:['22023','23514','23502','22P02'].includes(error.code)?400:503);
 return data as T;
}

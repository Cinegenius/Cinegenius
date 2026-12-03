import 'server-only';
import {db} from '@/lib/db';

/** Only the authenticated self-deletion route or a verified identity webhook
 * supplies this ID. No country-admin command exposes account erasure. */
export async function eraseCountryAdminAccount(userId:string):Promise<void>{
 if(typeof userId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(userId))throw new Error('country_admin_erasure_unavailable');
 const result=await db.rpc('country_admin_erase_account',{p_actor:userId});
 if(result.error)throw new Error('country_admin_erasure_unavailable');
}

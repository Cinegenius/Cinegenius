import 'server-only';
import {db} from '@/lib/db';
/** GET metadata preserves the provider's structured absence proof; HEAD/false
 * and generic 400/404 errors do not prove that bytes have disappeared. */
export function teamStorageAbsence(result:unknown):boolean {
 if(!result||typeof result!=='object'||!('data' in result)||result.data!==null||!('error' in result))return false;
 const error=result.error;
 return !!error&&typeof error==='object'&&'name' in error&&error.name==='StorageApiError'
  &&'status' in error&&(error.status===400||error.status===404)
  &&'statusCode' in error&&error.statusCode==='404'
  &&'message' in error&&error.message==='Object not found';
}
export async function removeTeamStorageObject(bucket:string,path:string) {
 // A lost delete ACK is resolved only by the independent exact-path metadata GET.
 try{await db.storage.from(bucket).remove([path]);}catch{}
 if(!teamStorageAbsence(await db.storage.from(bucket).info(path)))throw Error('purge_provider_not_absent');
}

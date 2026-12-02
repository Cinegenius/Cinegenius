import "server-only";
import { db } from "@/lib/db";
/** Required schema is deployed before this lifecycle hook; uncertainty stops identity deletion. */
export async function eraseShotsForAccount(userId:string){
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(userId))throw new Error("shots_account_invalid");
 const result=await db.rpc("shots_v1",{p_action:"erase_owner",p_actor:userId,p:{}}).abortSignal(AbortSignal.timeout(12_000));
 if(result.error||result.data?.status!=="ok")throw new Error("shots_account_unavailable");
}

import {authorizedListingFreshnessCron} from '@/lib/listing-freshness-cron-auth';
import {APP_PRIVATE_HEADERS} from '@/lib/app-catalog-server';
import {db} from '@/lib/db';
import {PROTECTED_MEDIA_BUCKET} from '@/lib/protected-media';
import {removeTeamStorageObject} from '@/lib/work-team-storage-absence';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(request:Request){
 if(!authorizedListingFreshnessCron(request.headers.get('authorization'),process.env.CRON_SECRET))return Response.json({code:'unauthorized'},{status:401,headers:APP_PRIVATE_HEADERS});
 if(process.env.VERCEL_ENV!=='production')return Response.json({status:'disabled'},{headers:APP_PRIVATE_HEADERS});
 try{
  const {data,error}=await db.rpc('app_catalog_orphan_media');if(error)throw error;
  let removed=0,failed=0;
  for(const asset of data as Array<{storage_path:string}>){
   try{
    await removeTeamStorageObject(PROTECTED_MEDIA_BUCKET,asset.storage_path);
    const result=await db.rpc('app_catalog_orphan_media',{p_path:asset.storage_path,p_finish:true});if(result.error||!result.data?.removed)throw Error('cleanup_pending');removed++;
   }catch{failed++;}
  }
  return Response.json({removed,failed},{status:failed?503:200,headers:APP_PRIVATE_HEADERS});
 }catch{return Response.json({code:'unavailable'},{status:503,headers:APP_PRIVATE_HEADERS});}
}
export function HEAD(){return new Response(null,{status:405,headers:{...APP_PRIVATE_HEADERS,Allow:'GET'}});}

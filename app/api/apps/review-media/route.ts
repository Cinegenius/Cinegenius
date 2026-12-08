import {NextResponse} from 'next/server';
import {requireStaff} from '@/lib/auth';
import {db} from '@/lib/db';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {appUuid} from '@/lib/app-catalog';
import {APP_PRIVATE_HEADERS} from '@/lib/app-catalog-server';
import {PROTECTED_MEDIA_BUCKET,protectedMediaKey} from '@/lib/protected-media';
export async function GET(request:Request){
 const actor=await requireStaff();if(actor instanceof NextResponse)return actor;
 const deny=()=>new NextResponse(null,{status:404,headers:APP_PRIVATE_HEADERS});
 try{
  const p=new URL(request.url).searchParams,id=p.get('id'),ref=p.get('ref');if(!appUuid(id)||!ref||!protectedMediaKey(ref))return deny();
  const {data,error}=await db.rpc('app_catalog_review_media',{p_actor:actor.userId,p_admin:isConfiguredAdmin(actor.userId,process.env.ADMIN_USER_IDS),p_id:id,p_ref:ref});
  if(error)throw error;const asset=data?.[0];if(!asset)return deny();
  const file=await db.storage.from(PROTECTED_MEDIA_BUCKET).download(asset.storage_path);if(file.error||!file.data)return deny();
  return new NextResponse(await file.data.arrayBuffer(),{headers:{...APP_PRIVATE_HEADERS,'Content-Type':asset.mime_type,'X-Content-Type-Options':'nosniff'}});
 }catch{return new NextResponse(null,{status:503,headers:APP_PRIVATE_HEADERS});}
}

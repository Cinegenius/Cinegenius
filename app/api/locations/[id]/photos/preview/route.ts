import {NextRequest,NextResponse} from 'next/server';
import {getCurrentUser} from '@/lib/auth';
import {db} from '@/lib/db';
import {PROTECTED_MEDIA_BUCKET} from '@/lib/protected-media';
import {cachedCommunityPreview} from '@/lib/community-preview-server';
import {blurLocationPreview} from '@/lib/location-photo-preview-server';
export const runtime='nodejs';export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'};
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params,raw=req.nextUrl.searchParams.get('photo');
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||!raw||!/^\d{1,2}$/.test(raw)||Number(raw)<1||Number(raw)>31)return new NextResponse(null,{status:404,headers});
 try{
  const actor=(await getCurrentUser())?.userId??null;
  const {data,error}=await db.rpc('location_photo_preview',{p_id:id,p_photo:Number(raw),p_actor:actor});
  if(error)throw Error('permission');const asset=Array.isArray(data)?data[0]:null;
  if(!asset)return new NextResponse(null,{status:404,headers});
  const bytes=await cachedCommunityPreview(`location-blur-v1:${asset.storage_path}`,async()=>{
   const result=await db.storage.from(PROTECTED_MEDIA_BUCKET).download(asset.storage_path);
   if(result.error||!result.data)throw Error('source');
   return blurLocationPreview(new Uint8Array(await result.data.arrayBuffer()));
  });
  return new NextResponse(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'image/webp'}});
 }catch{return new NextResponse(null,{status:503,headers});}
}

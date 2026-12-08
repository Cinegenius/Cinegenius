import {NextResponse} from 'next/server';
import {requireStaff} from '@/lib/auth';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {db} from '@/lib/db';
import {serviceUuid} from '@/lib/managed-services';
import {PROTECTED_MEDIA_BUCKET} from '@/lib/protected-media';
const headers={'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'};
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const actor=await requireStaff();if(actor instanceof NextResponse){for(const [key,value]of Object.entries(headers))actor.headers.set(key,value);return actor;}
 const {id}=await params;if(!serviceUuid(id))return new NextResponse(null,{status:404,headers});
 try{
  const {data:file,error}=await db.rpc('country_admin_attachment',{p_actor:actor.userId,p_admin:isConfiguredAdmin(actor.userId,process.env.ADMIN_USER_IDS),p_id:id});
  if(error||!file)return new NextResponse(null,{status:error?.code==='42501'?403:503,headers});
  const image=file.mime_type.startsWith('image/'),stored=await db.storage.from(image?PROTECTED_MEDIA_BUCKET:'message-documents').download(file.storage_path);
  if(stored.error||!stored.data||stored.data.size>25*1024*1024)return new NextResponse(null,{status:503,headers});
  const fresh=await db.rpc('country_admin_attachment',{p_actor:actor.userId,p_admin:isConfiguredAdmin(actor.userId,process.env.ADMIN_USER_IDS),p_id:id});
  if(fresh.error||JSON.stringify(fresh.data)!==JSON.stringify(file))return new NextResponse(null,{status:403,headers});
  return new NextResponse(new Uint8Array(await stored.data.arrayBuffer()),{headers:{...headers,'Content-Type':file.mime_type,'Content-Disposition':`${image?'inline':'attachment'}; filename="document"; filename*=UTF-8''${encodeURIComponent(file.filename).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))}`}});
 }catch{return new NextResponse(null,{status:503,headers});}
}

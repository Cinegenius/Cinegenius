import {after,NextRequest,NextResponse} from 'next/server';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readWebsiteSource,syncWebsite} from '@/lib/website-sync/server';
import {rateLimit} from '@/lib/rateLimit';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:NextRequest){
 const id=request.nextUrl.searchParams.get('organizationId');const token=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!id||!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)||!token)return json({error:'unauthorized'},401);
 try{
  const source=await readWebsiteSource(id);const digest=createHash('sha256').update(token).digest('hex');
  if(!source?.enabled||!source.webhook_hash||!timingSafeEqual(Buffer.from(digest),Buffer.from(source.webhook_hash)))return json({error:'unauthorized'},401);
  if(!(await rateLimit(`website-notify:${id}`,20,3600)).allowed)return json({error:'rate'},429);
  after(async()=>{try{await syncWebsite(id);}catch{console.error('[school-website-sync] notification update unavailable');}});return json({accepted:true},202);
 }catch{return json({error:'unavailable'},503);}
}

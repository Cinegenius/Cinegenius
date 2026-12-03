import { NextRequest, NextResponse } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/lib/db';
import { serviceUuid } from '@/lib/managed-services';
import { rateLimit } from '@/lib/rateLimit';
const headers={'Cache-Control':'private, no-store, max-age=0'};
export async function POST(request:NextRequest) {
 const account=await requireAuth();if(account instanceof NextResponse){account.headers.set('Cache-Control',headers['Cache-Control']);return account;}
 const t=await getTranslations('ManagedServices');
 const fail=(key:string,status:number)=>NextResponse.json({error:t(key)},{status,headers});
 if(request.headers.get('origin')&&request.headers.get('origin')!==request.nextUrl.origin)return fail('denied',403);
 const b=await request.json().catch(()=>null);
 if(b?.accountId!==account.userId)return fail('accountChanged',409);
 if(!serviceUuid(b?.listing_id)||!serviceUuid(b?.scope_id)||!serviceUuid(b?.idempotencyKey)||typeof b?.content!=='string'||!b.content.trim()||b.content.length>5000)return fail('invalid',400);
 if(!(await rateLimit(`service-inquire:${account.userId}`,10,60)).allowed)return fail('rateLimit',429);
 try {
 const {data,error}=await db.rpc('service_inquire',{p_actor:account.userId,p_listing:b.listing_id,p_scope:b.scope_id,p_content:b.content.trim(),p_key:b.idempotencyKey});
 if(error)return fail(error.code==='PT409'?'stale':error.code==='42501'?'denied':'unavailable',error.code==='PT409'?409:error.code==='42501'?403:503);
 if(!serviceUuid(data?.conversationId)||!serviceUuid(data?.messageId))return fail('unavailable',503);
 return NextResponse.json({conversationId:data.conversationId,message:{id:data.messageId},replayed:!data.created},{headers});
 } catch { return fail('unavailable',503); }
}

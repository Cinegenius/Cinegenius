import {NextRequest,NextResponse} from 'next/server';
import {getCurrentUser,requireAuth} from '@/lib/auth';
import {getTranslations} from 'next-intl/server';
import {db} from '@/lib/db';
import {localizedNotification} from '@/lib/i18n/notification-copy';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
type Context={params:Promise<{id:string}>};
async function readState(req:NextRequest,{params}:Context){
 const {id}=await params,t=await getTranslations('LocationPhotos'),actor=(await getCurrentUser())?.userId??null;
 if(!uuid.test(id))return reply({error:t('unavailable')},404);
 if(req.headers.has('X-Location-Account')&&req.headers.get('X-Location-Account')!==(actor??''))return reply({error:t('unavailable')},403);
 const result=await db.rpc('location_photo_state',{p_id:id,p_actor:actor});
 if(result.error)return reply({error:t('unavailable')},503);
 return result.data?reply({accountId:actor,state:result.data}):reply({error:t('unavailable')},404);
}
async function changeState(req:NextRequest,{params}:Context){
 const t=await getTranslations('LocationPhotos'),auth=await requireAuth();if(auth instanceof NextResponse){for(const[k,v]of Object.entries(headers))auth.headers.set(k,v);return auth;}
 if(req.headers.get('X-Location-Account')!==auth.userId)return reply({error:t('unavailable')},403);
 const {id}=await params,body=await req.json().catch(()=>null);
 if(!uuid.test(id)||!body||!['request','approve','reject','revoke'].includes(body.action))return reply({error:t('invalid')},400);
 const action=body.action as 'request'|'approve'|'reject'|'revoke';
 if(action==='request'?typeof body.context!=='string'||body.context.trim().length<10||body.context.length>1500||!uuid.test(body.key??''):!uuid.test(body.id??'')||!Number.isSafeInteger(body.revision)||body.revision<1)return reply({error:t('invalid')},400);
 const notice=localizedNotification({title:{key:({request:'locationPhotosRequest',approve:'locationPhotosApproved',reject:'locationPhotosRejected',revoke:'locationPhotosRevoked'})[action]}});
 const p=action==='request'?{context:body.context.trim(),key:body.key,notice}:{id:body.id,revision:body.revision,notice};
 const result=await db.rpc('location_photo_action',{p_id:id,p_actor:auth.userId,p_action:action,p});
 if(result.error){const code=result.error.code??'',key=['invalid','profileRequired','conflict','tryLater'].includes(result.error.message)?result.error.message:'unavailable';return reply({error:t(key)},code==='PT409'?409:code==='PT400'?400:code==='PT404'?404:code==='PT429'?429:503);}
 return reply({accountId:auth.userId,state:result.data});
}

export async function GET(req:NextRequest,context:Context){try{return await readState(req,context);}catch{return reply({error:(await getTranslations('LocationPhotos'))('unavailable')},503);}}
export async function POST(req:NextRequest,context:Context){try{return await changeState(req,context);}catch{return reply({error:(await getTranslations('LocationPhotos'))('unavailable')},503);}}

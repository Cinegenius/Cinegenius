import {NextResponse} from 'next/server';
import {getTranslations} from 'next-intl/server';
import {requireAuth, requireStaff, isAdminSession} from '@/lib/auth';
import {db} from '@/lib/db';
import {rateLimit} from '@/lib/rateLimit';
import {trustedMutationOrigin} from '@/lib/request-origin';
import {APP_PRIVATE_HEADERS,appManagePayload} from '@/lib/app-catalog-server';
export async function POST(request:Request){
 const t=await getTranslations('Apps');
 const fail=(code:string,status:number,field?:string)=>NextResponse.json({error:t(`errors.${code}`),code,field},{status,headers:APP_PRIVATE_HEADERS});
 if(!trustedMutationOrigin({requestUrl:request.url,origin:request.headers.get('origin'),referer:request.headers.get('referer'),development:process.env.NODE_ENV==='development',deploymentHost:process.env.VERCEL_URL}))return fail('forbidden',403);
 const actor=await requireAuth();if(actor instanceof NextResponse)return actor;
 if(Number(request.headers.get('content-length'))>40000)return fail('invalid',400);
 try{
  const text=await request.text();if(text.length>40000)return fail('invalid',400);
  const raw=JSON.parse(text);if(raw?.accountId!==actor.userId)return fail('session',409);
  const command=appManagePayload(raw);if(!command||command.action==='invalid')return fail('invalid',400,command?.field);
  if (['reviewList','review'].includes(command.action)) {const staff=await requireStaff();if(staff instanceof NextResponse)return staff;}
  if(!(await rateLimit(`apps:${actor.userId}`,80,60)).allowed)return fail('rate',429);
  const {data,error}=await db.rpc('app_catalog_command',{p_actor:actor.userId,p_admin:await isAdminSession(),p_action:command.action,p:command.payload});
  if(error){const code=error.code==='PT422'?'profileAssociation':error.code==='PT409'?'conflict':error.code==='23505'?'duplicate':error.code==='42501'?'forbidden':error.code==='P0002'?'missing':error.code==='22023'?'invalid':'unavailable';return fail(code,code==='profileAssociation'?422:code==='forbidden'?403:code==='missing'?404:['conflict','duplicate'].includes(code)?409:code==='invalid'?400:503,code==='profileAssociation'?'profileAssociation':undefined);}
  return NextResponse.json(data,{headers:APP_PRIVATE_HEADERS});
 }catch{return fail('unavailable',503);}
}

import {NextRequest,NextResponse} from 'next/server';
import {requireStaff} from '@/lib/auth';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {db} from '@/lib/db';
import {clerkClient} from '@clerk/nextjs/server';
import {getTranslations} from 'next-intl/server';
import {COUNTRY_ADMIN_AREAS,COUNTRY_ADMIN_RIGHTS} from '@/lib/country-admin';
import {COUNTRY_CODES} from '@/lib/places/countries';
import {rateLimit} from '@/lib/rateLimit';
const headers={'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store'};
export async function POST(req:NextRequest){
 const actor=await requireStaff();if(actor instanceof NextResponse)return actor;
 const t=await getTranslations('ManagedServices'),fail=(key:string,status:number)=>NextResponse.json({error:t(key)},{status,headers});
 if(req.headers.get('origin')&&req.headers.get('origin')!==req.nextUrl.origin)return fail('denied',403);
 const b=await req.json().catch(()=>null),admin=isConfiguredAdmin(actor.userId,process.env.ADMIN_USER_IDS);
 if(b?.accountId!==actor.userId)return fail('accountChanged',409);
 if(!['queue','members','grant'].includes(b?.action)||b.country!==null&&!(COUNTRY_CODES as readonly unknown[]).includes(b.country)||b.action!=='members'&&!((b.action==='grant'?COUNTRY_ADMIN_RIGHTS:COUNTRY_ADMIN_AREAS) as readonly unknown[]).includes(b.kind)||!Number.isSafeInteger(b.page??0)||(b.page??0)<0||(b.page??0)>1000)return fail('invalid',400);
 if((b.country===null||b.action!=='queue')&&!admin)return fail('denied',403);
 if(!(await rateLimit(`service-country:${actor.userId}`,80,60)).allowed)return fail('rateLimit',429);
 try{
  let name=b.action==='queue'?'service_review_queue':'service_review_members';
  let args:Record<string,unknown>={p_actor:actor.userId,p_admin:admin,p_country:b.country,p_page:b.page??0,...(b.action==='queue'?{p_kind:b.kind}:{})};
  if(b.action==='grant'){
   if(!b.country||typeof b.active!=='boolean'||typeof b.canDecide!=='boolean')return fail('invalid',400);
   let target:string;
   if(b.active===false&&typeof b.userId==='string'&&b.userId.length<=160)target=b.userId;
   else{
    if(typeof b.email!=='string'||b.email.length>254||!/^\S+@\S+\.\S+$/.test(b.email))return fail('invalid',400);
    const {data}=await(await clerkClient()).users.getUserList({emailAddress:[b.email.trim()],limit:2});
    const users=data.filter(u=>!u.banned&&!u.locked&&u.emailAddresses.some(a=>a.emailAddress.toLowerCase()===b.email.trim().toLowerCase()&&a.verification?.status==='verified'));
    if(users.length!==1)return fail('accountMissing',404);target=users[0].id;
   }
   name='service_review_grant';args={p_actor:actor.userId,p_admin:admin,p_user:target,p_country:b.country,p_kind:b.kind,p_active:b.active,p_decide:b.canDecide};
  }
  const {data,error}=await db.rpc(name,args);if(error)return fail(error.code==='42501'?'denied':'unavailable',error.code==='42501'?403:503);
  return NextResponse.json({data},{headers});
 }catch{return fail('unavailable',503);}
}

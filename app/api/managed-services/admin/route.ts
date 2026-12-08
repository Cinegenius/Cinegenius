import {NextRequest,NextResponse} from 'next/server';
import {getTranslations} from 'next-intl/server';
import {revalidatePath,revalidateTag} from 'next/cache';
import {requireStaff} from '@/lib/auth';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {trustedMutationOrigin} from '@/lib/request-origin';
import {rateLimit} from '@/lib/rateLimit';
import {parseCountryAdminCommand,COUNTRY_ADMIN_HEADERS} from '@/lib/country-admin';
import {actorArgs,countryRpc,countryDetail,countryDecision} from '@/lib/country-admin-server';
import {countryAccounts,currentAccountCountry} from '@/lib/country-admin-accounts';
import {resolveAdminSupportTarget} from '@/lib/admin-support';
import {db} from '@/lib/db';
import {clerkClient} from '@clerk/nextjs/server';
import {sendNewMessageEmail} from '@/lib/email';
import {attachMessageFiles} from '@/lib/message-attachment-server';
import {countrySource} from '@/lib/country-admin-server';
import {ReviewError} from '@/lib/admin-review-server';
import {countrySupportList} from '@/lib/country-admin-support';

export async function POST(req:NextRequest){
 const auth=await requireStaff();if(auth instanceof NextResponse){for(const [key,value]of Object.entries(COUNTRY_ADMIN_HEADERS))auth.headers.set(key,value);return auth;}
 const t=await getTranslations('ManagedServices'),fail=(key:string,status:number)=>NextResponse.json({error:t(key)},{status,headers:COUNTRY_ADMIN_HEADERS});
 if(!trustedMutationOrigin({requestUrl:req.url,origin:req.headers.get('origin'),referer:req.headers.get('referer'),development:process.env.NODE_ENV==='development',deploymentHost:process.env.VERCEL_URL}))return fail('denied',403);
 let input;
 try {
  const reader=req.body?.getReader();if(!reader)return fail('invalid',400);
  const chunks:Uint8Array[]=[];let size=0;
  try {while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>40000){await reader.cancel();return fail('invalid',413);}chunks.push(value);}}
  finally {reader.releaseLock();}
  input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 }catch{return fail('invalid',400);}
 if(input?.accountId!==auth.userId)return fail('accountChanged',409);
 const b=parseCountryAdminCommand(input);if(!b)return fail('invalid',400);
 const read=['overview','list','detail','accounts','supportMessages'].includes(b.action);
 if(!(await rateLimit(`country-admin:${read?'read':'write'}:${auth.userId}`,read?90:30,60)).allowed)return fail('rateLimit',429);
 const actor={userId:auth.userId,admin:isConfiguredAdmin(auth.userId,process.env.ADMIN_USER_IDS)};
 try{
  let data:unknown;
  if(b.action==='overview')data=await countryRpc('country_admin_overview',actorArgs(actor));
  else if(b.action==='list')data=b.area==='support'?await countrySupportList(actor,b):await countryRpc('country_admin_list',{...actorArgs(actor),p_country:b.country,p_area:b.area,p_page:b.page,p_search:b.search,p_filter:b.filter});
  else if(b.action==='accounts')data=await countryAccounts(actor,b,req.signal);
  else if(b.action==='detail')data=await countryDetail(actor,b.kind!,b.id!);
  else if(b.action==='contact'){
   if(!['person','company','listing','account'].includes(b.kind!)||typeof b.payload.content!=='string'||typeof b.payload.key!=='string')return fail('invalid',400);
   const country=b.kind==='account'?await currentAccountCountry(b.id!):(await countrySource(actor,b.kind!,b.id!)).item.country;
   if(b.country!==country||!await countryRpc('service_review_access',{...actorArgs(actor),p_country:country,p_kind:'support',p_decide:true})||b.kind==='account'&&!await countryRpc('service_review_access',{...actorArgs(actor),p_country:country,p_kind:'people',p_decide:false}))return fail('denied',403);
   const target=await resolveAdminSupportTarget(b.kind==='account'||b.kind==='person'?'profile':b.kind as 'company'|'listing',b.id!,actor.userId);
   data=await countryRpc('country_admin_contact',{...actorArgs(actor),p_kind:b.kind,p_id:b.id,p_revision:b.revision??null,p_country:country,p_target:target,p_content:b.payload.content,p_key:b.payload.key});
  }
  else if(b.action==='work')data=await countryRpc('country_admin_save_work',{...actorArgs(actor),p_kind:b.kind,p_id:b.id,p_source_revision:b.revision??null,p_work_revision:b.workRevision??null,p_state:b.payload.state??null,p_take:typeof b.payload.take==='boolean'?b.payload.take:null,p_note:typeof b.payload.note==='string'?b.payload.note:null});
  else if(b.action==='assignCountry')data=await countryRpc('country_admin_assign',{...actorArgs(actor),p_kind:b.kind,p_id:b.id,p_source_revision:b.revision??null,p_country:b.country,p_reason:b.reason??''});
  else if(b.action==='decide'){
   data=await countryDecision(actor,b);
   try{for(const path of ['/projects','/news','/organizations','/community'])revalidatePath(path,'layout');for(const tag of ['projects','organizations','community'])revalidateTag(tag,{expire:0});}catch{/* Saved transaction stays successful. */}
  }else{
   if(b.kind!=='support')return fail('invalid',400);
   if(b.action==='supportReply'&&(typeof b.payload.content!=='string'||!b.payload.content.trim()||typeof b.payload.key!=='string'))return fail('invalid',400);
   data=await countryRpc('country_admin_support',{...actorArgs(actor),p_id:b.id,p_content:b.action==='supportReply'?b.payload.content:null,p_key:b.action==='supportReply'?b.payload.key:null,p_page:b.page});
  }
  if(b.action==='supportMessages'){
   data=(await attachMessageFiles(data as {id:string}[])).map(message=>({...message,attachments:message.attachments.map(file=>({...file,url:`/api/managed-services/admin/attachments/${file.id}`}))}));
   await countrySource(actor,'support',b.id!);
  }
  // A notification failure must not turn a committed message into a failed send.
  if((b.action==='supportReply'||b.action==='contact')&&(data as {created?:boolean})?.created){
   try{
    const conversationId=b.action==='contact'?(data as {conversationId:string}).conversationId:b.id!;
    const source=await countrySource(actor,'support',conversationId);
    const recipient=String(source.record.support_user_id);
    const settings=await db.from('user_settings').select('email_new_message').eq('user_id',recipient).maybeSingle();
    if(!settings.error&&settings.data?.email_new_message!==false){const user=await(await clerkClient()).users.getUser(recipient);const email=user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId)?.emailAddress;if(email)await sendNewMessageEmail(email,'CineGenius Support',String(b.payload.content),conversationId,'en');}
   }catch{/* Stored in-app message remains authoritative. */}
  }
  return NextResponse.json({data},{headers:COUNTRY_ADMIN_HEADERS});
 }catch(e){const status=e instanceof ReviewError?e.status:503;return fail(status===403?'denied':status===409?'stale':status===400?'invalid':'unavailable',status);}
}

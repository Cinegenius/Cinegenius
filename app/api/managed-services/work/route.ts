import {NextRequest,NextResponse} from 'next/server';
import {clerkClient} from '@clerk/nextjs/server';
import {getTranslations} from 'next-intl/server';
import {requireStaff} from '@/lib/auth';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {trustedMutationOrigin} from '@/lib/request-origin';
import {rateLimit} from '@/lib/rateLimit';
import {parseWorkCommand,type WorkData,type HistoryData} from '@/lib/admin-work';
import {workNames} from '@/lib/admin-work-server';
import {COUNTRY_ADMIN_HEADERS} from '@/lib/country-admin';
import {actorArgs,countryRpc} from '@/lib/country-admin-server';
import {ReviewError} from '@/lib/admin-review-server';

export async function POST(request:NextRequest){
 const auth=await requireStaff();if(auth instanceof NextResponse){for(const[k,v]of Object.entries(COUNTRY_ADMIN_HEADERS))auth.headers.set(k,v);return auth;}
 const t=await getTranslations('ManagedServices');
 const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:COUNTRY_ADMIN_HEADERS});
 if(!trustedMutationOrigin({requestUrl:request.url,origin:request.headers.get('origin'),referer:request.headers.get('referer'),development:process.env.NODE_ENV==='development',deploymentHost:process.env.VERCEL_URL}))return reply({error:t('denied')},403);
 let input:unknown;
 try{const reader=request.body?.getReader();if(!reader)return reply({error:t('invalid')},400);let length=0;const chunks:Uint8Array[]=[];try{while(true){const{value,done}=await reader.read();if(done)break;length+=value.length;if(length>8192){await reader.cancel();return reply({error:t('invalid')},413);}chunks.push(value);}}finally{reader.releaseLock();}input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return reply({error:t('invalid')},400);}
 const b=parseWorkCommand(input);if(!b)return reply({error:t('invalid')},400);
 if(b.accountId!==auth.userId)return reply({error:t('accountChanged')},409);
 if(!(await rateLimit(`admin-work:${b.action==='update'?'write':'read'}:${auth.userId}`,b.action==='update'?30:90,60)).allowed)return reply({error:t('rateLimit')},429);
 const actor={userId:auth.userId,admin:isConfiguredAdmin(auth.userId,process.env.ADMIN_USER_IDS)};
 try{
  if(b.action==='case'){
   type CaseResult={scope:string;row:{assigned_to:string|null;[key:string]:unknown}};
   const data=await countryRpc('admin_work_case_detail',{...actorArgs(actor),p_id:b.id}) as CaseResult;
   const {names}=await workNames([data.row.assigned_to]);
   const current=await countryRpc('admin_work_case_detail',{...actorArgs(actor),p_id:b.id}) as CaseResult;
   return reply({data:{...current,row:{...current.row,assigned_name:current.row.assigned_to?names.get(current.row.assigned_to)??null:null}}});
  }
  if(b.action==='update'){
   if(b.operation==='handoff'&&b.target){const user=await(await clerkClient()).users.getUser(b.target);if(user.banned||user.locked||!user.emailAddresses.some(e=>e.id===user.primaryEmailAddressId&&e.verification?.status==='verified'))return reply({error:t('stale')},409);}
   const target=b.operation==='handoff'?b.target??null:null;
   const data=await countryRpc('admin_work_update',{...actorArgs(actor),p_kind:b.kind,p_id:b.id,p_revision:b.revision,p_work_revision:b.workRevision,p_action:b.operation,p_target:target,p_target_admin:isConfiguredAdmin(target,process.env.ADMIN_USER_IDS),p_follow_up:b.operation==='schedule'?b.followUp??null:null});
   return reply({data});
  }
  if(b.action==='candidates'){
   const ids=await countryRpc('admin_work_candidates',{...actorArgs(actor),p_kind:b.kind,p_id:b.id,p_main_admins:(process.env.ADMIN_USER_IDS??'').split(',').map(s=>s.trim()).filter(Boolean)}) as string[];
   const {names,unavailable}=await workNames(ids);
   const current=await countryRpc('admin_work_candidates',{...actorArgs(actor),p_kind:b.kind,p_id:b.id,p_main_admins:(process.env.ADMIN_USER_IDS??'').split(',').map(s=>s.trim()).filter(Boolean)}) as string[];
   return reply({data:{people:current.map(id=>({id,name:names.get(id)??null})),namesUnavailable:unavailable}});
  }
  const args={...actorArgs(actor),p_country:b.country,p_area:b.area,p_search:b.search,p_page:b.page};
  if(b.action==='history'){
   const data=await countryRpc('admin_history_list',{...args,p_actor_filter:b.actor}) as HistoryData;
   const {names,unavailable}=await workNames(data.rows.map(r=>r.actor));
   // Recheck after external identity lookup; a revoked grant must not retain a page.
   const current=await countryRpc('admin_history_list',{...args,p_actor_filter:b.actor}) as HistoryData;
   return reply({data:{...current,rows:current.rows.map(r=>({...r,actorName:names.get(r.actor)??null})),namesUnavailable:unavailable}});
  }
  const data=await countryRpc('admin_work_list',{...args,p_filter:b.filter}) as WorkData;
  const {names,unavailable}=await workNames(data.rows.map(r=>r.assigned_to));
  const current=await countryRpc('admin_work_list',{...args,p_filter:b.filter}) as WorkData;
  return reply({data:{...current,rows:current.rows.map(r=>({...r,assignedName:r.assigned_to?names.get(r.assigned_to)??null:null})),namesUnavailable:unavailable}});
 }catch(error){const status=error instanceof ReviewError?error.status:503;return reply({error:t(status===403?'denied':status===409?'stale':status===400?'invalid':'unavailable')},status);}
}

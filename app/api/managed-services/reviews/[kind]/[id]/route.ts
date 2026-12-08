import {NextRequest,NextResponse} from 'next/server';
import {getTranslations} from 'next-intl/server';
import {requireStaff} from '@/lib/auth';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {loadAdminReview,ReviewError,REVIEW_HEADERS} from '@/lib/admin-review-server';
import {releaseReviewedListing} from '@/lib/admin-review-release';
import {publishReviewedCompany} from '@/lib/admin-company-publication';
import {verificationDocument} from '@/lib/verification';
import {adminReviewReason} from '@/lib/admin-review';
import {localizedNotification} from '@/lib/i18n/notification-copy';
import {db} from '@/lib/db';
import {revalidateTag} from 'next/cache';
import {rateLimit} from '@/lib/rateLimit';
type Context={params:Promise<{kind:string;id:string}>};
export async function GET(_req:NextRequest,context:Context){
 try{
  const {kind,id}=await context.params;if(!['company','profile','listing'].includes(kind))throw new ReviewError('forbidden',403);
  const review=await loadAdminReview(kind,id,true),r=review.countryRequest;
  return NextResponse.json({review:review.dto,canDecide:review.canDecide,verification:r?{status:r.status,version:r.review_version,notes:verificationDocument(r.notes)?null:r.notes,hasDocument:Boolean(verificationDocument(r.notes))}:null},{headers:REVIEW_HEADERS});
 }catch(e){return NextResponse.json({error:(await getTranslations('AdminReview'))(e instanceof ReviewError?e.code:'loadError')},{status:e instanceof ReviewError?e.status:503,headers:REVIEW_HEADERS});}
}
export async function POST(req:NextRequest,context:Context){
 const actor=await requireStaff();if(actor instanceof NextResponse)return actor;
 const t=await getTranslations('AdminReview'),fail=(key:string,status:number)=>NextResponse.json({error:t(key)},{status,headers:REVIEW_HEADERS});
 if(req.headers.get('origin')&&req.headers.get('origin')!==req.nextUrl.origin)return fail('forbidden',403);
 const b=await req.json().catch(()=>null);if(b?.accountId!==actor.userId)return fail('forbidden',403);
 if(!(await rateLimit(`service-review:${actor.userId}`,30,60)).allowed)return fail('saveError',429);
 const {kind,id}=await context.params;
 if(kind==='company')return publishReviewedCompany(id,b,true);
 if(kind==='listing')return releaseReviewedListing(id,b,'listing',true);
 if(kind!=='profile')return fail('forbidden',403);
 try{
  const review=await loadAdminReview(kind,id,true);
  if(!review.canDecide)return fail('forbidden',403);
  if(b.revision!==review.dto.revision)return fail('stale',409);
  const reason=adminReviewReason(b.action,b.reason,t('approvalReasonDefault'));
  if(!['approve','reject'].includes(b.action)||!reason)return fail('reviewRequired',400);
  const {data,error}=await db.rpc('service_review_decision',{p_actor:actor.userId,p_admin:isConfiguredAdmin(actor.userId,process.env.ADMIN_USER_IDS),p_kind:'profile',p_id:id,p_expected:review.record,p_provider_company:null,p_provider_profile:review.providerProfile,p_action:b.action,p_reason:reason,p_request:review.countryRequest,
   p_notification:localizedNotification({title:{key:'verificationResultTitle'},body:{key:b.action==='approve'?'verificationApprovedBody':'verificationRejectedBody'}})});
  if(error)return fail(error.code==='42501'?'forbidden':'saveError',error.code==='42501'?403:503);
  if(data==='stale')return fail('stale',409);if(data!=='saved')return fail('saveError',503);
  try{revalidateTag('profiles',{expire:0});}catch{/* The decision is already committed. */}
  return NextResponse.json({success:true},{headers:REVIEW_HEADERS});
 }catch(e){return fail(e instanceof ReviewError?e.code:'saveError',e instanceof ReviewError?e.status:503);}
}

import {redirect} from 'next/navigation';
import {getCurrentUser} from '@/lib/auth';
import {loadAdminReview,ReviewError} from '@/lib/admin-review-server';
import {verificationDocument} from '@/lib/verification';
import {getTranslations} from 'next-intl/server';
import Link from 'next/link';
import AdminReviewDetail from '@/components/admin/AdminReviewDetail';
import ServiceVerification from '@/components/services/ServiceVerification';
import {countryReviewSignInPath} from '@/lib/admin-navigation';
export const metadata={robots:{index:false,follow:false}};
export default async function CountryReviewPage({params}:{params:Promise<{kind:string;id:string}>}){
 const {kind,id}=await params;
 if(!await getCurrentUser())redirect(countryReviewSignInPath(kind,id));
 const t=await getTranslations('ManagedServices');
 let review:Awaited<ReturnType<typeof loadAdminReview>>|null=null;let error='';
 try{
  if(!['company','profile','listing'].includes(kind))throw new ReviewError('forbidden',403);
  review=await loadAdminReview(kind,id,true);
 }catch(e){error=t(e instanceof ReviewError&&e.status===403?'denied':'unavailable');}
 if(!review)return <main className="site-container py-8"><p role="alert">{error}</p><Link href="/services/admin" className="inline-flex min-h-11 items-center text-gold">{t('back')}</Link></main>;
  return <><AdminReviewDetail review={review.dto} expectedAccount={review.admin.userId} countryReview canDecide={review.canDecide}/>{review.countryRequest&&<ServiceVerification expectedAccount={review.admin.userId} id={id} revision={review.dto.revision} canDecide={review.canDecide} status={String(review.countryRequest.status)} notes={verificationDocument(review.countryRequest.notes)?null:String(review.countryRequest.notes??'')} document={verificationDocument(review.countryRequest.notes)?`/api/managed-services/reviews/profile/${id}/media?document=true&version=${review.countryRequest.review_version}`:null}/>}</>;
}

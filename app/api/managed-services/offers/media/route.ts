import {NextRequest,NextResponse} from 'next/server';
import {requireStaff} from '@/lib/auth';
import {readReviewImage} from '@/lib/admin-review-media';
import {ReviewError} from '@/lib/admin-review-server';
import {serviceUuid} from '@/lib/managed-services';
import {SERVICE_OFFER_HEADERS as headers,type ServiceOfferDetail} from '@/lib/service-offers';
import {offerActor,serviceOfferRpc} from '@/lib/service-offers-server';
import {serviceMediaSession,revalidateServiceMediaSession} from '@/lib/service-offer-media-server';
export async function GET(req:NextRequest){
 const auth=await requireStaff();if(auth instanceof NextResponse){auth.headers.set('Cache-Control',headers['Cache-Control']);return auth;}
 try{
  const session=await serviceMediaSession(auth.userId);
  const id=req.nextUrl.searchParams.get('id'),reference=req.nextUrl.searchParams.get('reference');
  if(!serviceUuid(id)||!reference||reference.length>2000)throw new ReviewError('notFound',404);
  const actor=offerActor(auth.userId),detail=await serviceOfferRpc<ServiceOfferDetail>(actor,'get',{id});
  const images=[detail.listing.image_url,...detail.listing.extra_images??[]].filter((v):v is string=>!!v);
  if(!images.includes(reference))await serviceOfferRpc(actor,'uploadRead',{id,reference});
  const bytes=await readReviewImage({kind:'listing',id,images:[reference]},0,900);
  await revalidateServiceMediaSession(session);
  const current=await serviceOfferRpc<ServiceOfferDetail>(actor,'get',{id});
  if(current.revision!==detail.revision)throw new ReviewError('stale',409);
  if(!images.includes(reference))await serviceOfferRpc(actor,'uploadRead',{id,reference});
  return new NextResponse(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'image/webp','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
 }catch(e){return new NextResponse(null,{status:e instanceof ReviewError?e.status:503,headers});}
}

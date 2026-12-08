import {NextRequest,NextResponse} from 'next/server';
import {getTranslations} from 'next-intl/server';
import {requireStaff} from '@/lib/auth';
import {rateLimit} from '@/lib/rateLimit';
import {parseOfferCommand,validOfferProduction,SERVICE_OFFER_HEADERS as headers,type ServiceOfferDetail} from '@/lib/service-offers';
import {offerActor,serviceOfferRpc} from '@/lib/service-offers-server';
import {ReviewError} from '@/lib/admin-review-server';
import {cityWriteFields} from '@/lib/places/catalog';
import {validateMarketplaceOffer} from '@/lib/marketplace-offer';
import {validateListingPublication} from '@/lib/listing-publication';
import {revalidatePath,revalidateTag} from 'next/cache';
export async function POST(req:NextRequest){
 const auth=await requireStaff();if(auth instanceof NextResponse){auth.headers.set('Cache-Control',headers['Cache-Control']);return auth;}
 const t=await getTranslations('ManagedServices');
 const fail=(key:string,status:number)=>NextResponse.json({error:t(key)},{status,headers});
 if(req.headers.get('origin')&&req.headers.get('origin')!==req.nextUrl.origin)return fail('denied',403);
 if(Number(req.headers.get('content-length')??0)>50000)return fail('invalid',400);
 const body=await req.json().catch(()=>null);if(body?.accountId!==auth.userId)return fail('accountChanged',409);
 const command=parseOfferCommand(body);if(!command)return fail('invalid',400);
 const read=['get','list'].includes(command.action);
 if(!(await rateLimit(`service-offer:${auth.userId}:${read?'read':'write'}`,read?120:40,60)).allowed)return fail('rateLimit',429);
 try{
  const actor=offerActor(auth.userId);
  if(command.action==='save'||command.action==='submit'){
   const current=await serviceOfferRpc<ServiceOfferDetail>(actor,'get',{id:command.payload.id});
   if(current.revision!==command.payload.revision)return fail('stale',409);
   if(command.action==='save'){
    const fields=command.payload.fields as Record<string,unknown>;
    if(fields.marketplace!==undefined&&validateMarketplaceOffer(fields.category,current.listing.type,fields.marketplace,false))return fail('invalid',400);
    if(!validOfferProduction(current.listing.type,String(fields.category),fields.production_details))return fail('invalid',400);
    const place=cityWriteFields(String(fields.city),fields.selectedCityId);
    // Free city text is accepted, but its selected country must be this team's.
    if(place.place_country_code!==current.scope.country)return fail('invalid',400);
    delete fields.selectedCityId;fields.place=place;fields.city=place.city;
   }else{
    const issue=validateListingPublication({type:current.listing.type,title:current.listing.title,city:current.listing.city,category:current.listing.category,imageUrl:current.listing.image_url,providerAssigned:true,providerContactable:!!current.vendor.mandate.trim()});
    if(issue)return fail('incompleteOffer',400);
   }
  }
  const result=await serviceOfferRpc(actor,command.action,command.payload);
  if(!read){try{for(const path of ['/locations','/marketplace'])revalidatePath(path);revalidateTag('listings',{expire:0});}catch{console.error('Service offer cache refresh failed');}}
  return NextResponse.json({data:result},{headers});
 }catch(e){const status=e instanceof ReviewError?e.status:503;return fail(status===403?'denied':status===409?'stale':status===400?'invalid':'unavailable',status);}
}

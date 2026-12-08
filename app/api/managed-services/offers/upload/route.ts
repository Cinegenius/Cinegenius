import {createHash} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {getTranslations} from 'next-intl/server';
import {requireStaff} from '@/lib/auth';
import {rateLimit} from '@/lib/rateLimit';
import {validateUpload,buildStoragePath} from '@/lib/uploadGuard';
import {storeProtectedMedia} from '@/lib/protected-media-server';
import {offerActor,serviceOfferRpc} from '@/lib/service-offers-server';
import {serviceUuid} from '@/lib/managed-services';
import {SERVICE_OFFER_HEADERS as headers,type ServiceOfferDetail} from '@/lib/service-offers';
import {ReviewError} from '@/lib/admin-review-server';
import {serviceMediaSession,revalidateServiceMediaSession,confirmCommittedServiceUpload} from '@/lib/service-offer-media-server';
export async function POST(req:NextRequest){
 const account=await requireStaff();if(account instanceof NextResponse){account.headers.set('Cache-Control',headers['Cache-Control']);return account;}
 const t=await getTranslations('ManagedServices'),media=await getTranslations('mediaSecurity');
 const fail=(key:string,status:number)=>NextResponse.json({error:t(key)},{status,headers});
 if(req.headers.get('origin')!==req.nextUrl.origin)return fail('denied',403);
 const q=req.nextUrl.searchParams,id=q.get('id'),revision=q.get('revision'),accountId=q.get('account');
 if(accountId!==account.userId)return fail('accountChanged',409);
 if(!serviceUuid(id)||!revision||!/^[a-f0-9]{32}$/.test(revision))return fail('invalid',400);
 if(!(await rateLimit(`service-upload:${account.userId}`,40,60)).allowed)return fail('rateLimit',429);
 try{
  const session=await serviceMediaSession(account.userId);
  const actor=offerActor(account.userId),detail=await serviceOfferRpc<ServiceOfferDetail>(actor,'get',{id});
  if(detail.revision!==revision)return fail('stale',409);if(!detail.serviceOwned)return fail('transferFirst',400);
  const form=await req.formData(),file=form.get('file'),raw=form.get('upload_id');
  if(!(file instanceof File)||typeof raw!=='string'||!/^[a-f0-9]{32}$/.test(raw))return fail('invalid',400);
  const checked=await validateUpload(file,{emptyMessage:media('empty'),tooLargeMessage:media('tooLarge'),unsupportedTypeMessage:media('invalid')});
  if('error' in checked)return NextResponse.json({error:checked.error},{status:checked.status,headers});
  const owner=detail.listing.type==='location'?'cinegenius-location-service':'cinegenius-market-service';
  const path=buildStoragePath(owner,checked.ext,undefined,raw),uploadId=raw.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
  const payload={id,revision,uploadId,path,hash:createHash('sha256').update(new Uint8Array(checked.buffer)).digest('hex'),session:session.hash};
  const journal=await serviceOfferRpc<{state:'pending'|'committed'}>(actor,'uploadBegin',payload);
  const url=journal.state==='committed'?await confirmCommittedServiceUpload(id,owner,path,payload.hash):await storeProtectedMedia(owner,path,checked.buffer,checked.mime);
  await revalidateServiceMediaSession(session);
  await serviceOfferRpc(actor,'uploadCommit',payload);
  return NextResponse.json({url},{headers});
 }catch(e){const status=e instanceof ReviewError?e.status:503;return fail(status===403?'denied':status===409?'stale':status===400?'invalid':'unavailable',status);}
}

import {getTranslations} from 'next-intl/server';
import {NextRequest,NextResponse} from 'next/server';
import {loadReviewSource,REVIEW_HEADERS,ReviewError,reviewRevision} from '@/lib/admin-review-server';
import {readReviewImage} from '@/lib/admin-review-media';
import {verificationDocument} from '@/lib/verification';
import {protectedMediaKey,PROTECTED_MEDIA_BUCKET} from '@/lib/protected-media';
import {db} from '@/lib/db';
import sharp from 'sharp';
export async function GET(req:NextRequest,context:{params:Promise<{kind:string;id:string}>}){
 try{
  const {kind,id}=await context.params;if(!['company','profile','listing'].includes(kind))throw new ReviewError('forbidden',403);
  const review=await loadReviewSource(kind,id,true);let bytes:Uint8Array;
  if(req.nextUrl.searchParams.get('document')==='true'){
   const r=review.countryRequest;
   if(kind!=='profile'||!r||String(r.review_version)!==req.nextUrl.searchParams.get('version'))throw new ReviewError('stale',409);
   const reference=verificationDocument(r.notes),key=reference&&protectedMediaKey(reference);
   if(!key||key.split('/').at(-2)!==r.user_id)throw new ReviewError('notFound',404);
   const asset=await db.from('media_assets').select('owner_user_id,source_type,reference_url').eq('storage_path',key).maybeSingle();
   if(asset.error)throw new ReviewError('loadError',503);
   if(!asset.data||asset.data.owner_user_id!==r.user_id||asset.data.source_type||asset.data.reference_url!==reference)throw new ReviewError('sourceMismatch',403);
   const file=await db.storage.from(PROTECTED_MEDIA_BUCKET).download(key);
   if(file.error||!file.data||file.data.size>15*1024*1024)throw new ReviewError('mediaError',404);
   bytes=new Uint8Array(await sharp(new Uint8Array(await file.data.arrayBuffer()),{limitInputPixels:40_000_000}).rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer());
  }else{
   const raw=req.nextUrl.searchParams.get('index')??'';if(!/^\d{1,4}$/.test(raw))throw new ReviewError('notFound',404);
   const reference=review.images[Number(raw)];if(!reference)throw new ReviewError('notFound',404);
   if(req.nextUrl.searchParams.get('ref')!==reviewRevision(reference))throw new ReviewError('stale',409);
   bytes=await readReviewImage(review,Number(raw),480);
  }
  return new NextResponse(new Uint8Array(bytes),{headers:{...REVIEW_HEADERS,'Content-Type':'image/webp','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
 }catch(e){return NextResponse.json({error:(await getTranslations('AdminReview'))(e instanceof ReviewError?e.code:'mediaError')},{status:e instanceof ReviewError?e.status:503,headers:REVIEW_HEADERS});}
}

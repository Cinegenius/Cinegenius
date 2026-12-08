import {NextRequest,NextResponse} from 'next/server';
import {requireStaff} from '@/lib/auth';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {countrySource,countryImages} from '@/lib/country-admin-server';
import {COUNTRY_ADMIN_HEADERS,COUNTRY_ADMIN_KINDS,type CountryAdminKind} from '@/lib/country-admin';
import {reviewRevision,ReviewError} from '@/lib/admin-review-server';
import {readReviewImage} from '@/lib/admin-review-media';
export async function GET(req:NextRequest){
 const auth=await requireStaff();if(auth instanceof NextResponse){for(const [key,value]of Object.entries(COUNTRY_ADMIN_HEADERS))auth.headers.set(key,value);return auth;}
 try{
  const q=req.nextUrl.searchParams,kind=q.get('kind') as CountryAdminKind,id=q.get('id')??'',raw=q.get('index')??'';
  if(!COUNTRY_ADMIN_KINDS.includes(kind)||!id||id.length>160||!/^\d{1,3}$/.test(raw))throw new ReviewError('notFound',404);
  const actor={userId:auth.userId,admin:isConfiguredAdmin(auth.userId,process.env.ADMIN_USER_IDS)};
  const source=await countrySource(actor,kind,id),media=countryImages(kind,source.record),reference=media.images[Number(raw)];
  if(!media.kind||!reference)throw new ReviewError('notFound',404);
  if(q.get('ref')!==reviewRevision(reference))throw new ReviewError('stale',409);
  const bytes=await readReviewImage({kind:media.kind,id,images:media.images},Number(raw),900);
  const current=await countrySource(actor,kind,id);if(current.item.revision!==source.item.revision)throw new ReviewError('stale',409);
  return new NextResponse(new Uint8Array(bytes),{headers:{...COUNTRY_ADMIN_HEADERS,'Content-Type':'image/webp','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
 }catch(e){return new NextResponse(null,{status:e instanceof ReviewError?e.status:503,headers:COUNTRY_ADMIN_HEADERS});}
}

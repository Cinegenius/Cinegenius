import {NextRequest,NextResponse} from 'next/server';
import {randomBytes,createHash} from 'node:crypto';
import {requireAuth} from '@/lib/auth';
import {getCompanyAccess} from '@/lib/company-access';
import {db} from '@/lib/db';
import {rateLimit} from '@/lib/rateLimit';
import {trustedMutationOrigin} from '@/lib/request-origin';
import {sameWebsite,websiteUrl} from '@/lib/website-sync/source';
import {sourceView,previewWebsite} from '@/lib/website-sync/server';
import {readCompanyWebsiteSource,syncCompanyWebsite} from '@/lib/website-sync/company';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store'}});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(v);
const canManage=async(id:string,user:string)=>{const access=await getCompanyAccess(id,user);return access?.role==='owner'||access?.role==='admin';};
async function readBody(request:Request){
 const reader=request.body?.getReader();if(!reader)throw new Error('invalid');let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();throw new Error('large');}chunks.push(value);}}
 finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function GET(request:NextRequest){
 try{const auth=await requireAuth();if(auth instanceof NextResponse)return auth;
 const id=request.nextUrl.searchParams.get('companyId');if(!uuid(id)||!await canManage(id,auth.userId))return json({error:'forbidden'},403);
 return json({source:sourceView(await readCompanyWebsiteSource(id))});}catch{return json({error:'load'},503);}
}
export async function POST(request:NextRequest){
 try{
 const auth=await requireAuth();if(auth instanceof NextResponse)return auth;
 if(!trustedMutationOrigin({requestUrl:request.url,origin:request.headers.get('origin'),referer:request.headers.get('referer'),development:process.env.NODE_ENV!=='production',deploymentHost:process.env.VERCEL_URL})||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'forbidden'},403);
 let body;try{body=await readBody(request);}catch(e){return json({error:'invalid'},e instanceof Error&&e.message==='large'?413:400);}
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['companyId','action','revision','sourceUrl','consent','previewHash','intervalDays'].includes(k)))return json({error:'invalid'},400);
 const id=body.companyId;if(!uuid(id)||!await canManage(id,auth.userId))return json({error:'forbidden'},403);
 if(!(await rateLimit(`company-website-sync:${auth.userId}`,20,3600)).allowed)return json({error:'rate'},429);
 const {data:company,error}=await db.from('companies').select('website,published').eq('id',id).maybeSingle();if(error||!company)return json({error:'load'},503);
 const action=body.action;if(!['preview','connect','pause','disconnect','sync','token','schedule'].includes(action))return json({error:'invalid'},400);
 if(!['pause','disconnect'].includes(action)&&company.published!==true)return json({error:'approval'},409);
 const source=await readCompanyWebsiteSource(id);
 if(!Number.isSafeInteger(body.revision)||body.revision!==(source?.revision??0))return json({error:'conflict'},409);
 if(action==='sync'){if(!source?.enabled)return json({error:'invalid'},409);await syncCompanyWebsite(id);return json({source:sourceView(await readCompanyWebsiteSource(id))});}
 const interval=body.intervalDays??source?.interval_days??7;if(![3,7,14,28].includes(interval))return json({error:'invalid'},400);
 let snapshot=null;
 if(['preview','connect'].includes(action)){
  const url=websiteUrl(body.sourceUrl);if(!url||!sameWebsite(url,company.website))return json({error:'source_url'},400);
  if(action==='connect'&&(body.consent!==true||typeof body.previewHash!=='string'))return json({error:'consent'},400);
  snapshot=await previewWebsite(url,company.website,true,AbortSignal.any([request.signal,AbortSignal.timeout(30_000)]));
  if(action==='preview')return json({preview:snapshot});
  if(body.previewHash!==snapshot.hash)return json({error:'conflict'},409);
 }
 const token=action==='token'?randomBytes(32).toString('hex'):null;
 const result=await db.rpc('company_website_configure',{p_company:id,p_actor:auth.userId,p_revision:body.revision,p_website:company.website,p_source:snapshot?.sourceUrl??null,p_events:snapshot?.events??null,p_hash:snapshot?.hash??null,p_action:action,p_webhook:token?createHash('sha256').update(token).digest('hex'):null,p_interval_days:interval});
 if(result.error){const status=result.error.code==='PT409'?409:result.error.code==='PT403'?403:503;return json({error:status===409?'conflict':status===403?'forbidden':'save'},status);}
 return json({source:sourceView(await readCompanyWebsiteSource(id)),...(token?{token,webhookUrl:`https://www.cinegenius.co/api/webhooks/school-website?companyId=${id}`}:{})});
 }catch(error){const code=error instanceof Error&&/^source_/.test(error.message)?error.message:'save';return json({error:code},code.startsWith('source_')?422:503);}
}

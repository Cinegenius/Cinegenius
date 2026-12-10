import {NextRequest,NextResponse} from 'next/server';
import {randomBytes,createHash} from 'node:crypto';
import {requireAuth} from '@/lib/auth';
import {canManageOrganization} from '@/lib/organization-access';
import {db} from '@/lib/db';
import {rateLimit} from '@/lib/rateLimit';
import {sameWebsite,websiteUrl} from '@/lib/website-sync/source';
import {readWebsiteSource,sourceView,previewWebsite,syncWebsite} from '@/lib/website-sync/server';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(v);
export async function GET(request:NextRequest){
 const auth=await requireAuth();if(auth instanceof NextResponse)return auth;
 const id=request.nextUrl.searchParams.get('organizationId');if(!uuid(id)||!await canManageOrganization(id,auth.userId))return json({error:'forbidden'},403);
 try{return json({source:sourceView(await readWebsiteSource(id))});}catch{return json({error:'load'},503);}
}
export async function POST(request:NextRequest){
 const auth=await requireAuth();if(auth instanceof NextResponse)return auth;
 if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'forbidden'},403);
 const raw=await request.text();if(raw.length>8192)return json({error:'invalid'},413);
 let body;try{body=JSON.parse(raw);}catch{return json({error:'invalid'},400);}const id=body?.organizationId;
 if(!uuid(id)||!await canManageOrganization(id,auth.userId))return json({error:'forbidden'},403);
 if(!await rateLimit(`website-sync:${auth.userId}`,20,3600).then(r=>r.allowed))return json({error:'rate'},429);
 try{
  const {data:org,error}=await db.from('organizations').select('website_url,moderation_status').eq('id',id).maybeSingle();if(error||!org)return json({error:'load'},503);
  const action=body.action;if(!['preview','connect','pause','disconnect','sync','token'].includes(action))return json({error:'invalid'},400);
  if(!['pause','disconnect'].includes(action)&&org.moderation_status!=='approved')return json({error:'approval'},409);
  const source=await readWebsiteSource(id);
  if(action==='sync'){if(!source?.enabled)return json({error:'invalid'},409);await syncWebsite(id);return json({source:sourceView(await readWebsiteSource(id))});}
  if(!Number.isSafeInteger(body.revision)||body.revision!==(source?.revision??0))return json({error:'conflict'},409);
  let snapshot=null;
  if(['preview','connect'].includes(action)){
   const url=websiteUrl(body.sourceUrl);if(!url||!sameWebsite(url,org.website_url))return json({error:'source_url'},400);
   if(action==='connect'&&body.consent!==true)return json({error:'consent'},400);
   snapshot=await previewWebsite(url,org.website_url,true);
   if(action==='preview')return json({preview:snapshot});
  }
  const token=action==='token'?randomBytes(32).toString('hex'):null;
  const result=await db.rpc('organization_website_configure',{p_org:id,p_actor:auth.userId,p_revision:body.revision,p_website:org.website_url,p_source:snapshot?.sourceUrl??null,p_events:snapshot?.events??null,p_hash:snapshot?.hash??null,p_action:action,p_webhook:token?createHash('sha256').update(token).digest('hex'):null});
  if(result.error){const status=result.error.code==='PT409'?409:result.error.code==='PT403'?403:503;return json({error:status===409?'conflict':status===403?'forbidden':'save'},status);}
  return json({source:sourceView(await readWebsiteSource(id)),...(token?{token,webhookUrl:`https://www.cinegenius.co/api/webhooks/school-website?organizationId=${id}`}:{})});
 }catch(error){const code=error instanceof Error&&/^source_/.test(error.message)?error.message:'save';return json({error:code},code.startsWith('source_')?422:503);}
}

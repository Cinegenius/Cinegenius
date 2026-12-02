import "server-only";
import { requireAdmin } from '@/lib/auth';
import { trustedMutationOrigin } from '@/lib/request-origin';
import { startAdminAudit, finishAdminAudit, validateAdminReason } from '@/lib/admin-audit';
import { shotRpc, readShotMedia, readShotJson, ShotFailure } from './shots-server';
import { isShotId } from './shots';
const headers = { 'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store' };
/** Only a current configured admin and a concrete open report can inspect a Shot. */
export async function shotsAdminRoute(request:Request,id:string,variant?:string){
 const actor=await requireAdmin();if(actor instanceof Response)return actor;
 if(!isShotId(id))return Response.json({error:'not_found'},{status:404,headers});
 try{
  if(variant)return await readShotMedia(request,id,variant,actor.userId,'admin_media');
  if(request.method==='GET'){
   const result=await shotRpc('admin_get',actor.userId,{id});
   if(result.status!=='ok')throw new ShotFailure('not_found',404);
   const item=result.item as Record<string,unknown>;
   if(!item||!['photo','video'].includes(String(item.kind))||typeof result.hidden!=='boolean'||!Number.isSafeInteger(result.revision))throw new ShotFailure('unavailable');
   return Response.json({id,kind:item.kind,hidden:result.hidden,revision:result.revision},{headers});
  }
  if(!trustedMutationOrigin({requestUrl:request.url,origin:request.headers.get('origin'),referer:request.headers.get('referer'),development:process.env.NODE_ENV!=='production',deploymentHost:process.env.VERCEL_URL}))throw new ShotFailure('invalid',403);
  if(request.headers.get('X-Shots-Account')!==actor.userId)throw new ShotFailure('account_changed',409);
  const raw=await readShotJson(request),body=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw as Record<string,unknown>:null,reason=validateAdminReason(body?.reason);
  if(!reason||typeof body?.hidden!=='boolean'||!Number.isSafeInteger(body?.revision)||Number(body.revision)<0)throw new ShotFailure('invalid',400);
  const audit=await startAdminAudit({actorUserId:actor.userId,action:'shot_moderate',entityType:'shot',entityId:id,reason});
  if(!audit)throw new ShotFailure('unavailable');
  const result=await shotRpc('admin_moderate',actor.userId,{id,hidden:body.hidden,revision:body.revision,auditId:audit.id});
  if(result.status!=='ok'){await finishAdminAudit(audit,'failed');throw new ShotFailure(result.status==='conflict'?'conflict':'not_found',result.status==='conflict'?409:404)}
  return Response.json({status:'ok'},{headers});
 }catch(error){const failure=error instanceof ShotFailure?error:new ShotFailure('unavailable');return Response.json({error:failure.code},{status:failure.status,headers})}
}

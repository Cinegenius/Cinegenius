import 'server-only';
import {db} from '@/lib/db';
import {removeTeamStorageObject} from './work-team-storage-absence';
import {teamFileUUID} from './work-team-files';
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
async function rpc(action:string,upload:string|null=null,token:string|null=null){
 const r=await db.rpc('workspace_team_file_working_gc_worker',{p_action:action,p_upload:upload,p_token:token,p:{}});
 if(r.error||!record(r.data)||typeof r.data.state!=='string')throw Error('working_cleanup_unavailable');return r.data;
}
/** One immutable expired transfer object. The SQL claim retires its association
 * and pins its original provider path before yielding. This does not remove a
 * document or report a user deletion; all native private copies remain separate. */
export async function runWorkingExpiredCleanupSlice(){
 const claim=await rpc('claim');
 if(['idle','review','busy'].includes(String(claim.state)))return {state:String(claim.state),removed:0};
 if(claim.state!=='claimed'||!teamFileUUID(claim.uploadId)||!teamFileUUID(claim.teamId)||!teamFileUUID(claim.token))throw Error('working_cleanup_claim');
 const upload=claim.uploadId,team=claim.teamId,token=claim.token;
 const bound=async(action:string)=>{const r=await rpc(action,upload,token);if(r.uploadId!==upload||r.teamId!==team)throw Error('working_cleanup_binding');return r;};
 try{
  const target=await bound('next');
  if(target.state==='cleaned')return {state:'cleaned',removed:0};
  if(target.state!=='target'||typeof target.path!=='string')return {state:'review',removed:0};
  const valid=target.bucket==='workspace-team-files'?new RegExp('^'+team+'/[a-f0-9-]{36}/original$').test(target.path):target.bucket==='protected-media'&&/^[A-Za-z0-9_-]{1,128}\/[a-f0-9]{32}\.(jpg|png|heic)$/.test(target.path);
  if(!valid)throw Error('working_cleanup_path');
  await removeTeamStorageObject(String(target.bucket),target.path);
  const done=await bound('confirm');
  if(done.state!=='cleaned')throw Error('working_cleanup_ack');return {state:'cleaned',removed:1};
 }catch{return {state:'review',removed:0};}
}

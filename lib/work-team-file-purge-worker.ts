import 'server-only';
import {db} from '@/lib/db';
import {teamFileUUID} from './work-team-files';
type WorkerState={state:string;id?:unknown;teamId?:unknown;token?:unknown;targets?:unknown};
type Target={id:string;bucket:'workspace-team-files'|'protected-media';path:string};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
async function rpc(action:string,id:string|null=null,token:string|null=null,p:Record<string,unknown>={}):Promise<WorkerState> {
 const result=await db.rpc('workspace_team_file_purge_worker',{p_action:action,p_id:id,p_token:token,p});
 if(result.error||!record(result.data)||typeof result.data.state!=='string'&&!(action==='confirm'&&result.data.confirmed===true))throw Error('purge_worker_unavailable');
 return result.data as WorkerState;
}
function targets(value:unknown,teamId:string):Target[] {
 if(!Array.isArray(value)||value.length<1||value.length>20)throw Error('purge_targets_invalid');
 const result:Target[]=[],seen=new Set<string>();
 for(const t of value){
  if(!record(t)||!teamFileUUID(t.id)||typeof t.path!=='string'||!['workspace-team-files','protected-media'].includes(String(t.bucket))||seen.has(t.id))throw Error('purge_target_invalid');
  const valid=t.bucket==='workspace-team-files'?t.path.startsWith(teamId+'/')&&new RegExp('^'+teamId+'/[a-f0-9-]{36}/original$').test(t.path):/^[A-Za-z0-9_-]{1,128}\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(t.path);
  if(!valid)throw Error('purge_path_invalid');seen.add(t.id);result.push(t as Target);
 }
 return result;
}
/** One bounded job slice. UI rollback never cancels a durable accepted purge.
 * Production uses only the private Storage API; catalogue SQL is not byte deletion.
 * Uncertain provider outcomes retain the job/charge and never claim completion. */
export async function runTeamFilePurgeSlice() {
 const claim=await rpc('claim');
 if(['idle','review','busy'].includes(claim.state))return {state:claim.state,removed:0};
 if(claim.state!=='claimed'||!teamFileUUID(claim.id)||!teamFileUUID(claim.teamId)||!teamFileUUID(claim.token))throw Error('purge_claim_invalid');
 const {id,token,teamId}=claim;let removed=0;
 const bound=async(action:string,p:Record<string,unknown>={})=>{const response=await rpc(action,id,token,p);if(response.id!==id||response.teamId!==teamId)throw Error('purge_job_binding');return response;};
 try{
  let next=await bound('next',{limit:10});
  if(next.state==='targets'){
   for(const target of targets(next.targets,teamId)){
    const removal=await db.storage.from(target.bucket).remove([target.path]);
    if(removal.error)throw Error('purge_provider_unknown');
    const absence=await db.storage.from(target.bucket).exists(target.path);
    if(absence.error||absence.data!==false)throw Error('purge_provider_not_absent');
    const confirmed=await bound('confirm',{targetId:target.id,bucket:target.bucket,path:target.path});
    if((confirmed as unknown as {confirmed?:unknown}).confirmed!==true)throw Error('purge_confirmation_unknown');removed++;
   }
   next=await bound('next',{limit:10});
  }
  if(next.state==='ready'){
   const finish=await bound('finish');
   if(finish.state==='completed')return {state:'completed',removed};
   if(!['waiting','review'].includes(finish.state))throw Error('purge_finish_unknown');
   next=finish;
  }
  if(!['targets','waiting','review'].includes(next.state))throw Error('purge_next_unknown');
  await bound('defer',{review:next.state==='review'});return {state:next.state==='review'?'review':'pending',removed};
 }catch{
  // If acknowledgement or lease is lost, the durable request remains authoritative.
  try{await bound('defer',{review:true});}catch{}
  return {state:'review',removed};
 }
}

import 'server-only';
import {db} from '@/lib/db';
import {teamFileUUID} from './work-team-files';
type ChatWrite={destination:string;id:string;mime:string;bytes:number;sha:string};
/** Preparatory writer tracking is a separate rollout step, off by default.
 * Ordinary/direct messages retain their existing path. Team writes fail closed
 * if their receipt cannot be obtained; no provider write follows a lost begin. */
export async function withTeamChatWrite<T>(actor:string,input:ChatWrite,write:()=>Promise<T>):Promise<T> {
 if(process.env.WORK_TEAM_CHAT_WRITES_TRACKED!=='true')return write();
 const begin=await db.rpc('workspace_team_chat_write',{p_actor:actor,p_action:'begin',p:input});
 if(begin.error||!begin.data||typeof begin.data.tracked!=='boolean')throw Error('team_chat_receipt_unavailable');
 if(begin.data.tracked===false)return write();
 const id=begin.data.id;if(!teamFileUUID(id))throw Error('team_chat_receipt_unavailable');
 try{
  const result=await write();
  const end=await db.rpc('workspace_team_chat_write',{p_actor:actor,p_action:'stored',p:{id}});
  if(end.error||end.data?.id!==id||end.data?.tracked!==true)throw Error('team_chat_write_uncertain');
  return result;
 }catch(cause){
  try{await db.rpc('workspace_team_chat_write',{p_actor:actor,p_action:'unknown',p:{id}});}catch{}
  throw cause;
 }
}

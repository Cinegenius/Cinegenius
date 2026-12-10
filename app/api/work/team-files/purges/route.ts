import {NextResponse} from 'next/server';
import {acceptTeamPurgeWithRestoreFence} from '@/lib/work-team-restore-server';
import {db} from '@/lib/db';
import {TeamFileError,teamFileCaller,teamFileFailure,teamFileBody,teamFileJSON,type TeamFileCaller} from '@/lib/work-team-file-api';
import {teamFileUUID,teamFileKey} from '@/lib/work-team-files';
import {validTeamFilePurgePreview,validTeamFilePurgeEnvelope,validTeamFilePurgeConfirmation} from '@/lib/work-team-file-purge';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=150;
async function call(caller:TeamFileCaller,action:string,p:Record<string,unknown>) {
 const {data,error}=await db.rpc('workspace_team_file_browser_collaboration_purges',{p_actor:caller.userId,p_session_hash:caller.sessionHash,p_action:action,p});
 if(error){const status=error.code==='PT404'?404:error.code==='42501'?403:['PT409','55P03'].includes(error.code??'')?409:['22023','22P02'].includes(error.code??'')?400:error.code==='PT413'?413:503;throw new TeamFileError(status===409?'changed':status===404?'notFound':status===403?'notAllowed':status===400?'invalid':'unavailable',status);}
 const valid=action==='preview'?validTeamFilePurgePreview(data,caller.userId,String(p.teamId)):validTeamFilePurgeEnvelope(data,caller.userId,String(p.teamId));
 if(!valid)throw new TeamFileError();
 // Project the public protocol instead of leaking any future/internal RPC fields.
 if(action==='preview'){
  const v=data as {preview:Record<string,unknown>},a=v.preview;
  return {version:1,accountId:caller.userId,teamId:p.teamId,preview:{kind:a.kind,id:a.id,name:a.name,teamRevision:a.teamRevision,filesRevision:a.filesRevision,revision:a.revision,digest:a.digest,files:a.files,folders:a.folders,versions:a.versions,bytes:a.bytes}};
 }
 const v=data as {purge:{id:string;state:string}};
 return {version:1,accountId:caller.userId,teamId:p.teamId,purge:{id:v.purge.id,state:v.purge.state}};
}
export async function GET(request:Request) {
 try{
  // An accepted deletion survives UI rollback. Authentication/current authority do not.
  const caller=await teamFileCaller(request,false,false,true);if(caller instanceof NextResponse)return caller;
  const q=new URL(request.url).searchParams,teamId=q.get('team'),id=q.get('id'),key=q.get('key');
  if(!teamFileUUID(teamId)||(id===null)===(key===null)||id!==null&&!teamFileUUID(id)||key!==null&&!teamFileKey(key))throw new TeamFileError('invalid',400);
  return teamFileJSON(await call(caller,'status',{teamId,...(id?{id}:{key})}));
 }catch(error){return teamFileFailure(error);}
}
export async function POST(request:Request) {
 try{
  const caller=await teamFileCaller(request,true);if(caller instanceof NextResponse)return caller;
  const body=await teamFileBody(request);if(body.accountId!==caller.userId)throw new TeamFileError('accountChanged',403);
  if((body.action==='purge_team'||body.action==='preview'&&body.kind==='team')&&(process.env.WORK_TEAM_DELETE_ENABLED!=='true'||process.env.WORK_TEAM_CHAT_WRITES_TRACKED!=='true'))throw new TeamFileError('unavailable');
  if(body.action==='preview'){
   if(!teamFileUUID(body.teamId)||!teamFileUUID(body.id)||!['file','folder','team'].includes(String(body.kind)))throw new TeamFileError('invalid',400);
   return teamFileJSON(await call(caller,'preview',{teamId:body.teamId,kind:body.kind,id:body.id}));
  }
  if(!validTeamFilePurgeConfirmation(body,caller.userId))throw new TeamFileError('invalid',400);
  // Even a same-key completed replay acknowledges acceptance only. A fresh GET is the receipt.
  return teamFileJSON(await acceptTeamPurgeWithRestoreFence(caller,body,()=>call(caller,String(body.action),body)),202);
 }catch(error){return teamFileFailure(error);}
}

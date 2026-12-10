import 'server-only';
import {auth,clerkClient} from '@clerk/nextjs/server';
import {createHash} from 'node:crypto';
import {db} from '@/lib/db';
import {TeamFileError,type TeamFileCaller} from './work-team-file-api';
import {type TeamFilePurgeConfirmation} from './work-team-file-purge';
import {createTeamRestoreFence} from './work-team-restore-fence';
import {recordAppRestoreIntents} from './app-restore-ledger';
export async function revalidateRestoreSession(caller:TeamFileCaller){
 const current=await auth();
 if(current.userId!==caller.userId||!current.sessionId||createHash('sha256').update(current.sessionId).digest('hex')!==caller.sessionHash)throw new TeamFileError('accountChanged',403);
 const session=await (await clerkClient()).sessions.getSession(current.sessionId);
 if(session.id!==current.sessionId||session.userId!==caller.userId||session.status!=='active'||!Number.isFinite(session.expireAt)||session.expireAt<=Date.now())throw new TeamFileError('accountChanged',403);
}
async function rpc(name:string,caller:TeamFileCaller,p:TeamFilePurgeConfirmation,digest?:string){
 const {data,error}=await db.rpc(name,{p_actor:caller.userId,p_session_hash:caller.sessionHash,p,...(digest===undefined?{}:{p_scope_digest:digest})});
 if(error){const status=error.code==='PT404'?404:error.code==='42501'?403:error.code==='PT413'?413:['PT409','55P03'].includes(error.code??'')?409:['22023','22P02'].includes(error.code??'')?400:503;throw new TeamFileError(status===409?'changed':status===404?'notFound':status===403?'notAllowed':status===400?'invalid':'unavailable',status);}
 return data;
}
export async function acceptTeamPurgeWithRestoreFence(caller:TeamFileCaller,p:TeamFilePurgeConfirmation,accept:()=>Promise<unknown>){
 return createTeamRestoreFence({scope:(c,b)=>rpc('workspace_team_file_browser_collaboration_restore',c,b),recordMany:recordAppRestoreIntents,revalidate:()=>revalidateRestoreSession(caller),ack:(c,b,d)=>rpc('workspace_team_file_browser_collaboration_restore',c,b,d),accept})(caller,p);
}

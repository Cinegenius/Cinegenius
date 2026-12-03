import {NextResponse} from 'next/server';
import {db} from '@/lib/db';
import {TeamFileError,teamFileCaller,teamFileFailure,teamFileBody,teamFileJSON} from '@/lib/work-team-file-api';
import {teamFileUUID,teamFileKey} from '@/lib/work-team-files';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request:Request) {
 try{
  // Accepted jobs remain observable if product switches are rolled back.
  const caller=await teamFileCaller(request,true,false,true);if(caller instanceof NextResponse)return caller;
  const p=await teamFileBody(request);
  if(Object.keys(p).length!==5||p.version!==1||p.accountId!==caller.userId||!teamFileUUID(p.teamId)||!teamFileKey(p.requestKey)||p.uploadId!==null&&!teamFileUUID(p.uploadId))throw new TeamFileError('invalid',400);
  const r=await db.rpc('workspace_team_upload_disposition',{p_actor:caller.userId,p_session_hash:caller.sessionHash,p});
  if(r.error)throw new TeamFileError('unavailable');
  const d=r.data;
  if(!d||Object.keys(d).length!==8||d.version!==1||d.kind!=='team_upload_disposition'||d.readOnly!==true||d.accountId!==caller.userId||d.teamId!==p.teamId||d.requestKey!==p.requestKey||d.uploadId!==p.uploadId||!['unresolved','deleting','deleted'].includes(d.state))throw new TeamFileError('unavailable');
  return teamFileJSON(d);
 }catch(error){return teamFileFailure(error);}
}

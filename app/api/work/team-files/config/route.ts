import {NextRequest,NextResponse} from 'next/server';
import {teamFileCaller,teamFileFailure,teamFileJSON,teamFileRPC,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID,TEAM_FILE_BUCKET,TEAM_FILE_MAX_BYTES,TEAM_FILE_STORAGE_TOKEN_SECONDS} from '@/lib/work-team-files';

export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Native-v1 preflight: independent Storage-origin binding, never a signed URL. */
export async function GET(request:NextRequest) {
 try {
  const caller=await teamFileCaller(request);if(caller instanceof NextResponse)return caller;
  const teamId=request.nextUrl.searchParams.get('team');
  if(!teamFileUUID(teamId))throw new TeamFileError('invalid',400);
  const configured=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!configured)throw new TeamFileError();
  const storage=new URL(configured);
  if(storage.protocol!=='https:'||storage.username||storage.password||storage.search||storage.hash||storage.pathname!=='/'||![storage.origin,storage.origin+'/'].includes(configured))throw new TeamFileError();
  // The existing dispatcher rechecks the active team, account barrier and current
  // revisions under the same team lock as list/mutation. No new rights dispatcher.
  const state=await teamFileRPC(caller,'list',{teamId,folderId:null,cursor:null,trash:false});
  if(state.teamId!==teamId||!Number.isSafeInteger(state.teamRevision)||Number(state.teamRevision)<1||!Number.isSafeInteger(state.filesRevision)||Number(state.filesRevision)<1)throw new TeamFileError();
  return teamFileJSON({version:1,accountId:caller.userId,teamId,teamRevision:state.teamRevision,filesRevision:state.filesRevision,storageOrigin:storage.origin,bucket:TEAM_FILE_BUCKET,maxFileBytes:TEAM_FILE_MAX_BYTES,providerTokenSeconds:TEAM_FILE_STORAGE_TOKEN_SECONDS});
 }catch(error){return teamFileFailure(error);}
}

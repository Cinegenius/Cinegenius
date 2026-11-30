import {NextRequest,NextResponse} from 'next/server';
import {teamFileCaller,teamFileFailure,teamFileJSON,teamFileBody,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID,teamFileKey} from '@/lib/work-team-files';
import {teamFileCommit,teamFileInspect,teamFileUploadTicket} from '@/lib/work-team-file-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(request:NextRequest) {
 const caller=await teamFileCaller(request);if(caller instanceof NextResponse)return caller;
 try {
  const team=request.nextUrl.searchParams.get('team'),id=request.nextUrl.searchParams.get('id');
  if(!teamFileUUID(team)||!teamFileUUID(id))throw new TeamFileError('invalid',400);
  return teamFileJSON(await teamFileInspect(caller,team,id));
 }catch(error){return teamFileFailure(error);}
}
export async function POST(request:NextRequest) {
 const caller=await teamFileCaller(request,true);if(caller instanceof NextResponse)return caller;
 try {
  const body=await teamFileBody(request);
  if(body.accountId!==caller.userId)throw new TeamFileError('accountChanged',403);
  if(!teamFileUUID(body.teamId)||!teamFileUUID(body.uploadId)||!['commit','ticket'].includes(String(body.action))||body.action==='commit'&&!teamFileKey(body.key))throw new TeamFileError('invalid',400);
  return teamFileJSON(body.action==='ticket'?await teamFileUploadTicket(caller,body.teamId,body.uploadId):await teamFileCommit(caller,body.teamId,body.uploadId,String(body.key)));
 }catch(error){return teamFileFailure(error);}
}

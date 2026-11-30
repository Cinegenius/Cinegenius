import {NextRequest,NextResponse} from 'next/server';
import {teamFileCaller,teamFileFailure,teamFileJSON,teamFileRPC,teamFileBody,teamFileMutation,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
import {teamFileUploadTicket} from '@/lib/work-team-file-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest) {
 const caller=await teamFileCaller(request);if(caller instanceof NextResponse)return caller;
 try {
  const teamId=request.nextUrl.searchParams.get('team'),folderId=request.nextUrl.searchParams.get('folder'),cursor=request.nextUrl.searchParams.get('cursor'),trash=request.nextUrl.searchParams.get('trash');
  if(!teamFileUUID(teamId)||folderId!==null&&!teamFileUUID(folderId)||cursor!==null&&!teamFileUUID(cursor)||trash!==null&&!['true','false'].includes(trash))throw new TeamFileError('invalid',400);
  return teamFileJSON(await teamFileRPC(caller,'list',{teamId,folderId,cursor,trash:trash==='true'}));
 }catch(error){return teamFileFailure(error);}
}
export async function POST(request:NextRequest) {
 const caller=await teamFileCaller(request,true);if(caller instanceof NextResponse)return caller;
 try {
  const {action,p}=teamFileMutation(await teamFileBody(request),caller.userId);
  const result=await teamFileRPC(caller,action,p);
  if(action==='reserve') {
   if(!teamFileUUID(result.uploadId))throw new TeamFileError();
   return teamFileJSON(await teamFileUploadTicket(caller,String(p.teamId),result.uploadId));
  }
  return teamFileJSON(result);
 }catch(error){return teamFileFailure(error);}
}

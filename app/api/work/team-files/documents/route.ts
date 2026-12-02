import {NextRequest,NextResponse} from 'next/server';
import {teamDocumentCaller} from '@/lib/work-team-document-api';
import {teamDocumentFormat} from '@/lib/work-team-document-types';
import {teamFileBody,teamFileFailure,teamFileJSON,teamFileMutation,teamFileRPC,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUploadTicket} from '@/lib/work-team-file-server';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Explicitly negotiated list: legacy clients keep their original MIME catalogue. */
export async function GET(request:NextRequest) {
 try {
  const caller=await teamDocumentCaller(request);if(caller instanceof NextResponse)return caller;
  const teamId=request.nextUrl.searchParams.get('team'),folderId=request.nextUrl.searchParams.get('folder'),cursor=request.nextUrl.searchParams.get('cursor'),documentSearch=request.nextUrl.searchParams.get('q')??'',documentFileId=request.nextUrl.searchParams.get('file');
  if(documentSearch.length>160||/[\u0000-\u001f\u007f]/.test(documentSearch))throw new TeamFileError('invalid',400);
  if(!teamFileUUID(teamId)||folderId!==null&&!teamFileUUID(folderId)||cursor!==null&&!teamFileUUID(cursor)||documentFileId!==null&&(!teamFileUUID(documentFileId)||request.nextUrl.searchParams.getAll('file').length!==1))throw new TeamFileError('invalid',400);
  return teamFileJSON(await teamFileRPC(caller,'list',{teamId,folderId,cursor,trash:false,includeDocuments:true,documentSearch,documentFileId}));
 }catch(error){return teamFileFailure(error);}
}

export async function POST(request:NextRequest) {
 try {
  const caller=await teamDocumentCaller(request,true);if(caller instanceof NextResponse)return caller;
  const body=await teamFileBody(request),{action,p}=teamFileMutation(body,caller.userId,true);
  const keys=['teamId','teamRevision','key','folderId','folderRevision','fileId','fileRevision','name','mime','size','sha256'];
  if(action!=='reserve'||Object.keys(body).length!==3||!['accountId','action','p'].every(key=>Object.hasOwn(body,key))||Object.keys(p).length!==keys.length||!keys.every(key=>Object.hasOwn(p,key))||!teamDocumentFormat(String(p.name),String(p.mime)))throw new TeamFileError('invalid',400);
  const result=await teamFileRPC(caller,'reserve',p);if(!teamFileUUID(result.uploadId))throw new TeamFileError();
  return teamFileJSON(await teamFileUploadTicket(caller,String(p.teamId),result.uploadId));
 }catch(error){return teamFileFailure(error);}
}

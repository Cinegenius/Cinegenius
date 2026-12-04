import {NextRequest,NextResponse} from 'next/server';
import {teamDocumentCaller} from '@/lib/work-team-document-api';
import {TEAM_DOCUMENT_FORMATS} from '@/lib/work-team-document-types';
import {teamFileFailure,teamFileJSON,teamFileRPC,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:NextRequest) {
 try {
  const caller=await teamDocumentCaller(request);if(caller instanceof NextResponse)return caller;
  const teamId=request.nextUrl.searchParams.get('team');if(!teamFileUUID(teamId))throw new TeamFileError('invalid',400);
  const state=await teamFileRPC(caller,'list',{teamId,folderId:null,cursor:null,trash:false});
  if(state.teamId!==teamId||!Number.isSafeInteger(state.teamRevision)||Number(state.teamRevision)<1||!Number.isSafeInteger(state.filesRevision)||Number(state.filesRevision)<1)throw new TeamFileError();
  return teamFileJSON({version:1,kind:'team_document_config',accountId:caller.userId,teamId,teamRevision:state.teamRevision,filesRevision:state.filesRevision,formats:TEAM_DOCUMENT_FORMATS});
 }catch(error){return teamFileFailure(error);}
}

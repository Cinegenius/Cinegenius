import {NextRequest,NextResponse} from 'next/server';
import {teamDocumentCaller} from '@/lib/work-team-document-api';
import {teamDocumentFeatureFormats} from '@/lib/work-team-document-content';
import {teamFileFailure,teamFileJSON,teamFileRPC,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';

export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Optional discovery only. This response never authorizes a later upload or open. */
export async function GET(request:NextRequest) {
 try {
  const caller=await teamDocumentCaller(request);if(caller instanceof NextResponse)return caller;
  const query=request.nextUrl.searchParams,teamId=query.get('team');
  if(!teamFileUUID(teamId)||query.getAll('team').length!==1||Array.from(query.keys()).some(key=>key!=='team'))throw new TeamFileError('invalid',400);
  const state=await teamFileRPC(caller,'list',{teamId,folderId:null,cursor:null,trash:false});
  if(state.teamId!==teamId||!Number.isSafeInteger(state.teamRevision)||Number(state.teamRevision)<1||!Number.isSafeInteger(state.filesRevision)||Number(state.filesRevision)<1)throw new TeamFileError();
  return teamFileJSON({version:1,kind:'team_document_features',accountId:caller.userId,teamId,teamRevision:state.teamRevision,filesRevision:state.filesRevision,formats:teamDocumentFeatureFormats()});
 }catch(error){return teamFileFailure(error);}
}

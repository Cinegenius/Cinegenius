import {workingCaller,workingBody,workingFailure,NextResponse} from '@/lib/work-team-working-api';
import {workingDisposition} from '@/lib/work-team-working-server';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID,teamFileKey,teamFileHash} from '@/lib/work-team-files';
export const runtime='nodejs';
export async function POST(request:Request){try{const c=await workingCaller(request,true,true);if(c instanceof NextResponse)return c;const b=await workingBody(request,c.userId,['teamId','requestKey','sha256','bundleId']);if(!teamFileUUID(b.teamId)||!teamFileKey(b.requestKey)||!teamFileHash(b.sha256)||(b.bundleId!==null&&!teamFileUUID(b.bundleId)))throw new TeamFileError('invalid',400);return teamFileJSON(await workingDisposition(c,{teamId:b.teamId,requestKey:b.requestKey,sha256:b.sha256,bundleId:b.bundleId}));}catch(e){return workingFailure(e);}}

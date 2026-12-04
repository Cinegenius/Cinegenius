import {workingCaller,workingBody,workingFailure,NextResponse} from '@/lib/work-team-working-api';
import {workingRPC} from '@/lib/work-team-working-server';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID,teamFileKey,teamFileHash} from '@/lib/work-team-files';
export const runtime='nodejs';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){try{const c=await workingCaller(request,true,false);if(c instanceof NextResponse)return c;const {id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);const b=await workingBody(request,c.userId,['teamId','requestKey','sha256']);if(!teamFileUUID(b.teamId)||!teamFileKey(b.requestKey)||!teamFileHash(b.sha256))throw new TeamFileError('invalid',400);return teamFileJSON(await workingRPC(c,'resume',{teamId:b.teamId,requestKey:b.requestKey,sha256:b.sha256,bundleId:id}));}catch(e){return workingFailure(e);}}

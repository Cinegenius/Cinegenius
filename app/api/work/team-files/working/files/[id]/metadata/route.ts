import {workingCaller,workingFailure,workingQuery,NextResponse} from '@/lib/work-team-working-api';
import {workingRPC} from '@/lib/work-team-working-server';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{const c=await workingCaller(request);if(c instanceof NextResponse)return c;const {id}=await params,teamId=workingQuery(request,['team']).get('team');if(!teamFileUUID(id)||!teamFileUUID(teamId))throw new TeamFileError('invalid',400);return teamFileJSON(await workingRPC(c,'select',{teamId,fileId:id}));}catch(e){return workingFailure(e);}}

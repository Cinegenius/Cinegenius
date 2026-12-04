import {workingCaller,workingFailure,workingQuery,NextResponse} from '@/lib/work-team-working-api';
import {workingTransfer} from '@/lib/work-team-working-server';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{const c=await workingCaller(request,false,true);if(c instanceof NextResponse)return c;const {id}=await params,u={searchParams:workingQuery(request,['team'])},teamId=u.searchParams.get('team');if(!teamFileUUID(id)||!teamFileUUID(teamId)||Array.from(u.searchParams.keys()).some(k=>k!=='team'))throw new TeamFileError('invalid',400);return teamFileJSON(await workingTransfer.status(c,teamId,id));}catch(e){return workingFailure(e);}}

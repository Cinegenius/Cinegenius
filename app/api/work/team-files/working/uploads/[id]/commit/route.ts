import {workingCaller,workingBody,workingSelection,workingFailure,NextResponse} from '@/lib/work-team-working-api';
import {workingTransfer} from '@/lib/work-team-working-server';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){try{const c=await workingCaller(request,true);if(c instanceof NextResponse)return c;const {id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);const b=await workingBody(request,c.userId,['teamId','assetId']),p=workingSelection(b);return teamFileJSON(await workingTransfer.commit(c,p.teamId,id,p.assetId));}catch(e){return workingFailure(e);}}

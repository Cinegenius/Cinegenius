import {workingCaller,workingBody,workingBegin,workingFailure,workingQuery,NextResponse} from '@/lib/work-team-working-api';
import {workingRPC,workingTransfer} from '@/lib/work-team-working-server';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';
export async function GET(request:Request){try{const c=await workingCaller(request);if(c instanceof NextResponse)return c;const q=workingQuery(request,['team','folder','cursor','search']),teamId=q.get('team'),folderId=q.get('folder'),cursor=q.get('cursor'),search=q.get('search');if(!teamFileUUID(teamId)||(folderId!==null&&!teamFileUUID(folderId))||(cursor!==null&&!teamFileUUID(cursor))||(search!==null&&(search.length>160||/[\u0000-\u001f\u007f]/u.test(search))))throw new TeamFileError('invalid',400);return teamFileJSON(await workingRPC(c,'list',{teamId,folderId,cursor,search}));}catch(e){return workingFailure(e);}}
export async function POST(request:Request){try{const c=await workingCaller(request,true);if(c instanceof NextResponse)return c;const b=await workingBody(request,c.userId,['p']);return teamFileJSON(await workingTransfer.begin(c,workingBegin(b.p)));}catch(e){return workingFailure(e);}}

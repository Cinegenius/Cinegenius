import {NextResponse} from 'next/server';
import {browserWorkingCaller} from '@/lib/workspace-browser-server';
import {browserLibraryRPC,browserLibraryMutation,browserLibraryTransfer} from '@/lib/workspace-browser-library-server';
import {workingBody,workingQuery,workingFailure} from '@/lib/work-team-working-api';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){try{
 const c=await browserWorkingCaller(request);if(c instanceof NextResponse)return c;const{id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);
 const q=workingQuery(request,['folder','cursor','search']),folderId=q.get('folder'),cursor=q.get('cursor'),search=q.get('search')??'';
 if(folderId!==null&&!teamFileUUID(folderId)||cursor!==null&&!teamFileUUID(cursor)||search.length>160)throw new TeamFileError('invalid',400);
 return teamFileJSON(await browserLibraryRPC(c,id,'list',{folderId,cursor,search}));
}catch(e){return workingFailure(e);}}
export async function POST(request:Request,{params}:Context){try{
 const c=await browserWorkingCaller(request,true);if(c instanceof NextResponse)return c;const{id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);
 const b=await workingBody(request,c.userId,['action','p']);if(typeof b.action!=='string'||!b.p||typeof b.p!=='object'||Array.isArray(b.p))throw new TeamFileError('invalid',400);
 const p=browserLibraryMutation(b.action,b.p as Record<string,unknown>);
 return teamFileJSON(['ticket','inspect','commit'].includes(b.action)?await browserLibraryTransfer(c,id,b.action,p):await browserLibraryRPC(c,id,b.action,p));
}catch(e){return workingFailure(e);}}

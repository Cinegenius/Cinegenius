import {NextResponse} from 'next/server';import {toolCaller,toolWorkingBytes} from '@/lib/workspace-tool-document-server';import {workingQuery,workingFailure} from '@/lib/work-team-working-api';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string;fileId:string}>}){try{const c=await toolCaller(request);if(c instanceof NextResponse)return c;const{id,fileId}=await params;return await toolWorkingBytes(c,id,fileId,workingQuery(request,['version','revision','asset']));}catch(e){return workingFailure(e);}}

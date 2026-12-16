import {NextResponse} from 'next/server';
import {toolJSON,toolCaller,toolEnvelope,toolRPC,toolOpen,toolId,workingShape} from '@/lib/workspace-tool-document-server';
import {workingQuery,workingFailure} from '@/lib/work-team-working-api';
import {TeamFileError} from '@/lib/work-team-file-api';
import {teamFileKey} from '@/lib/work-team-files';
export const runtime='nodejs';export const dynamic='force-dynamic';type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){try{const c=await toolCaller(request);if(c instanceof NextResponse)return c;workingQuery(request,[]);const{id}=await params;return toolJSON(c,await toolOpen(c,id));}catch(e){return workingFailure(e);}}
export async function POST(request:Request,{params}:Context){try{const c=await toolCaller(request,true);if(c instanceof NextResponse)return c;const{id}=await params;toolId(id);const b=await toolEnvelope(request,c.userId,[['action','p']]);if(b.action!=='rename')throw new TeamFileError('invalid',400);const p=workingShape(b.p,['key','revision','title']);if(!teamFileKey(p.key)||!Number.isSafeInteger(p.revision)||Number(p.revision)<1||typeof p.title!=='string')throw new TeamFileError('invalid',400);return toolJSON(c,await toolRPC(c,'rename',{...p,documentId:id}));}catch(e){return workingFailure(e);}}

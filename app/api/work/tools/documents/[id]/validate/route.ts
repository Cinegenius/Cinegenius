import {NextResponse} from 'next/server';
import {browserOriginalBody,browserValidateSource} from '@/lib/workspace-browser-server';
import {workingQuery,workingFailure} from '@/lib/work-team-working-api';
import {TeamFileError} from '@/lib/work-team-file-api';
import {workspaceSourceMime,workspaceSHA256} from '@/lib/workspace-browser-document';
import {toolJSON,toolCaller,toolOpen} from '@/lib/workspace-tool-document-server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){try{const c=await toolCaller(request,true);if(c instanceof NextResponse)return c;const {id}=await params;await toolOpen(c,id);const tool=workingQuery(request,['tool']).get('tool');if(tool!=='plans'&&tool!=='shotmaker'||request.headers.get('content-type')!==workspaceSourceMime(tool))throw new TeamFileError('invalid',400);if(Number(request.headers.get('content-length'))>4*1024*1024)throw new TeamFileError('tooLarge',413);const bytes=await browserOriginalBody(request);if(bytes.length>4*1024*1024)throw new TeamFileError('tooLarge',413);const info=browserValidateSource(tool,bytes);return toolJSON(c,{version:1,accountId:c.userId,info,sha256:await workspaceSHA256(bytes),size:bytes.length});}catch(e){return workingFailure(e);}}

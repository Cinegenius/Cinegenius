import {NextResponse} from 'next/server';
import {toolJSON,toolCaller,toolAccounts} from '@/lib/workspace-tool-document-server';
import {workingQuery,workingFailure} from '@/lib/work-team-working-api';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){try{const c=await toolCaller(request);if(c instanceof NextResponse)return c;const q=workingQuery(request,['search','cursor']);return toolJSON(c,await toolAccounts(c,q.get('search')??'',q.get('cursor')??undefined));}catch(e){return workingFailure(e);}}

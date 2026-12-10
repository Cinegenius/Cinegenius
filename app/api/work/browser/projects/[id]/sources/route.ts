import {NextResponse} from 'next/server';
import {browserWorkingCaller} from '@/lib/workspace-browser-server';
import {workingQuery,workingFailure} from '@/lib/work-team-working-api';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
import {projectReferencesRPC,searchProjectSources} from '@/lib/workspace-project-server';
import type {WorkspaceProjectSourceKind} from '@/lib/workspace-project-types';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{
 const c=await browserWorkingCaller(request);if(c instanceof NextResponse)return c;const{id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);
 const q=workingQuery(request,['kind','search','cursor','own']);if(q.has('own')&&!['true','false'].includes(q.get('own')??''))throw new TeamFileError('invalid',400);
 await projectReferencesRPC(c,id,'project');
 const r=await searchProjectSources(c,{kind:q.get('kind') as WorkspaceProjectSourceKind,search:q.get('search')??'',cursor:q.get('cursor')??undefined,own:q.get('own')==='true'});
 await projectReferencesRPC(c,id,'project');return teamFileJSON({version:1,accountId:c.userId,...r});
}catch(e){return workingFailure(e);}}

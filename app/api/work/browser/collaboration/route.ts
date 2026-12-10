import {NextResponse} from 'next/server';
import {browserWorkingCaller} from '@/lib/workspace-browser-server';
import {workingBody,workingQuery,workingFailure} from '@/lib/work-team-working-api';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
import {projectRPC,projectKeys,projectMutationFields,projectRevision,projectAccountId,resolveProjectSources} from '@/lib/workspace-project-server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){try{
 const c=await browserWorkingCaller(request);if(c instanceof NextResponse)return c;
 const q=workingQuery(request,['projectId']),id=q.get('projectId');
 if(!id)return teamFileJSON(await projectRPC(c,'invitations',{}));
 if(!teamFileUUID(id))throw new TeamFileError('invalid',400);
 const r=await projectRPC(c,'members',{projectId:id}),members=r.members as Array<{userId:string;role:string;status:string}>;
 if(!Array.isArray(members)||members.length>50)throw new TeamFileError();
 const sources=await resolveProjectSources(c,members.map(m=>({kind:'crew',sourceId:m.userId})));
 const fresh=await projectRPC(c,'members',{projectId:id});
 if(JSON.stringify(fresh.members)!==JSON.stringify(r.members))throw new TeamFileError('changed',409);
 return teamFileJSON({version:1,accountId:c.userId,project:fresh.project,members:members.map(m=>{const p=sources.get('crew:'+m.userId);return{...m,profile:p?{name:p.title,href:p.href,image:p.image}:null};})});
}catch(e){return workingFailure(e);}}
export async function POST(request:Request){try{
 const c=await browserWorkingCaller(request,true);if(c instanceof NextResponse)return c;
 const b=await workingBody(request,c.userId,['action','p']),action=String(b.action),p=b.p as Record<string,unknown>;
 if(!p||typeof p!=='object'||Array.isArray(p)||!['invite','accept','decline','leave','remove','set_role'].includes(action)||!teamFileUUID(p.projectId))throw new TeamFileError('invalid',400);
 projectKeys(p,['projectId','revision','key',...(['invite','set_role'].includes(action)?['userId','role']:action==='remove'?['userId']:[])]);projectMutationFields(p);projectRevision(p.revision);
 if(['invite','remove','set_role'].includes(action)&&!projectAccountId(p.userId)||['invite','set_role'].includes(action)&&!['manager','editor','viewer'].includes(String(p.role)))throw new TeamFileError('invalid',400);
 if(action==='invite'){
  const source=(await resolveProjectSources(c,[{kind:'crew',sourceId:String(p.userId)}])).get('crew:'+p.userId);
  if(!source?.canInvite)throw new TeamFileError('notAllowed',403);
  p.targetAllowed=true;
 }
 const r=await projectRPC(c,action,p);return teamFileJSON({version:1,accountId:c.userId,project:r.project});
}catch(e){return workingFailure(e);}}

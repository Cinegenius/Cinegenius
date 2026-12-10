import {NextResponse} from 'next/server';
import {browserWorkingCaller} from '@/lib/workspace-browser-server';
import {workingBody,workingQuery,workingFailure} from '@/lib/work-team-working-api';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID} from '@/lib/work-team-files';
import {projectReferencesRPC,projectReferenceProjection,projectKeys,projectMutationFields,projectRevision,projectSourceKey,resolveProjectSources} from '@/lib/workspace-project-server';
type Context={params:Promise<{id:string}>};
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:Context){try{
 const c=await browserWorkingCaller(request);if(c instanceof NextResponse)return c;const{id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);
 const q=workingQuery(request,['cursor','kind']),cursor=q.get('cursor'),kind=q.get('kind');if(cursor&&!teamFileUUID(cursor)||kind&&!['crew','location','marketplace'].includes(kind))throw new TeamFileError('invalid',400);
 const r=await projectReferencesRPC(c,id,'list',{cursor,kind}),references=await projectReferenceProjection(c,r.references),fresh=await projectReferencesRPC(c,id,'project');
 return teamFileJSON({...fresh,references,nextCursor:r.nextCursor});
}catch(e){return workingFailure(e);}}
export async function POST(request:Request,{params}:Context){try{
 const c=await browserWorkingCaller(request,true);if(c instanceof NextResponse)return c;const{id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);
 const b=await workingBody(request,c.userId,['action','p']),action=String(b.action),p=b.p as Record<string,unknown>;
 if(!p||typeof p!=='object'||Array.isArray(p)||!['add','update','remove'].includes(action))throw new TeamFileError('invalid',400);
 projectKeys(p,action==='add'?['key','kind','sourceId','role','note']:action==='update'?['key','id','revision','role','note']:['key','id','revision']);projectMutationFields(p);
 if(action!=='remove'&&(typeof p.role!=='string'||p.role.length>120||/[\u0000-\u001f\u007f]/.test(p.role)||typeof p.note!=='string'||p.note.length>4000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(p.note)))throw new TeamFileError('invalid',400);
 if(action!=='add'){if(!teamFileUUID(p.id))throw new TeamFileError('invalid',400);projectRevision(p.revision);}
 const rights=await projectReferencesRPC(c,id,'project');if(rights.canEdit!==true)throw new TeamFileError('notAllowed',403);
 if(action==='add'){
  if(!projectSourceKey(p))throw new TeamFileError('invalid',400);
  if(p.kind!=='crew')p.sourceId=p.sourceId.toLowerCase();
  const sources=await resolveProjectSources(c,[{kind:p.kind,sourceId:p.sourceId}]);if(!sources.has(p.kind+':'+p.sourceId))throw new TeamFileError('notFound',404);p.sourceAllowed=true;
 }
 const r=await projectReferencesRPC(c,id,action,p);
 if(action==='remove')return teamFileJSON({version:1,accountId:c.userId,removed:true});
 const [reference]=await projectReferenceProjection(c,[r.reference]);await projectReferencesRPC(c,id,'project');return teamFileJSON({version:1,accountId:c.userId,reference});
}catch(e){return workingFailure(e);}}

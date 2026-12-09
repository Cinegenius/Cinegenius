import {NextResponse} from 'next/server';
import {browserWorkingCaller,browserProjectRPC,browserProjectStorage,browserWorkingRPC,browserTransfer} from '@/lib/workspace-browser-server';
import {workingBody,workingQuery,workingFailure,workingBegin,workingShape} from '@/lib/work-team-working-api';
import {teamFileJSON,TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID,teamFileName,teamFileKey} from '@/lib/work-team-files';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){try{const c=await browserWorkingCaller(request);if(c instanceof NextResponse)return c;const {id}=await params,q=workingQuery(request,['folder','cursor','search']),folderId=q.get('folder'),cursor=q.get('cursor'),search=q.get('search');if(!teamFileUUID(id)||folderId!==null&&!teamFileUUID(folderId)||cursor!==null&&!teamFileUUID(cursor)||search!==null&&(search.length>160||/[\u0000-\u001f\u007f]/u.test(search)))throw new TeamFileError('invalid',400);return teamFileJSON(await browserProjectRPC(c,'list',{projectId:id,folderId,cursor,search}));}catch(e){return workingFailure(e);}}
export async function POST(request:Request,{params}:Context){try{
 const c=await browserWorkingCaller(request,true);if(c instanceof NextResponse)return c;const {id}=await params;if(!teamFileUUID(id))throw new TeamFileError('invalid',400);
 const b=await workingBody(request,c.userId,['action','p']),action=String(b.action),teamId=await browserProjectStorage(c,id),transfer=browserTransfer(id);let result;
 if(action==='begin'){
  const p=workingBegin(b.p);if(p.teamId!==teamId||!['plans','shotmaker'].includes(String(p.tool)))throw new TeamFileError('invalid',400);result=await transfer.begin(c,p);
 }else if(['ticket','commit'].includes(action)){
  const p=workingShape(b.p,['bundleId','assetId']);if(!teamFileUUID(p.bundleId)||p.assetId!==null&&!teamFileUUID(p.assetId))throw new TeamFileError('invalid',400);
  result=action==='ticket'?await transfer.ticket(c,teamId,p.bundleId,p.assetId as string|null):await transfer.commit(c,teamId,p.bundleId,p.assetId as string|null);
 }else if(action==='status'){
  const p=workingShape(b.p,['bundleId']);if(!teamFileUUID(p.bundleId))throw new TeamFileError('invalid',400);result=await transfer.status(c,teamId,p.bundleId);
 }else if(action==='select'){
  const p=workingShape(b.p,['fileId']);if(!teamFileUUID(p.fileId))throw new TeamFileError('invalid',400);result=await browserWorkingRPC(c,id,'select',{teamId,fileId:p.fileId});
 }else if(action==='create_folder'){
  const p=workingShape(b.p,['key','teamRevision','parentId','name']);if(!teamFileKey(p.key)||!teamFileName(p.name)||p.parentId!==null&&!teamFileUUID(p.parentId)||!Number.isSafeInteger(p.teamRevision)||Number(p.teamRevision)<1)throw new TeamFileError('invalid',400);
  result=await browserProjectRPC(c,'create_folder',{...p,projectId:id});
 }else if(action==='resolve'){
  const p=workingShape(b.p,['requestKey','sha256']);if(!teamFileKey(p.requestKey)||typeof p.sha256!=='string'||!/^[a-f0-9]{64}$/.test(p.sha256))throw new TeamFileError('invalid',400);result=await browserWorkingRPC(c,id,'resolve',{...p,teamId});
 }else if(action==='resume'){
  const p=workingShape(b.p,['bundleId','requestKey','sha256']);if(!teamFileUUID(p.bundleId)||!teamFileKey(p.requestKey)||typeof p.sha256!=='string'||!/^[a-f0-9]{64}$/.test(p.sha256))throw new TeamFileError('invalid',400);result=await browserWorkingRPC(c,id,'resume',{...p,teamId});
 }else throw new TeamFileError('invalid',400);
 return teamFileJSON(result);
}catch(e){return workingFailure(e);}}

import {NextResponse} from 'next/server';
import {toolJSON,toolCaller,toolEnvelope,toolOpen,toolTransferRPC,toolWorkingTransfer,toolWorkingBytes,toolId,workingShape} from '@/lib/workspace-tool-document-server';
import {workingQuery,workingFailure,workingBegin,workingSelection} from '@/lib/work-team-working-api';
import {TeamFileError} from '@/lib/work-team-file-api';
import {teamFileUUID,teamFileKey,teamFileHash} from '@/lib/work-team-files';
import {WORKING_TOOLS,WORKING_MAX_MANIFEST_BYTES,WORKING_MAX_ASSET_BYTES,WORKING_MAX_TOTAL_BYTES} from '@/lib/work-team-working-content';
import {teamDocumentFeatureFormats} from '@/lib/work-team-document-content';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
type Context={params:Promise<{id:string;parts?:string[]}>};
export async function GET(request:Request,{params}:Context){try{
 const c=await toolCaller(request);if(c instanceof NextResponse)return c;const{id,parts=[]}=await params;toolId(id);const o=await toolOpen(c,id),team=o.transferContext.teamId,path=parts.join('/');
 if(parts[0]==='files'&&parts.length===2)return toolWorkingBytes(c,id,parts[1],workingQuery(request,['team','version','revision','asset']));
 const q=workingQuery(request,path===''?['team','folder','cursor','search']:['team']);if(q.has('team')&&q.get('team')!==team)throw new TeamFileError('notFound',404);
 if(path==='config'||path==='features'){
  const r=await toolTransferRPC(c,id,'working','list',{teamId:team}),s=r.listing as Record<string,unknown>;
  if(path==='features')return toolJSON(c,{version:1,kind:'team_document_features',accountId:c.userId,teamId:team,teamRevision:s.teamRevision,filesRevision:s.filesRevision,formats:teamDocumentFeatureFormats()});
  const origin=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??'');if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.hash||origin.search)throw new TeamFileError();
  return toolJSON(c,{version:1,kind:'team_working_config',accountId:c.userId,teamId:team,teamRevision:s.teamRevision,filesRevision:s.filesRevision,tools:WORKING_TOOLS,storageOrigin:origin.origin,manifest:{format:'cinegenius.team-working-document',version:1,mime:'application/vnd.cinegenius.team-working+json',maxBytes:WORKING_MAX_MANIFEST_BYTES,maxAssets:1000,maxAssetBytes:WORKING_MAX_ASSET_BYTES,maxTotalBytes:WORKING_MAX_TOTAL_BYTES}});
 }
 if(parts[0]==='uploads'&&parts.length===2){toolId(parts[1]);return toolJSON(c,await toolWorkingTransfer(id).status(c,team,parts[1]));}
 if(parts[0]==='files'&&parts.length===3&&parts[2]==='metadata'){toolId(parts[1]);return toolJSON(c,await toolTransferRPC(c,id,'working','select',{teamId:team,fileId:parts[1]}));}
 if(path!=='')throw new TeamFileError('notFound',404);
 const folderId=q.get('folder'),cursor=q.get('cursor'),search=q.get('search');if(folderId!==null&&folderId!==o.transferContext.folderId||cursor!==null&&!teamFileUUID(cursor)||search!==null&&(search.length>160||/[\u0000-\u001f\u007f]/.test(search)))throw new TeamFileError('invalid',400);
 const r=await toolTransferRPC(c,id,'working','list',{teamId:team,folderId:folderId??o.transferContext.folderId,cursor,search});return toolJSON(c,q.has('team')?r.listing:r);
}catch(e){return workingFailure(e);}}
export async function POST(request:Request,{params}:Context){try{
 const c=await toolCaller(request,true);if(c instanceof NextResponse)return c;const{id,parts=[]}=await params;toolId(id);const path=parts.join('/'),o=await toolOpen(c,id),team=o.transferContext.teamId;let r;
 if(path===''){
  const b=await toolEnvelope(request,c.userId,[['action','p'],['p']]),action=b.action??'begin';
  if(action==='begin'){const p=workingBegin(b.p);if(p.teamId!==team)throw new TeamFileError('notFound',404);r=await toolWorkingTransfer(id).begin(c,p);}
  else if(action==='select'){const p=workingShape(b.p,['fileId']);toolId(p.fileId);r=await toolTransferRPC(c,id,'working','select',{teamId:team,...p});}
  else if(action==='status'){const p=workingShape(b.p,['bundleId']);toolId(p.bundleId);r=await toolWorkingTransfer(id).status(c,team,p.bundleId);}
  else if(['ticket','commit'].includes(String(action))){const p=workingShape(b.p,['bundleId','assetId']);toolId(p.bundleId);if(p.assetId!==null)toolId(p.assetId);r=action==='ticket'?await toolWorkingTransfer(id).ticket(c,team,p.bundleId,p.assetId as string|null):await toolWorkingTransfer(id).commit(c,team,p.bundleId,p.assetId as string|null);}
  else if(['resolve','resume'].includes(String(action))){const p=workingShape(b.p,action==='resolve'?['requestKey','sha256']:['bundleId','requestKey','sha256']);if(!teamFileKey(p.requestKey)||!teamFileHash(p.sha256))throw new TeamFileError('invalid',400);if(action==='resume')toolId(p.bundleId);r=await toolTransferRPC(c,id,'working',String(action),{teamId:team,...p});}
  else throw new TeamFileError('invalid',400);
 }else if(parts[0]==='uploads'&&parts.length===3&&['ticket','commit','resume'].includes(parts[2])){
  toolId(parts[1]);const a=parts[2],b=await toolEnvelope(request,c.userId,[a==='resume'?['teamId','requestKey','sha256']:['teamId','assetId']]);if(b.teamId!==team)throw new TeamFileError('notFound',404);
  if(a==='resume'){if(!teamFileKey(b.requestKey)||!teamFileHash(b.sha256))throw new TeamFileError('invalid',400);r=await toolTransferRPC(c,id,'working','resume',{teamId:team,bundleId:parts[1],requestKey:b.requestKey,sha256:b.sha256});}
  else {const p=workingSelection(b);r=a==='ticket'?await toolWorkingTransfer(id).ticket(c,team,parts[1],p.assetId):await toolWorkingTransfer(id).commit(c,team,parts[1],p.assetId);}
 }else if(path==='uploads/resolve'||path==='uploads/disposition'){
  const a=parts[1],b=await toolEnvelope(request,c.userId,[a==='resolve'?['teamId','requestKey','sha256']:['teamId','requestKey','sha256','bundleId']]);if(b.teamId!==team||!teamFileKey(b.requestKey)||!teamFileHash(b.sha256)||a==='disposition'&&b.bundleId!==null&&!teamFileUUID(b.bundleId))throw new TeamFileError('invalid',400);r=await toolTransferRPC(c,id,'working',a,{teamId:team,requestKey:b.requestKey,sha256:b.sha256,...(a==='disposition'?{bundleId:b.bundleId}:{})});
 }else throw new TeamFileError('notFound',404);
 return toolJSON(c,r);
}catch(e){return workingFailure(e);}}

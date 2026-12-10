import 'server-only';
import {db} from '@/lib/db';
import {TeamFileError,type TeamFileCaller} from './work-team-file-api';
import {createWorkingTransfer} from './work-team-working-transfer';
import {validateWorkingImage} from './work-team-working-images';
import {validateTeamDocumentContent} from './work-team-document-content';
import {workspaceCheckSource,workspaceSourceInfo,workspaceReadManifest,workspaceSourceMime,WORKSPACE_ORIGINAL_LIMIT} from './workspace-browser-document';
import type {WorkspaceSourceManifest} from './workspace-browser-document';
import type {WorkspaceBrowserTool} from './workspace-browser-types';
import {workspaceBrowserCaller} from './workspace-browser-access-server';
import {NextResponse} from 'next/server';
import {teamFileFailure} from './work-team-file-api';

type Row=Record<string,unknown>;
export async function browserWorkingCaller(request:Request,mutation=false){
 const c=await workspaceBrowserCaller(request,mutation);if(c instanceof NextResponse)return c;
 if(['WORK_TEAM_FILES_ENABLED','WORK_TEAM_WORKING_ENABLED','WORK_TEAM_DOCUMENTS_ENABLED'].some(k=>process.env[k]!=='true'))return teamFileFailure(new TeamFileError());return c;
}
function rpcError(error:{code?:string}) {
 const status=error.code==='PT404'?404:error.code==='42501'?403:error.code==='PT410'?410:error.code==='PT413'?413:['PT409','55P03','23505'].includes(error.code??'')?409:['22023','22P02','23514','23502'].includes(error.code??'')?400:503;
 return new TeamFileError(status===409?'changed':status===410?'expired':status===413?'tooLarge':status===404?'notFound':status===403?'notAllowed':status===400?'invalid':'unavailable',status);
}
async function rpc(name:string,c:TeamFileCaller,args:Row){
 const {data,error}=await db.rpc(name,{p_actor:c.userId,p_session_hash:c.sessionHash,...args});
 if(error)throw rpcError(error);
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||data.accountId!==c.userId)throw new TeamFileError();return data as Row;
}
export const browserProjectRPC=(c:TeamFileCaller,action:string,p:Row)=>rpc('workspace_team_file_browser_collaboration_v1',c,{p_action:action,p});
export function browserWorkingRPC(c:TeamFileCaller,projectId:string,action:string,p:Row){return rpc('workspace_team_file_browser_collaboration_working',c,{p_project:projectId,p_action:action,p});}
export async function browserProjectStorage(c:TeamFileCaller,projectId:string){
 const r=await browserProjectRPC(c,'project',{projectId});if(typeof r.storageTeamId!=='string')throw new TeamFileError();return r.storageTeamId;
}
async function download(bucket:string,path:string){
 const r=await db.storage.from(bucket).download(path);if(r.error||!r.data)throw new TeamFileError('uploadNotConfirmed',409);
 if(r.data.size<1||r.data.size>WORKSPACE_ORIGINAL_LIMIT)throw new TeamFileError('invalid',400);return new Uint8Array(await r.data.arrayBuffer());
}
export function browserTransfer(projectId:string){
 return createWorkingTransfer({
  rpc:(c,action,p)=>browserWorkingRPC(c,projectId,action,p),storageOrigin:process.env.NEXT_PUBLIC_SUPABASE_URL??'',validateImage:validateWorkingImage,download,
  async sign(bucket,path){const r=await db.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});if(r.error||!r.data)throw new TeamFileError();return r.data;},
  async validateManifest(c,teamId,bundleId,manifest){
   if(!['plans','shotmaker'].includes(manifest.tool))throw new TeamFileError('invalid',400);
   const asset=manifest.assets[0];if(!asset||manifest.assets.length!==1)throw new TeamFileError('invalid',400);
   const p={teamId,bundleId,assetId:asset.id},first=await browserWorkingRPC(c,projectId,'source_read',p),o=first.object as Row;
   if(!o||o.bucket!=='workspace-team-files'||o.mime!==asset.mime||o.size!==asset.size||o.sha256!==asset.sha256||typeof o.path!=='string')throw new TeamFileError('invalid',400);
   const bytes=await download(String(o.bucket),o.path);
   const framing:WorkspaceSourceManifest={format:'cinegenius.team-working-document',version:1,tool:manifest.tool as WorkspaceBrowserTool,sourceID:manifest.sourceId,title:manifest.title,assets:[{...asset,role:'source'}],document:{sourceAssetID:String(manifest.document.sourceAssetID)}};
   try{await workspaceCheckSource(framing,bytes);browserValidateSource(manifest.tool as WorkspaceBrowserTool,bytes);}catch{throw new TeamFileError('invalid',400);}
   const fresh=await browserWorkingRPC(c,projectId,'source_read',p);if(JSON.stringify(fresh.object)!==JSON.stringify(o))throw new TeamFileError('changed',409);
  },
 });
}
export function browserValidateSource(tool:WorkspaceBrowserTool,bytes:Uint8Array){
 try{validateTeamDocumentContent(Buffer.from(bytes),tool==='plans'?'source.cgplan':'source.cgshot',workspaceSourceMime(tool));const info=workspaceSourceInfo(bytes);if(info.tool!==tool)throw Error('invalid');return info;}catch{throw new TeamFileError('invalid',400);}
}
export async function browserOriginalBody(request:Request){
 if(Number(request.headers.get('content-length'))>WORKSPACE_ORIGINAL_LIMIT)throw new TeamFileError('tooLarge',413);
 const r=request.body?.getReader();if(!r)throw new TeamFileError('invalid',400);const parts:Uint8Array[]=[];let n=0;
 for(;;){const v=await r.read();if(v.done)break;n+=v.value.length;if(n>WORKSPACE_ORIGINAL_LIMIT){await r.cancel();throw new TeamFileError('tooLarge',413);}parts.push(v.value);}
 const out=new Uint8Array(n);let offset=0;for(const part of parts){out.set(part,offset);offset+=part.length;}return out;
}
// Read-side envelope is inspected again before the browser opens original assets.
export const browserInspectManifest=workspaceReadManifest;

import 'server-only';
import {clerkClient} from '@clerk/nextjs/server';
import {NextResponse} from 'next/server';
import {db} from '@/lib/db';
import {teamFileCaller,TeamFileError,type TeamFileCaller,TEAM_FILE_HEADERS,teamFileJSON} from './work-team-file-api';
import {workingShape} from './work-team-working-api';
import {teamFileUUID} from './work-team-files';
import {createWorkingTransfer} from './work-team-working-transfer';
import {validateWorkingImage} from './work-team-working-images';
import {browserLibraryTransfer,browserLibraryDownload} from './workspace-browser-library-server';
import {parseTeamDocumentJSON} from './work-team-document-json';
import {workspaceCheckSource} from './workspace-browser-document';
import {resolveProjectSources,projectAccountId} from './workspace-project-server';
import type {ToolDocumentOpen} from './workspace-tool-document-types';
type Row=Record<string,unknown>;
export function toolJSON(c:TeamFileCaller,value:unknown,status=200){const r=teamFileJSON(value,status);r.headers.set('X-Team-Account',c.userId);return r;}
function profileImage(v:unknown):string|null{if(typeof v!=='string'||/[\\\u0000-\u001f\u007f]/.test(v))return null;try{const u=new URL(v,'https://tools.invalid');return u.origin==='https://tools.invalid'&&!u.hash&&/^\/(?:api\/(?:media|profile)\/|avatars\/)/.test(u.pathname)&&u.pathname+u.search===v?v:null;}catch{return null;}}

export async function toolRegistered(userId:string):Promise<boolean>{
 if(!projectAccountId(userId))return false;
 try{const u=await(await clerkClient()).users.getUser(userId);return u.id===userId&&!u.banned&&!u.locked;}catch(e){if(typeof e==='object'&&e!==null&&'status' in e&&e.status===404)return false;throw new TeamFileError();}
}
/** Separate registered-account tools gate; legacy browser pilot stays exact. */
export async function toolCaller(request:Request,mutation=false,download=false){
 if(['WORK_TEAM_FILES_ENABLED','WORK_TEAM_WORKING_ENABLED','WORK_TEAM_DOCUMENTS_ENABLED'].some(k=>process.env[k]!=='true'))throw new TeamFileError();
 const c=await teamFileCaller(request,mutation,download);if(c instanceof NextResponse)return c;
 if(!await toolRegistered(c.userId))throw new TeamFileError('notAllowed',403);return c;
}
export async function toolEnvelope(request:Request,account:string,variants:string[][]){
 if(Number(request.headers.get('content-length'))>512*1024)throw new TeamFileError('tooLarge',413);
 const reader=request.body?.getReader();if(!reader)throw new TeamFileError('invalid',400);const chunks:Uint8Array[]=[];let size=0;
 for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>512*1024){await reader.cancel();throw new TeamFileError('tooLarge',413);}chunks.push(x.value);}
 let v:unknown;try{v=parseTeamDocumentJSON(Buffer.concat(chunks),{maxBytes:512*1024,maxDepth:12,maxKeys:12000});}catch{throw new TeamFileError('invalid',400);}
 if(!v||typeof v!=='object'||Array.isArray(v))throw new TeamFileError('invalid',400);const r=v as Row;
 if(!variants.some(keys=>Object.keys(r).length===keys.length+2&&['version','accountId',...keys].every(k=>Object.hasOwn(r,k))))throw new TeamFileError('invalid',400);
 if(r.version!==1||r.accountId!==account)throw new TeamFileError('accountChanged',403);return r;
}
export function toolId(id:unknown):asserts id is string{if(!teamFileUUID(id))throw new TeamFileError('invalid',400);}
export async function toolRPC(c:TeamFileCaller,action:string,p:Row={}){return rpc('workspace_team_file_browser_tools_v1',c,{p_action:action,p});}
async function rpc(name:string,c:TeamFileCaller,args:Row){
 const {data,error}=await db.rpc(name,{p_actor:c.userId,p_session_hash:c.sessionHash,...args});
 if(error){const code=error.code,status=code==='PT404'?404:code==='42501'?403:code==='PT410'?410:code==='PT413'?413:['PT409','55P03','23505'].includes(code??'')?409:['22023','22P02','23514','23502','23503'].includes(code??'')?400:503;throw new TeamFileError(status===409?'changed':status===403?'notAllowed':status===404?'notFound':status===413?'tooLarge':status===410?'expired':status===400?'invalid':'unavailable',status);}
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||data.accountId!==c.userId)throw new TeamFileError();return data as Row;
}
export const toolTransferRPC=(c:TeamFileCaller,id:string,kind:'working'|'library',action:string,p:Row)=>rpc('workspace_team_file_browser_tool_transfer',c,{p_document:id,p_kind:kind,p_action:action,p});
export async function toolOpen(c:TeamFileCaller,id:string){toolId(id);return await toolRPC(c,'open',{documentId:id}) as Row&ToolDocumentOpen;}
async function download(bucket:string,path:string){const r=await db.storage.from(bucket).download(path);if(r.error||!r.data)throw new TeamFileError('uploadNotConfirmed',409);if(r.data.size<1||r.data.size>25*1024*1024)throw new TeamFileError('invalid',400);return new Uint8Array(await r.data.arrayBuffer());}
export function toolWorkingTransfer(id:string){return createWorkingTransfer({
 rpc:(c,a,p)=>toolTransferRPC(c,id,'working',a,p),download,validateImage:validateWorkingImage,storageOrigin:process.env.NEXT_PUBLIC_SUPABASE_URL??'',
 async sign(bucket,path){const r=await db.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});if(r.error||!r.data)throw new TeamFileError();return r.data;},
 async validateManifest(c,_team,bundle,manifest){
  if(manifest.tool!=='plans'&&manifest.tool!=='shotmaker'&&manifest.tool!=='continuity')throw new TeamFileError('invalid',400);
  if(manifest.tool==='continuity')return; // Existing CGWORK validator checks every photo/sourceID/asset binding.
  const source=manifest.assets[0];if(manifest.assets.length!==1||source?.role!=='source')throw new TeamFileError('invalid',400);
  const first=await toolTransferRPC(c,id,'working','source_read',{bundleId:bundle,assetId:source.id}),o=first.object as Row;
  if(!o||o.mime!==source.mime||o.size!==source.size||o.sha256!==source.sha256||typeof o.bucket!=='string'||typeof o.path!=='string')throw new TeamFileError('invalid',400);
  const bytes=await download(o.bucket,o.path);
  try{await workspaceCheckSource({format:'cinegenius.team-working-document',version:1,tool:manifest.tool,sourceID:manifest.sourceId,title:manifest.title,assets:[{...source,role:'source'}],document:{sourceAssetID:String(manifest.document.sourceAssetID)}},bytes);}catch{throw new TeamFileError('invalid',400);}
  const fresh=await toolTransferRPC(c,id,'working','source_read',{bundleId:bundle,assetId:source.id});if(JSON.stringify(fresh.object)!==JSON.stringify(o))throw new TeamFileError('changed',409);
 }
});}
export const toolLibraryTransfer=(c:TeamFileCaller,id:string,action:string,p:Row)=>browserLibraryTransfer(c,id,action,p,(c,a,p)=>toolTransferRPC(c,id,'library',a,p));
export const toolLibraryDownload=(c:TeamFileCaller,id:string,file:string,selection?:{versionId:string;revision:number})=>browserLibraryDownload(c,id,file,selection,(c,a,p)=>toolTransferRPC(c,id,'library',a,p));
export async function toolMembers(c:TeamFileCaller,id:string){const r=await toolRPC(c,'members',{documentId:id});if(!Array.isArray(r.members))throw new TeamFileError();const keys=r.members.map(x=>({kind:'crew' as const,sourceId:String(x.userId)})),profiles=await resolveProjectSources(c,keys);return{...r,members:r.members.map(x=>{const source=profiles.get('crew:'+x.userId);return{...x,profile:source?{name:source.title,href:source.href,image:profileImage(source.image)}:null};})};}
export async function toolAccounts(c:TeamFileCaller,search:string,cursor?:string){
 if(search.trim()!==search||search.length<2||search.length>80||/[\u0000-\u001f\u007f]/.test(search)||cursor!==undefined&&!projectAccountId(cursor))throw new TeamFileError('invalid',400);
 const accounts=[];let after=cursor??null;
 for(let page=0;page<10;page++){
  const result=await toolRPC(c,'account_candidates',{search,cursor:after});if(!Array.isArray(result.candidates)||result.candidates.length>100)throw new TeamFileError();
  const ids=result.candidates.map(x=>{if(!x||typeof x!=='object'||!projectAccountId(x.userId))throw new TeamFileError();return x.userId as string;});
  const profiles=await resolveProjectSources(c,ids.map(sourceId=>({kind:'crew' as const,sourceId})));
  for(const id of ids){after=id;const source=profiles.get('crew:'+id);if(!source||!await toolRegistered(id))continue;accounts.push({userId:id,name:source.title,href:source.href,image:profileImage(source.image)});if(accounts.length===20)return{version:1,accountId:c.userId,accounts,nextCursor:after};}
  if(ids.length<100)return{version:1,accountId:c.userId,accounts,nextCursor:null};
 }
 return{version:1,accountId:c.userId,accounts,nextCursor:after};
}
export async function toolInviteTarget(c:TeamFileCaller,userId:unknown){
 if(!projectAccountId(userId)||!await toolRegistered(userId))throw new TeamFileError('notAllowed',403);
 const profile=(await resolveProjectSources(c,[{kind:'crew',sourceId:userId}])).get('crew:'+userId);
 if(!profile)throw new TeamFileError('notAllowed',403);return{targetAllowed:true,targetRegistered:true};
}
export async function toolWorkingBytes(c:TeamFileCaller,id:string,fileId:string,q:URLSearchParams){
 const open=await toolOpen(c,id),teamId=q.get('team')??open.transferContext.teamId,versionId=q.get('version'),revision=Number(q.get('revision')),assetId=q.get('asset');
 toolId(fileId);toolId(teamId);toolId(versionId);if(assetId!==null)toolId(assetId);if(!Number.isSafeInteger(revision)||revision<1||teamId!==open.transferContext.teamId)throw new TeamFileError('invalid',400);
 const r=await toolWorkingTransfer(id).read(c,{teamId,fileId,versionId,revision,assetId});
 let at=0;const body=new ReadableStream<Uint8Array>({pull(controller){if(at>=r.bytes.length){controller.close();return;}const end=Math.min(r.bytes.length,at+65536);controller.enqueue(new Uint8Array(r.bytes.subarray(at,end)));at=end;}});
 return new NextResponse(body,{headers:{...TEAM_FILE_HEADERS,'Content-Type':r.object.mime,'Content-Length':String(r.bytes.length),'Content-Disposition':'attachment; filename="'+(assetId??'working-document')+'"','X-Team-Account':c.userId,'X-Team-Id':teamId,'X-Team-File-Id':fileId,'X-Team-File-Version':versionId,'X-Team-File-Revision':String(revision),'X-Team-File-Size':String(r.bytes.length),'X-Team-Content-SHA256':r.object.sha256,'X-Workspace-Project':id,'X-Tool-Document':id,...(assetId?{'X-Team-Asset-Id':assetId}:{})}});
}
export {workingShape};

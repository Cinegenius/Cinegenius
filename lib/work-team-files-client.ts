import {teamDocumentFormat} from './work-team-document-types';
import {TEAM_FILE_MAX_BYTES,TEAM_FILE_SYSTEM_KEYS,TEAM_FILE_TYPES,teamFileHash,teamFileName,teamFileType,teamFileUUID,type TeamFile} from './work-team-files';

export const TEAM_FOLDER_TOOLS=['plans','shotmaker','continuity','dispos'] as const;
export type TeamFolderTool=typeof TEAM_FOLDER_TOOLS[number];
export type TeamFolder={id:string;teamId:string;parentId:string|null;systemKey:typeof TEAM_FILE_SYSTEM_KEYS[number]|null;name:string;revision:number;createdBy:string;usesSystemLabel:boolean;toolKey?:TeamFolderTool|null;usesToolLabel?:boolean;trashedAt:string|null;live:boolean};
export type TeamFileListing={version:1;accountId:string;teamId:string;teamRevision:number;filesRevision:number;role:'admin'|'member';folders:TeamFolder[];files:TeamFile[];nextCursor:string|null};
export type TeamFileOperation={action:string;p:Record<string,unknown>};
export type TeamUploadIntent={teamId:string;teamRevision:number;key:string;folderId:string;folderRevision:number;fileId:string|null;fileRevision:number;name:string;mime:string;size:number;sha256:string};
export type TeamUploadRecovery={intent:TeamUploadIntent;uploadId:string|null;fileId:string|null;commitKey:string;commitUntil:string|null};
export type TeamUploadPending={version:1;accountId:string;teamId:string;state:'pending';uploadId:string;fileId:string;folderId:string;name:string;mime:string;size:number;sha256:string;commitUntil:string;storageUntil:string};
export type TeamUploadCommitted={version:1;accountId:string;teamId:string;state:'committed';uploadId:string;committedVersionId:string;file:TeamFile};
export type TeamUploadTicket=TeamUploadPending&{upload:{signedUrl:string;path:string;token:string;bucket:string;upsert:false;providerTokenSeconds:number}};
export class TeamFilesClientError extends Error {constructor(readonly code='unavailable',readonly status=0){super(code);}}
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const integer=(value:unknown,min=1):value is number=>Number.isSafeInteger(value)&&Number(value)>=min;
const date=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value));
const actor=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
const onlyKeys=(value:Record<string,unknown>,keys:string[])=>Object.keys(value).every(k=>keys.includes(k));
const requestKey=(value:unknown)=>typeof value==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(value);
export function validTeamFile(value:unknown,teamId:string,documents=false):value is TeamFile {
 return record(value)&&teamFileUUID(value.id)&&value.teamId===teamId&&teamFileUUID(value.folderId)&&teamFileName(value.name)&&integer(value.revision)&&teamFileUUID(value.versionId)&&(Object.values(TEAM_FILE_TYPES).includes(value.mime as never)||documents&&!!teamDocumentFormat(String(value.name),String(value.mime)))&&integer(value.size)&&Number(value.size)<=TEAM_FILE_MAX_BYTES&&teamFileHash(value.sha256)&&actor(value.uploadedBy)&&date(value.updatedAt)&&(value.trashedAt===null||date(value.trashedAt));
}
function envelope(value:unknown,accountId:string,teamId:string):value is Record<string,unknown> {return record(value)&&value.version===1&&value.accountId===accountId&&value.teamId===teamId;}
export function readTeamFileListing(value:unknown,accountId:string,teamId:string,documents=false):TeamFileListing {
 if(!envelope(value,accountId,teamId)||!integer(value.teamRevision)||!integer(value.filesRevision)||!['admin','member'].includes(String(value.role))||!Array.isArray(value.folders)||value.folders.length>200||!Array.isArray(value.files)||value.files.length>100||value.nextCursor!==null&&!teamFileUUID(value.nextCursor))throw new TeamFilesClientError('changed');
 const folders=value.folders;
 if(folders.some(f=>!record(f)||!teamFileUUID(f.id)||f.teamId!==teamId||f.parentId!==null&&!teamFileUUID(f.parentId)||f.systemKey!==null&&!TEAM_FILE_SYSTEM_KEYS.includes(f.systemKey as never)||!teamFileName(f.name)||!integer(f.revision)||!actor(f.createdBy)||f.trashedAt!==null&&!date(f.trashedAt)||typeof f.live!=='boolean'||typeof f.usesSystemLabel!=='boolean'||f.systemKey===null&&f.usesSystemLabel)||new Set(folders.map(f=>f.id)).size!==folders.length||value.files.some(f=>!validTeamFile(f,teamId,documents))||new Set(value.files.map(f=>f.id)).size!==value.files.length)throw new TeamFilesClientError('changed');
 if(documents){
  const tools=new Set<string>();
  for(const f of folders){
   if(f.toolKey!==undefined&&f.toolKey!==null&&!TEAM_FOLDER_TOOLS.includes(f.toolKey)||f.usesToolLabel!==undefined&&typeof f.usesToolLabel!=='boolean'||f.usesToolLabel&&!f.toolKey||f.toolKey&&(f.parentId!==null||f.systemKey!==null&&f.systemKey!==f.toolKey||['plans','dispos'].includes(f.toolKey)&&f.systemKey!==f.toolKey))throw new TeamFilesClientError('changed');
   const tool=teamFolderToolKey(f as TeamFolder);if(tool){if(tools.has(tool))throw new TeamFilesClientError('changed');tools.add(tool);}
  }
 }
 const byId=new Map(folders.map(f=>[f.id,f]));
 if(value.files.some(f=>!byId.has(f.folderId)))throw new TeamFilesClientError('changed');
 for(const folder of folders){const seen=new Set<string>();let current:Record<string,unknown>|undefined=folder;while(current){if(seen.has(String(current.id))||seen.size>=12)throw new TeamFilesClientError('changed');seen.add(String(current.id));if(current.parentId!==null&&!byId.has(current.parentId))throw new TeamFilesClientError('changed');current=current.parentId===null?undefined:byId.get(current.parentId);}}
 return value as unknown as TeamFileListing;
}
export function validTeamUploadRecovery(value:unknown,teamId:string):value is TeamUploadRecovery {
 if(!record(value)||!record(value.intent)||!onlyKeys(value,['intent','uploadId','fileId','commitKey','commitUntil']))return false;const p=value.intent;
 if(!onlyKeys(p,['teamId','teamRevision','key','folderId','folderRevision','fileId','fileRevision','name','mime','size','sha256']))return false;
 return p.teamId===teamId&&integer(p.teamRevision)&&requestKey(p.key)&&teamFileUUID(p.folderId)&&integer(p.folderRevision)&&(p.fileId===null||teamFileUUID(p.fileId))&&integer(p.fileRevision,0)&&teamFileName(p.name)&&teamFileType(p.name)===p.mime&&integer(p.size)&&Number(p.size)<=TEAM_FILE_MAX_BYTES&&teamFileHash(p.sha256)&&(value.uploadId===null||teamFileUUID(value.uploadId))&&(value.fileId===null||teamFileUUID(value.fileId))&&requestKey(value.commitKey)&&(value.commitUntil===null||date(value.commitUntil));
}
export function validTeamFileOperation(value:unknown,teamId:string):value is TeamFileOperation {
 if(!record(value)||!onlyKeys(value,['action','p'])||!record(value.p))return false;const p=value.p,action=String(value.action);
 if(!['create_folder','rename_folder','move_folder','rename_file','move_file'].includes(action)||p.teamId!==teamId||!integer(p.teamRevision)||!requestKey(p.key)||!onlyKeys(p,['teamId','teamRevision','key','folderId','fileId','revision','name','parentId']))return false;
 if(action!=='create_folder'&&(!integer(p.revision)||(action.endsWith('_folder')?!teamFileUUID(p.folderId):!teamFileUUID(p.fileId))))return false;
 if(['create_folder','rename_folder','rename_file'].includes(action)&&!teamFileName(p.name))return false;
 if(['create_folder','move_folder'].includes(action)&&p.parentId!==null&&!teamFileUUID(p.parentId))return false;
 return action!=='move_file'||teamFileUUID(p.folderId);
}
export function readTeamUpload(value:unknown,accountId:string,teamId:string,uploadId?:string):TeamUploadPending|TeamUploadCommitted {
 if(!envelope(value,accountId,teamId)||!teamFileUUID(value.uploadId)||uploadId&&value.uploadId!==uploadId)throw new TeamFilesClientError('changed');
 if(value.state==='committed'&&teamFileUUID(value.committedVersionId)&&validTeamFile(value.file,teamId))return value as unknown as TeamUploadCommitted;
 if(value.state!=='pending'||!teamFileUUID(value.fileId)||!teamFileUUID(value.folderId)||!teamFileName(value.name)||teamFileType(value.name)!==value.mime||!integer(value.size)||Number(value.size)>TEAM_FILE_MAX_BYTES||!teamFileHash(value.sha256)||!date(value.commitUntil)||!date(value.storageUntil))throw new TeamFilesClientError('changed');
 return value as unknown as TeamUploadPending;
}
export function readTeamUploadTicket(value:unknown,accountId:string,teamId:string,configuredOrigin:string,uploadId?:string):TeamUploadTicket|TeamUploadCommitted {
 const state=readTeamUpload(value,accountId,teamId,uploadId);if(state.state==='committed')return state;
 if(!record(value)||!record(value.upload))throw new TeamFilesClientError('changed');const upload=value.upload;
 let target:URL,expected:URL;try{target=new URL(String(upload.signedUrl));expected=new URL(configuredOrigin);}catch{throw new TeamFilesClientError('unavailable');}
 if(expected.protocol!=='https:'||target.protocol!=='https:'||target.origin!==expected.origin||target.username||target.password||target.hash||upload.bucket!=='workspace-team-files'||upload.path!==teamId+'/'+state.uploadId+'/original'||upload.upsert!==false||upload.providerTokenSeconds!==7200||typeof upload.token!=='string'||!upload.token||target.pathname!=='/storage/v1/object/upload/sign/workspace-team-files/'+upload.path||target.searchParams.get('token')!==upload.token||[...target.searchParams.keys()].some(k=>k!=='token'))throw new TeamFilesClientError('changed');
 return value as unknown as TeamUploadTicket;
}
export function teamUploadMatches(pending:TeamUploadPending,recovery:TeamUploadRecovery) {const p=recovery.intent;return pending.folderId===p.folderId&&pending.name===p.name&&pending.mime===p.mime&&pending.size===p.size&&pending.sha256===p.sha256&&(!recovery.uploadId||pending.uploadId===recovery.uploadId)&&(!recovery.fileId||pending.fileId===recovery.fileId);}
/** Commit acknowledgements may refer to an older immutable version while file
 * deliberately carries the current head. Never label that newer head as our bytes. */
export function teamUploadCompletionMatches(result:TeamUploadCommitted,recovery:TeamUploadRecovery){const p=recovery.intent,f=result.file;return result.committedVersionId===f.versionId&&f.folderId===p.folderId&&f.name===p.name&&f.mime===p.mime&&f.size===p.size&&f.sha256===p.sha256;}
export function teamFileCanEdit(role:'admin'|'member',accountId:string,file:TeamFile){return role==='admin'||file.uploadedBy===accountId;}
export function teamFolderToolKey(folder:TeamFolder):TeamFolderTool|null{return folder.toolKey??(folder.systemKey==='plans'||folder.systemKey==='dispos'?folder.systemKey:null);}
export function teamFolderDescendants(folders:TeamFolder[],id:string):Set<string>{const ids=new Set([id]);for(let n=0;n<12;n++){let added=false;for(const f of folders)if(f.parentId&&ids.has(f.parentId)&&!ids.has(f.id)){ids.add(f.id);added=true;}if(!added)break;}return ids;}
export function teamFolderTrail(folders:TeamFolder[],id:string):TeamFolder[]{const result:TeamFolder[]=[];let current=folders.find(f=>f.id===id);while(current&&result.length<12){result.unshift(current);current=current.parentId?folders.find(f=>f.id===current!.parentId):undefined;}return result;}
/** Volatile request controller. Identity/lease is rechecked before and after every request. */
export function createTeamFilesClient(accountId:string,teamId:string,isCurrent:()=>boolean,configuredOrigin:string,documents=false) {
 const controllers=new Set<AbortController>();let closed=false,epoch=0;
 const assertCurrent=()=>{if(closed||!isCurrent())throw new TeamFilesClientError('permissionLost',403);};
 async function request(path:string,body?:unknown,external?:AbortSignal,expectedStatus?:number){assertCurrent();const ownEpoch=epoch;const controller=new AbortController();controllers.add(controller);const abort=()=>controller.abort();external?.addEventListener('abort',abort,{once:true});if(external?.aborted)controller.abort();const timeout=setTimeout(abort,65000);try{const response=await fetch(path,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:controller.signal,headers:{'X-Team-Account':accountId,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});const value=await response.json().catch(()=>null);assertCurrent();if(ownEpoch!==epoch)throw new TeamFilesClientError('permissionLost',403);if(!response.ok)throw new TeamFilesClientError(record(value)&&typeof value.code==='string'?value.code:'unavailable',response.status);if(expectedStatus&&response.status!==expectedStatus)throw new TeamFilesClientError('changed');if(!envelope(value,accountId,teamId))throw new TeamFilesClientError('changed');return value;}finally{clearTimeout(timeout);external?.removeEventListener('abort',abort);controllers.delete(controller);}}
 return {
  assertCurrent,
  activate(){epoch++;closed=false;},
  list:async(folderId:string|null,cursor:string|null=null,search='')=>readTeamFileListing(await request((documents?'/api/work/team-files/documents?':'/api/work/team-files?')+new URLSearchParams({team:teamId,...(folderId?{folder:folderId}:{}),...(cursor?{cursor}:{}),...(documents&&search?{q:search}:{})})),accountId,teamId,documents),
  mutate:async(operation:TeamFileOperation)=>{if(!validTeamFileOperation(operation,teamId))throw new TeamFilesClientError('changed',400);const result=await request('/api/work/team-files',{accountId,...operation});if(operation.action.endsWith('_folder')){if(!teamFileUUID(result.folderId)||operation.action!=='create_folder'&&result.folderId!==operation.p.folderId)throw new TeamFilesClientError('changed');}else if(!validTeamFile(result.file,teamId,documents)||result.file.id!==operation.p.fileId)throw new TeamFilesClientError('changed');return result;},
  reserve:async(p:TeamUploadIntent,signal?:AbortSignal)=>readTeamUploadTicket(await request('/api/work/team-files',{accountId,action:'reserve',p},signal),accountId,teamId,configuredOrigin),
  ticket:async(uploadId:string,signal?:AbortSignal)=>readTeamUploadTicket(await request('/api/work/team-files/uploads',{accountId,teamId,uploadId,action:'ticket'},signal),accountId,teamId,configuredOrigin,uploadId),
  inspect:async(uploadId:string,signal?:AbortSignal)=>readTeamUpload(await request('/api/work/team-files/uploads?'+new URLSearchParams({team:teamId,id:uploadId}),undefined,signal),accountId,teamId,uploadId),
  commit:async(uploadId:string,key:string,signal?:AbortSignal)=>readTeamUpload(await request('/api/work/team-files/uploads',{accountId,teamId,uploadId,action:'commit',key},signal),accountId,teamId,uploadId),
  async download(file:TeamFile){
   assertCurrent();const ownEpoch=epoch;const controller=new AbortController();controllers.add(controller);const timeout=setTimeout(()=>controller.abort(),65000);
   try{
    const response=await fetch('/api/work/team-files/'+file.id+'?'+new URLSearchParams({team:teamId,account:accountId}),{cache:'no-store',credentials:'same-origin',redirect:'error',headers:{'X-Team-Account':accountId},signal:controller.signal});assertCurrent();if(ownEpoch!==epoch)throw new TeamFilesClientError('permissionLost',403);
    if(!response.ok)throw new TeamFilesClientError('downloadError',response.status);
    if(response.headers.get('X-Team-Account')!==accountId||response.headers.get('X-Team-Id')!==teamId||response.headers.get('X-Team-File-Version')!==file.versionId||response.headers.get('X-Team-File-Size')!==String(file.size)||response.headers.get('X-Team-File-SHA256')!==file.sha256||response.headers.get('Content-Type')?.split(';')[0].trim()!==file.mime||!response.body)throw new TeamFilesClientError('changed');
    const reader=response.body.getReader(),bytes=new Uint8Array(file.size);let offset=0;
    try{for(;;){const part=await reader.read();assertCurrent();if(ownEpoch!==epoch)throw new TeamFilesClientError('permissionLost',403);if(part.done)break;if(offset+part.value.byteLength>bytes.length)throw new TeamFilesClientError('changed');bytes.set(part.value,offset);offset+=part.value.byteLength;}}
    catch(cause){await reader.cancel().catch(()=>{});throw cause;}
    if(offset!==file.size||[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.buffer))].map(b=>b.toString(16).padStart(2,'0')).join('')!==file.sha256)throw new TeamFilesClientError('changed');assertCurrent();if(ownEpoch!==epoch)throw new TeamFilesClientError('permissionLost',403);return new Blob([bytes.buffer],{type:file.mime});
   }finally{clearTimeout(timeout);controllers.delete(controller);}
  },
  previewPurge:async(kind:TeamPurgeKind,id:string,signal?:AbortSignal)=>readTeamPurgePreview(await request('/api/work/team-files/purges',{accountId,teamId,action:'preview',kind,id},signal,200),accountId,teamId,kind,id),
  confirmPurge:async(payload:TeamPurgeConfirmation,signal?:AbortSignal)=>{if(!validTeamPurgeRecovery({payload,purgeId:null},accountId,teamId))throw new TeamFilesClientError('changed',400);return readTeamPurgeStatus(await request('/api/work/team-files/purges',payload,signal,202),accountId,teamId);},
  purgeStatus:async(lookup:{id:string}|{key:string},signal?:AbortSignal)=>readTeamPurgeStatus(await request('/api/work/team-files/purges?'+new URLSearchParams({team:teamId,...lookup}),undefined,signal,200),accountId,teamId,'id' in lookup?lookup.id:undefined),
  close(){epoch++;closed=true;for(const controller of controllers)controller.abort();controllers.clear();}
 };
}
/** Direct immutable signed upload, same wire contract as Supabase uploadToSignedUrl.
 * Token/URL live only in this call; no credentials, upsert, persistence or implicit retry. */
export function transferTeamFile(ticket:TeamUploadTicket,file:File,isCurrent:()=>boolean,signal:AbortSignal,onProgress:(percent:number)=>void):Promise<void>{
 return new Promise((resolve,reject)=>{if(!isCurrent()||signal.aborted){reject(new TeamFilesClientError('permissionLost',403));return;}const xhr=new XMLHttpRequest();let ended=false;const finish=(error?:Error)=>{if(ended)return;ended=true;signal.removeEventListener('abort',abort);xhr.upload.onprogress=null;if(error)reject(error);else resolve();};const abort=()=>{xhr.abort();finish(new TeamFilesClientError('uploadUnknown'));};signal.addEventListener('abort',abort,{once:true});xhr.open('PUT',ticket.upload.signedUrl);xhr.timeout=180000;xhr.withCredentials=false;xhr.setRequestHeader('Content-Type',ticket.mime);xhr.setRequestHeader('cache-control','max-age=0');xhr.setRequestHeader('x-upsert','false');xhr.upload.onprogress=e=>{if(isCurrent()&&e.lengthComputable)onProgress(Math.min(99,Math.floor(e.loaded/e.total*100)));};xhr.onerror=xhr.ontimeout=()=>finish(new TeamFilesClientError('uploadUnknown'));xhr.onabort=()=>finish(new TeamFilesClientError('uploadUnknown'));xhr.onload=()=>{if(!isCurrent()){finish(new TeamFilesClientError('permissionLost',403));return;}if(xhr.status<200||xhr.status>=300){finish(new TeamFilesClientError('uploadUnknown',xhr.status));return;}let value;try{value=JSON.parse(xhr.responseText);}catch{finish(new TeamFilesClientError('uploadUnknown'));return;}if(!record(value)||value.Key!==ticket.upload.bucket+'/'+ticket.upload.path){finish(new TeamFilesClientError('uploadUnknown'));return;}onProgress(100);finish();};xhr.send(file);});
}
export async function hashTeamFile(file:File){if(!file.size||file.size>TEAM_FILE_MAX_BYTES)throw new TeamFilesClientError('tooLarge');if(!teamFileType(file.name)||!teamFileName(file.name))throw new TeamFilesClientError('unsupported',400);return [...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');}

export type TeamPurgeKind='file'|'folder';
export type TeamPurgePreview={kind:TeamPurgeKind;id:string;name:string;teamRevision:number;filesRevision:number;revision:number;digest:string;files:number;folders:number;versions:number;bytes:number};
export type TeamPurgeConfirmation={accountId:string;teamId:string;action:'purge_file'|'purge_folder';id:string;teamRevision:number;filesRevision:number;revision:number;digest:string;key:string;confirmed:true};
export type TeamPurgeRecovery={payload:TeamPurgeConfirmation;purgeId:string|null};
export type TeamPurgeStatus={id:string;state:'pending'|'running'|'review'|'completed'};
export function readTeamPurgePreview(value:unknown,accountId:string,teamId:string,kind:TeamPurgeKind,id:string):TeamPurgePreview {
 if(!envelope(value,accountId,teamId)||!record(value.preview))throw new TeamFilesClientError('changed');const p=value.preview;
 if(p.kind!==kind||p.id!==id||!teamFileUUID(p.id)||!teamFileName(p.name)||!integer(p.teamRevision)||!integer(p.filesRevision)||!integer(p.revision)||!teamFileHash(p.digest)||!['files','folders','versions','bytes'].every(k=>integer(p[k],0))||kind==='file'&&(p.files!==1||p.folders!==0)||kind==='folder'&&Number(p.folders)<1)throw new TeamFilesClientError('changed');
 return p as TeamPurgePreview;
}
export function readTeamPurgeStatus(value:unknown,accountId:string,teamId:string,id?:string):TeamPurgeStatus {
 if(!envelope(value,accountId,teamId)||!record(value.purge)||!teamFileUUID(value.purge.id)||id&&value.purge.id!==id||!['pending','running','review','completed'].includes(String(value.purge.state)))throw new TeamFilesClientError('changed');return value.purge as TeamPurgeStatus;
}
export function validTeamPurgeRecovery(value:unknown,accountId:string,teamId:string):value is TeamPurgeRecovery {
 if(!record(value)||!onlyKeys(value,['payload','purgeId'])||!record(value.payload))return false;const p=value.payload;
 return onlyKeys(p,['accountId','teamId','action','id','teamRevision','filesRevision','revision','digest','key','confirmed'])&&p.accountId===accountId&&p.teamId===teamId&&['purge_file','purge_folder'].includes(String(p.action))&&teamFileUUID(p.id)&&integer(p.teamRevision)&&integer(p.filesRevision)&&integer(p.revision)&&teamFileHash(p.digest)&&requestKey(p.key)&&p.confirmed===true&&(value.purgeId===null||teamFileUUID(value.purgeId));
}

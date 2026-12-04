import 'server-only';
import {NextResponse} from 'next/server';
import {teamFileCaller,TeamFileError,teamFileFailure} from './work-team-file-api';
import {teamFileUUID,teamFileKey,teamFileName} from './work-team-files';
import {parseTeamDocumentJSON} from './work-team-document-json';
import {inspectWorkingSummary} from './work-team-working-content';
import {WorkingTransferError} from './work-team-working-transfer';

export async function workingCaller(request:Request,mutation=false,ownStatus=false) {
 if(!ownStatus&&(process.env.WORK_TEAM_WORKING_ENABLED!=='true'||process.env.WORK_TEAM_DOCUMENTS_ENABLED!=='true'))return teamFileFailure(new TeamFileError());
 return teamFileCaller(request,mutation,false,ownStatus);
}
export async function workingFailure(error:unknown) {
 return teamFileFailure(error instanceof WorkingTransferError?new TeamFileError(error.code,error.status):error);
}
export function workingShape(value:unknown,keys:string[]):Record<string,unknown> {
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||!keys.every(k=>Object.hasOwn(value,k)))throw new TeamFileError('invalid',400);
 return value as Record<string,unknown>;
}
export function workingQuery(request:Request,keys:string[]) {
 const u=new URL(request.url);
 if(Array.from(u.searchParams.keys()).some(k=>!keys.includes(k)||u.searchParams.getAll(k).length!==1))throw new TeamFileError('invalid',400);
 return u.searchParams;
}
export async function workingBody(request:Request,account:string,fields:string[]) {
 if(Number(request.headers.get('Content-Length'))>512*1024)throw new TeamFileError('invalid',400);
 const reader=request.body?.getReader();if(!reader)throw new TeamFileError('invalid',400);
 const parts:Uint8Array[]=[];let size=0;
 for(;;){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>512*1024){await reader.cancel();throw new TeamFileError('invalid',400);}parts.push(p.value);}
 let body;try{body=parseTeamDocumentJSON(Buffer.concat(parts),{maxBytes:512*1024,maxDepth:12,maxKeys:12000});}catch{throw new TeamFileError('invalid',400);}
 const value=workingShape(body,['version','accountId',...fields]);if(value.version!==1||value.accountId!==account)throw new TeamFileError('accountChanged',403);return value;
}
export function workingBegin(value:unknown) {
 const p=workingShape(value,['teamId','teamRevision','folderId','folderRevision','fileId','fileRevision','versionId','key','name','tool','size','sha256','assets']);
 if(!teamFileUUID(p.teamId)||!teamFileUUID(p.folderId)||!teamFileKey(p.key)||!teamFileName(p.name)||!String(p.name).endsWith('.cgwork')||!Number.isSafeInteger(p.teamRevision)||Number(p.teamRevision)<1||!Number.isSafeInteger(p.folderRevision)||Number(p.folderRevision)<1||!Number.isSafeInteger(p.fileRevision)||Number(p.fileRevision)<0||(p.fileId===null)!==(p.fileRevision===0)||(p.fileId!==null&&!teamFileUUID(p.fileId))||(p.versionId!==null&&!teamFileUUID(p.versionId))||(p.versionId===null)!==(p.fileRevision===0))throw new TeamFileError('invalid',400);
 try{inspectWorkingSummary({tool:p.tool,size:p.size,sha256:p.sha256,assets:p.assets});}catch{throw new TeamFileError('invalid',400);}return p;
}
export function workingSelection(value:Record<string,unknown>) {
 if(!teamFileUUID(value.teamId)||(value.assetId!==null&&!teamFileUUID(value.assetId)))throw new TeamFileError('invalid',400);
 return {teamId:value.teamId as string,assetId:value.assetId as string|null};
}
export {NextResponse};

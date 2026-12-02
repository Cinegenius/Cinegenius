import 'server-only';
import {db} from '@/lib/db';
import {TeamFileError,type TeamFileCaller} from './work-team-file-api';
import {teamFileUUID,teamFileKey,teamFileHash,teamFileName,teamFileType,TEAM_FILE_MAX_BYTES} from './work-team-files';
import {teamDocumentFormat,teamDocumentMime} from './work-team-document-types';
import {requireTeamDocuments} from './work-team-document-api';

type ObjectValue=Record<string,unknown>;
const object=(value:unknown):value is ObjectValue=>!!value&&typeof value==='object'&&!Array.isArray(value);
const exact=(value:ObjectValue,keys:string[])=>Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const date=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(value)&&Number.isFinite(Date.parse(value));
export type TeamFileReconcileRequest={version:2;accountId:string;teamId:string;requestKey:string;uploadId:string|null};

export function teamFileReconcileRequest(body:ObjectValue,accountId:string):TeamFileReconcileRequest {
 if(body.accountId!==accountId)throw new TeamFileError('accountChanged',403);
 if(!exact(body,['version','accountId','teamId','requestKey','uploadId'])||body.version!==2||!teamFileUUID(body.teamId)||!teamFileKey(body.requestKey)||body.uploadId!==null&&!teamFileUUID(body.uploadId))throw new TeamFileError('invalid',400);
 return body as TeamFileReconcileRequest;
}

/** No partial or v1 receipt is a v2 terminal acknowledgement. */
export function validateTeamFileReconcile(value:unknown,request:TeamFileReconcileRequest) {
 if(!object(value)||!exact(value,['version','kind','readOnly','accountId','teamId','requestKey','uploadId','state','intent','proof'])||value.version!==2||value.kind!=='team_file_reconcile'||value.readOnly!==true||value.accountId!==request.accountId||value.teamId!==request.teamId||value.requestKey!==request.requestKey||request.uploadId!==null&&value.uploadId!==request.uploadId||value.uploadId!==null&&!teamFileUUID(value.uploadId))throw new TeamFileError();
 if(value.state==='unresolved') {
  if(value.intent!==null||value.proof!==null||value.uploadId!==request.uploadId)throw new TeamFileError();
  return value;
 }
 const intent=value.intent;
 if(!teamFileUUID(value.uploadId)||!object(intent)||!exact(intent,['folderId','fileId','versionId','name','mime','size','sha256','folderRevision','fileRevision'])||!teamFileUUID(intent.folderId)||!teamFileUUID(intent.fileId)||!teamFileUUID(intent.versionId)||!teamFileName(intent.name)||typeof intent.mime!=='string'||(teamFileType(String(intent.name))??teamDocumentFormat(String(intent.name))?.mime)!==intent.mime||!teamFileHash(intent.sha256)||!Number.isSafeInteger(intent.size)||Number(intent.size)<1||Number(intent.size)>TEAM_FILE_MAX_BYTES||!Number.isSafeInteger(intent.folderRevision)||Number(intent.folderRevision)<1||!Number.isSafeInteger(intent.fileRevision)||Number(intent.fileRevision)<0)throw new TeamFileError();
 if(teamDocumentMime(intent.mime))requireTeamDocuments();
 const proof=value.proof;
 if(value.state==='pending'&&proof===null)return value;
 if(value.state==='committed'&&object(proof)&&exact(proof,['versionId','committedAt'])&&proof.versionId===intent.versionId&&date(proof.committedAt))return value;
 if(value.state==='notCommitted'&&object(proof)&&exact(proof,['closedAt','commitUntil','storageUntil'])&&date(proof.closedAt)&&date(proof.commitUntil)&&date(proof.storageUntil)&&Date.parse(proof.closedAt)>Date.parse(proof.commitUntil)&&Date.parse(proof.closedAt)>Date.parse(proof.storageUntil))return value;
 throw new TeamFileError();
}

export async function teamFileReconcile(caller:TeamFileCaller,request:TeamFileReconcileRequest) {
 const {data,error}=await db.rpc('workspace_team_file_reconcile_v2',{p_actor:caller.userId,p_session_hash:caller.sessionHash,p:{teamId:request.teamId,requestKey:request.requestKey,uploadId:request.uploadId}});
 if(error) {
  const status=error.code==='PT404'?404:error.code==='42501'?403:['PT409','55P03'].includes(error.code??'')?409:['22023','22P02'].includes(error.code??'')?400:503;
  throw new TeamFileError(status===404?'notFound':status===403?'notAllowed':status===409?'changed':status===400?'invalid':'unavailable',status);
 }
 return validateTeamFileReconcile(data,request);
}

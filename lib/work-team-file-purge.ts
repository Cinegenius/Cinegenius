import {teamFileUUID,teamFileHash,teamFileKey} from './work-team-files';
export type TeamFilePurgeKind='file'|'folder'|'team';
export type TeamFilePurgeState='pending'|'running'|'review'|'completed';
export type TeamFilePurgePreview={kind:TeamFilePurgeKind;id:string;name:string;teamRevision:number;filesRevision:number;revision:number;digest:string;files:number;folders:number;versions:number;bytes:number};
export type TeamFilePurgePreviewEnvelope={version:1;accountId:string;teamId:string;preview:TeamFilePurgePreview};
export type TeamFilePurgeEnvelope={version:1;accountId:string;teamId:string;purge:{id:string;state:TeamFilePurgeState}};
export type TeamFilePurgeConfirmation={accountId:string;teamId:string;action:'purge_file'|'purge_folder'|'purge_team';id:string;teamRevision:number;filesRevision:number;revision:number;digest:string;key:string;confirmed:true};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const positive=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
const count=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0;
export function validTeamFilePurgePreview(v:unknown,accountId:string,teamId:string):v is TeamFilePurgePreviewEnvelope {
 if(!record(v)||v.version!==1||v.accountId!==accountId||v.teamId!==teamId||!record(v.preview))return false;
 const p=v.preview;
 return ['file','folder','team'].includes(String(p.kind))&&teamFileUUID(p.id)&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=160&&positive(p.teamRevision)&&positive(p.filesRevision)&&positive(p.revision)&&teamFileHash(p.digest)&&['files','folders','versions','bytes'].every(k=>count(p[k]))&&(p.kind==='file'?p.files===1&&p.folders===0:p.kind==='team'?p.id===teamId:Number(p.folders)>0);
}
export function validTeamFilePurgeEnvelope(v:unknown,accountId:string,teamId:string):v is TeamFilePurgeEnvelope {
 return record(v)&&v.version===1&&v.accountId===accountId&&v.teamId===teamId&&record(v.purge)&&teamFileUUID(v.purge.id)&&['pending','running','review','completed'].includes(String(v.purge.state));
}
export function validTeamFilePurgeConfirmation(v:unknown,accountId:string):v is TeamFilePurgeConfirmation {
 return record(v)&&v.accountId===accountId&&teamFileUUID(v.teamId)&&['purge_file','purge_folder','purge_team'].includes(String(v.action))&&teamFileUUID(v.id)&&positive(v.teamRevision)&&positive(v.filesRevision)&&positive(v.revision)&&teamFileHash(v.digest)&&teamFileKey(v.key)&&v.confirmed===true&&(v.action!=='purge_team'||v.id===v.teamId);
}

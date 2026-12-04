import {validWorkingTeamFile,type WorkingTeamFile} from './work-team-working-client';
import {teamDocumentFormat} from './work-team-document-types';
import {teamFileName,teamFileHash,type TeamFile} from './work-team-files';
/** Volatile presentation capability installed only by the native Team reader.
 * It grants no identity, membership or data access; every existing server check remains.
 */
export type NativeWorkTeamContainer={version:1;nonce:string;leaseId:string;accountId:string;teamId:string|null;linking:boolean;files?:'v1';documents?:'v1';workingDocuments?:'v1'};
type NativeTeamWindow=Window&{__cgNativeWorkTeamContainer?:NativeWorkTeamContainer;__cgNativeWorkTeamLease?:string;webkit?:{messageHandlers?:{cinegeniusWorkTeamContainer?:{postMessage:(value:unknown)=>void}}}};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function nativeWorkTeamContainer():NativeWorkTeamContainer|null {
 if(typeof window==='undefined')return null;
 const host=window as NativeTeamWindow,value=host.__cgNativeWorkTeamContainer;
 if(typeof host.webkit?.messageHandlers?.cinegeniusWorkTeamContainer?.postMessage!=='function'||!value||value.version!==1||!uuid.test(value.nonce)||!uuid.test(value.leaseId)||typeof value.accountId!=='string'||!value.accountId||value.accountId.length>200||typeof value.linking!=='boolean'||value.teamId!==null&&!uuid.test(value.teamId))return null;
 return value;
}
export function nativeWorkTeamContainerAvailable(){return nativeWorkTeamContainer()!==null;}
export function nativeWorkTeamContainerServer(){return false;}
export function nativeWorkTeamContainerSubscribe(){return()=>{};}
export function nativeWorkTeamLease(container:NativeWorkTeamContainer){return (window as NativeTeamWindow).__cgNativeWorkTeamLease??container.leaseId;}
export function postNativeWorkTeamContainer(container:NativeWorkTeamContainer,action:'ready'|'cover'|'close'|'link'|'leaveGranted'|'leaveStayed'|'resumeFailed',extra:Record<string,string>={}) {
 if(nativeWorkTeamContainer()!==container)return;
 (window as NativeTeamWindow).webkit!.messageHandlers!.cinegeniusWorkTeamContainer!.postMessage({version:1,nonce:container.nonce,accountId:container.accountId,action,leaseId:nativeWorkTeamLease(container),...extra});
}
export function nativeWorkTeamLeaveRequest(event:Event,container:NativeWorkTeamContainer):string|null {
 const detail=(event as CustomEvent<unknown>).detail;
 if(!detail||typeof detail!=='object')return null;
 const value=detail as Record<string,unknown>;
 return value.nonce===container.nonce&&value.accountId===container.accountId&&value.leaseId===nativeWorkTeamLease(container)&&typeof value.requestId==='string'&&uuid.test(value.requestId)?value.requestId:null;
}

/** Explicit tap on the visible immutable selection; the native owner resolves
 * the URL and rechecks rights before offering a separately bound local import. */
export function postNativeWorkTeamDocument(container:NativeWorkTeamContainer,leaseId:string,teamId:string,file:TeamFile):boolean {
 const cloudUUID=(value:string)=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
 if(nativeWorkTeamContainer()!==container||nativeWorkTeamLease(container)!==leaseId||container.files!=='v1'||container.documents!=='v1'||container.linking||container.teamId!==null&&container.teamId!==teamId||!cloudUUID(teamId)||file.teamId!==teamId||!cloudUUID(file.id)||!cloudUUID(file.versionId)||!Number.isSafeInteger(file.revision)||file.revision<1||!Number.isSafeInteger(file.size)||file.size<1||file.size>26214400||!teamFileHash(file.sha256)||!teamFileName(file.name)||!teamDocumentFormat(file.name,file.mime))return false;
 (window as NativeTeamWindow).webkit!.messageHandlers!.cinegeniusWorkTeamContainer!.postMessage({version:1,nonce:container.nonce,leaseId,accountId:container.accountId,action:'openDocument',teamId,fileId:file.id,versionId:file.versionId,fileRevision:file.revision,mime:file.mime,size:file.size,sha256:file.sha256,name:file.name});
 return true;
}

/** New opt-in contract; old readers keep their exact openDocument payload. */
export function postNativeWorkTeamWorkingDocument(container:NativeWorkTeamContainer,leaseId:string,teamId:string,file:WorkingTeamFile):boolean {
 if(nativeWorkTeamContainer()!==container||nativeWorkTeamLease(container)!==leaseId||container.workingDocuments!=='v1'||container.linking||(container.teamId!==null&&container.teamId!==teamId)||!validWorkingTeamFile(file,teamId))return false;
 (window as NativeTeamWindow).webkit!.messageHandlers!.cinegeniusWorkTeamContainer!.postMessage({version:1,nonce:container.nonce,leaseId,accountId:container.accountId,action:'openWorkingDocument',teamId,file});return true;
}

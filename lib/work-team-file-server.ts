import 'server-only';
import {createHash} from 'node:crypto';
import {db} from '@/lib/db';
import {storeProtectedMedia} from '@/lib/protected-media-server';
import {TEAM_FILE_BUCKET,TEAM_FILE_MAX_BYTES,TEAM_FILE_STORAGE_TOKEN_SECONDS,teamFileUUID,teamFileHash,type TeamFile} from './work-team-files';
import {validateTeamFileContent} from './work-team-file-content';
import {TeamFileError,teamFileRPC,type TeamFileCaller} from './work-team-file-api';
import {teamDocumentMime} from './work-team-document-types';
import {requireTeamDocuments} from './work-team-document-api';

type FileRPC = typeof teamFileRPC;
export type TeamFileTransferOptions = {rpc?: FileRPC; validate?: (bytes:Buffer, pending:Record<string,unknown>)=>Promise<Record<string,unknown>>};

function checkDocumentGate(value:Record<string,unknown>) {
 const file=value.file as {mime?:unknown}|undefined;
 if(teamDocumentMime(value.mime)||teamDocumentMime(file?.mime))requireTeamDocuments();
}

type Pending={state:'pending';version:1;accountId:string;teamId:string;uploadId:string;fileId:string;versionId:string;folderId:string;name:string;mime:string;size:number;sha256:string;path:string;commitUntil:string;storageUntil:string};
function pending(value:Record<string,unknown>,caller:TeamFileCaller,teamId:string):Pending {
 if(value.state!=='pending'||value.accountId!==caller.userId||value.teamId!==teamId||!teamFileUUID(value.uploadId)||!teamFileUUID(value.versionId)||!teamFileUUID(value.fileId)||!teamFileUUID(value.folderId)||!teamFileHash(value.sha256)||typeof value.name!=='string'||typeof value.mime!=='string'||!Number.isSafeInteger(value.size)||Number(value.size)<1||Number(value.size)>TEAM_FILE_MAX_BYTES||value.path!==teamId+'/'+value.uploadId+'/original'||typeof value.commitUntil!=='string'||typeof value.storageUntil!=='string')throw new TeamFileError();
 return value as Pending;
}
function publicPending(value:Pending) {
 return {version:value.version,accountId:value.accountId,teamId:value.teamId,state:value.state,uploadId:value.uploadId,fileId:value.fileId,folderId:value.folderId,name:value.name,mime:value.mime,size:value.size,sha256:value.sha256,commitUntil:value.commitUntil,storageUntil:value.storageUntil};
}
/** The URL is upload-only for a single immutable object, never a readable URL. */
export async function teamFileUploadTicket(caller:TeamFileCaller,teamId:string,uploadId:string,rpc:FileRPC=teamFileRPC) {
 const state=await rpc(caller,'upload_ticket',{teamId,uploadId});
 checkDocumentGate(state);
 if(state.state==='committed')return state;
 const value=pending(state,caller,teamId);
 const ticket=await db.storage.from(TEAM_FILE_BUCKET).createSignedUploadUrl(value.path,{upsert:false});
 if(ticket.error||!ticket.data||ticket.data.path!==value.path||typeof ticket.data.signedUrl!=='string')throw new TeamFileError();
 const signed=new URL(ticket.data.signedUrl),configured=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??'');
 if(signed.protocol!=='https:'||signed.origin!==configured.origin||signed.username||signed.password||signed.hash||signed.pathname!=='/storage/v1/object/upload/sign/'+TEAM_FILE_BUCKET+'/'+value.path||signed.searchParams.get('token')!==ticket.data.token||Array.from(signed.searchParams.keys()).some(key=>key!=='token'))throw new TeamFileError();
 // Register after signing, before revealing the token. This rechecks current rights
 // and moves cleanup past the full provider TTL measured from completed signing.
 const registered=await rpc(caller,'register_ticket',{teamId,uploadId});
 if(registered.state==='committed')return registered;
 const confirmed=pending(registered,caller,teamId);
 return {...publicPending(confirmed),upload:{signedUrl:ticket.data.signedUrl,path:value.path,token:ticket.data.token,bucket:TEAM_FILE_BUCKET,upsert:false,providerTokenSeconds:TEAM_FILE_STORAGE_TOKEN_SECONDS}};
}
async function downloadBytes(bucket:string,path:string) {
 const result=await db.storage.from(bucket).download(path);
 if(result.error||!result.data)throw new TeamFileError('uploadNotConfirmed',409);
 if(result.data.size<1||result.data.size>TEAM_FILE_MAX_BYTES)throw new TeamFileError('invalid',400);
 return Buffer.from(await result.data.arrayBuffer());
}
/** Unknown transport outcome is resolved by this same reservation, not a duplicate upload. */
export async function teamFileCommit(caller:TeamFileCaller,teamId:string,uploadId:string,key:string,options:TeamFileTransferOptions={}) {
 const rpc=options.rpc??teamFileRPC;
 const state=await rpc(caller,'inspect_upload',{teamId,uploadId});
 checkDocumentGate(state);
 if(state.state==='committed')return state;
 const value=pending(state,caller,teamId),bytes=await downloadBytes(TEAM_FILE_BUCKET,value.path);
 if(bytes.length!==value.size||createHash('sha256').update(bytes).digest('hex')!==value.sha256)throw new TeamFileError('invalid',400);
 try{await validateTeamFileContent(bytes,value.name,value.mime);}catch{throw new TeamFileError('invalid',400);}
 const extra=options.validate?await options.validate(bytes,value):{};
 let bucket=TEAM_FILE_BUCKET,path=value.path;
 if(value.mime.startsWith('image/')) {
  bucket='protected-media';const ext=value.mime==='image/jpeg'?'jpg':value.mime.slice(6);
  path=caller.userId+'/'+value.versionId.replaceAll('-','')+'.'+ext;
  await storeProtectedMedia(caller.userId,path,new Uint8Array(bytes).buffer,value.mime);
 }
 // The transactional commit rechecks membership, session binding and folder/file versions
 // after byte validation/storage. A revoked member cannot publish the staged object.
 return rpc(caller,'commit_upload',{...extra,teamId,uploadId,key,verifiedSha256:value.sha256,verifiedSize:bytes.length,verifiedMime:value.mime,bucket,path});
}
export type TeamFileDownloadSelection={versionId:string;revision:number};
/** A selected editable original must not silently become a newer head. */
export async function teamFileDownload(caller:TeamFileCaller,teamId:string,fileId:string,selection?:TeamFileDownloadSelection,documentOnly=false,rpc:FileRPC=teamFileRPC) {
 if(documentOnly){requireTeamDocuments();if(!selection)throw new TeamFileError('invalid',400);}
 if(selection&&(!teamFileUUID(selection.versionId)||!Number.isSafeInteger(selection.revision)||selection.revision<1))throw new TeamFileError('invalid',400);
 const first=await rpc(caller,'read_file',{teamId,fileId}),file=first.file as TeamFile|undefined,object=first.object as {bucket?:string;path?:string}|undefined;
 if(!file||file.id!==fileId||file.teamId!==teamId||!teamFileUUID(file.versionId)||!teamFileHash(file.sha256)||!Number.isSafeInteger(file.size)||file.size<1||file.size>TEAM_FILE_MAX_BYTES||!object||!['protected-media',TEAM_FILE_BUCKET].includes(object.bucket??'')||typeof object.path!=='string')throw new TeamFileError();
 if(teamDocumentMime(file.mime)!==documentOnly)throw new TeamFileError('notFound',404);
 if(selection&&(file.versionId!==selection.versionId||file.revision!==selection.revision))throw new TeamFileError('changed',409);
 const bytes=await downloadBytes(object.bucket!,object.path);
 if(bytes.length!==file.size||createHash('sha256').update(bytes).digest('hex')!==file.sha256)throw new TeamFileError();
 const fresh=await rpc(caller,'read_file',{teamId,fileId}),current=fresh.file as TeamFile|undefined;
 if(!current||current.versionId!==file.versionId||current.revision!==file.revision||selection&&(current.versionId!==selection.versionId||current.revision!==selection.revision))throw new TeamFileError('changed',409);
 return {bytes,file:current};
}
export async function teamFileInspect(caller:TeamFileCaller,teamId:string,uploadId:string) {
 const state=await teamFileRPC(caller,'inspect_upload',{teamId,uploadId});
 checkDocumentGate(state);
 return state.state==='pending'?publicPending(pending(state,caller,teamId)):state;
}

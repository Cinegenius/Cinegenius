import 'server-only';
import {db} from '@/lib/db';
import {TeamFileError,type TeamFileCaller} from './work-team-file-api';
import {teamDocumentMime} from './work-team-document-types';
import {teamFileCommit,teamFileUploadTicket,teamFileDownload} from './work-team-file-server';
import {decodeWorkspaceMoodboard,workspaceMoodboardAssetIds} from './browser-workspace-moodboard';
import {teamFileUUID,teamFileKey,teamFileName,teamFileHash,teamFileType,TEAM_FILE_MAX_BYTES} from './work-team-files';
import {WORKSPACE_BROWSER_TEMPLATES} from './workspace-browser-library-types';
type Row=Record<string,unknown>;
export async function browserLibraryRPC(c:TeamFileCaller,projectId:string,action:string,p:Row){
 const {data,error}=await db.rpc('workspace_team_file_browser_collaboration_library',{p_actor:c.userId,p_session_hash:c.sessionHash,p_project:projectId,p_action:action,p});
 if(error){const code=error.code,status=code==='PT404'?404:code==='42501'?403:code==='PT410'?410:code==='PT413'?413:['PT409','55P03','23505'].includes(code??'')?409:['22023','22P02','23514','23502'].includes(code??'')?400:503;throw new TeamFileError(status===409?'changed':status===410?'expired':status===413?'tooLarge':status===404?'notFound':status===403?'notAllowed':status===400?'invalid':'unavailable',status);}
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||data.accountId!==c.userId)throw new TeamFileError();return data as Row;
}
const invalid=():never=>{throw new TeamFileError('invalid',400);};
const positive=(v:unknown,min=1)=>Number.isSafeInteger(v)&&Number(v)>=min;
const keys=(p:Row,allowed:string[])=>{if(Object.keys(p).some(k=>!allowed.includes(k)))invalid();};
export function browserLibraryMutation(action:string,p:Row){
 switch(action){
 case 'create_folder':keys(p,['parentId','name','key']);if(p.parentId!==null&&!teamFileUUID(p.parentId)||!teamFileName(p.name)||!teamFileKey(p.key))invalid();break;
 case 'template':{keys(p,['template','labels']);const wanted=WORKSPACE_BROWSER_TEMPLATES[p.template as keyof typeof WORKSPACE_BROWSER_TEMPLATES];if(!wanted||!p.labels||typeof p.labels!=='object'||Array.isArray(p.labels))invalid();const labels=p.labels as Row;if(Object.keys(labels).length!==wanted.length||wanted.some(k=>!teamFileName(labels[k])||String(labels[k]).length>120))invalid();break;}
 case 'reserve':keys(p,['teamRevision','folderId','folderRevision','fileId','fileRevision','name','mime','size','sha256','key','kind','documentId']);if(!positive(p.teamRevision)||!teamFileUUID(p.folderId)||!positive(p.folderRevision)||p.fileId!==null&&!teamFileUUID(p.fileId)||!positive(p.fileRevision,0)||!teamFileName(p.name)||teamFileType(p.name)!==p.mime||!positive(p.size)||Number(p.size)>TEAM_FILE_MAX_BYTES||!teamFileHash(p.sha256)||!teamFileKey(p.key)||!['moodboard','image','file'].includes(String(p.kind))||(p.kind==='moodboard'?!teamFileUUID(p.documentId)||p.mime!=='text/plain'||p.name!==p.documentId+'.cgmood.txt'||Number(p.size)>1048576:p.documentId!==null||p.kind==='image'&&!['image/jpeg','image/png','image/webp'].includes(String(p.mime))))invalid();break;
 case 'resolve':keys(p,['requestKey','sha256']);if(!teamFileKey(p.requestKey)||!teamFileHash(p.sha256))invalid();break;
 case 'select':keys(p,['fileId']);if(!teamFileUUID(p.fileId))invalid();break;
 case 'resume':case 'ticket':case 'inspect':keys(p,['uploadId']);if(!teamFileUUID(p.uploadId))invalid();break;
 case 'commit':keys(p,['uploadId','key']);if(!teamFileUUID(p.uploadId)||!teamFileKey(p.key))invalid();break;
 default:invalid();
 }
 return p;
}
export async function browserLibraryTransfer(c:TeamFileCaller,project:string,action:string,p:Row,override?:(c:TeamFileCaller,a:string,p:Row)=>Promise<Row>){
 const rpc=override??((caller:TeamFileCaller,a:string,v:Row)=>browserLibraryRPC(caller,project,a,v));
 const state=await rpc(c,'inspect_upload',{uploadId:p.uploadId});
 if(state.state==='committed')return state;
 if(!teamFileUUID(state.teamId))throw new TeamFileError();
 if(action==='inspect')return{...state,path:undefined,versionId:undefined};
 if(action==='ticket')return teamFileUploadTicket(c,state.teamId,String(p.uploadId),rpc);
 if(action!=='commit')return invalid();
 return teamFileCommit(c,state.teamId,String(p.uploadId),String(p.key),{rpc,async validate(bytes,pending){
  if(state.libraryKind==='moodboard'){
   let board;try{board=decodeWorkspaceMoodboard(bytes);}catch{return invalid();}
   if(pending.name!==board.id.toLowerCase()+'.cgmood.txt')return invalid();
   return{verifiedDocumentId:board.id.toLowerCase(),verifiedTitle:board.title,verifiedAssets:workspaceMoodboardAssetIds(board),verifiedVideoAssets:[...new Set(board.cards.flatMap(c=>c.kind==='video'?[c.assetId.toLowerCase()]:[]))].sort(),verifiedAudioAssets:[...new Set(board.cards.flatMap(c=>c.kind==='audio'?[c.assetId.toLowerCase()]:[]))].sort()};
  }
  return{};
 }});
}
export async function browserLibraryDownload(c:TeamFileCaller,project:string,fileId:string,selection?:{revision:number;versionId:string},override?:(c:TeamFileCaller,a:string,p:Row)=>Promise<Row>){
 const rpc=override??((caller:TeamFileCaller,a:string,p:Row)=>browserLibraryRPC(caller,project,a,p));
 const first=await rpc(c,'select',{fileId});if(!teamFileUUID(first.teamId))throw new TeamFileError();
 const value=await teamFileDownload(c,first.teamId,fileId,selection,teamDocumentMime((first.file as Row)?.mime),rpc);
 return{...value,libraryFile:first.libraryFile,documentId:first.documentId};
}

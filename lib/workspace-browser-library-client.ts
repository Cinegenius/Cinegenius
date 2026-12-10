import {WorkspaceBrowserError} from './workspace-browser-client';
import {workspaceSHA256} from './workspace-browser-document';
import {decodeWorkspaceMoodboard,encodeWorkspaceMoodboard,validateWorkspaceMoodboard} from './browser-workspace-moodboard';
import type {WorkspaceMoodboard} from './browser-workspace-moodboard';
import {teamFileUUID,teamFileName,teamFileType,TEAM_FILE_MAX_BYTES} from './work-team-files';
import {validTeamFile,readTeamUploadTicket} from './work-team-files-client';
import {validTeamFilePurgePreview,validTeamFilePurgeEnvelope,validTeamFilePurgeConfirmation} from './work-team-file-purge';
import type {WorkspaceBrowserProject,WorkspaceBrowserDeletePreview} from './workspace-browser-types';
import type {WorkspaceBrowserLibraryClient,WorkspaceLibraryFile,WorkspaceLibraryFolder,WorkspaceLibraryListing,WorkspaceMoodboardReceipt,WorkspaceMoodboardOpen} from './workspace-browser-library-types';
export type * from './workspace-browser-library-types';
type Row=Record<string,unknown>;
const record=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x);
const positive=(x:unknown,min=1)=>Number.isSafeInteger(x)&&Number(x)>=min;
const invalid=():never=>{throw new WorkspaceBrowserError('invalid',400);};
function viewFile(x:unknown):WorkspaceLibraryFile{
 if(!record(x)||!teamFileUUID(x.id)||!teamFileUUID(x.folderId)||!teamFileUUID(x.versionId)||!positive(x.revision)||!positive(x.size)||Number(x.size)>TEAM_FILE_MAX_BYTES||!['moodboard','image','file'].includes(String(x.kind))||typeof x.title!=='string'||!x.title||typeof x.mime!=='string'||typeof x.modifiedAt!=='string'||!Number.isFinite(Date.parse(x.modifiedAt))||typeof x.canEdit!=='boolean'||typeof x.canDelete!=='boolean')return invalid();
 return x as WorkspaceLibraryFile;
}
function viewFolder(x:unknown):WorkspaceLibraryFolder{
 if(!record(x)||!teamFileUUID(x.id)||x.parentId!==null&&!teamFileUUID(x.parentId)||!positive(x.revision)||!teamFileName(x.name)||typeof x.usesSystemLabel!=='boolean'||typeof x.usesToolLabel!=='boolean'||['systemKey','tool','templateKey'].some(k=>x[k]!==null&&typeof x[k]!=='string'))return invalid();return x as WorkspaceLibraryFolder;
}
export function createWorkspaceBrowserLibraryClient(options:{accountId:string;assertCurrent:()=>void;signal:AbortSignal;origin?:string;storageOrigin?:string;fetch?:typeof fetch}):WorkspaceBrowserLibraryClient{
 const{accountId,signal}=options,origin=new URL(options.origin??window.location.origin).origin,storageOrigin=options.storageOrigin??process.env.NEXT_PUBLIC_SUPABASE_URL??'',fetcher=options.fetch??fetch;
 const receipts=new Map<WorkspaceMoodboardReceipt,{project:WorkspaceBrowserProject;file:WorkspaceLibraryFile;sourceId:string;busy:boolean}>(),writes=new Set<string>(),keys=new Map<string,string>();
 const deletions=new Map<WorkspaceBrowserDeletePreview,{project:WorkspaceBrowserProject;file:WorkspaceLibraryFile;team:string;busy:boolean}>();let disposed=false;
 function current(){if(disposed||signal.aborted)throw new WorkspaceBrowserError('accountChanged',401);options.assertCurrent();}
 function forget(){disposed=true;receipts.clear();writes.clear();keys.clear();deletions.clear();}
 signal.addEventListener('abort',forget,{once:true});
 async function bounded(r:Response,max:number){if(Number(r.headers.get('content-length'))>max)throw new WorkspaceBrowserError('tooLarge',413);const reader=r.body?.getReader();if(!reader)throw new WorkspaceBrowserError();const parts:Uint8Array[]=[];let size=0;for(;;){const p=await reader.read();current();if(p.done)break;size+=p.value.length;if(size>max){await reader.cancel();throw new WorkspaceBrowserError('tooLarge',413);}parts.push(p.value);}const out=new Uint8Array(size);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;}
 async function request(path:string,init:RequestInit={},binary=false,expectedStatus=200){
  current();const url=new URL(path,origin);if(url.origin!==origin)return invalid();let r:Response;
  try{r=await fetcher(url,{...init,credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(binary?180000:60000)]),headers:{'X-Team-Account':accountId,...init.headers}});}catch{current();throw new WorkspaceBrowserError();}
  current();if(r.redirected||r.url!==url.href)throw new WorkspaceBrowserError();
  if(!r.ok){let code='unavailable';try{const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(r,32768)));if(record(v)&&typeof v.code==='string')code=v.code;}catch{current();}throw new WorkspaceBrowserError(code,r.status);}
  if(r.status!==expectedStatus)throw new WorkspaceBrowserError();
  if(binary)return{response:r,bytes:await bounded(r,TEAM_FILE_MAX_BYTES)};
  if(!r.headers.get('content-type')?.includes('application/json'))return invalid();let v;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(r,4*1024*1024)));}catch{return invalid();}
  current();if(!record(v)||v.version!==1||v.accountId!==accountId)return invalid();return v;
 }
 const json=async(path:string,init:RequestInit={},status=200)=>await request(path,init,false,status) as Row;
 const base=(p:WorkspaceBrowserProject)=>{current();if(!teamFileUUID(p.id))return invalid();return'/api/work/browser/projects/'+p.id+'/library';};
 const post=(p:WorkspaceBrowserProject,action:string,v:Row)=>json(base(p),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,accountId,action,p:v})});
 function scope(p:WorkspaceBrowserProject,r:Row){if(!record(r.project)||r.project.id!==p.id||r.project.scope!==p.scope||r.project.teamId!==p.teamId||!teamFileUUID(r.teamId)||p.teamId!==null&&p.teamId!==r.teamId||!positive(r.teamRevision)||!positive(r.filesRevision)||!['admin','member'].includes(String(r.role)))return invalid();}
 function listing(p:WorkspaceBrowserProject,r:Row):WorkspaceLibraryListing{
  scope(p,r);if(!Array.isArray(r.folders)||r.folders.length>200||!Array.isArray(r.files)||r.files.length>50||r.nextCursor!==null&&!teamFileUUID(r.nextCursor)||!record(r.counts)||!['files','moodboards','images'].every(k=>positive((r.counts as Row)[k],0)))return invalid();
  const folders=r.folders.map(viewFolder),files=r.files.map(viewFile);if(new Set(folders.map(f=>f.id)).size!==folders.length||new Set(files.map(f=>f.id)).size!==files.length||files.some(f=>!folders.some(v=>v.id===f.folderId)))return invalid();
  return{project:r.project as WorkspaceBrowserProject,folders,files,nextCursor:r.nextCursor as string|null,counts:r.counts as WorkspaceLibraryListing['counts']};
 }
 async function listRaw(p:WorkspaceBrowserProject,o:{folderId?:string;cursor?:string;search?:string}={}){const q=new URLSearchParams();if(o.folderId)q.set('folder',o.folderId);if(o.cursor)q.set('cursor',o.cursor);if(o.search)q.set('search',o.search);const r=await json(base(p)+'?'+q);listing(p,r);return r;}
 async function selected(p:WorkspaceBrowserProject,id:string){const r=await post(p,'select',{fileId:id});if(!teamFileUUID(r.teamId)||!validTeamFile(r.file,r.teamId,true)||r.file.id!==id)return invalid();const file=viewFile(r.libraryFile);if(file.id!==id||file.revision!==r.file.revision||file.versionId!==r.file.versionId)return invalid();return{raw:r.file,file,documentId:r.documentId,team:r.teamId};}
 async function download(p:WorkspaceBrowserProject,file:WorkspaceLibraryFile){
  const f=await selected(p,file.id);if(f.file.versionId!==file.versionId||f.file.revision!==file.revision)throw new WorkspaceBrowserError('changed',409);
  const q=new URLSearchParams({version:file.versionId,revision:String(file.revision)}),v=await request(base(p)+'/'+file.id+'?'+q,{},true) as {response:Response;bytes:Uint8Array},h=v.response.headers;
  if(h.get('X-Team-Account')!==accountId||h.get('X-Workspace-Project')!==p.id||h.get('X-Team-File-Id')!==file.id||h.get('X-Team-File-Version')!==file.versionId||h.get('X-Team-File-Revision')!==String(file.revision)||h.get('X-Team-File-Size')!==String(f.raw.size)||h.get('X-Team-Content-SHA256')!==f.raw.sha256||h.get('Content-Type')!==f.raw.mime||v.bytes.length!==f.raw.size||await workspaceSHA256(v.bytes)!==f.raw.sha256)return invalid();current();return{...f,bytes:v.bytes};
 }
 function remember(p:WorkspaceBrowserProject,file:WorkspaceLibraryFile,document:WorkspaceMoodboard):WorkspaceMoodboardOpen{current();const receipt:WorkspaceMoodboardReceipt=Object.freeze({kind:'workspace-moodboard-receipt'});receipts.set(receipt,{project:p,file,sourceId:document.id,busy:false});return{file,document,receipt};}
 async function open(p:WorkspaceBrowserProject,file:WorkspaceLibraryFile){if(file.kind!=='moodboard')return invalid();const r=await download(p,file);let document;try{document=decodeWorkspaceMoodboard(r.bytes);}catch{return invalid();}finally{r.bytes.fill(0);}if(document.id.toLowerCase()!==r.documentId)return invalid();return remember(p,r.file,document);}
 async function part(p:WorkspaceBrowserProject,team:string,uploadId:string,bytes:Uint8Array,mime:string,key:string){
  try{return await post(p,'commit',{uploadId,key});}catch(e){if(!(e instanceof WorkspaceBrowserError)||e.code!=='uploadNotConfirmed')throw e;}
  let raw=await post(p,'ticket',{uploadId}),ticket;try{ticket=readTeamUploadTicket(raw,accountId,team,storageOrigin,uploadId);}catch{return invalid();}
  if(ticket.state==='committed')return raw;
  if(ticket.mime!==mime||ticket.size!==bytes.length||ticket.sha256!==await workspaceSHA256(bytes))return invalid();
  current();try{const r=await fetcher(ticket.upload.signedUrl,{method:'PUT',body:new Uint8Array(bytes),credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(180000)]),headers:{'Content-Type':mime,'cache-control':'max-age=0','x-upsert':'false'}});current();if(r.url!==ticket.upload.signedUrl||r.redirected||!r.ok)throw new WorkspaceBrowserError('uploadNotConfirmed',409);const v=JSON.parse(new TextDecoder().decode(await bounded(r,32768)));if(v.Key!==ticket.upload.bucket+'/'+ticket.upload.path)return invalid();}
  catch(e){current();if(e instanceof WorkspaceBrowserError&&e.code==='invalid')throw e;return post(p,'commit',{uploadId,key});}
  raw=await post(p,'commit',{uploadId,key});return raw;
 }
 async function write(p:WorkspaceBrowserProject,folder:WorkspaceLibraryFolder,bytes:Uint8Array,name:string,mime:string,kind:'image'|'moodboard'|'file',documentId:string|null,old?:WorkspaceLibraryFile,resume=false){
  current();if(!bytes.length||bytes.length>TEAM_FILE_MAX_BYTES)return invalid();const immutable=bytes.slice(),sha=await workspaceSHA256(immutable),identity=await workspaceSHA256(new TextEncoder().encode(JSON.stringify([accountId,p.id,folder.id,old?.id??null,old?.revision??0,name,sha]))),key='browser-library-'+identity;
  if(writes.has(key))throw new WorkspaceBrowserError('busy',429);writes.add(key);
  try{
   const l=await listRaw(p),team=String(l.teamId),f=(l.folders as unknown[]).map(viewFolder).find(v=>v.id===folder.id);if(!f)throw new WorkspaceBrowserError('changed',409);
   let r=await post(p,'resolve',{requestKey:key,sha256:sha}),reused=r.state==='committed';
   if(r.state==='missing')r=await post(p,'reserve',{teamRevision:l.teamRevision,folderId:f.id,folderRevision:f.revision,fileId:old?.id??null,fileRevision:old?.revision??0,name,mime,size:immutable.length,sha256:sha,key,kind,documentId});
   else if(r.state==='pending'&&(r.sameSession!==true||r.expired===true)){
    if(!resume)throw new WorkspaceBrowserError('resumeRequired',409);r=await post(p,'resume',{uploadId:r.uploadId});
   }
   if(r.state!=='committed'){
    if(r.state!=='pending'||!teamFileUUID(r.uploadId)||r.teamId!==team||r.folderId!==folder.id||r.name!==name||r.size!==immutable.length||r.sha256!==sha||r.mime!==mime)return invalid();
    r=await part(p,team,r.uploadId,immutable,mime,'browser-commit-'+r.uploadId);
   }
   if(r.state!=='committed'||!validTeamFile(r.file,team)||!teamFileUUID(r.committedVersionId)||r.file.folderId!==folder.id)return invalid();const file=viewFile(r.libraryFile);
   if(file.id!==r.file.id||file.revision!==r.file.revision||file.versionId!==r.file.versionId||old&&file.id!==old.id)return invalid();
   if(old&&file.versionId!==r.committedVersionId||kind!=='moodboard'&&(r.file.sha256!==sha||r.file.size!==immutable.length))throw new WorkspaceBrowserError('changed',409);
   reused=reused||file.versionId!==r.committedVersionId;return{file,reused};
  }finally{immutable.fill(0);writes.delete(key);}
 }
 const client:WorkspaceBrowserLibraryClient={
  async list(p,o){return listing(p,await listRaw(p,o));},
  async createFolder(p,input){const cache=JSON.stringify([p.id,input]);let key=keys.get(cache);if(!key){key=crypto.randomUUID();keys.set(cache,key);}const raw=await post(p,'create_folder',{...input,key}),r=listing(p,raw);if(!teamFileUUID(raw.createdFolderId))return invalid();const f=r.folders.find(f=>f.id===raw.createdFolderId);if(!f)return invalid();keys.delete(cache);return f;},
  async applyTemplate(p,template,labels){return listing(p,await post(p,'template',{template,labels}));},
  async createMoodboard(p,folder,doc,o){const document=validateWorkspaceMoodboard(doc),bytes=encodeWorkspaceMoodboard(document);try{const result=await write(p,folder,bytes,document.id.toLowerCase()+'.cgmood.txt','text/plain','moodboard',document.id.toLowerCase(),undefined,o?.resume===true);return{...await open(p,result.file),reused:result.reused};}finally{bytes.fill(0);}},
  openMoodboard:open,
  async saveMoodboard(receipt,doc,o){current();const b=receipts.get(receipt);if(!b)throw new WorkspaceBrowserError('accountChanged',401);if(b.busy)throw new WorkspaceBrowserError('busy',429);const document=validateWorkspaceMoodboard(doc);if(document.id.toLowerCase()!==b.sourceId.toLowerCase())return invalid();b.busy=true;const bytes=encodeWorkspaceMoodboard(document);try{const l=await client.list(b.project),folder=l.folders.find(f=>f.id===b.file.folderId);if(!folder)throw new WorkspaceBrowserError('changed',409);const r=await write(b.project,folder,bytes,document.id.toLowerCase()+'.cgmood.txt','text/plain','moodboard',document.id.toLowerCase(),b.file,o?.resume===true),opened=await open(b.project,r.file);receipts.delete(receipt);return opened;}finally{bytes.fill(0);b.busy=false;}},
  async assertReceiptCurrent(receipt){current();const b=receipts.get(receipt);if(!b)throw new WorkspaceBrowserError('accountChanged',401);const s=await selected(b.project,b.file.id);if(s.file.versionId!==b.file.versionId||s.file.revision!==b.file.revision)throw new WorkspaceBrowserError('changed',409);},
  async uploadFile(p,folder,file,o){if(!teamFileName(file.name)||!teamFileType(file.name)||file.size<1||file.size>TEAM_FILE_MAX_BYTES)return invalid();const bytes=new Uint8Array(await file.arrayBuffer());current();try{return(await write(p,folder,bytes,file.name,teamFileType(file.name)!,'file',null,undefined,o?.resume===true)).file;}finally{bytes.fill(0);}},
  async uploadImage(p,folder,file,o){if(!teamFileName(file.name)||!['image/jpeg','image/png','image/webp'].includes(teamFileType(file.name)??'')||file.size<1||file.size>TEAM_FILE_MAX_BYTES)return invalid();const bytes=new Uint8Array(await file.arrayBuffer());current();try{const sha=await workspaceSHA256(bytes),extension=file.name.split('.').at(-1)!.toLowerCase(),name=sha+'.'+extension;return(await write(p,folder,bytes,name,teamFileType(file.name)!,'image',null,undefined,o?.resume===true)).file;}finally{bytes.fill(0);}},
  imageSource(p,assetId){current();assetId=assetId.toLowerCase();if(!teamFileUUID(assetId))return invalid();return base(p)+'/'+assetId+'?'+new URLSearchParams({account:accountId,image:'true'});},
  async readMedia(p,id){if(typeof id!=='string'||!teamFileUUID(id.toLowerCase()))return invalid();id=id.toLowerCase();const selectedFile=await selected(p,id);if(!['video/mp4','video/webm','audio/mpeg','audio/wav'].includes(selectedFile.file.mime))return invalid();const r=await download(p,selectedFile.file);return{bytes:r.bytes,name:r.raw.name,mime:r.raw.mime};},
  async downloadFile(p,file){const r=await download(p,file);return{bytes:r.bytes,name:r.raw.name,mime:r.raw.mime};},
  async previewDelete(p,file){const l=await listRaw(p),selectedFile=await selected(p,file.id);if(selectedFile.file.revision!==file.revision||selectedFile.file.versionId!==file.versionId)throw new WorkspaceBrowserError('changed',409);if(!selectedFile.file.canDelete)throw new WorkspaceBrowserError('notAllowed',403);
   const team=String(l.teamId),r=await json('/api/work/team-files/purges',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId,teamId:team,action:'preview',kind:'file',id:file.id})});
   if(!validTeamFilePurgePreview(r,accountId,team)||r.preview.kind!=='file'||r.preview.id!==file.id)return invalid();const v=r.preview;
   const confirmation=Object.freeze({accountId,teamId:team,action:'purge_file' as const,id:file.id,teamRevision:v.teamRevision,filesRevision:v.filesRevision,revision:v.revision,digest:v.digest,key:crypto.randomUUID(),confirmed:true as const});
   const preview:WorkspaceBrowserDeletePreview=Object.freeze({kind:'file',name:file.title,files:v.files,folders:v.folders,versions:v.versions,bytes:v.bytes,confirmation});deletions.set(preview,{project:p,file,team,busy:false});return preview;
  },
  async confirmDelete(preview){current();const b=deletions.get(preview);if(!b)throw new WorkspaceBrowserError('changed',409);if(b.busy)throw new WorkspaceBrowserError('busy',429);b.busy=true;try{const s=await selected(b.project,b.file.id);if(s.file.versionId!==b.file.versionId||s.file.revision!==b.file.revision)throw new WorkspaceBrowserError('changed',409);
   const r=await json('/api/work/team-files/purges',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(preview.confirmation)},202);if(!validTeamFilePurgeEnvelope(r,accountId,b.team))return invalid();deletions.delete(preview);return r.purge;
  }finally{b.busy=false;}},
  async deleteStatus(recovery){if(!validTeamFilePurgeConfirmation(recovery.confirmation,accountId)||recovery.purgeId!==null&&!teamFileUUID(recovery.purgeId))return invalid();const p=recovery.confirmation,q=new URLSearchParams({team:p.teamId,...(recovery.purgeId?{id:recovery.purgeId}:{key:p.key})}),r=await json('/api/work/team-files/purges?'+q);if(!validTeamFilePurgeEnvelope(r,accountId,p.teamId)||recovery.purgeId&&r.purge.id!==recovery.purgeId)return invalid();return r.purge;},
  dispose(){signal.removeEventListener('abort',forget);forget();},
 };return client;
}

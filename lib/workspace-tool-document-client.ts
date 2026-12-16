import {WorkspaceBrowserError,createWorkspaceBrowserClient} from './workspace-browser-client';
import {createWorkspaceBrowserLibraryClient} from './workspace-browser-library-client';
import {createWorkspaceMoodboard,encodeWorkspaceMoodboard,type WorkspaceMoodboard} from './browser-workspace-moodboard';
import {createWorkspaceFloor,decodeWorkspaceDocument,type WorkspaceEnvelope,type WorkspaceSource,type WorkspaceFormat} from './browser-workspace-document';
import {createWorkspaceShotmaker} from './browser-workspace-shotmaker';
import {loadWorkspaceBoardExport,type WorkspaceBoardExport} from './workspace-moodboard-export';
import {teamFileUUID} from './work-team-files';
import type {WorkspaceBrowserProject,WorkspaceBrowserOpen} from './workspace-browser-types';
import type {WorkspaceMoodboardOpen,WorkspaceLibraryFile,WorkspaceLibraryListing} from './workspace-browser-library-types';
import type {ToolDocument,ToolDocumentTool,ToolDocumentListing,ToolDocumentInvitation,ToolDocumentMembers,ToolDocumentMemberAction,ToolDocumentAccount,ToolDocumentOpen,ToolDocumentTransferContext} from './workspace-tool-document-types';
export type * from './workspace-tool-document-types';
type Row=Record<string,unknown>;
const invalid=():never=>{throw new WorkspaceBrowserError('invalid',400);};
const row=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Row,ks:string[])=>Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const positive=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
const tools=['moodboard','plans','shotmaker','continuity'];
const text=(v:unknown,max:number)=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!/[\u0000-\u0008\u000b-\u001f]/.test(v);
const profileHref=(v:unknown)=>typeof v==='string'&&/^\/profile\/[\p{L}\p{N}_%\-]+$/u.test(v)&&v.length<=1600;
const profileImage=(v:unknown)=>v===null||typeof v==='string'&&(v.startsWith('/api/media/')||v.startsWith('/api/profile/')||v.startsWith('/avatars/'))&&!v.includes('..');
export function readToolDocument(v:unknown):ToolDocument{
 if(!row(v)||!keys(v,['id','tool','title','revision','role','state','file','canEdit','canInvite'])||!teamFileUUID(v.id)||!tools.includes(String(v.tool))||!text(v.title,200)||!positive(v.revision)||!['owner','editor','viewer'].includes(String(v.role))||!['draft','ready'].includes(String(v.state))||typeof v.canEdit!=='boolean'||typeof v.canInvite!=='boolean'||v.canEdit&&v.role==='viewer'||v.canInvite&&(v.role!=='owner'||!v.canEdit))return invalid();
 if(v.file!==null&&(!row(v.file)||!keys(v.file,['id','versionId','revision','modifiedAt'])||!teamFileUUID(v.file.id)||!teamFileUUID(v.file.versionId)||!positive(v.file.revision)||typeof v.file.modifiedAt!=='string'||!Number.isFinite(Date.parse(v.file.modifiedAt))))return invalid();
 if((v.state==='draft')!==(v.file===null))return invalid();return v as ToolDocument;
}
function invitation(v:unknown):ToolDocumentInvitation{
 if(!row(v)||!keys(v,['documentId','tool','title','revision','role'])||!teamFileUUID(v.documentId)||!tools.includes(String(v.tool))||!text(v.title,200)||!positive(v.revision)||!['editor','viewer'].includes(String(v.role)))return invalid();return v as ToolDocumentInvitation;
}
function profile(v:unknown):v is {name:string;href:string;image:string|null}{return row(v)&&keys(v,['name','href','image'])&&text(v.name,320)&&profileHref(v.href)&&profileImage(v.image);}
export function readToolDocumentMembers(v:unknown):ToolDocumentMembers{
 if(!row(v)||!Array.isArray(v.members)||v.members.length>200)return invalid();const document=readToolDocument(v.document),seen=new Set<string>();for(const m of v.members){if(!row(m)||!keys(m,['userId','role','status','profile'])||typeof m.userId!=='string'||!/^user_[A-Za-z0-9]+$/.test(m.userId)||seen.has(m.userId)||!['owner','editor','viewer'].includes(String(m.role))||!['active','invited'].includes(String(m.status))||m.profile!==null&&!profile(m.profile)||m.role==='owner'&&m.status!=='active')return invalid();seen.add(m.userId);}return{document,members:v.members as ToolDocumentMembers['members']};
}
export type ToolDocumentHandle=Readonly<{kind:'tool-document-handle'}>;
export type ToolEditorOpen={document:ToolDocument;handle:ToolDocumentHandle;content:{kind:'moodboard';value:WorkspaceMoodboard;saved:boolean}|{kind:'native';initial:WorkspaceEnvelope;source:WorkspaceSource|null;saved:boolean}|{kind:'continuity'}};
export type ToolDocumentClient={
 list(tool:ToolDocumentTool,cursor?:string):Promise<ToolDocumentListing>;
 read(id:string):Promise<ToolDocument>;
 create(tool:ToolDocumentTool,title:string,documentId:string,key:string):Promise<ToolDocument>;
 open(document:ToolDocument,labels:{room:string;setup:string}):Promise<ToolEditorOpen>;
 saveMoodboard(handle:ToolDocumentHandle,value:WorkspaceMoodboard,resume?:boolean):Promise<ToolDocument>;
 saveNative(handle:ToolDocumentHandle,bytes:Uint8Array,resume?:boolean):Promise<ToolDocument>;
 check(handle:ToolDocumentHandle):Promise<ToolDocument>;
 members(id:string):Promise<ToolDocumentMembers>;
 changeMembers(document:ToolDocument,action:ToolDocumentMemberAction,key:string):Promise<ToolDocument|null>;
 accounts(search:string,cursor?:string):Promise<{accounts:ToolDocumentAccount[];nextCursor:string|null}>;
 listMedia(handle:ToolDocumentHandle,o?:{cursor?:string;search?:string}):Promise<WorkspaceLibraryListing>;
 uploadMedia(handle:ToolDocumentHandle,file:File,media:boolean,resume?:boolean):Promise<WorkspaceLibraryFile>;
 imageSource(handle:ToolDocumentHandle,id:string):string;
 readMedia(handle:ToolDocumentHandle,id:string):Promise<{bytes:Uint8Array;mime:string}>;
 exportMoodboard(handle:ToolDocumentHandle,ids?:string[]):Promise<WorkspaceBoardExport>;
 dispose():void;
};
type Bound={document:ToolDocument;context:ToolDocumentTransferContext;project:WorkspaceBrowserProject;native:ReturnType<typeof createWorkspaceBrowserClient>;library:ReturnType<typeof createWorkspaceBrowserLibraryClient>;nativeOpen:WorkspaceBrowserOpen|null;boardOpen:WorkspaceMoodboardOpen|null;pendingAck:{kind:'native'|'moodboard';bytes:Uint8Array}|null};
export function createToolDocumentClient(options:{accountId:string;assertCurrent:()=>void;signal:AbortSignal;formats:WorkspaceFormat[];origin?:string;storageOrigin?:string;fetch?:typeof fetch}):ToolDocumentClient{
 const origin=new URL(options.origin??window.location.origin).origin,fetcher=options.fetch??fetch,base='/api/work/tools/documents',handles=new Map<ToolDocumentHandle,Bound>();let disposed=false;
 function current(){if(disposed||options.signal.aborted)throw new WorkspaceBrowserError('accountChanged',401);options.assertCurrent();}
 async function json(path:string,init:RequestInit={}):Promise<Row>{
  current();const url=new URL(path,origin);if(url.origin!==origin)return invalid();let r:Response;try{r=await fetcher(url,{...init,credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([options.signal,AbortSignal.timeout(60000)]),headers:{'X-Team-Account':options.accountId,...init.headers}});}catch{current();throw new WorkspaceBrowserError();}
  current();if(r.redirected||r.url!==url.href||!r.headers.get('content-type')?.toLowerCase().includes('application/json')||Number(r.headers.get('content-length'))>4*1024*1024)return invalid();let v:unknown;try{const reader=r.body?.getReader();if(!reader)return invalid();const parts:Uint8Array[]=[];let total=0;for(;;){const chunk=await reader.read();current();if(chunk.done)break;total+=chunk.value.length;if(total>4*1024*1024){await reader.cancel();return invalid();}parts.push(chunk.value);}const bytes=new Uint8Array(total);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{current();return invalid();}current();
  if(!r.ok)throw new WorkspaceBrowserError(row(v)&&typeof(v.code??v.error)==='string'?String(v.code??v.error):'unavailable',r.status);
  if(r.headers.get('X-Team-Account')!==options.accountId||!row(v)||v.version!==1||v.accountId!==options.accountId)return invalid();return v;
 }
 const post=(path:string,action:string,p:Row)=>json(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,accountId:options.accountId,action,p})});
 async function metadata(id:string):Promise<ToolDocumentOpen>{
  if(!teamFileUUID(id))return invalid();const r=await json(base+'/'+id),document=readToolDocument(r.document),c=r.transferContext;
  if(document.id!==id||!row(c)||!keys(c,['teamId','teamRevision','folderId','folderRevision','fileId','versionId','revision'])||!teamFileUUID(c.teamId)||!positive(c.teamRevision)||!teamFileUUID(c.folderId)||!positive(c.folderRevision)||c.fileId!==null&&!teamFileUUID(c.fileId)||c.versionId!==null&&!teamFileUUID(c.versionId)||c.revision!==null&&!positive(c.revision)||c.fileId!==(document.file?.id??null)||c.versionId!==(document.file?.versionId??null)||c.revision!==(document.file?.revision??null))return invalid();return{document,transferContext:c as ToolDocumentTransferContext};
 }
 function bound(handle:ToolDocumentHandle){current();const b=handles.get(handle);if(!b)return invalid();return b;}
 async function refresh(b:Bound){const fresh=await metadata(b.document.id);b.document=fresh.document;b.context=fresh.transferContext;b.project={...b.project,title:b.document.title,revision:b.document.revision,canEdit:b.document.canEdit};return b.document;}
 function mappedPath(id:string,path:string){const prefix='/api/work/browser/projects/'+id;return path.startsWith(prefix+'/')?base+'/'+id+path.slice(prefix.length):path.startsWith('/api/work/browser/validate?')?base+'/'+id+'/validate'+path.slice('/api/work/browser/validate'.length):null;}
 function transport(id:string):typeof fetch{return async(input,init)=>{
  const u=new URL(input instanceof Request?input.url:String(input),origin);
  if(u.origin!==origin)return fetcher(input,init);
  const path=mappedPath(id,u.pathname+u.search);if(!path)return invalid();const target=new URL(path,origin),r=await fetcher(target,init);current();
  if(r.redirected||r.url!==target.href)return invalid();let body:BodyInit|null=r.body;let headers=r.headers;
  if(!r.ok&&r.headers.get('content-type')?.includes('application/json')){const v:unknown=await r.json();body=JSON.stringify(row(v)?{...v,code:v.code??v.error}:v);headers=new Headers(r.headers);headers.delete('content-length');}
  const wrapped=new Response(body,{status:r.status,statusText:r.statusText,headers});Object.defineProperty(wrapped,'url',{value:u.href});return wrapped;
 };}
 async function mediaFolder(b:Bound){const listing=await b.library.list(b.project);const folder=listing.folders.find(f=>f.id===b.context.folderId);if(!folder)return invalid();return folder;}
 async function saved(b:Bound){const doc=await refresh(b);if(doc.state!=='ready'||!doc.file)return invalid();b.pendingAck?.bytes.fill(0);b.pendingAck=null;return doc;}
 async function confirmedRetry(b:Bound,kind:'native'|'moodboard',bytes:Uint8Array,resume:boolean|undefined){if(!b.pendingAck)return null;if(b.pendingAck.kind!==kind||bytes.length!==b.pendingAck.bytes.length||bytes.some((v,i)=>v!==b.pendingAck!.bytes[i]))throw new WorkspaceBrowserError('changed',409);if(!resume)throw new WorkspaceBrowserError('resumeRequired',409);return saved(b);}
 const client:ToolDocumentClient={
  async read(id){return (await metadata(id)).document;},
  async list(tool,cursor){if(!tools.includes(tool)||cursor&&!teamFileUUID(cursor))return invalid();const q=new URLSearchParams({tool});if(cursor)q.set('cursor',cursor);const r=await json(base+'?'+q);if(!Array.isArray(r.documents)||r.documents.length>50||!Array.isArray(r.invitations)||r.invitations.length>200||r.nextCursor!==null&&!teamFileUUID(r.nextCursor))return invalid();const documents=r.documents.map(readToolDocument),invitations=r.invitations.map(invitation);if(documents.some(d=>d.tool!==tool)||invitations.some(d=>d.tool!==tool)||new Set(documents.map(d=>d.id)).size!==documents.length||new Set(invitations.map(d=>d.documentId)).size!==invitations.length)return invalid();return{documents,invitations,nextCursor:r.nextCursor as string|null};},
  async create(tool,title,documentId,key){if(!tools.includes(tool)||!text(title,80)||!teamFileUUID(documentId)||!teamFileUUID(key))return invalid();const r=await post(base,'create',{key,documentId,tool,title}),document=readToolDocument(r.document);if(document.id!==documentId||document.tool!==tool||document.role!=='owner')return invalid();return document;},
  async open(document,labels){const fresh=await metadata(document.id);if(fresh.document.tool!==document.tool)return invalid();document=fresh.document;const project:WorkspaceBrowserProject={id:document.id,scope:'mine',title:document.title,revision:document.revision,teamId:null,canEdit:document.canEdit},o={...options,origin,fetch:transport(document.id)},native=createWorkspaceBrowserClient(o),library=createWorkspaceBrowserLibraryClient(o),b:Bound={document,context:fresh.transferContext,project,native,library,nativeOpen:null,boardOpen:null,pendingAck:null};let content:ToolEditorOpen['content'];
   if(document.tool==='continuity')content={kind:'continuity'};
   else if(document.tool==='moodboard'){
    if(document.file){let page=await library.list(project),file=page.files.find(f=>f.id===document.file!.id);const seen=new Set<string>();while(!file&&page.nextCursor){if(seen.has(page.nextCursor))return invalid();seen.add(page.nextCursor);page=await library.list(project,{cursor:page.nextCursor});file=page.files.find(f=>f.id===document.file!.id);}if(!file||file.kind!=='moodboard')return invalid();b.boardOpen=await library.openMoodboard(project,file);if(b.boardOpen.document.id.toLowerCase()!==document.id)return invalid();content={kind:'moodboard',value:b.boardOpen.document,saved:true};}
    else content={kind:'moodboard',value:createWorkspaceMoodboard(document.title,document.id,5),saved:false};
   }else if(document.file){const page=await native.listFiles(project),file=page.files.find(f=>f.id===document.file!.id);if(!file)return invalid();b.nativeOpen=await native.open(project,file);const source=decodeWorkspaceDocument(b.nativeOpen.bytes,options.formats);content={kind:'native',initial:source.envelope,source,saved:true};}
   else{const initial=document.tool==='plans'?createWorkspaceFloor(document.title,labels.room):createWorkspaceShotmaker(document.title,labels.setup);initial.document.id=document.id;content={kind:'native',initial,source:null,saved:false};}
   current();const handle:ToolDocumentHandle=Object.freeze({kind:'tool-document-handle'});handles.set(handle,b);return{document,handle,content};
  },
  async saveMoodboard(handle,value,resume){const b=bound(handle);if(!b.document.canEdit||b.document.tool!=='moodboard'||value.id.toLowerCase()!==b.document.id)return invalid();const retry=await confirmedRetry(b,'moodboard',encodeWorkspaceMoodboard(value),resume);if(retry)return retry;const next=b.boardOpen?await b.library.saveMoodboard(b.boardOpen.receipt,value,{resume}):await b.library.createMoodboard(b.project,await mediaFolder(b),value,{resume});const expected=encodeWorkspaceMoodboard(value),actual=encodeWorkspaceMoodboard(next.document);if(expected.length!==actual.length||expected.some((v,i)=>v!==actual[i]))throw new WorkspaceBrowserError('changed',409);b.boardOpen=next;b.pendingAck={kind:'moodboard',bytes:expected.slice()};return saved(b);},
  async saveNative(handle,bytes,resume){const b=bound(handle);if(!b.document.canEdit||!['plans','shotmaker'].includes(b.document.tool))return invalid();const retry=await confirmedRetry(b,'native',bytes,resume);if(retry)return retry;let opened:WorkspaceBrowserOpen;if(b.nativeOpen)opened=await b.native.save(b.nativeOpen.receipt,bytes,{resume});else{const page=await b.native.listFiles(b.project),folder=page.folders.find(f=>f.id===b.context.folderId);if(!folder)return invalid();opened=await b.native.create(b.project,folder,bytes,{resume});}if(opened.bytes.length!==bytes.length||opened.bytes.some((v,i)=>v!==bytes[i]))throw new WorkspaceBrowserError('changed',409);b.nativeOpen=opened;b.pendingAck={kind:'native',bytes:bytes.slice()};return saved(b);},
  async check(handle){const b=bound(handle),document=await refresh(b);await client.members(document.id);if(b.boardOpen){await b.library.assertReceiptCurrent(b.boardOpen.receipt);await b.library.list(b.project);}if(b.nativeOpen)await b.native.assertReceiptCurrent(b.nativeOpen.receipt);current();return document;},
  async members(id){const r=await json(base+'/'+id+'/members'),v=readToolDocumentMembers(r);if(v.document.id!==id)return invalid();return v;},
  async changeMembers(document,action,key){if(!teamFileUUID(key))return invalid();const{action:kind,...fields}=action,r=await post(base+'/'+document.id+'/members',kind,{key,revision:document.revision,...fields});if(r.document===null)return null;const fresh=readToolDocument(r.document);if(fresh.id!==document.id)return invalid();return fresh;},
  async accounts(search,cursor){if(search.length>80||cursor&&!/^user_[A-Za-z0-9]+$/.test(cursor))return invalid();const q=new URLSearchParams({search});if(cursor)q.set('cursor',cursor);const r=await json('/api/work/tools/accounts?'+q);if(!Array.isArray(r.accounts)||r.accounts.length>50||r.nextCursor!==null&&(typeof r.nextCursor!=='string'||!/^user_[A-Za-z0-9]+$/.test(r.nextCursor)))return invalid();const seen=new Set<string>();for(const a of r.accounts){if(!row(a)||!keys(a,['userId','name','href','image'])||typeof a.userId!=='string'||!/^user_[A-Za-z0-9]+$/.test(a.userId)||seen.has(a.userId)||!text(a.name,320)||!profileHref(a.href)||!profileImage(a.image))return invalid();seen.add(a.userId);}return{accounts:r.accounts as ToolDocumentAccount[],nextCursor:r.nextCursor as string|null};},
  async listMedia(handle,o){const b=bound(handle);if(b.document.tool!=='moodboard')return invalid();return b.library.list(b.project,o);},
  async uploadMedia(handle,file,media,resume){const b=bound(handle);if(!b.document.canEdit||b.document.tool!=='moodboard')return invalid();return media?b.library.uploadFile(b.project,await mediaFolder(b),file,{resume}):b.library.uploadImage(b.project,await mediaFolder(b),file,{resume});},
  imageSource(handle,id){const b=bound(handle),path=b.library.imageSource(b.project,id),mapped=mappedPath(b.document.id,path);if(!mapped)return invalid();return mapped;},
  async readMedia(handle,id){const b=bound(handle);return b.library.readMedia(b.project,id);},
  async exportMoodboard(handle,ids){const b=bound(handle);if(!b.boardOpen)return invalid();return loadWorkspaceBoardExport(b.library,b.project,b.boardOpen,current,ids);},
  dispose(){if(disposed)return;disposed=true;for(const b of handles.values()){b.native.dispose();b.library.dispose();b.nativeOpen?.bytes.fill(0);b.pendingAck?.bytes.fill(0);}handles.clear();}
 };return client;
}

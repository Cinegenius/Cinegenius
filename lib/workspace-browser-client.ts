import {readWorkingTeamListing,validWorkingTeamFile,type WorkingTeamFile,type WorkingTeamListing} from './work-team-working-client';
import {validTeamFilePurgePreview,validTeamFilePurgeEnvelope,validTeamFilePurgeConfirmation} from './work-team-file-purge';
import type {WorkspaceBrowserDeletePreview} from './workspace-browser-types';
import {teamFileUUID} from './work-team-files';
import {workspaceMakeManifest,workspaceReadManifest,workspaceCheckSource,workspaceSHA256,workspaceSourceInfo,workspaceSourceMime,WORKSPACE_WORKING_MIME,WORKSPACE_ORIGINAL_LIMIT,WORKSPACE_MANIFEST_LIMIT} from './workspace-browser-document';
import type {WorkspaceSourceManifest} from './workspace-browser-document';
import type {WorkspaceBrowserClient,WorkspaceBrowserProject,WorkspaceBrowserFile,WorkspaceBrowserFolder,WorkspaceBrowserReceipt,WorkspaceBrowserOpen,WorkspaceBrowserTool} from './workspace-browser-types';
export type {WorkspaceBrowserClient,WorkspaceBrowserProject,WorkspaceBrowserFile,WorkspaceBrowserFolder,WorkspaceBrowserReceipt,WorkspaceBrowserOpen} from './workspace-browser-types';
type Row=Record<string,unknown>;
export class WorkspaceBrowserError extends Error {readonly code:string;readonly status:number;constructor(code='unavailable',status=503){super(code);this.code=code;this.status=status;}}
const invalid=():never=>{throw new WorkspaceBrowserError('invalid',400);};
const record=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
const sameKeys=(v:Row,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function readWorkspaceBrowserProject(v:unknown):WorkspaceBrowserProject {
 if(!record(v)||!teamFileUUID(v.id)||typeof v.scope!=='string'||!['mine','team','project'].includes(v.scope)||typeof v.title!=='string'||!v.title.trim()||v.title.length>160||!integer(v.revision)||typeof v.canEdit!=='boolean'||(v.scope==='team'?!teamFileUUID(v.teamId):v.teamId!==null))return invalid();
 const base=['id','scope','title','revision','teamId','canEdit'];
 if(v.scope==='project'){
  if(!sameKeys(v,[...base,'role','capabilities','isShared'])||typeof v.isShared!=='boolean'||typeof v.role!=='string'||!['manager','editor','viewer'].includes(v.role)||!record(v.capabilities)||!sameKeys(v.capabilities,['canManage','canInvite','canLinkSources','canDeleteProject'])||Object.values(v.capabilities).some(x=>typeof x!=='boolean')||v.canEdit!==(v.role!=='viewer')||v.capabilities.canManage!==(v.role==='manager')||v.capabilities.canInvite!==v.capabilities.canManage||v.capabilities.canDeleteProject!==v.capabilities.canManage||v.capabilities.canLinkSources!==v.canEdit)return invalid();
 }else if(!sameKeys(v,base))return invalid();
 return v as WorkspaceBrowserProject;
}
const project=readWorkspaceBrowserProject;
const presented=(f:WorkingTeamFile):WorkspaceBrowserFile=>({id:f.id,title:f.title,tool:f.tool,revision:f.revision,versionId:f.versionId,folderId:f.folderId,modifiedAt:f.updatedAt,canEdit:true});
const folderView=(f:WorkingTeamListing['folders'][number]):WorkspaceBrowserFolder=>({id:f.id,name:f.name,parentId:f.parentId,tool:f.tool,revision:f.revision,usesToolLabel:f.usesToolLabel});
type Bound={project:WorkspaceBrowserProject;file:WorkingTeamFile;manifest:WorkspaceSourceManifest;source:Uint8Array;busy:boolean};
type Intent={key:string;p:Row;manifestBytes:Uint8Array;manifest:WorkspaceSourceManifest;source:Uint8Array;bundleId?:string};
export function createWorkspaceBrowserClient(options:{accountId:string;assertCurrent:()=>void;signal:AbortSignal;origin?:string;storageOrigin?:string;fetch?:typeof fetch}):WorkspaceBrowserClient {
 const {accountId,signal}=options,origin=new URL(options.origin??window.location.origin).origin,storageOrigin=options.storageOrigin??process.env.NEXT_PUBLIC_SUPABASE_URL??'',fetcher=options.fetch??fetch;
 const receipts=new Map<WorkspaceBrowserReceipt,Bound>(),intents=new Map<string,Intent>(),keys=new Map<string,string>();const writes=new Set<string>(),roles=new Map<string,string>(),deletions=new Map<WorkspaceBrowserDeletePreview,{project:WorkspaceBrowserProject;file?:WorkingTeamFile;team:string;busy:boolean}>();let disposed=false;
 function current(){if(disposed||signal.aborted)throw new WorkspaceBrowserError('accountChanged',401);options.assertCurrent();}
 // Map is used instead of WeakMap so dispose can zero every retained private byte.
 function forget(){disposed=true;for(const v of receipts.values())v.source.fill(0);for(const v of intents.values()){v.source.fill(0);v.manifestBytes.fill(0);}receipts.clear();intents.clear();keys.clear();writes.clear();roles.clear();deletions.clear();}
 signal.addEventListener('abort',forget,{once:true});
 function own(v:unknown):Row {current();if(!record(v)||v.version!==1||v.accountId!==accountId)return invalid();return v;}
 async function bounded(r:Response,max:number){if(Number(r.headers.get('content-length'))>max)throw new WorkspaceBrowserError('tooLarge',413);const reader=r.body?.getReader();if(!reader)throw new WorkspaceBrowserError();const parts:Uint8Array[]=[];let n=0;for(;;){const p=await reader.read();current();if(p.done)break;n+=p.value.length;if(n>max){await reader.cancel();throw new WorkspaceBrowserError('tooLarge',413);}parts.push(p.value);}const out=new Uint8Array(n);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;}
 async function request(path:string,init:RequestInit={},binaryLimit?:number,expectedStatus?:number){
  current();const url=new URL(path,origin);if(url.origin!==origin)return invalid();let r:Response;
  try{r=await fetcher(url,{...init,credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(binaryLimit?180000:45000)]),headers:{'X-Team-Account':accountId,...init.headers}});}catch{current();throw new WorkspaceBrowserError('unavailable',503);}
  current();if(r.url!==url.href||r.redirected)throw new WorkspaceBrowserError();
  if(!r.ok){let code='unavailable';try{const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(r,32768)));if(record(v)&&typeof v.code==='string')code=v.code;}catch{current();}throw new WorkspaceBrowserError(code,r.status);}
  if(expectedStatus!==undefined&&r.status!==expectedStatus)throw new WorkspaceBrowserError('unavailable',503);
  if(binaryLimit)return{response:r,bytes:await bounded(r,binaryLimit)};
  if(!r.headers.get('content-type')?.toLowerCase().includes('application/json'))throw new WorkspaceBrowserError();const bytes=await bounded(r,4*1024*1024);let v;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return invalid();}return own(v);
 }
 const json=async(path:string,init:RequestInit={})=>await request(path,init) as Row;
 const post=(path:string,action:string,p:Row)=>json(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,accountId,action,p})});
 const work=(id:string,action:string,p:Row)=>post('/api/work/browser/projects/'+id+'/working',action,p);
 function retainedKey(kind:string,p:unknown){const cache=kind+JSON.stringify(p);let k=keys.get(cache);if(!k){k=crypto.randomUUID();keys.set(cache,k);}return{cache,key:k};}
 async function listing(selected:WorkspaceBrowserProject,o:{folderId?:string;cursor?:string;search?:string}={}){
  project(selected);const q=new URLSearchParams();if(o.folderId)q.set('folder',o.folderId);if(o.cursor)q.set('cursor',o.cursor);if(o.search)q.set('search',o.search);
  const r=await json('/api/work/browser/projects/'+selected.id+'/working?'+q),p=project(r.project);if(p.id!==selected.id||p.scope!==selected.scope||p.teamId!==selected.teamId||!record(r.listing)||!teamFileUUID(r.listing.teamId))return invalid();
  if(p.teamId!==null&&r.listing.teamId!==p.teamId)return invalid();
  let l:WorkingTeamListing;try{l=readWorkingTeamListing(r.listing,accountId,r.listing.teamId);}catch{return invalid();}roles.set(l.teamId,l.role);return{project:p,listing:l};
 }
 async function selectedFile(p:WorkspaceBrowserProject,id:string,team:string){const r=await work(p.id,'select',{fileId:id});if(r.teamId!==team||!validWorkingTeamFile(r.file,team)||r.file.id!==id)return invalid();return r.file;}
 function remember(p:WorkspaceBrowserProject,f:WorkingTeamFile,m:WorkspaceSourceManifest,source:Uint8Array):WorkspaceBrowserOpen {
  current();const receipt:WorkspaceBrowserReceipt=Object.freeze({kind:'workspace-browser-receipt'});receipts.set(receipt,{project:p,file:f,manifest:m,source:source.slice(),busy:false});return{tool:m.tool,bytes:source.slice(),receipt,file:{...presented(f),canEdit:p.scope==='project'?p.canEdit:true,canDelete:p.scope==='project'?p.canEdit:p.scope==='mine'||roles.get(f.teamId)==='admin'||f.uploadedBy===accountId}};
 }
 async function read(p:WorkspaceBrowserProject,f:WorkingTeamFile,asset:string|null,mime:string,size:number,sha:string){
  const q=new URLSearchParams({version:f.versionId,revision:String(f.revision)});if(asset)q.set('asset',asset);
  const r=await request('/api/work/browser/projects/'+p.id+'/files/'+f.id+'?'+q,{},asset?WORKSPACE_ORIGINAL_LIMIT:WORKSPACE_MANIFEST_LIMIT) as {response:Response;bytes:Uint8Array},h=r.response.headers;
  if(h.get('content-type')!==mime||h.get('X-Team-Account')!==accountId||h.get('X-Team-Id')!==f.teamId||h.get('X-Workspace-Project')!==p.id||h.get('X-Team-File-Version')!==f.versionId||h.get('X-Team-File-Revision')!==String(f.revision)||h.get('X-Team-File-Size')!==String(size)||h.get('X-Team-Content-SHA256')!==sha||(asset&&h.get('X-Team-Asset-Id')!==asset)||r.bytes.length!==size||await workspaceSHA256(r.bytes)!==sha)return invalid();current();return r.bytes;
 }
 async function validate(tool:WorkspaceBrowserTool,bytes:Uint8Array){
  current();if(!['plans','shotmaker'].includes(tool)||bytes.length<1||bytes.length>4*1024*1024)throw new WorkspaceBrowserError('tooLarge',413);const immutable=bytes.slice(),info=workspaceSourceInfo(immutable);
  const r=await json('/api/work/browser/validate?tool='+tool,{method:'POST',headers:{'Content-Type':workspaceSourceMime(tool)},body:new Uint8Array(immutable)});
  if(!record(r.info)||JSON.stringify(r.info)!==JSON.stringify(info)||r.sha256!==await workspaceSHA256(immutable)||r.size!==immutable.length)return invalid();current();
 }
 async function status(p:WorkspaceBrowserProject,i:Intent,action='begin'){
  const r=await work(p.id,action,action==='begin'?i.p:{bundleId:i.bundleId});
  if(r.teamId!==i.p.teamId||!teamFileUUID(r.bundleId)||!teamFileUUID(r.fileId)||r.folderId!==i.p.folderId||r.tool!==i.p.tool||r.requestKey!==i.key||i.bundleId&&r.bundleId!==i.bundleId||i.p.fileId!==null&&r.fileId!==i.p.fileId)return invalid();i.bundleId=r.bundleId;return r;
 }
 async function uploadPart(p:WorkspaceBrowserProject,i:Intent,assetId:string|null,bytes:Uint8Array,mime:string){
  const params={bundleId:i.bundleId,assetId};let confirmed:Row;
  try{confirmed=await work(p.id,'commit',params);if(['assetReady','committed'].includes(String(confirmed.state)))return confirmed;return invalid();}
  catch(e){if(!(e instanceof WorkspaceBrowserError)||e.code!=='uploadNotConfirmed')throw e;}
  const ticket=await work(p.id,'ticket',params);if(['assetReady','committed'].includes(String(ticket.state)))return ticket;
  if(ticket.state!=='uploadRequired'||ticket.bundleId!==i.bundleId||ticket.teamId!==i.p.teamId||ticket.assetId!==assetId||ticket.mime!==mime||ticket.size!==bytes.length||ticket.sha256!==await workspaceSHA256(bytes)||!record(ticket.upload))return invalid();
  const u=ticket.upload;let url:URL,expected:URL;try{url=new URL(String(u.signedUrl));expected=new URL(storageOrigin);}catch{return invalid();}
  if(url.protocol!=='https:'||url.origin!==expected.origin||url.username||url.password||url.hash||u.bucket!=='workspace-team-files'||u.upsert!==false||u.providerTokenSeconds!==7200||typeof u.token!=='string'||!u.token||typeof u.path!=='string'||!teamFileUUID(ticket.uploadId)||u.path!==String(i.p.teamId)+'/'+ticket.uploadId+'/original'||url.pathname!=='/storage/v1/object/upload/sign/'+u.bucket+'/'+u.path||url.searchParams.get('token')!==u.token||[...url.searchParams.keys()].some(k=>k!=='token'))return invalid();
  current();try{const r=await fetcher(url,{method:'PUT',body:new Uint8Array(bytes),credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(180000)]),headers:{'Content-Type':mime,'cache-control':'max-age=0','x-upsert':'false'}});current();if(r.redirected||r.url!==url.href||!r.ok)throw new WorkspaceBrowserError('uploadNotConfirmed',409);const v=JSON.parse(new TextDecoder().decode(await bounded(r,32768)));if(v.Key!==u.bucket+'/'+u.path)return invalid();}
  catch(e){current();if(e instanceof WorkspaceBrowserError&&e.code==='invalid')throw e;
   // A lost provider reply may already have stored the exact immutable bytes.
   return work(p.id,'commit',params);
  }
  return work(p.id,'commit',params);
 }
 async function write(p:WorkspaceBrowserProject,folder:WorkspaceBrowserFolder,source:Uint8Array,old?:Bound,resume=false){
  const immutable=source.slice(),info=workspaceSourceInfo(immutable);if(info.tool!==folder.tool||old&&info.sourceId!==old.manifest.sourceID)return invalid();
  const made=await workspaceMakeManifest(immutable),digest=await workspaceSHA256(made.bytes),cache=p.id+':'+folder.id+':'+(old?.file.id??'new')+':'+(old?.file.revision??0)+':'+digest;
  if(writes.has(cache))throw new WorkspaceBrowserError('busy',429);writes.add(cache);
  try {
  let intent=intents.get(cache),r:Row|undefined;
  if(!intent){
   const currentList=await listing(p,{folderId:folder.id}),actual=currentList.listing.folders.find(f=>f.id===folder.id&&f.live);if(!actual||actual.tool!==info.tool||actual.revision!==folder.revision)throw new WorkspaceBrowserError('changed',409);
   // The existing server journal survives reload. The same exact source and
   // destination derive one request key; no credentials/private bytes persisted.
   const key='browser-'+await workspaceSHA256(new TextEncoder().encode(JSON.stringify([1,accountId,p.id,folder.id,old?.file.id??null,old?.file.revision??0,digest])));
   intent={key,p:{},manifestBytes:made.bytes,manifest:made.manifest,source:immutable};intent.p={teamId:currentList.listing.teamId,teamRevision:currentList.listing.teamRevision,folderId:folder.id,folderRevision:folder.revision,fileId:old?.file.id??null,fileRevision:old?.file.revision??0,versionId:old?.file.versionId??null,key,name:old?.file.name??'Document-'+key+'.cgwork',tool:info.tool,size:made.bytes.length,sha256:digest,assets:made.manifest.assets};
   intents.set(cache,intent);
  }
  try{r=await work(p.id,'resolve',{requestKey:intent.key,sha256:digest});}
  catch(e){if(!(e instanceof WorkspaceBrowserError)||e.status!==404)throw e;}
  if(r){
   if(r.teamId!==intent.p.teamId||!teamFileUUID(r.bundleId)||!teamFileUUID(r.fileId)||r.folderId!==folder.id||r.tool!==info.tool||r.requestKey!==intent.key||typeof r.sameSession!=='boolean'||old&&r.fileId!==old.file.id)return invalid();intent.bundleId=r.bundleId;
   if(r.state==='pending'){
    const until=typeof r.commitUntil==='string'?Date.parse(r.commitUntil):NaN;if(!Number.isFinite(until))return invalid();
    if(!resume&&(!r.sameSession||until<=Date.now()))throw new WorkspaceBrowserError('resumeRequired',409);
    if(resume)r=await work(p.id,'resume',{bundleId:r.bundleId,requestKey:intent.key,sha256:digest});
   }else if(r.state==='committed'&&!old){
    // Reimporting the same original opens its existing current version, explicitly
    // reported to the UI. It never pretends that another file was created.
    if(!record(r.proof)||r.proof.sha256!==digest||r.proof.size!==made.bytes.length||!validWorkingTeamFile(r.file,String(intent.p.teamId))||r.file.folderId!==folder.id||r.file.tool!==info.tool)return invalid();
    const existing=await client.open(p,presented(r.file));intent.source.fill(0);intent.manifestBytes.fill(0);intents.delete(cache);return{...existing,reused:true};
   }
  }else{
   if(old){const f=await selectedFile(p,old.file.id,old.file.teamId);if(f.revision!==old.file.revision||f.versionId!==old.file.versionId)throw new WorkspaceBrowserError('changed',409);}
   r=await status(p,intent);
  }
  if(r.state!=='committed'){
   if(r.state!=='pending'||r.sha256!==digest||r.size!==intent.manifestBytes.length)return invalid();
   await uploadPart(p,intent,intent.manifest.assets[0].id.toLowerCase(),intent.source,workspaceSourceMime(info.tool));
   r=await uploadPart(p,intent,null,intent.manifestBytes,WORKSPACE_WORKING_MIME);
  }
  current();if(r.state!=='committed'||!record(r.proof)||r.proof.sha256!==digest||r.proof.size!==intent.manifestBytes.length||r.proof.revision!==(old?.file.revision??0)+1||!validWorkingTeamFile(r.file,String(intent.p.teamId))||r.file.versionId!==r.proof.versionId||r.file.revision!==r.proof.revision||r.file.folderId!==folder.id||r.file.tool!==info.tool)throw new WorkspaceBrowserError('changed',409);
  const fresh=await selectedFile(p,r.file.id,r.file.teamId);if(fresh.versionId!==r.file.versionId||fresh.revision!==r.file.revision)throw new WorkspaceBrowserError('changed',409);
  const result=remember(p,fresh,intent.manifest,intent.source);intent.source.fill(0);intent.manifestBytes.fill(0);intents.delete(cache);return result;
  }finally{writes.delete(cache);}
 }
 const client:WorkspaceBrowserClient={
  async access(){const r=await json('/api/work/browser-access');if(r.enabled!==true)return invalid();},
  async listProjects(scope,teamId){const q=new URLSearchParams({scope});if(teamId)q.set('team',teamId);const r=await json('/api/work/browser/projects?'+q);if(!Array.isArray(r.projects)||r.projects.length>12000)return invalid();const list=r.projects.map(project);if(new Set(list.map(p=>p.id)).size!==list.length||list.some(p=>p.scope!==scope||teamId&&p.teamId!==teamId))return invalid();return list;},
  async createProject(input){const k=retainedKey('project',input),r=await post('/api/work/browser/projects','create_project',{...input,teamId:input.teamId??null,key:k.key}),p=project(r.project);keys.delete(k.cache);if(p.scope!==input.scope||p.title!==input.title||input.teamId&&p.teamId!==input.teamId)return invalid();return p;},
  async renameProject(p,title){const args={projectId:p.id,revision:p.revision,title},k=retainedKey('rename',args),r=await post('/api/work/browser/projects','rename_project',{...args,key:k.key}),fresh=project(r.project);keys.delete(k.cache);if(fresh.id!==p.id||fresh.title!==title)return invalid();return fresh;},
  async listFiles(p,o){const r=await listing(p,o);return{project:r.project,folders:r.listing.folders.filter(f=>f.live).map(folderView),files:r.listing.files.map(f=>({...presented(f),canEdit:r.project.scope==='project'?r.project.canEdit:true,canDelete:r.project.scope==='project'?r.project.canEdit:r.listing.role==='admin'||f.uploadedBy===accountId})),nextCursor:r.listing.nextCursor};},
  async createFolder(p,input){const before=await listing(p);if(input.tool){const existing=before.listing.folders.find(f=>f.tool===input.tool&&f.parentId===null&&f.live);if(!existing||input.parentId!==null)return invalid();return folderView(existing);}
   const args={teamRevision:before.listing.teamRevision,parentId:input.parentId,name:input.name},k=retainedKey('folder:'+p.id,args),r=await work(p.id,'create_folder',{...args,key:k.key});if(!record(r.result)||!teamFileUUID(r.result.folderId))return invalid();const folderId=r.result.folderId;const fresh=await listing(p),f=fresh.listing.folders.find(f=>f.id===folderId);if(!f)return invalid();keys.delete(k.cache);return folderView(f);},
  async open(p,f){project(p);if(!teamFileUUID(f.id))return invalid();const r=await work(p.id,'select',{fileId:f.id});if(!teamFileUUID(r.teamId)||!validWorkingTeamFile(r.file,r.teamId)||r.file.id!==f.id||r.file.revision!==f.revision||r.file.versionId!==f.versionId)throw new WorkspaceBrowserError('changed',409);const file=r.file;
   const m=workspaceReadManifest(await read(p,file,null,file.mime,file.size,file.sha256)),a=m.assets[0];if(file.tool!==m.tool||file.title!==m.title)return invalid();const bytes=await read(p,file,a.id.toLowerCase(),a.mime,a.size,a.sha256);await workspaceCheckSource(m,bytes);const fresh=await selectedFile(p,file.id,file.teamId);if(fresh.revision!==file.revision||fresh.versionId!==file.versionId)throw new WorkspaceBrowserError('changed',409);return remember(p,file,m,bytes);},
  async assertReceiptCurrent(receipt){current();const b=receipts.get(receipt);if(!b)throw new WorkspaceBrowserError('accountChanged',401);const f=await selectedFile(b.project,b.file.id,b.file.teamId);if(f.versionId!==b.file.versionId||f.revision!==b.file.revision)throw new WorkspaceBrowserError('changed',409);},
  validate,
  async create(p,f,bytes,o){return write(p,f,bytes,undefined,o?.resume===true);},
  async save(receipt,bytes,o){current();const b=receipts.get(receipt);if(!b)throw new WorkspaceBrowserError('accountChanged',401);if(b.busy)throw new WorkspaceBrowserError('busy',429);b.busy=true;try{const l=await listing(b.project),f=l.listing.folders.find(f=>f.id===b.file.folderId&&f.live);if(!f)throw new WorkspaceBrowserError('changed',409);const result=await write(b.project,folderView(f),bytes,b,o?.resume===true);b.source.fill(0);receipts.delete(receipt);return result;}finally{b.busy=false;}},
  async previewDelete(p,file){
   current();if(!file&&p.scope!=='mine'&&!(p.scope==='project'&&p.capabilities?.canDeleteProject))throw new WorkspaceBrowserError('notAllowed',403);
   const l=await listing(p),team=l.listing.teamId,selected=file?await selectedFile(p,file.id,team):undefined;
   if(selected&&(selected.revision!==file!.revision||selected.versionId!==file!.versionId))throw new WorkspaceBrowserError('changed',409);
   if(l.listing.role!=='admin'&&selected?.uploadedBy!==accountId)throw new WorkspaceBrowserError('notAllowed',403);
   const kind=selected?'file':'team',id=selected?.id??team;
   const r=await request('/api/work/team-files/purges',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId,teamId:team,action:'preview',kind,id})},undefined,200);
   if(!validTeamFilePurgePreview(r,accountId,team)||r.preview.kind!==kind||r.preview.id!==id)return invalid();
   const v=r.preview,confirmation=Object.freeze({accountId,teamId:team,action:kind==='team'?'purge_team' as const:'purge_file' as const,id,teamRevision:v.teamRevision,filesRevision:v.filesRevision,revision:v.revision,digest:v.digest,key:crypto.randomUUID(),confirmed:true as const});
   const preview:WorkspaceBrowserDeletePreview=Object.freeze({kind:selected?'file':'project',name:selected?.title??l.project.title,files:v.files,folders:v.folders,versions:v.versions,bytes:v.bytes,confirmation});
   deletions.set(preview,{project:l.project,file:selected,team,busy:false});return preview;
  },
  async confirmDelete(preview){
   current();const b=deletions.get(preview);if(!b)throw new WorkspaceBrowserError('changed',409);if(b.busy)throw new WorkspaceBrowserError('busy',429);b.busy=true;
   try{
    const l=await listing(b.project);if(l.listing.teamId!==b.team)return invalid();
    if(b.file){const fresh=await selectedFile(b.project,b.file.id,b.team);if(fresh.versionId!==b.file.versionId||fresh.revision!==b.file.revision)throw new WorkspaceBrowserError('changed',409);}
    const r=await request('/api/work/team-files/purges',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(preview.confirmation)},undefined,202);
    if(!validTeamFilePurgeEnvelope(r,accountId,b.team))return invalid();deletions.delete(preview);return r.purge;
   }finally{b.busy=false;}
  },
  async deleteStatus(recovery){
   current();if(!validTeamFilePurgeConfirmation(recovery.confirmation,accountId)||recovery.purgeId!==null&&!teamFileUUID(recovery.purgeId))return invalid();
   const p=recovery.confirmation,q=new URLSearchParams({team:p.teamId,...(recovery.purgeId?{id:recovery.purgeId}:{key:p.key})});
   const r=await request('/api/work/team-files/purges?'+q,{},undefined,200);
   if(!validTeamFilePurgeEnvelope(r,accountId,p.teamId)||recovery.purgeId&&r.purge.id!==recovery.purgeId)return invalid();return r.purge;
  },
  dispose(){signal.removeEventListener('abort',forget);forget();},
 };return client;
}

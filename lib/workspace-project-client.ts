import {WorkspaceBrowserError,readWorkspaceBrowserProject} from './workspace-browser-client';
import {teamFileUUID} from './work-team-files';
import type {WorkspaceProjectClient,WorkspaceProjectSource,WorkspaceProjectReference,WorkspaceProjectMember,WorkspaceProjectInvitation} from './workspace-project-types';
export type * from './workspace-project-types';
type Row=Record<string,unknown>;
const record=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Row,names:string[])=>Object.keys(v).length===names.length&&names.every(k=>Object.hasOwn(v,k));
const positive=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
const account=(v:unknown):v is string=>typeof v==='string'&&/^user_[A-Za-z0-9]{1,128}$/.test(v);
const invalid=():never=>{throw new WorkspaceBrowserError('invalid',400);};
const href=(v:unknown):v is string=>typeof v==='string'&&v.startsWith('/')&&!v.startsWith('//')&&!/[\\\u0000-\u001f\u007f]/.test(v);
function source(v:unknown):WorkspaceProjectSource{
 if(!record(v)||!keys(v,['kind','sourceId','title','href','image','editHref','previewHref','publication','canInvite'])||typeof v.kind!=='string'||!['crew','location','marketplace'].includes(v.kind)||(v.kind==='crew'?!account(v.sourceId):!teamFileUUID(v.sourceId))||typeof v.title!=='string'||v.title.length>500||!href(v.href)||(v.image!==null&&typeof v.image!=='string')||(v.editHref!==null&&!href(v.editHref))||(v.previewHref!==null&&!href(v.previewHref))||![null,'public','private','pending'].includes(v.publication as string|null)||typeof v.canInvite!=='boolean')return invalid();
 if(v.kind!=='crew'&&v.canInvite||v.kind==='crew'&&(v.publication!==null||v.editHref!==null||v.previewHref!==null))return invalid();
 return v as WorkspaceProjectSource;
}
function reference(v:unknown):WorkspaceProjectReference{
 if(!record(v)||!keys(v,['id','kind','revision','role','note','source','state'])||!teamFileUUID(v.id)||!positive(v.revision)||typeof v.kind!=='string'||!['crew','location','marketplace'].includes(v.kind)||typeof v.role!=='string'||v.role.length>120||typeof v.note!=='string'||v.note.length>4000||typeof v.state!=='string'||!['available','unavailable'].includes(v.state)||(v.state==='available')!==(v.source!==null))return invalid();
 const resolved=v.source===null?null:source(v.source);if(resolved&&resolved.kind!==v.kind)return invalid();return{...v,source:resolved} as WorkspaceProjectReference;
}
function member(v:unknown):WorkspaceProjectMember{
 if(!record(v)||!keys(v,['userId','role','status','profile'])||!account(v.userId)||typeof v.role!=='string'||!['manager','editor','viewer'].includes(v.role)||typeof v.status!=='string'||!['active','invited'].includes(v.status)||v.profile!==null&&(!record(v.profile)||!keys(v.profile,['name','href','image'])||typeof v.profile.name!=='string'||!href(v.profile.href)||v.profile.image!==null&&typeof v.profile.image!=='string'))return invalid();return v as WorkspaceProjectMember;
}
export function createWorkspaceProjectClient(options:{accountId:string;assertCurrent:()=>void;signal:AbortSignal;origin?:string;fetch?:typeof fetch}):WorkspaceProjectClient{
 const {accountId,signal}=options,origin=new URL(options.origin??window.location.origin).origin,fetcher=options.fetch??fetch;
 const intents=new Map<string,string>(),busy=new Set<string>();let disposed=false;
 function current(){if(disposed||signal.aborted)throw new WorkspaceBrowserError('accountChanged',401);options.assertCurrent();}
 function dispose(){disposed=true;intents.clear();busy.clear();}
 signal.addEventListener('abort',dispose,{once:true});
 async function request(path:string,init:RequestInit={}):Promise<Row>{
  current();const url=new URL(path,origin);if(url.origin!==origin)return invalid();let response:Response;
  try{response=await fetcher(url,{...init,credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(45000)]),headers:{'X-Team-Account':accountId,...init.headers}});}catch{current();throw new WorkspaceBrowserError();}
  current();if(response.redirected||response.url!==url.href)throw new WorkspaceBrowserError();
  if(Number(response.headers.get('content-length'))>524288)throw new WorkspaceBrowserError('tooLarge',413);
  const reader=response.body?.getReader();if(!reader)throw new WorkspaceBrowserError();const chunks:Uint8Array[]=[];let size=0;
  for(;;){const part=await reader.read();current();if(part.done)break;size+=part.value.length;if(size>524288){await reader.cancel();throw new WorkspaceBrowserError('tooLarge',413);}chunks.push(part.value);}
  const bytes=new Uint8Array(size);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}let value:unknown;
  try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new WorkspaceBrowserError();}
  current();if(!response.ok)throw new WorkspaceBrowserError(record(value)&&typeof value.code==='string'?value.code:'unavailable',response.status);
  if(!record(value)||value.version!==1||value.accountId!==accountId)return invalid();return value;
 }
 const base=(id:string)=>{if(!teamFileUUID(id))return invalid();return'/api/work/browser/projects/'+id;};
 async function mutate(path:string,action:string,p:Row,lock:string){
  current();if(busy.has(lock))throw new WorkspaceBrowserError('busy',429);busy.add(lock);
  const intent=JSON.stringify({path,action,p}),key=intents.get(intent)??crypto.randomUUID();intents.set(intent,key);
  try{const r=await request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,accountId,action,p:{...p,key}})});intents.delete(intent);return r;}finally{busy.delete(lock);}
 }
 return{
  async invitations(){const r=await request('/api/work/browser/collaboration');if(!Array.isArray(r.invitations)||r.invitations.length>100)return invalid();return r.invitations.map(v=>{if(!record(v)||!keys(v,['projectId','title','revision','role'])||!teamFileUUID(v.projectId)||typeof v.title!=='string'||v.title.length>80||!positive(v.revision)||typeof v.role!=='string'||!['manager','editor','viewer'].includes(v.role))return invalid();return v as WorkspaceProjectInvitation;});},
  async members(p){const r=await request('/api/work/browser/collaboration?projectId='+encodeURIComponent(p.id)),project=readWorkspaceBrowserProject(r.project);if(project.id!==p.id||project.scope!=='project'||!Array.isArray(r.members)||r.members.length>50)return invalid();const members=r.members.map(member);if(new Set(members.map(m=>m.userId)).size!==members.length)return invalid();return{project,members};},
  async changeMembership(p,input){const{action,...fields}=input;const r=await mutate('/api/work/browser/collaboration',action,{projectId:p.id,revision:p.revision,...fields},p.id);const project=r.project===null?null:readWorkspaceBrowserProject(r.project);if(project&&project.id!==p.id)return invalid();return{project};},
  async references(p,o={}){const q=new URLSearchParams();if(o.cursor)q.set('cursor',o.cursor);if(o.kind)q.set('kind',o.kind);const r=await request(base(p.id)+'/references'+(q.size?'?'+q:'')),project=readWorkspaceBrowserProject(r.project);if(project.id!==p.id||typeof r.canEdit!=='boolean'||!Array.isArray(r.references)||r.references.length>50||r.nextCursor!==null&&!teamFileUUID(r.nextCursor))return invalid();const references=r.references.map(reference);if(new Set(references.map(x=>x.id)).size!==references.length)return invalid();return{project,canEdit:r.canEdit,references,nextCursor:r.nextCursor as string|null};},
  async searchSources(p,input){const q=new URLSearchParams({kind:input.kind,search:input.search});if(input.cursor)q.set('cursor',input.cursor);if(input.own)q.set('own','true');const r=await request(base(p.id)+'/sources?'+q);if(!Array.isArray(r.sources)||r.sources.length>50||(r.nextCursor!==null&&(input.kind==='crew'?!account(r.nextCursor):!teamFileUUID(r.nextCursor))))return invalid();const sources=r.sources.map(source);if(sources.some(s=>s.kind!==input.kind)||new Set(sources.map(s=>s.sourceId)).size!==sources.length)return invalid();return{sources,nextCursor:r.nextCursor as string|null};},
  async addReference(p,s,input={}){const r=await mutate(base(p.id)+'/references','add',{kind:s.kind,sourceId:s.sourceId,role:input.role??'',note:input.note??''},p.id);return reference(r.reference);},
  async updateReference(p,ref,input){const r=await mutate(base(p.id)+'/references','update',{id:ref.id,revision:ref.revision,role:input.role,note:input.note},p.id);const v=reference(r.reference);if(v.id!==ref.id)return invalid();return v;},
  async removeReference(p,ref){const r=await mutate(base(p.id)+'/references','remove',{id:ref.id,revision:ref.revision},p.id);if(r.removed!==true)return invalid();},
  dispose,
 };
}

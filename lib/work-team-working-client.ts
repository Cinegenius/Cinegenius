import {teamFileUUID,teamFileHash,teamFileName,type TeamFile} from './work-team-files';
import {TeamFilesClientError} from './work-team-files-client';
export const WORKING_CLIENT_TOOLS=['plans','shotmaker','continuity','dispos','screenplays','schedules','productionTemplates','analysis'] as const;
export type WorkingClientTool=typeof WORKING_CLIENT_TOOLS[number];
export type WorkingTeamFile=TeamFile&{tool:WorkingClientTool;title:string;createdBy:string;lastEditedBy:string|null;createdByName:string|null;lastEditedByName:string|null};
export type WorkingTeamFolder={id:string;revision:number;name:string;parentId:string|null;tool:WorkingClientTool|null;usesToolLabel:boolean;live:boolean};
export type WorkingTeamListing={version:1;accountId:string;teamId:string;teamRevision:number;filesRevision:number;role:'admin'|'member';folders:WorkingTeamFolder[];files:WorkingTeamFile[];nextCursor:string|null};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,k:string[])=>Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const integer=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
const actor=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const label=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v);
const tool=(v:unknown):v is WorkingClientTool=>(WORKING_CLIENT_TOOLS as readonly unknown[]).includes(v);
export function validWorkingTeamFile(v:unknown,team:string):v is WorkingTeamFile {
 return record(v)&&keys(v,['id','teamId','folderId','name','revision','versionId','mime','size','sha256','uploadedBy','updatedAt','trashedAt','tool','createdBy','lastEditedBy','createdByName','lastEditedByName','title'])&&teamFileUUID(v.id)&&v.teamId===team&&teamFileUUID(v.folderId)&&teamFileName(v.name)&&String(v.name).endsWith('.cgwork')&&integer(v.revision)&&teamFileUUID(v.versionId)&&v.mime==='application/vnd.cinegenius.team-working+json'&&integer(v.size)&&Number(v.size)<=16777216&&teamFileHash(v.sha256)&&actor(v.createdBy)&&v.uploadedBy===v.createdBy&&(v.lastEditedBy===null||actor(v.lastEditedBy))&&(v.createdByName===null||label(v.createdByName,320))&&(v.lastEditedByName===null||label(v.lastEditedByName,320))&&label(v.title,200)&&typeof v.updatedAt==='string'&&Number.isFinite(Date.parse(v.updatedAt))&&v.trashedAt===null&&tool(v.tool);
}
export function readWorkingTeamListing(v:unknown,account:string,team:string):WorkingTeamListing {
 if(!record(v)||!keys(v,['version','accountId','teamId','teamRevision','filesRevision','role','folders','files','nextCursor'])||v.version!==1||v.accountId!==account||v.teamId!==team||!integer(v.teamRevision)||!integer(v.filesRevision)||!['admin','member'].includes(String(v.role))||!Array.isArray(v.folders)||v.folders.length>200||!Array.isArray(v.files)||v.files.length>50||(v.nextCursor!==null&&!teamFileUUID(v.nextCursor)))throw new TeamFilesClientError('changed');
 const folders=v.folders;
 for(const f of folders)if(!record(f)||!keys(f,['id','revision','name','parentId','tool','usesToolLabel','live'])||!teamFileUUID(f.id)||!integer(f.revision)||!label(f.name,160)||(f.parentId!==null&&!teamFileUUID(f.parentId))||(f.tool!==null&&!tool(f.tool))||typeof f.usesToolLabel!=='boolean'||typeof f.live!=='boolean'||(f.usesToolLabel&&f.tool===null)||(f.tool!==null&&f.parentId!==null))throw new TeamFilesClientError('changed');
 if(new Set(folders.map(f=>f.id)).size!==folders.length||new Set(folders.filter(f=>f.tool!==null).map(f=>f.tool)).size!==folders.filter(f=>f.tool!==null).length)throw new TeamFilesClientError('changed');
 for(const f of folders){let next:string|null=f.id;const seen=new Set<string>();while(next){if(seen.has(next)||seen.size>=12)throw new TeamFilesClientError('changed');seen.add(next);const row=folders.find(f=>f.id===next);if(!row)throw new TeamFilesClientError('changed');next=row.parentId;}}
 if(!v.files.every(f=>validWorkingTeamFile(f,team)&&folders.some(row=>row.id===f.folderId&&row.live))||new Set(v.files.map(f=>f.id)).size!==v.files.length||v.nextCursor!==null&&v.nextCursor!==v.files.at(-1)?.id)throw new TeamFilesClientError('changed');
 return v as WorkingTeamListing;
}
export async function fetchWorkingTeamListing(account:string,team:string,folder:string|null,cursor:string|null,signal:AbortSignal,assertCurrent:()=>void,search:string=''):Promise<WorkingTeamListing> {
 assertCurrent();if(!actor(account)||!teamFileUUID(team)||folder!==null&&!teamFileUUID(folder)||cursor!==null&&!teamFileUUID(cursor))throw new TeamFilesClientError('changed');
 const q=new URLSearchParams({team});if(folder)q.set('folder',folder);if(cursor)q.set('cursor',cursor);if(search){if(search.length>160)throw new TeamFilesClientError('changed');q.set('search',search);}
 const url=new URL('/api/work/team-files/working?'+q,window.location.origin),response=await fetch(url,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal,headers:{'X-Team-Account':account}});
 assertCurrent();if(signal.aborted||response.url!==url.href||!response.ok||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))throw new TeamFilesClientError('unavailable',response.status);
 const raw=await response.text();assertCurrent();if(signal.aborted||raw.length>1024*1024)throw new TeamFilesClientError('changed');return readWorkingTeamListing(JSON.parse(raw),account,team);
}

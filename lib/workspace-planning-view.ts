import type {WorkspaceBrowserProject} from './workspace-browser-types';
import type {WorkspacePlanningClient,WorkspacePlanningKind,WorkspacePlanningRecords} from './workspace-planning-types';
import type {WorkspaceProjectClient,WorkspaceProjectSourceKind} from './workspace-project-types';

/** A filter must cover the complete project, never just its first API page. */
export async function collectWorkspacePages<T>(read:(cursor?:string)=>Promise<{items:T[];canEdit:boolean;nextCursor:string|null}>,assertCurrent:()=>void,limit=5000){
  const items:T[]=[],visited=new Set<string>();let cursor:string|undefined,canEdit=true,pages=0;
  do{if(++pages>100)throw new Error('Project page limit');const page=await read(cursor);assertCurrent();items.push(...page.items);canEdit=canEdit&&page.canEdit;
    if(items.length>limit)throw new Error('Project list limit');cursor=page.nextCursor??undefined;
    if(cursor){if(visited.has(cursor))throw new Error('Repeated project page');visited.add(cursor);}
  }while(cursor);
  const ids=items.map(item=>(item as {id:string}).id);if(new Set(ids).size!==ids.length)throw new Error('Duplicate project item');
  return{items,canEdit};
}
export function loadPlanning<K extends WorkspacePlanningKind>(client:WorkspacePlanningClient,project:{id:string},kind:K,assertCurrent:()=>void){
  return collectWorkspacePages<WorkspacePlanningRecords[K]>(cursor=>client.list(project,kind,{cursor}),assertCurrent);
}
export function loadReferences(client:WorkspaceProjectClient,project:WorkspaceBrowserProject,assertCurrent:()=>void,kind?:WorkspaceProjectSourceKind){
  return collectWorkspacePages(async cursor=>{const page=await client.references(project,{cursor,kind});return{items:page.references,canEdit:page.canEdit,nextCursor:page.nextCursor};},assertCurrent,500);
}
export const planningSearch=(value:string)=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase();
export function shiftPlanningDate(date:string,days:number){const d=new Date(date+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)throw new Error('Invalid date');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function planningWallTime(at:string,timeZone:string){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(at));
  const get=(key:string)=>parts.find(p=>p.type===key)?.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}
/** Explicit zone conversion; reject nonexistent or ambiguous DST wall times. */
export function planningInstant(local:string,timeZone:string){
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local))throw new Error('Invalid time');
  const guess=Date.parse(local+'Z');if(!Number.isFinite(guess))throw new Error('Invalid time');
  const offsets=new Set<number>();for(const hours of [-36,-12,0,12,36]){const at=guess+hours*3600000;offsets.add(Date.parse(planningWallTime(new Date(at).toISOString(),timeZone)+'Z')-at);}
  const candidates=[...offsets].map(offset=>new Date(guess-offset).toISOString()).filter(at=>planningWallTime(at,timeZone)===local);
  if(candidates.length!==1)throw new Error('Invalid or ambiguous local time');return candidates[0];
}
export function planningError(cause:unknown){const status=(cause as {status?:number})?.status;return status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':status===400?'invalidInput':'loadFailed';}

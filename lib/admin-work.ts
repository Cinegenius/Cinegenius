import {COUNTRY_CODES} from './places/countries';
import {COUNTRY_ADMIN_KINDS, COUNTRY_ADMIN_RIGHTS} from './country-admin';

export const WORK_FILTERS = ['open','mine','unassigned','waiting','due','done'] as const;
export const WORK_ACTIONS = ['take','handoff','schedule','waiting','resume'] as const;
export type WorkFilter = typeof WORK_FILTERS[number];
export type WorkAction = typeof WORK_ACTIONS[number];
export type WorkRow = {kind:string;id:string;area:string;country:string|null;title:string;source_status:string;revision:string;work_revision:number;assigned_to:string|null;assignedName?:string|null;state:string;follow_up_at:string|null;created_at:string|null;scope_id:string|null;can_edit:boolean};
export type HistoryRow = {id:string;actor:string;actorName?:string|null;action:string;kind:string;source_id:string|null;created_at:string;reason:string;outcome:string|null;country:string|null;area:string|null;title:string;scope_id:string|null};
export type WorkData = {admin:boolean;rows:WorkRow[];total:number;page:number;pageSize:number;counts:Record<WorkFilter,number>;namesUnavailable?:boolean};
export type HistoryData = {admin:boolean;rows:HistoryRow[];total:number;page:number;pageSize:number;namesUnavailable?:boolean};
export type WorkPerson = {id:string;name:string|null};
export type WorkCommand = {action:'list'|'history'|'candidates'|'update'|'case';accountId:string;country:string|null;area:string|null;filter:WorkFilter;search:string;page:number;actor:string|null;kind?:string;id?:string;revision?:string;workRevision?:number;operation?:WorkAction;target?:string|null;followUp?:string|null};
export function parseWorkCommand(input:unknown):WorkCommand|null {
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const b=input as Record<string,unknown>;
 const text=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f]/.test(v);
 if(!['list','history','candidates','update','case'].includes(String(b.action))||!text(b.accountId,160)||!b.accountId)return null;
 if(b.country!=null&&b.country!=='unassigned'&&!(COUNTRY_CODES as readonly unknown[]).includes(b.country))return null;
 if(b.area!=null&&!(COUNTRY_ADMIN_RIGHTS as readonly unknown[]).includes(b.area))return null;
 if(b.filter!=null&&!(WORK_FILTERS as readonly unknown[]).includes(b.filter)||b.search!=null&&!text(b.search,100)||b.actor!=null&&!text(b.actor,160))return null;
 if(b.page!=null&&(!Number.isInteger(b.page)||Number(b.page)<0||Number(b.page)>1000))return null;
 if(['candidates','update','case'].includes(String(b.action))){
  if(![...COUNTRY_ADMIN_KINDS,'app','case'].includes(b.kind as never)||!text(b.id,160)||!b.id)return null;
 }
 if(b.action==='update'){
  if(!text(b.revision,160)||!b.revision||!Number.isInteger(b.workRevision)||Number(b.workRevision)<0||!(WORK_ACTIONS as readonly unknown[]).includes(b.operation))return null;
  if(b.operation==='handoff'&&b.target!==null&&(!text(b.target,160)||!b.target))return null;
  if(b.operation==='schedule'&&b.followUp!==null&&(!text(b.followUp,40)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(String(b.followUp))||!Number.isFinite(Date.parse(String(b.followUp)))))return null;
 }
 return {...b,country:b.country??null,area:b.area??null,filter:b.filter??'open',search:b.search??'',page:b.page??0,actor:b.actor??null} as WorkCommand;
}

/** Routes only; the destination rechecks current source access. No supplied external links. */
export function workDestination(row:{kind:string;id?:string;source_id?:string|null;scope_id?:string|null;country?:string|null;area?:string|null},admin:boolean):string|null {
 const id=row.id??row.source_id;if(!id)return null;
 if(row.kind==='case'&&row.scope_id)return `/services/tasks/case/${encodeURIComponent(id)}`;
 if(row.kind==='listing'&&row.scope_id)return `/services/offers?scope=${encodeURIComponent(row.scope_id)}`;
 if(row.kind==='app')return '/services/apps';
 if((COUNTRY_ADMIN_KINDS as readonly string[]).includes(row.kind)&&row.kind!=='account')return `/services/tasks/${encodeURIComponent(row.kind)}/${encodeURIComponent(id)}`;
 return admin?'/admin?tab=audit':null;
}

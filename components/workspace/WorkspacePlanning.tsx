"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {Plus} from 'lucide-react';
import WorkspacePlanningDialog from './WorkspacePlanningDialog';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import type {WorkspaceBrowserLibraryClient,WorkspaceLibraryFile} from '@/lib/workspace-browser-library-types';
import type {WorkspaceBrowserClient} from '@/lib/workspace-browser-types';
import type {WorkspacePlanningFile} from './WorkspacePlanningForms';
import type {WorkspaceBrowserProject} from '@/lib/workspace-browser-types';
import type {WorkspaceProjectClient,WorkspaceProjectMember,WorkspaceProjectReference} from '@/lib/workspace-project-types';
import type {WorkspacePlanningClient,WorkspacePlanningTask,WorkspacePlanningEvent} from '@/lib/workspace-planning-types';
import {collectWorkspacePages,loadPlanning,loadReferences,planningSearch,planningWallTime,shiftPlanningDate,planningError} from '@/lib/workspace-planning-view';
import {WorkspaceTaskForm,WorkspaceEventForm} from './WorkspacePlanningForms';
import styles from './Workspace.module.css';
import ui from './WorkspacePlanning.module.css';

type Selection={kind:'task';item:WorkspacePlanningTask|null}|{kind:'event';item:WorkspacePlanningEvent|null};
type Props={project:WorkspaceBrowserProject;client:WorkspacePlanningClient;sources:WorkspaceProjectClient;accountId:string;native:WorkspaceBrowserClient;library:WorkspaceBrowserLibraryClient;onDownload:(file:WorkspaceLibraryFile)=>Promise<void>;section:'tasks'|'calendar';assertCurrent:()=>void;registerResumeCheck:(check:()=>Promise<void>)=>()=>void};
export default function WorkspacePlanning({project,client,sources,accountId,native,library,onDownload,section,assertCurrent,registerResumeCheck}:Props){
 const p=useTranslations('WorkspacePlanning'),b=useTranslations('BrowserWorkspace'),locale=useLocale(),{leave}=useFormNavigation();
 const [tasks,setTasks]=useState<WorkspacePlanningTask[]>([]),[events,setEvents]=useState<WorkspacePlanningEvent[]>([]),[references,setReferences]=useState<WorkspaceProjectReference[]>([]),[members,setMembers]=useState<WorkspaceProjectMember[]>([]);
 const [files,setFiles]=useState<WorkspacePlanningFile[]>([]);
 const [busy,setBusy]=useState(true),[canEdit,setCanEdit]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState<Selection|null>(null),[deleting,setDeleting]=useState<Selection|null>(null);
 const [query,setQuery]=useState(''),[status,setStatus]=useState('all'),[assigned,setAssigned]=useState('all'),[view,setView]=useState<'list'|'kanban'>('list');
 const [month,setMonth]=useState(()=>planningWallTime(new Date().toISOString(),Intl.DateTimeFormat().resolvedOptions().timeZone).slice(0,7)),[day,setDay]=useState<string|null>(null);
 const epoch=useRef(0),pending=useRef(false);
 const refresh=useCallback(async()=>{
   const request=++epoch.current;setBusy(true);setError('');
   try{const [taskPage,eventPage,refPage,people,filePages]=await Promise.all([loadPlanning(client,project,'task',assertCurrent),loadPlanning(client,project,'event',assertCurrent),loadReferences(sources,project,assertCurrent),client.participants(project),Promise.all([collectWorkspacePages(async cursor=>{const page=await native.listFiles(project,{cursor});return{items:page.files.map(file=>({...file,kind:'native' as const})),canEdit:page.project.canEdit,nextCursor:page.nextCursor};},assertCurrent),collectWorkspacePages(async cursor=>{const page=await library.list(project,{cursor});return{items:page.files.map(file=>({...file,kind:'library' as const,...(file.kind!=='moodboard'?{download:file}:{})})),canEdit:page.project.canEdit,nextCursor:page.nextCursor};},assertCurrent)])]);assertCurrent();if(request!==epoch.current)return;
     setFiles([...filePages[0].items,...filePages[1].items]);setTasks(taskPage.items);setEvents(eventPage.items);setReferences(refPage.items);setMembers(people.participants.map(person=>({userId:person.userId,status:'active',role:'viewer',profile:person.displayName?{name:person.displayName,href:'',image:null}:null})));setCanEdit(taskPage.canEdit&&eventPage.canEdit);
   }catch(cause){if(request===epoch.current){if([401,403,404].includes((cause as {status?:number}).status??0)){setFiles([]);setTasks([]);setEvents([]);setReferences([]);setMembers([]);setCanEdit(false);setSelected(null);}setError(planningError(cause));}throw cause;}
   finally{if(request===epoch.current)setBusy(false);}
 },[client,sources,native,library,project,assertCurrent]);
 useEffect(()=>{const sequence=epoch;let active=true;queueMicrotask(()=>{if(active)void refresh().catch(()=>{});});return()=>{active=false;sequence.current++;};},[refresh]);
 useEffect(()=>registerResumeCheck(refresh),[registerResumeCheck,refresh]);
 const close=()=>setSelected(null);
 const people=new Map(members.map(member=>[member.userId,member.profile?.name??b('sourceUnavailable')]));
 const priorities={urgent:0,high:1,normal:2,low:3};
 const dueDate=(task:WorkspacePlanningTask)=>!task.due?'':task.due.kind==='date'?task.due.date:planningWallTime(task.due.at,task.due.timeZone).slice(0,10);
 const matchingTasks=tasks.filter(task=>(status==='all'||task.status===status)&&(assigned==='all'||assigned==='mine'&&task.assigneeUserId===accountId||assigned==='unassigned'&&!task.assigneeUserId)&&(!query||planningSearch(task.title+' '+task.note).includes(planningSearch(query)))).sort((a,c)=>priorities[a.priority]-priorities[c.priority]||(dueDate(a)||'9999').localeCompare(dueDate(c)||'9999')||a.title.localeCompare(c.title,locale));
 const taskCard=(task:WorkspacePlanningTask)=><article key={task.id} className={ui.row}><button type='button' className={ui.open} disabled={busy} onClick={()=>setSelected({kind:'task',item:task})}><span className={ui.title}><strong>{task.title}</strong><small>{[task.assigneeUserId?people.get(task.assigneeUserId)??b('sourceUnavailable'):p('unassigned'),dueDate(task)].filter(Boolean).join(' · ')}</small><span className={ui.badge}>{p(task.status)} · {p(task.priority)}</span></span></button></article>;
 const eventDates=(event:WorkspacePlanningEvent)=>event.time.kind==='allDay'?{start:event.time.startDate,end:shiftPlanningDate(event.time.endDate,-1)}:{start:planningWallTime(event.time.startsAt,event.time.timeZone).slice(0,10),end:planningWallTime(new Date(Date.parse(event.time.endsAt)-1).toISOString(),event.time.timeZone).slice(0,10)};
 const inMonth=events.filter(event=>{const dates=eventDates(event);return dates.start.slice(0,7)<=month&&dates.end.slice(0,7)>=month;});
 const scheduled=tasks.filter(task=>dueDate(task).startsWith(month)&&!['done','cancelled'].includes(task.status));
 const days=month?new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate():0;
 const selectedTask=selected?.kind==='task'?(tasks.find(task=>task.id===selected.item?.id)??selected.item):null;
 const selectedEvent=selected?.kind==='event'?(events.find(event=>event.id===selected.item?.id)??selected.item):null;
 async function remove(){
   if(!deleting?.item||pending.current)return;pending.current=true;setBusy(true);setError('');
   try{await client.remove(project,deleting.kind,(deleting.kind==='task'?tasks:events).find(item=>item.id===deleting.item?.id)??deleting.item);assertCurrent();setDeleting(null);setSelected(null);await refresh();}catch(cause){setError(planningError(cause));}finally{pending.current=false;setBusy(false);}
 }
 const monthTasks=day?scheduled.filter(task=>dueDate(task)===day):scheduled;
 const monthEvents=inMonth.filter(event=>!day||eventDates(event).start<=day&&eventDates(event).end>=day).sort((a,c)=>eventDates(a).start.localeCompare(eventDates(c).start)||a.title.localeCompare(c.title,locale));
 return <div className={styles.dashboard}>
 <header className={styles.dashboardHeading}><div><span className={styles.eyebrow}>{project.title}</span><h1>{p(section)}</h1><p>{p(section==='tasks'?'tasksHint':'calendarHint')}</p></div>{canEdit&&<button className={styles.primary} type='button' disabled={busy} onClick={()=>setSelected({kind:section==='tasks'?'task':'event',item:null})}><Plus size={18}/>{p(section==='tasks'?'newTask':'newEvent')}</button>}</header>
 {error&&<div role='alert' className={styles.error}>{error==='conflict'?p('conflict'):error==='invalidInput'?p(error):b(error)}<button type='button' disabled={busy} onClick={()=>leave(()=>void refresh().catch(()=>{}),{withinSurface:true})}>{b('refresh')}</button></div>}
 {busy&&<p role='status' className={styles.hint}>{b('loading')}</p>}
 {section==='tasks'?<><div className={ui.toolbar}><label>{b('searchAction')}<input type='search' value={query} maxLength={120} onChange={e=>setQuery(e.target.value)}/></label><label>{p('status')}<select aria-label={p('status')} value={status} onChange={e=>setStatus(e.target.value)}>{['all','open','inProgress','done','cancelled'].map(s=><option key={s} value={s}>{p(s)}</option>)}</select></label><label>{p('responsible')}<select aria-label={p('responsible')} value={assigned} onChange={e=>setAssigned(e.target.value)}>{['all','mine','unassigned'].map(s=><option key={s} value={s}>{p(s)}</option>)}</select></label><div className={ui.switch}>{(['list','kanban'] as const).map(v=><button type='button' key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{p(v)}</button>)}</div></div><p className={ui.count}>{p('count',{count:matchingTasks.length})}</p>
 {view==='kanban'?<div className={ui.kanban}>{['open','inProgress','done','cancelled'].map(state=><section className={ui.column} key={state}><h2>{p(state)} · {matchingTasks.filter(task=>task.status===state).length}</h2>{matchingTasks.filter(task=>task.status===state).map(taskCard)}</section>)}</div>:<div className={ui.list}>{matchingTasks.map(taskCard)}</div>}{!busy&&!matchingTasks.length&&<p className={ui.empty}>{p('noTasks')}</p>}</>
 :<><div className={ui.toolbar}><label>{p('month')}<input type='month' required value={month} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value)){setMonth(e.target.value);setDay(null);}}}/></label><button type='button' aria-pressed={!day} onClick={()=>setDay(null)}>{p('allDates')}</button></div>
 <div className={ui.month} role='group' aria-label={p('calendar')}>{Array.from({length:7},(_,i)=><span className={ui.weekday} key={'weekday'+i}>{new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,11,7+i)))}</span>)}{Array.from({length:month?(new Date(month+'-01T12:00:00Z').getUTCDay()+6)%7:0},(_,i)=><span key={'blank'+i}/>)}{Array.from({length:days},(_,index)=>{const date=month+'-'+String(index+1).padStart(2,'0'),count=inMonth.filter(event=>eventDates(event).start<=date&&eventDates(event).end>=date).length+scheduled.filter(task=>dueDate(task)===date).length;return <button type='button' key={date} aria-pressed={day===date} aria-label={new Intl.DateTimeFormat(locale,{dateStyle:'full',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'))+' · '+p('count',{count})} onClick={()=>setDay(date)}><span>{index+1}</span>{count>0&&<small>{count}</small>}</button>;})}</div>
 <div className={ui.calendar}>{day&&<h2>{new Intl.DateTimeFormat(locale,{dateStyle:'full',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'))}</h2>}{monthEvents.map(event=><article key={event.id} className={ui.row}><button type='button' className={ui.open} disabled={busy} onClick={()=>setSelected({kind:'event',item:event})}><span className={ui.title}><strong>{event.title}</strong><small>{event.time.kind==='allDay'?event.time.startDate+' – '+shiftPlanningDate(event.time.endDate,-1):planningWallTime(event.time.startsAt,event.time.timeZone).replace('T',' ')+' – '+planningWallTime(event.time.endsAt,event.time.timeZone).replace('T',' ')} · {event.time.timeZone}</small><span className={ui.badge}>{p(event.eventType)}</span></span></button></article>)}{monthTasks.map(taskCard)}{!busy&&!monthTasks.length&&!monthEvents.length&&<p className={ui.empty}>{p('noEvents')}</p>}</div></>}
 {selected&&<WorkspacePlanningDialog title={p(selected.kind==='task'?'task':'event')} onClose={close}>{selected.kind==='task'?<WorkspaceTaskForm project={project} task={selectedTask??undefined} removed={!!selected.item&&!tasks.some(task=>task.id===selected.item?.id)} client={client} canEdit={canEdit&&!busy} members={members} files={files} onDownload={onDownload} references={references} assertCurrent={assertCurrent} onSaved={(fresh,closeEditor)=>{setTasks(old=>[...old.filter(task=>task.id!==fresh.id),fresh]);setSelected(closeEditor?null:{kind:'task',item:fresh});}} onRemove={()=>{setSelected(null);setDeleting({kind:'task',item:selectedTask});}}/>:<WorkspaceEventForm project={project} event={selectedEvent??undefined} removed={!!selected.item&&!events.some(event=>event.id===selected.item?.id)} client={client} canEdit={canEdit&&!busy} references={references} assertCurrent={assertCurrent} onSaved={(fresh,closeEditor)=>{setEvents(old=>[...old.filter(event=>event.id!==fresh.id),fresh]);setSelected(closeEditor?null:{kind:'event',item:fresh});}} onRemove={()=>{setSelected(null);setDeleting({kind:'event',item:selectedEvent});}}/>}</WorkspacePlanningDialog>}
 {deleting&&<MessagingDialog open compact title={p('delete')} busy={busy} onClose={()=>{if(!busy)setDeleting(null);}} footer={<><button type='button' disabled={busy} onClick={()=>setDeleting(null)}>{b('cancelAction')}</button><button type='button' className={styles.danger} disabled={busy} onClick={()=>void remove()}>{p('delete')}</button></>}><p>{p('deleteHint')}</p></MessagingDialog>}
 </div>;
}

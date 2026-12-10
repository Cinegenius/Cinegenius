"use client";
import {WorkspacePlanningLink,usePlanningNavigation} from './WorkspacePlanningDialog';
import {useState} from 'react';
import {useTranslations} from 'next-intl';
import type {WorkspaceLibraryFile} from '@/lib/workspace-browser-library-types';
import type {WorkspacePlanningClient,WorkspacePlanningTask,WorkspacePlanningTaskInput,WorkspacePlanningEvent,WorkspacePlanningEventInput} from '@/lib/workspace-planning-types';
import type {WorkspaceProjectReference,WorkspaceProjectMember} from '@/lib/workspace-project-types';
import {planningInstant,planningWallTime,shiftPlanningDate} from '@/lib/workspace-planning-view';
import {usePlanningEditor} from './usePlanningEditor';
import styles from './Workspace.module.css';
import ui from './WorkspacePlanning.module.css';
export type WorkspacePlanningFile={id:string;title:string;folderId:string;kind:'native'|'library';download?:WorkspaceLibraryFile};
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const emptyTask:WorkspacePlanningTaskInput={title:'',note:'',status:'open',priority:'normal',assigneeUserId:null,due:null,referenceIds:[],fileIds:[]};
function taskInput(task?:WorkspacePlanningTask):WorkspacePlanningTaskInput{return task?{title:task.title,note:task.note,status:task.status,priority:task.priority,assigneeUserId:task.assigneeUserId,due:task.due,referenceIds:task.referenceIds,fileIds:task.fileIds}:emptyTask;}
export function PlanningReferences({references,value,onChange,disabled}:{references:WorkspaceProjectReference[];value:string[];onChange:(ids:string[])=>void;disabled:boolean}){
  const p=useTranslations('WorkspacePlanning'),b=useTranslations('BrowserWorkspace'),[query,setQuery]=useState('');
  const selected=new Set(value),rows=references.filter(ref=>!query||(ref.source?.title??b('sourceUnavailable')).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <fieldset disabled={disabled}><legend>{p('linkedResources')}</legend><input type='search' aria-label={p('searchResources')} value={query} maxLength={120} onChange={e=>setQuery(e.target.value)}/><div className={ui.choices}>{rows.map(ref=><label key={ref.id} className={ui.choice}><input type='checkbox' checked={selected.has(ref.id)} disabled={!ref.source&&!selected.has(ref.id)||value.length>=50&&!selected.has(ref.id)} onChange={e=>onChange(e.target.checked?[...value,ref.id]:value.filter(id=>id!==ref.id))}/><span>{ref.source?.title??b('sourceUnavailable')}<small> · {b('projectSources_'+ref.kind)}</small></span></label>)}</div>{!rows.length&&<p className={styles.hint}>{b('noMatchingSources')}</p>}</fieldset>;
}
export function WorkspaceTaskForm({project,task,removed,client,canEdit,members,files,onDownload,references,assertCurrent,onSaved,onRemove}:{project:{id:string};task?:WorkspacePlanningTask;removed:boolean;client:WorkspacePlanningClient;canEdit:boolean;members:WorkspaceProjectMember[];files:WorkspacePlanningFile[];onDownload:(file:WorkspaceLibraryFile)=>Promise<void>;references:WorkspaceProjectReference[];assertCurrent:()=>void;onSaved:(item:WorkspacePlanningTask,closeEditor:boolean)=>void;onRemove:()=>void}){
 const p=useTranslations('WorkspacePlanning'),b=useTranslations('BrowserWorkspace'),ft=useTranslations('WorkTeamFiles'),navigate=usePlanningNavigation(),[downloading,setDownloading]=useState(false),[fileQuery,setFileQuery]=useState('');
 const editor=usePlanningEditor({initial:removed?emptyTask:taskInput(task),revision:task?.revision??0,canEdit,removed,assertCurrent,write:async(value,revision)=>{
   const fresh=task?await client.updateTask(project,{id:task.id,revision},{...value,title:value.title.trim()}):await client.createTask(project,{...value,title:value.title.trim()});return{value:taskInput(fresh),revision:fresh.revision,id:fresh.id};},onSaved:(result,closeEditor)=>onSaved({...result.value,id:'id' in result?String(result.id):task!.id,revision:result.revision},closeEditor)});
 const {value,setValue,busy,error}=editor,patch=(next:Partial<WorkspacePlanningTaskInput>)=>setValue({...value,...next}),disabled=!canEdit||removed||busy;
 return <form className={ui.form} onSubmit={e=>{e.preventDefault();void editor.save();}}><fieldset disabled={disabled}><div className={ui.form}>
   <label>{b('title')}<input required maxLength={160} value={value.title} onChange={e=>patch({title:e.target.value})}/></label>
   <div className={ui.fields}><label>{p('status')}<select aria-label={p('status')} value={value.status} onChange={e=>patch({status:e.target.value as WorkspacePlanningTaskInput['status']})}>{['open','inProgress','done','cancelled'].map(s=><option key={s} value={s}>{p(s)}</option>)}</select></label><label>{p('priority')}<select aria-label={p('priority')} value={value.priority} onChange={e=>patch({priority:e.target.value as WorkspacePlanningTaskInput['priority']})}>{['low','normal','high','urgent'].map(s=><option key={s} value={s}>{p(s)}</option>)}</select></label>
   <label>{p('responsible')}<select aria-label={p('responsible')} value={value.assigneeUserId??''} onChange={e=>patch({assigneeUserId:e.target.value||null})}><option value=''>{p('unassigned')}</option>{members.filter(m=>m.status==='active').map(m=><option key={m.userId} value={m.userId}>{m.profile?.name??b('sourceUnavailable')}</option>)}</select></label>
   <label>{p('due')}<input type='date' value={value.due?(value.due.kind==='date'?value.due.date:planningWallTime(value.due.at,value.due.timeZone).slice(0,10)):''} onChange={e=>patch({due:e.target.value?{kind:'date',date:e.target.value,timeZone:value.due?.timeZone??zone()}:null})}/></label></div>
   {value.due&&<p className={styles.hint}>{p('timeZone')}: {value.due.timeZone}{value.due.kind==='instant'?' · '+planningWallTime(value.due.at,value.due.timeZone).replace('T',' '):''}</p>}
   <label>{b('notes')}<textarea aria-label={b('notes')} maxLength={4000} value={value.note} onChange={e=>patch({note:e.target.value})}/></label>
 </div></fieldset><PlanningReferences references={references} value={value.referenceIds} onChange={referenceIds=>patch({referenceIds})} disabled={disabled}/>
 <fieldset disabled={disabled}><legend>{b('files')}</legend><input type='search' aria-label={b('files')} value={fileQuery} onChange={e=>setFileQuery(e.target.value)} maxLength={120}/><div className={ui.choices}>{files.filter(file=>!fileQuery||file.title.toLocaleLowerCase().includes(fileQuery.toLocaleLowerCase())).map(file=><label className={ui.choice} key={file.id}><input type='checkbox' disabled={value.fileIds.length>=50&&!value.fileIds.includes(file.id)} checked={value.fileIds.includes(file.id)} onChange={e=>patch({fileIds:e.target.checked?[...value.fileIds,file.id]:value.fileIds.filter(id=>id!==file.id)})}/>{file.title}</label>)}</div></fieldset>
 {value.fileIds.length>0&&<div className={styles.toolstrip}>{value.fileIds.map(id=>{const file=files.find(f=>f.id===id);return file?.download?<button type='button' key={id} disabled={downloading} onClick={()=>{setDownloading(true);void onDownload(file.download!).finally(()=>setDownloading(false));}}>{ft('download')} · {file.title}</button>:file?<WorkspacePlanningLink key={id} className={styles.quietLink} href={'/work?project='+project.id+'&file='+id+'&kind='+file.kind+'&folder='+file.folderId}>{file.title}</WorkspacePlanningLink>:<span key={id}>{b('sourceUnavailable')}</span>;})}</div>}
 {removed&&<p role='alert'>{p('removed')}</p>}{error&&<p role='alert'>{error==='conflict'?p('conflict'):error==='invalidInput'?p('invalidInput'):b(error)}</p>}
 <footer>{task&&canEdit&&!removed&&<button type='button' disabled={busy} className={styles.danger} onClick={()=>navigate(onRemove)}>{p('delete')}</button>}{canEdit&&!removed&&<button className={styles.primary} type='submit' disabled={busy}>{b('save')}</button>}</footer></form>;
}

type EventDraft={title:string;note:string;eventType:WorkspacePlanningEventInput['eventType'];allDay:boolean;start:string;end:string;timeZone:string;referenceIds:string[]};
function eventDraft(event?:WorkspacePlanningEvent):EventDraft{
 const time=event?.time;return{title:event?.title??'',note:event?.note??'',eventType:event?.eventType??'meeting',allDay:time?.kind!=='timed',start:time?(time.kind==='allDay'?time.startDate:planningWallTime(time.startsAt,time.timeZone)):'',end:time?(time.kind==='allDay'?shiftPlanningDate(time.endDate,-1):planningWallTime(time.endsAt,time.timeZone)):'',timeZone:time?.timeZone??zone(),referenceIds:event?.referenceIds??[]};
}
export function WorkspaceEventForm({project,event,removed,client,canEdit,references,assertCurrent,onSaved,onRemove}:{project:{id:string};event?:WorkspacePlanningEvent;removed:boolean;client:WorkspacePlanningClient;canEdit:boolean;references:WorkspaceProjectReference[];assertCurrent:()=>void;onSaved:(item:WorkspacePlanningEvent,closeEditor:boolean)=>void;onRemove:()=>void}){
 const p=useTranslations('WorkspacePlanning'),b=useTranslations('BrowserWorkspace'),navigate=usePlanningNavigation();
 const editor=usePlanningEditor({initial:eventDraft(removed?undefined:event),revision:event?.revision??0,canEdit,removed,assertCurrent,write:async(value,revision)=>{
   let time:WorkspacePlanningEventInput['time'];try{
     const old=eventDraft(event);time=event&&old.start===value.start&&old.end===value.end&&old.timeZone===value.timeZone&&old.allDay===value.allDay?event.time:value.allDay?{kind:'allDay',startDate:value.start,endDate:shiftPlanningDate(value.end,1),timeZone:value.timeZone}:{kind:'timed',startsAt:planningInstant(value.start,value.timeZone),endsAt:planningInstant(value.end,value.timeZone),timeZone:value.timeZone};
     new Intl.DateTimeFormat('en',{timeZone:value.timeZone});
     if(time.kind==='allDay'?time.startDate>=time.endDate:time.startsAt>=time.endsAt)throw new Error('Invalid interval');
   }catch{throw Object.assign(new Error('Invalid time'),{status:400});}
   const input={title:value.title.trim(),note:value.note,eventType:value.eventType,time,referenceIds:value.referenceIds};const fresh=event?await client.updateEvent(project,{id:event.id,revision},input):await client.createEvent(project,input);return{value:eventDraft(fresh),revision:fresh.revision,record:fresh};
 },onSaved:(result,closeEditor)=>{if('record' in result)onSaved(result.record as WorkspacePlanningEvent,closeEditor);}});
 const {value,setValue,busy,error}=editor,patch=(next:Partial<EventDraft>)=>setValue({...value,...next}),disabled=!canEdit||removed||busy;
 return <form className={ui.form} onSubmit={e=>{e.preventDefault();void editor.save();}}><fieldset disabled={disabled}><div className={ui.form}>
 <label>{b('title')}<input required maxLength={160} value={value.title} onChange={e=>patch({title:e.target.value})}/></label><div className={ui.fields}><label>{p('eventType')}<select aria-label={p('eventType')} value={value.eventType} onChange={e=>patch({eventType:e.target.value as EventDraft['eventType']})}>{['meeting','scouting','shootDay'].map(k=><option value={k} key={k}>{p(k)}</option>)}</select></label><label>{p('timeZone')}<input required maxLength={80} placeholder={zone()} value={value.timeZone} onChange={e=>patch({timeZone:e.target.value})}/></label></div>
 <label className={ui.choice}><input type='checkbox' checked={value.allDay} onChange={e=>patch({allDay:e.target.checked,start:value.start?(e.target.checked?value.start.slice(0,10):value.start+'T09:00'):'',end:value.end?(e.target.checked?value.end.slice(0,10):value.end+'T18:00'):''})}/>{p('allDay')}</label>
 <div className={ui.fields}><label>{p('from')}<input required type={value.allDay?'date':'datetime-local'} value={value.start} onChange={e=>patch({start:e.target.value})}/></label><label>{value.allDay?p('through'):p('until')}<input required type={value.allDay?'date':'datetime-local'} min={value.start} value={value.end} onChange={e=>patch({end:e.target.value})}/></label></div>
 <label>{b('notes')}<textarea aria-label={b('notes')} maxLength={4000} value={value.note} onChange={e=>patch({note:e.target.value})}/></label></div></fieldset>
 <PlanningReferences references={references} value={value.referenceIds} onChange={referenceIds=>patch({referenceIds})} disabled={disabled}/>
 {removed&&<p role='alert'>{p('removed')}</p>}{error&&<p role='alert'>{error==='conflict'?p('conflict'):error==='invalidInput'?p('invalidDate'):b(error)}</p>}
 <footer>{event&&canEdit&&!removed&&<button type='button' className={styles.danger} disabled={busy} onClick={()=>navigate(onRemove)}>{p('delete')}</button>}{canEdit&&!removed&&<button className={styles.primary} type='submit' disabled={busy}>{b('save')}</button>}</footer></form>;
}

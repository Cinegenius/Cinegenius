"use client";
import {useEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import type {WorkspacePlanningClient,WorkspacePlanningTask} from '@/lib/workspace-planning-types';
import type {WorkspaceBrowserProject} from '@/lib/workspace-browser-types';
import {isWorkspaceCollection} from '@/lib/workspace-browser-view';
import {loadPlanning,planningError} from '@/lib/workspace-planning-view';
import styles from './Workspace.module.css';
import ui from './WorkspacePlanning.module.css';
type Entry={project:WorkspaceBrowserProject;task:WorkspacePlanningTask};
/** Explicitly opened overview: bounded reads of currently accessible projects only. */
export default function WorkspaceMyTasks({projects,client,accountId,assertCurrent,onOpen}:{projects:WorkspaceBrowserProject[];client:WorkspacePlanningClient;accountId:string;assertCurrent:()=>void;onOpen:(project:WorkspaceBrowserProject)=>void}){
 const p=useTranslations('WorkspacePlanning'),b=useTranslations('BrowserWorkspace');
 const [open,setOpen]=useState(false),[items,setItems]=useState<Entry[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0),[limit,setLimit]=useState(10);
 const sequence=useRef(0);
 useEffect(()=>{const state=sequence,request=++state.current;if(!open)return;let active=true;
   const selected=projects.filter(project=>!isWorkspaceCollection(project)),loaded:Entry[]=[];let index=0;
   const current=()=>{assertCurrent();if(!active||request!==state.current)throw new Error('Superseded task overview');};
   queueMicrotask(()=>{if(!active)return;setBusy(true);setError('');setItems([]);void(async()=>{
     const worker=async()=>{while(index<selected.length){const project=selected[index++];const page=await loadPlanning(client,project,'task',current);current();loaded.push(...page.items.filter(task=>task.assigneeUserId===accountId&&!['done','cancelled'].includes(task.status)).map(task=>({project,task})));}};
     await Promise.all([worker(),worker()]);current();setItems(loaded.sort((a,c)=>a.project.title.localeCompare(c.project.title)||a.task.title.localeCompare(c.task.title)));
   })().catch(cause=>{if(active&&request===state.current){setItems([]);setError(planningError(cause));}}).finally(()=>{if(active&&request===state.current)setBusy(false);});});
   return()=>{active=false;state.current++;};
 },[open,projects,client,accountId,assertCurrent,retry]);
 return <section className={styles.dashboard}><button type='button' aria-expanded={open} onClick={()=>{setOpen(value=>!value);if(open)setItems([]);}}>{p('tasks')} · {p('mine')}</button>{open&&<><p className={styles.hint}>{p('count',{count:items.length})}</p>{busy&&<p role='status'>{b('loading')}</p>}{error&&<p role='alert'>{b(error)} <button type='button' disabled={busy} onClick={()=>setRetry(n=>n+1)}>{b('refresh')}</button></p>}<div className={ui.list}>{items.slice(0,limit).map(({project,task})=><article key={task.id} className={ui.row}><button type='button' className={ui.open} onClick={()=>onOpen(project)}><span className={ui.title}><strong>{task.title}</strong><small>{project.title} · {p(task.status)}</small></span></button></article>)}</div>{items.length>limit&&<button type='button' onClick={()=>setLimit(n=>n+20)}>{b('moreFiles')}</button>}{!busy&&!error&&!items.length&&<p className={styles.hint}>{p('noTasks')}</p>}</>}</section>;
}

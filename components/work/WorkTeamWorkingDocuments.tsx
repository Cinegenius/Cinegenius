'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {FileText,RefreshCw,Trash2} from 'lucide-react';
import {fetchWorkingTeamListing,type WorkingTeamFile,type WorkingTeamListing} from '@/lib/work-team-working-client';

const control='inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm disabled:opacity-40';
type Props={accountId:string;teamId:string;folderId:string|null;search:string;revision:number;scope:object;disabled:boolean;assertCurrent:()=>void;onOpen:(file:WorkingTeamFile)=>void;onDelete:(id:string)=>void;onListing?:(value:WorkingTeamListing|null)=>void};
/** Versioned working documents are opt-in; legacy download DTOs stay exact. */
export default function WorkTeamWorkingDocuments({accountId,teamId,folderId,search,revision,scope,disabled,assertCurrent,onOpen,onDelete,onListing}:Props) {
 const t=useTranslations('WorkTeamWorking'),ft=useTranslations('WorkTeamFiles'),wt=useTranslations('WorkTeams'),guard=useRef(assertCurrent);
 useLayoutEffect(()=>{guard.current=assertCurrent;},[assertCurrent]);
 const [loaded,setLoaded]=useState<{scope:object;folder:string|null;search:string;revision:number;value:WorkingTeamListing}|null>(null),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false);
 const epoch=useRef(0),controller=useRef<AbortController|null>(null),live=useRef(false);
 const list=loaded?.scope===scope&&loaded.folder===folderId&&loaded.search===search&&loaded.revision===revision?loaded.value:null;
 const notify=useRef(onListing);
 useLayoutEffect(()=>{notify.current=onListing;},[onListing]);
 useLayoutEffect(()=>{notify.current?.(list);return()=>notify.current?.(null);},[list]);
 const load=useCallback(async(more=false)=>{
  const own=++epoch.current;controller.current?.abort();const abort=new AbortController();controller.current=abort;setLoading(true);setFailed(false);if(!more)setLoaded(null);
  try{
   guard.current();if(!live.current||document.visibilityState!=='visible')return;
   const value=await fetchWorkingTeamListing(accountId,teamId,folderId,more?list?.nextCursor??null:null,abort.signal,()=>guard.current(),search);
   if(!live.current||own!==epoch.current||abort.signal.aborted||document.visibilityState!=='visible')return;
   if(more&&(!list||list.filesRevision!==value.filesRevision||list.teamRevision!==value.teamRevision))throw Error('changed');
   setLoaded({scope,folder:folderId,search,revision,value:more&&list?{...value,files:[...list.files,...value.files.filter(f=>!list.files.some(old=>old.id===f.id))]}:value});
  }catch{if(live.current&&own===epoch.current&&!abort.signal.aborted){setLoaded(null);setFailed(true);}}
  finally{if(live.current&&own===epoch.current)setLoading(false);}
 },[accountId,teamId,folderId,search,scope,list,revision]);
 const reload=useRef(load);
 useLayoutEffect(()=>{reload.current=load;},[load]);
 useLayoutEffect(()=>{live.current=true;epoch.current++;controller.current?.abort();return()=>{live.current=false;epoch.current++;controller.current?.abort();};},[scope,folderId,search,revision]);
 useEffect(()=>{const timer=setTimeout(()=>void reload.current(),0);return()=>clearTimeout(timer);},[scope,folderId,search,revision]);
 useEffect(()=>{
  const visibility=()=>{if(document.visibilityState==='hidden'){epoch.current++;controller.current?.abort();setLoaded(null);}else void reload.current();};
  const refresh=()=>{if(document.visibilityState==='visible')void reload.current();};
  document.addEventListener('visibilitychange',visibility);window.addEventListener('cinegenius:team-working-refresh',refresh);
  return()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('cinegenius:team-working-refresh',refresh);};
 },[]);
 function choose(file:WorkingTeamFile,action:(file:WorkingTeamFile)=>void){try{guard.current();if(disabled||loading||document.visibilityState!=='visible'||!list?.files.some(f=>f.id===file.id&&f.versionId===file.versionId&&f.revision===file.revision))return;action(file);}catch{setLoaded(null);setFailed(true);}}
 return <section className="min-w-0 space-y-2" aria-label={t('title')} data-team-working-documents="v1">
  <div className="flex min-w-0 items-center gap-2"><h3 className="min-w-0 flex-1 text-sm font-semibold">{t('title')}</h3><button type="button" className={control} disabled={disabled||loading} aria-label={wt('retry')} onClick={()=>void reload.current()}><RefreshCw size={18}/></button></div>
  {loading&&<p role="status" className="text-sm text-text-muted">{wt('loading')}</p>}
  {failed&&<p role="alert" className="text-sm">{ft('unavailable')}</p>}
  {list&&list.files.length===0&&!loading&&<p className="text-sm text-text-muted">{ft('emptyFiles')}</p>}
  {list&&<ul className="min-w-0 divide-y divide-border rounded-2xl border border-border bg-bg-primary">{list.files.map(file=><li key={file.id} className="flex min-w-0 items-start gap-2 p-3">
   <FileText size={22} className="mt-2 shrink-0 text-gold" aria-hidden="true"/>
   <div className="min-w-0 flex-1"><button type="button" className="min-h-11 w-full break-words text-left text-sm font-medium disabled:opacity-40" disabled={disabled||loading} onClick={()=>choose(file,onOpen)}>{file.title}</button><p className="text-xs text-text-muted">{ft('editableRevision',{version:file.revision})}</p><p className="break-words text-xs text-text-muted">{t('creator',{name:file.createdByName??t('member')})}</p>{file.lastEditedByName&&<p className="break-words text-xs text-text-muted">{t('editor',{name:file.lastEditedByName})}</p>}</div>
   {(list.role==='admin'||file.createdBy===accountId)&&<button type="button" className={control} disabled={disabled||loading} aria-label={ft('deletePermanently')+' '+file.title} onClick={()=>choose(file,f=>onDelete(f.id))}><Trash2 size={18}/></button>}
  </li>)}</ul>}
  {list?.nextCursor&&<button type="button" className={control} disabled={disabled||loading} onClick={()=>void reload.current(true)}>{ft('loadMore')}</button>}
 </section>;
}

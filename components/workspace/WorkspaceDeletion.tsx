"use client";

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {useTranslations} from 'next-intl';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import FormDraftStatus from '@/components/FormDraftStatus';
import {useFormDraft} from '@/lib/use-form-draft';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {validTeamFilePurgeConfirmation} from '@/lib/work-team-file-purge';
import {teamFileUUID} from '@/lib/work-team-files';
import type {WorkspaceBrowserClient,WorkspaceBrowserProject,WorkspaceBrowserFile,WorkspaceBrowserDeletePreview,WorkspaceBrowserDeleteRecovery} from '@/lib/workspace-browser-types';
import type {WorkspaceBrowserLibraryClient,WorkspaceLibraryFile} from '@/lib/workspace-browser-library-types';
import styles from './Workspace.module.css';

export type WorkspaceDeleteTarget={project:WorkspaceBrowserProject;file?:WorkspaceBrowserFile|WorkspaceLibraryFile};
type Draft={recovery:WorkspaceBrowserDeleteRecovery|null};
export default function WorkspaceDeletion({accountId,client,library,target,onClose,onAccepted,assertCurrent}:{accountId:string;client:WorkspaceBrowserClient;library?:WorkspaceBrowserLibraryClient;target:WorkspaceDeleteTarget|null;onClose:()=>void;onAccepted:(target:WorkspaceDeleteTarget)=>void;assertCurrent:()=>void}) {
  const t=useTranslations('WorkTeamFiles'),wt=useTranslations('WorkTeams'),bt=useTranslations('BrowserWorkspace');
  const [value,setValue]=useState<Draft>({recovery:null}),[preview,setPreview]=useState<WorkspaceBrowserDeletePreview|null>(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setErrorKey]=useState(''),[notice,setNotice]=useState(''),[unrecorded,setUnrecorded]=useState(false);
  const alive=useRef(true),active=useRef(false),currentTarget=useRef(target),sequence=useRef(0),guard=useRef(Symbol('workspace-delete'));
  const {register,notify}=useFormNavigation();
  useLayoutEffect(()=>{currentTarget.current=target;},[target]);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const current=()=>{assertCurrent();if(!alive.current)throw new Error('closed');};
  const draft=useFormDraft({formKey:'browser-workspace-deletion',value,restore:saved=>{
    const r=saved.recovery;setValue({recovery:r&&validTeamFilePurgeConfirmation(r.confirmation,accountId)&&(r.purgeId===null||teamFileUUID(r.purgeId))?r:null});
  }});
  useEffect(()=>register(guard.current,{unsafe:()=>active.current}),[register]);
  useEffect(()=>{notify();},[busy,notify]);
  useEffect(()=>{
    const request=++sequence.current;let cancelled=false;queueMicrotask(()=>{if(cancelled||request!==sequence.current)return;setPreview(null);setErrorKey('');setLoading(!!target);});
    if(target)void (target.file&&'kind' in target.file?(library?library.previewDelete(target.project,target.file):Promise.reject(new Error('unavailable'))):client.previewDelete(target.project,target.file)).then(result=>{assertCurrent();if(!cancelled&&alive.current&&request===sequence.current)setPreview(result);}).catch(cause=>{if(!cancelled&&alive.current&&request===sequence.current)setErrorKey((cause as {status?:number})?.status===409?'deleteChanged':'unavailable');}).finally(()=>{if(!cancelled&&alive.current&&request===sequence.current)setLoading(false);});
    return()=>{cancelled=true;};
  },[target,client,library,assertCurrent]);
  async function persist(recovery:WorkspaceBrowserDeleteRecovery|null){current();draft.resume();flushSync(()=>setValue({recovery}));if(!await draft.flush())throw new Error('draft');current();}
  async function readStatus(recovery:WorkspaceBrowserDeleteRecovery){
    const result=await client.deleteStatus(recovery);current();
    setUnrecorded(false);
    await persist(result.state==='completed'?null:{...recovery,purgeId:result.id});
    setNotice(result.state==='completed'?'deleteComplete':result.state==='review'?'deleteReview':'deletePending');
  }
  async function confirm(){
    if(!preview||!target||!draft.loaded||active.current||value.recovery&&!unrecorded)return;
    const selected=target,bound=preview;active.current=true;setBusy(true);setErrorKey('');setUnrecorded(false);
    try{
      current();if(document.visibilityState!=='visible')return;
      const recovery={confirmation:bound.confirmation,purgeId:null};
      // Persist only the explicit confirmation's metadata before the destructive
      // request. Restoring this record never repeats a POST.
      await persist(recovery);if(currentTarget.current!==selected||document.visibilityState!=='visible')return;
      const accepted=await (selected.file&&'kind' in selected.file?library!.confirmDelete(bound):client.confirmDelete(bound));current();
      const recorded={...recovery,purgeId:accepted.id};await persist(recorded);
      setNotice('deletePending');onAccepted(selected);onClose();
      await readStatus(recorded);
    }catch(cause){if(alive.current){setErrorKey((cause as {status?:number})?.status===409?'deleteChanged':'deleteUnconfirmed');}}
    finally{active.current=false;if(alive.current)setBusy(false);}
  }
  async function check(){if(active.current||!value.recovery)return;active.current=true;setBusy(true);setErrorKey('');try{await readStatus(value.recovery);}catch(cause){if(alive.current){setErrorKey('deleteUnconfirmed');setUnrecorded((cause as {status?:number})?.status===404);}}finally{active.current=false;if(alive.current)setBusy(false);}}
  const close=()=>{if(!active.current)onClose();};
  return <>
    {value.recovery&&<div className={styles.status}><p role="status">{t(notice||'deletePending')}</p><button type="button" disabled={busy||!draft.loaded} onClick={()=>void check()}>{t('checkStatus')}</button></div>}
    {notice&&!value.recovery&&<p className={styles.status} role="status">{t(notice)}</p>}
    {error&&!target&&<p className={styles.error} role="alert">{t(error)}</p>}
    <MessagingDialog open={!!target} compact title={preview?.kind==='project'?bt('deleteProject'):t('deleteTitle')} busy={busy} onClose={close} footer={<><button type="button" className="min-h-11 rounded-xl border border-border px-4" disabled={busy} onClick={close}>{wt('cancel')}</button><button type="button" className="min-h-11 rounded-xl border border-red-400 px-4 text-red-400" disabled={busy||loading||!preview||!draft.loaded||!!value.recovery&&!unrecorded} onClick={()=>void confirm()}>{t('deletePermanently')}</button></>}>
      {loading?<p role="status">{wt('loading')}</p>:preview&&<><h3 className="break-words font-semibold">{preview.name}</h3><p>{preview.kind==='project'?bt('deleteProjectHint'):t('deleteFileScope',{name:preview.name,versions:preview.versions})}</p><p>{wt('deleteTeamScope',{files:preview.files,folders:preview.folders,versions:preview.versions})}</p></>}
      {error&&<p role="alert" className="text-red-300">{t(error)}</p>}
      {value.recovery&&<button type="button" disabled={busy} onClick={()=>void check()}>{t('checkStatus')}</button>}
      <FormDraftStatus draft={draft}/>
    </MessagingDialog>
  </>;
}

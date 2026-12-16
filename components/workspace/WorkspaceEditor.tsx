"use client";

import {useRef, useState, type ComponentType} from 'react';
import {useTranslations} from 'next-intl';
import {Download, Redo2, Save, Undo2} from 'lucide-react';
import {useExistingDraftProtection} from '@/lib/use-form-draft';
import {WorkspaceEditError, encodeWorkspaceDocument, workspaceDocumentName, workspaceMime, workspaceExtension, type WorkspaceEnvelope, type WorkspaceSource} from '@/lib/browser-workspace-document';
import {workspaceHistory,changeWorkspaceHistory,undoWorkspaceHistory,redoWorkspaceHistory} from '@/lib/browser-workspace-history';
import WorkspaceFloorEditor from './WorkspaceFloorEditor';
import WorkspaceOverview from './WorkspaceOverview';
import styles from './Workspace.module.css';

export type WorkspaceEditorProps = {
  initial: WorkspaceEnvelope; source: WorkspaceSource | null;
  saved: boolean; revision?: number; canEdit: boolean; documentReplacement?: boolean;
  onSave: (bytes: Uint8Array, envelope: WorkspaceEnvelope, resume?: boolean) => Promise<void>;
  assertCurrent: () => void;
  onReload?: () => void;
  ShotmakerEditor?: ComponentType<{value: WorkspaceEnvelope; onChange: (value: WorkspaceEnvelope)=>void; onError: (error: unknown)=>void; disabled: boolean}>;
};
export default function WorkspaceEditor({initial,source,saved,revision,canEdit,documentReplacement=false,onSave,assertCurrent,ShotmakerEditor,onReload}: WorkspaceEditorProps) {
  const t=useTranslations('BrowserWorkspace'),[history,setHistory]=useState(()=>workspaceHistory(initial)),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const files=useTranslations('WorkTeamFiles'),[resumeRequired,setResumeRequired]=useState(false),[view,setView]=useState<'editing'|'overview'|'materials'>('editing');
  const [savedDocument,setSavedDocument]=useState<WorkspaceEnvelope|null>(saved?initial:null);
  const current=useRef(history),saving=useRef(false),original=useRef(source),editorRoot=useRef<HTMLDivElement>(null);
  const unconfirmed=useRef<WorkspaceEnvelope|null>(null);
  const serial=useRef(0),[stateRevision,setStateRevision]=useState(0);
  const dirty=history.present!==savedDocument;
  function report(cause: unknown) {
    if(typeof cause==='object'&&cause&&'code' in cause&&cause.code==='resumeRequired'){setResumeRequired(true);setError(files('uploadNotConfirmed'));return;}
    setResumeRequired(!!unconfirmed.current);
    const reason=cause instanceof WorkspaceEditError?cause.reason:typeof cause==='object'&&cause&&'status' in cause&&cause.status===409?'conflict':null;
    setError(t(reason==='linkedGeometry'?'linkedGeometry':reason==='referenced'?'referenced':reason==='unsupported'?'unsupported':reason==='limit'?'tooLarge':reason==='conflict'?'conflict':reason==='bounds'||reason==='invalid'?'editInvalid':'saveFailed'));
  }
  function change(value: WorkspaceEnvelope) {
    assertCurrent();if(saving.current||unconfirmed.current||documentReplacement||!canEdit)return;
    const next=changeWorkspaceHistory(current.current,value);current.current=next;setHistory(next);setStateRevision(++serial.current);setError('');setResumeRequired(false);
  }
  async function save(value: WorkspaceEnvelope,resume=false): Promise<boolean> {
    if(saving.current||documentReplacement||!canEdit||unconfirmed.current&&!resume)return false;
    value=resume&&unconfirmed.current?unconfirmed.current:value;
    let submitted=false;
    try {
      assertCurrent();if(editorRoot.current?.querySelector('[aria-invalid="true"], input:invalid, textarea:invalid'))throw new WorkspaceEditError('invalid');
      saving.current=true;setBusy(true);setError('');
      const bytes=encodeWorkspaceDocument(original.current,value);
      submitted=true;await onSave(bytes,value,resume);assertCurrent();unconfirmed.current=null;setResumeRequired(false);
      original.current={bytes:Uint8Array.from(bytes),envelope:value};setSavedDocument(value);
      return current.current.present===value;
    } catch(cause) {const failure=cause as {code?:string;status?:number};if(submitted&&(failure.code==='resumeRequired'||failure.code==='uploadNotConfirmed'||failure.code==='unavailable'||(failure.status??500)>=500)){unconfirmed.current=value;setResumeRequired(true);setError(files('uploadNotConfirmed'));}else report(cause);return false;}
    finally {saving.current=false;setBusy(false);}
  }
  // The shared guard fingerprints only an in-memory revision token, never a
  // 25 MiB portable file or its embedded originals on every input event.
  const guardValue={revision:stateRevision};
  useExistingDraftProtection({value:guardValue,ready:true,busy:busy||documentReplacement,save:async snapshot=>snapshot.revision===serial.current&&await save(current.current.present),saved:()=>!dirty,enabled:canEdit||dirty});
  function travel(direction: 'undo'|'redo') {
    try{assertCurrent();if(saving.current||unconfirmed.current||documentReplacement||!canEdit)return;
      const next=(direction==='undo'?undoWorkspaceHistory:redoWorkspaceHistory)(current.current);current.current=next;setHistory(next);setStateRevision(++serial.current);setError('');
    }catch(cause){report(cause);}
  }
  function download() {
    try {
      assertCurrent();if(editorRoot.current?.querySelector('[aria-invalid="true"], input:invalid, textarea:invalid'))throw new WorkspaceEditError('invalid');
      const value=current.current.present,bytes=encodeWorkspaceDocument(original.current,value);
      const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:workspaceMime(value)}));
      const link=document.createElement('a');link.href=url;link.download=workspaceDocumentName(value).replace(/[\\/\u0000-\u001f]/g,'_').slice(0,100)+workspaceExtension(value);link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(cause){report(cause);}
  }
  function protectInvalid(event:React.SyntheticEvent) {
    const invalid=editorRoot.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const target=event.target as Element;
    if(invalid&&target.closest('button,svg,select')){event.preventDefault();event.stopPropagation();invalid.focus();report(new WorkspaceEditError('invalid'));}
  }
  return <div ref={editorRoot} className={styles.editor} onPointerDownCapture={protectInvalid} onClickCapture={protectInvalid} onChangeCapture={event=>{if((event.target as Element).tagName==='SELECT')protectInvalid(event);}}>
    <header className={styles.editorHeader}>
      <div><h1>{workspaceDocumentName(history.present)}</h1><p role="status">{busy?t('saving'):!canEdit?t('readOnly'):dirty?t('unsaved'):t('saved')}{revision?` · ${t('version',{number:revision})}`:''}</p></div>
      <div className={styles.actions}>
        <button type="button" disabled={busy||resumeRequired||documentReplacement||!canEdit||!history.past.length} onClick={()=>travel('undo')} aria-label={t('undo')}><Undo2 size={18}/></button>
        <button type="button" disabled={busy||resumeRequired||documentReplacement||!canEdit||!history.future.length} onClick={()=>travel('redo')} aria-label={t('redo')}><Redo2 size={18}/></button>
        <button type="button" disabled={busy||resumeRequired||documentReplacement} onClick={download} aria-label={t('export')}><Download size={18}/></button>
        <button type="button" className={styles.primary} disabled={busy||resumeRequired||documentReplacement||!canEdit||!dirty} onClick={()=>void save(current.current.present)}><Save size={17}/>{t('save')}</button>
      </div>
    </header>
    {error&&<div className={styles.error} role="alert">{error}{resumeRequired?<button type="button" disabled={busy||documentReplacement} onClick={()=>void save(current.current.present,true)}>{files('retryUpload')}</button>:onReload&&<button type="button" disabled={busy||documentReplacement} onClick={onReload}>{t('loadLatest')}</button>}</div>}
    {history.present.format==='cinegenius.shotmaker'&&<nav className={styles.toolstrip} aria-label={t('shotmaker')}>{(['editing','overview','materials'] as const).map(item=><button key={item} type="button" aria-pressed={view===item} onClick={()=>setView(item)}>{t(item)}</button>)}</nav>}
    {history.present.format==='cinegenius.floorplan'?<WorkspaceFloorEditor value={history.present} onChange={change} onError={report} disabled={busy||resumeRequired||documentReplacement||!canEdit}/>:view!=='editing'?<WorkspaceOverview value={history.present} view={view} assertCurrent={assertCurrent} onError={report}/>:ShotmakerEditor&&<ShotmakerEditor value={history.present} onChange={change} onError={report} disabled={busy||resumeRequired||documentReplacement||!canEdit}/>}
    <div className={styles.status}>{t('saveHint')}</div>
  </div>;
}

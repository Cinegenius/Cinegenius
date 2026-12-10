"use client";

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowDown,ArrowUp,ImagePlus,Link2,Plus,Redo2,Save,Trash2,Undo2} from 'lucide-react';
import MediaImage from '@/components/MediaImage';
import {useExistingDraftProtection} from '@/lib/use-form-draft';
import {addWorkspaceMoodboardCard,moveWorkspaceMoodboardCard,removeWorkspaceMoodboardCard,validateWorkspaceMoodboard,type WorkspaceMoodboard,type WorkspaceMoodboardCard} from '@/lib/browser-workspace-moodboard';
import type {WorkspaceLibraryFile} from '@/lib/workspace-browser-library-types';
import styles from './Workspace.module.css';

type Props={initial:WorkspaceMoodboard;saved:boolean;revision?:number;canEdit:boolean;documentReplacement:boolean;assertCurrent:()=>void;onSave:(document:WorkspaceMoodboard,resume?:boolean)=>Promise<WorkspaceMoodboard>;onReload?:()=>void;onUpload:(file:File,resume?:boolean)=>Promise<WorkspaceLibraryFile>;imageSource:(id:string)=>string};
export default function WorkspaceMoodboardEditor({initial,saved,revision,canEdit,documentReplacement,assertCurrent,onSave,onReload,onUpload,imageSource}:Props){
  const t=useTranslations('BrowserWorkspace'),ft=useTranslations('WorkTeamFiles');
  const [history,setHistory]=useState({past:[] as WorkspaceMoodboard[],present:initial,future:[] as WorkspaceMoodboard[]}),[ack,setAck]=useState<WorkspaceMoodboard|null>(saved?initial:null);
  const current=useRef(history),unconfirmedSave=useRef<WorkspaceMoodboard|null>(null),pending=useRef(false),alive=useRef(true),serial=useRef(0),root=useRef<HTMLDivElement>(null),upload=useRef<HTMLInputElement>(null);
  const [stamp,setStamp]=useState(0),[busy,setBusy]=useState(false),[error,setErrorKey]=useState(''),[resume,setResume]=useState<'image'|'save'|null>(null),[pendingImage,setPendingImage]=useState<File|null>(null),[preview,setPreview]=useState(!canEdit),[link,setLink]=useState({url:'',title:''}),[addingLink,setAddingLink]=useState(false);
  useLayoutEffect(()=>{current.current=history;},[history]);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const dirty=history.present!==ack,disabled=busy||documentReplacement||!canEdit||resume==='save';
  function currentAccount(){assertCurrent();if(!alive.current)throw new Error('closed');}
  function report(cause:unknown){const v=cause as {status?:number;code?:string;reason?:string};setErrorKey(v.status===409?'conflict':v.reason==='limit'?'tooLarge':v.reason?'editInvalid':'saveFailed');}
  function change(next:WorkspaceMoodboard){currentAccount();if(pending.current||unconfirmedSave.current||documentReplacement||!canEdit)return;const value={past:[...current.current.past.slice(-19),current.current.present],present:next,future:[]};current.current=value;setHistory(value);setStamp(++serial.current);setErrorKey('');setResume(null);}
  function mutate(action:()=>WorkspaceMoodboard){try{change(action());}catch(cause){report(cause);}}
  // Inputs may temporarily be incomplete. Validate the whole document at the
  // explicit save boundary; never prevent editing a URL or title mid-keystroke.
  function patchCard(id:string,patch:Record<string,unknown>){change({...current.current.present,cards:current.current.present.cards.map(card=>card.id===id?{...card,...patch} as WorkspaceMoodboardCard:card)});}
  async function save(retry=false){
    if(pending.current||documentReplacement||!canEdit||unconfirmedSave.current&&!retry)return false;
    let snapshot:WorkspaceMoodboard|null=null,submitted=false;
    try{currentAccount();if(root.current?.querySelector('input:invalid,textarea:invalid')||addingLink)throw {reason:'invalid'};snapshot=retry&&unconfirmedSave.current?unconfirmedSave.current:current.current.present;validateWorkspaceMoodboard(snapshot);pending.current=true;setBusy(true);setErrorKey('');
      submitted=true;const confirmed=await onSave(snapshot,retry);currentAccount();
      // A recovered create may refer to a newer document. Never acknowledge an
      // unseen peer version as this editor's saved content.
      if(JSON.stringify(confirmed)!==JSON.stringify(snapshot))throw {status:409};
      unconfirmedSave.current=null;setAck(snapshot);setResume(null);return current.current.present===snapshot;
    }catch(cause){if(alive.current){const failure=cause as {code?:string;status?:number};if(submitted&&snapshot&&(failure.code==='resumeRequired'||failure.code==='uploadNotConfirmed'||failure.code==='unavailable'||(failure.status??500)>=500)){unconfirmedSave.current=snapshot;setResume('save');setErrorKey('');}else report(cause);}return false;}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  useExistingDraftProtection({value:{revision:stamp,link:addingLink?link:null},ready:true,busy:busy||documentReplacement,enabled:canEdit,saved:()=>!dirty&&!addingLink,save:()=>save()});
  function travel(undo:boolean){currentAccount();if(disabled||pending.current||unconfirmedSave.current)return;const h=current.current,next=undo?h.past.at(-1):h.future[0];if(!next)return;const value=undo?{past:h.past.slice(0,-1),present:next,future:[h.present,...h.future].slice(0,20)}:{past:[...h.past.slice(-19),h.present],present:next,future:h.future.slice(1)};current.current=value;setHistory(value);setStamp(++serial.current);setErrorKey('');}
  async function addImage(file:File,retry=false){
    if(pending.current||unconfirmedSave.current||documentReplacement||!canEdit)return;pending.current=true;setBusy(true);setErrorKey('');setPendingImage(file);setResume(null);
    try{currentAccount();const stored=await onUpload(file,retry);currentAccount();const next=addWorkspaceMoodboardCard(current.current.present,{kind:'image',assetId:stored.id,alt:'',caption:''});pending.current=false;change(next);setPendingImage(null);}
    catch(cause){if(alive.current){if((cause as {code?:string}).code==='resumeRequired'){setResume('image');}else report(cause);}}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  function submitLink(){try{const next=addWorkspaceMoodboardCard(current.current.present,{kind:'link',url:link.url,title:link.title,description:''});change(next);setAddingLink(false);setLink({url:'',title:''});}catch(cause){report(cause);}}
  const value=history.present;
  return <div ref={root} className={styles.editor}>
    <header className={styles.editorHeader}><div className={styles.boardHeading}><h1>{value.title||t('newMoodboard')}</h1><p role="status">{busy?t('saving'):!canEdit?t('readOnly'):dirty?t('unsaved'):t('saved')}{revision?` · ${t('version',{number:revision})}`:''}</p></div><div className={styles.actions}>
      <button disabled={disabled||!history.past.length} aria-label={t('undo')} onClick={()=>travel(true)}><Undo2 size={18}/></button><button disabled={disabled||!history.future.length} aria-label={t('redo')} onClick={()=>travel(false)}><Redo2 size={18}/></button>
      <button disabled={busy||documentReplacement} aria-pressed={preview} onClick={()=>setPreview(v=>!v)}>{t(preview?'editBoard':'previewBoard')}</button><button className={styles.primary} disabled={disabled||!dirty} onClick={()=>void save()}><Save size={17}/>{t('save')}</button>
    </div></header>
    {error&&<div role="alert" className={styles.error}>{t(error)}{onReload&&<button disabled={busy||documentReplacement} onClick={onReload}>{t('loadLatest')}</button>}</div>}
    {resume&&<div role="alert" className={styles.error}>{ft('uploadNotConfirmed')}<button disabled={busy||documentReplacement||!canEdit} onClick={()=>resume==='image'&&pendingImage?void addImage(pendingImage,true):void save(true)}>{ft('retryUpload')}</button></div>}
    <div className={styles.boardBody}>
      {!preview?<><div className={styles.boardFields}><label>{t('boardTitle')}<input required maxLength={800} value={value.title} disabled={disabled} onChange={e=>change({...value,title:e.target.value})}/></label><label>{t('boardDescription')}<textarea aria-label={t('boardDescription')} maxLength={8000} value={value.description} disabled={disabled} onChange={e=>change({...value,description:e.target.value})}/></label></div>
        <div className={styles.toolstrip}><button disabled={disabled} onClick={()=>upload.current?.click()}><ImagePlus size={18}/>{t('addImage')}</button><button disabled={disabled} onClick={()=>mutate(()=>addWorkspaceMoodboardCard(value,{kind:'note',text:'',tone:'plain'}))}><Plus size={18}/>{t('addNote')}</button><button disabled={disabled} onClick={()=>setAddingLink(v=>!v)}><Link2 size={18}/>{t('addLink')}</button></div>
        <p className={styles.hint}>{t('boardImageHint')}</p>
        {addingLink&&<form className={styles.linkForm} onSubmit={e=>{e.preventDefault();submitLink();}}><label>{t('linkUrl')}<input type="url" required value={link.url} disabled={disabled} onChange={e=>setLink({...link,url:e.target.value})}/></label><label>{t('linkTitle')}<input value={link.title} disabled={disabled} onChange={e=>setLink({...link,title:e.target.value})}/></label><div><button disabled={disabled}>{t('addLink')}</button><button type="button" disabled={disabled} onClick={()=>{setAddingLink(false);setLink({url:'',title:''});}}>{t('cancelAction')}</button></div></form>}
      </>:value.description&&<p className={styles.boardDescription}>{value.description}</p>}
      {!canEdit&&<p className={styles.hint}>{t('boardReadOnly')}</p>}
      <div className={styles.boardGrid}>{value.cards.map((card,index)=><article key={card.id} aria-label={t('boardCard',{number:index+1})} data-wide={card.span===2} data-accent={card.kind==='note'&&card.tone==='accent'} className={styles.boardCard}>
        {card.kind==='image'&&<><BoardImage source={imageSource(card.assetId)} alt={card.alt}/>{preview?card.caption&&<p>{card.caption}</p>:<><label>{t('imageCaption')}<textarea aria-label={t('imageCaption')} value={card.caption} disabled={disabled} onChange={e=>patchCard(card.id,{caption:e.target.value})}/></label><label>{t('imageAlt')}<input value={card.alt} disabled={disabled} onChange={e=>patchCard(card.id,{alt:e.target.value})}/></label></>}</>}
        {card.kind==='note'&&(preview?<p className={styles.boardNote}>{card.text}</p>:<label>{t('noteText')}<textarea aria-label={t('noteText')} className={styles.noteInput} value={card.text} disabled={disabled} onChange={e=>patchCard(card.id,{text:e.target.value})}/></label>)}
        {card.kind==='link'&&(preview?<><Link2 size={24}/><h2>{card.title}</h2><p>{card.description}</p><a className={styles.quietLink} href={safeBoardLink(card.url)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{card.title||t('openLink')}</a></>:<><label>{t('linkTitle')}<input value={card.title} disabled={disabled} onChange={e=>patchCard(card.id,{title:e.target.value})}/></label><label>{t('linkUrl')}<input required type="url" value={card.url} disabled={disabled} onChange={e=>patchCard(card.id,{url:e.target.value})}/></label><label>{t('boardDescription')}<textarea aria-label={t('boardDescription')} value={card.description} disabled={disabled} onChange={e=>patchCard(card.id,{description:e.target.value})}/></label></>)}
        {!preview&&<div className={styles.cardControls}><button disabled={disabled||index===0} aria-label={t('moveEarlier')} onClick={()=>mutate(()=>moveWorkspaceMoodboardCard(value,card.id,index-1))}><ArrowUp size={17}/></button><button disabled={disabled||index===value.cards.length-1} aria-label={t('moveLater')} onClick={()=>mutate(()=>moveWorkspaceMoodboardCard(value,card.id,index+1))}><ArrowDown size={17}/></button><button disabled={disabled} aria-pressed={card.span===2} onClick={()=>patchCard(card.id,{span:card.span===2?1:2})}>{t('cardWide')}</button>{card.kind==='note'&&<button disabled={disabled} aria-pressed={card.tone==='accent'} onClick={()=>patchCard(card.id,{tone:card.tone==='accent'?'plain':'accent'})}>{t('cardAccent')}</button>}<button disabled={disabled} className={styles.danger} aria-label={t('removeCard')} onClick={()=>mutate(()=>removeWorkspaceMoodboardCard(value,card.id))}><Trash2 size={17}/></button></div>}
      </article>)}</div>
      {!value.cards.length&&<p className={styles.emptyMessage}>{t('boardEmpty')}</p>}
      <input ref={upload} type="file" className={styles.import} aria-label={t('uploadImage')} accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void addImage(file);}}/>
    </div>
  </div>;
}
function safeBoardLink(value:string){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:undefined;}catch{return undefined;}}
function BoardImage({source,alt}:{source:string;alt:string}){const t=useTranslations('BrowserWorkspace'),[failed,setFailed]=useState<string|null>(null);return failed===source?<div><p role="status">{t('boardImageFailed')}</p><button type="button" onClick={()=>setFailed(null)}>{t('refresh')}</button></div>:<MediaImage key={source} src={source} alt={alt} unoptimized width={1000} height={700} className={styles.boardImage} onError={()=>setFailed(source)}/>;}

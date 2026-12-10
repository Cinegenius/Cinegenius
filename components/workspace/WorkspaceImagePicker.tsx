"use client";

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {ImagePlus,Search} from 'lucide-react';
import MediaImage from '@/components/MediaImage';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import type {WorkspaceLibraryFile,WorkspaceLibraryListing} from '@/lib/workspace-browser-library-types';
import styles from './Workspace.module.css';

type Props={
  onList:(options:{cursor?:string;search?:string})=>Promise<WorkspaceLibraryListing>;
  imageSource:(id:string)=>string;
  assertCurrent:()=>void;
  onSelect:(file:WorkspaceLibraryFile)=>void;
  onClose:()=>void;
};

/** Lists the current project's protected library, including later pages.
 * A selected ID is still revalidated by the server at the board save boundary. */
export default function WorkspaceImagePicker({onList,imageSource,assertCurrent,onSelect,onClose}:Props){
  const t=useTranslations('BrowserWorkspace');
  const callbacks=useRef({onList,assertCurrent,onClose});
  useLayoutEffect(()=>{callbacks.current={onList,assertCurrent,onClose};});
  const alive=useRef(true),epoch=useRef(0),requested=useRef(false),seen=useRef(new Set<string>());
  const [query,setQuery]=useState(''),[files,setFiles]=useState<WorkspaceLibraryFile[]>([]),[cursor,setCursor]=useState<string|null>(null);
  const [busy,setBusy]=useState(true),[error,setErrorKey]=useState(''),[retry,setRetry]=useState(0);
  const [failedImages,setFailedImages]=useState(new Set<string>());

  useEffect(()=>{
    const sequence=epoch;alive.current=true;
    const hide=()=>{if(document.visibilityState==='hidden')callbacks.current.onClose();};
    document.addEventListener('visibilitychange',hide);
    return()=>{alive.current=false;sequence.current++;document.removeEventListener('visibilitychange',hide);};
  },[]);

  useEffect(()=>{
    const sequence=epoch,request=++sequence.current;requested.current=true;seen.current.clear();
    const timer=window.setTimeout(()=>{
      setBusy(true);setErrorKey('');setFiles([]);setCursor(null);setFailedImages(new Set());
      void callbacks.current.onList({search:query.trim()||undefined}).then(page=>{
        callbacks.current.assertCurrent();if(!alive.current||request!==epoch.current)return;
        setFiles(page.files.filter(file=>file.kind==='image'));setCursor(page.nextCursor);
      }).catch(cause=>{
        if(!alive.current||request!==epoch.current)return;
        setFiles([]);setCursor(null);setErrorKey([401,403,404].includes(cause?.status)?'permissionLost':'loadFailed');
      }).finally(()=>{if(alive.current&&request===epoch.current){setBusy(false);requested.current=false;}});
    },query?250:0);
    return()=>{window.clearTimeout(timer);sequence.current++;};
  },[query,retry]);

  async function more(){
    if(!cursor||requested.current)return;
    const request=epoch.current,nextCursor=cursor;
    requested.current=true;setBusy(true);setErrorKey('');
    try{
      if(seen.current.has(nextCursor))throw new Error('Repeated library page');
      const page=await callbacks.current.onList({cursor:nextCursor,search:query.trim()||undefined});
      callbacks.current.assertCurrent();if(!alive.current||request!==epoch.current)return;
      if(page.nextCursor===nextCursor||page.nextCursor&&seen.current.has(page.nextCursor))throw new Error('Repeated library page');
      seen.current.add(nextCursor);
      setFiles(previous=>[...previous,...page.files.filter(file=>file.kind==='image'&&!previous.some(existing=>existing.id===file.id))]);
      setCursor(page.nextCursor);
    }catch(cause){
      if(!alive.current||request!==epoch.current)return;
      if([401,403,404].includes((cause as {status?:number})?.status??0)){setFiles([]);setCursor(null);setErrorKey('permissionLost');}
      else setErrorKey('loadFailed');
    }finally{if(alive.current&&request===epoch.current){setBusy(false);requested.current=false;}}
  }

  return <MessagingDialog open title={t('chooseProjectImage')} onClose={onClose} className={styles.mediaPicker}>
    <p className={styles.hint}>{t('projectImageHint')}</p>
    <label className={styles.imageSearch}><Search size={18}/><span className="sr-only">{t('searchProjectImages')}</span><input type="search" value={query} onChange={event=>{epoch.current++;setFiles([]);setCursor(null);setBusy(true);setQuery(event.target.value);}} placeholder={t('searchProjectImages')}/></label>
    {error&&<div role="alert" className={styles.error}>{t(error)}<button type="button" disabled={busy} onClick={()=>setRetry(n=>n+1)}>{t('refresh')}</button></div>}
    <div className={styles.imageChoices}>{files.map((file,index)=><button key={file.id} type="button" disabled={busy||failedImages.has(file.id)} onClick={()=>{try{assertCurrent();onSelect(file);}catch{setErrorKey('permissionLost');setFiles([]);setCursor(null);}}}>
      {failedImages.has(file.id)?<span>{t('boardImageFailed')}</span>:<MediaImage src={imageSource(file.id)} alt="" width={280} height={180} unoptimized onError={()=>setFailedImages(previous=>new Set(previous).add(file.id))}/>}
      <span>{/^[a-f0-9]{64}\.(png|jpe?g|webp)$/i.test(file.title)?t('projectImageNumber',{number:index+1}):file.title}</span><ImagePlus size={18} aria-hidden="true"/>
    </button>)}</div>
    {busy&&<p role="status" className={styles.hint}>{t('loading')}</p>}
    {!busy&&!error&&!files.length&&<p className={styles.emptyMessage}>{t(cursor?'moreProjectImages':'noProjectImages')}</p>}
    {!!failedImages.size&&<button type="button" disabled={busy} onClick={()=>setRetry(n=>n+1)}>{t('refresh')}</button>}
    {cursor&&<button type="button" disabled={busy} onClick={()=>void more()}>{t('moreFiles')}</button>}
  </MessagingDialog>;
}

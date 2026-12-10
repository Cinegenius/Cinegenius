"use client";
import {useEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {Check,Upload,X} from 'lucide-react';
import s from './WorkspaceMoodboardWorkflow.module.css';
type Entry={file:File;state:'waiting'|'done'|'failed';id:string};
/** Files stay in memory. Each failed item retries the same existing upload receipt. */
export default function WorkspaceMoodboardImports({files,onImport,onClose,onPending,disabled}:{files:File[];onImport:(file:File,resume:boolean)=>Promise<void>;onClose:()=>void;onPending:(value:boolean)=>void;disabled:boolean}){
 const t=useTranslations('MoodboardWorkflow'),[entries,setEntries]=useState<Entry[]>(()=>files.map(file=>({file,state:'waiting',id:crypto.randomUUID()}))),[running,setRunning]=useState(false),[current,setCurrent]=useState('');const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const remaining=entries.some(e=>e.state!=='done');useEffect(()=>{onPending(remaining);return()=>onPending(false);},[remaining,onPending]);
 async function run(){if(lock.current||disabled)return;lock.current=true;setRunning(true);for(const entry of entries){if(entry.state==='done')continue;setCurrent(entry.id);try{await onImport(entry.file,entry.state==='failed');if(!alive.current)return;setEntries(rows=>rows.map(r=>r.id===entry.id?{...r,state:'done'}:r));}catch{if(alive.current)setEntries(rows=>rows.map(r=>r.id===entry.id?{...r,state:'failed'}:r));break;}}lock.current=false;if(alive.current){setRunning(false);setCurrent('');}}
 return <section className={s.imports} aria-label={t('importQueue')}><header><h2>{t('importQueue')}</h2><button disabled={running} aria-label={t('close')} onClick={onClose}><X size={18}/></button></header><p>{t('importHint')}</p><ul>{entries.map(e=><li key={e.id}><span>{e.file.name}</span><span role="status">{e.state==='done'?<Check size={17}/>:current===e.id?t('uploading'):t(e.state==='failed'?'retryNeeded':'waiting')}</span>{!running&&e.state!=='done'&&<button aria-label={t('removeImport',{name:e.file.name})} onClick={()=>setEntries(rows=>rows.filter(r=>r.id!==e.id))}><X size={16}/></button>}</li>)}</ul><button disabled={running||disabled||!remaining} onClick={()=>void run()}><Upload size={17}/>{t(entries.some(e=>e.state==='failed')?'retry':'importAll')}</button>{!remaining&&<button onClick={onClose}>{t('done')}</button>}</section>;
}

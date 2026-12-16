'use client';
import {useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {Link2,Loader2} from 'lucide-react';
import type {WebsiteEvent,WebsiteSnapshot} from '@/lib/website-sync/source';
import WebsiteEvents from './WebsiteEvents';
type Source={sourceUrl:string;enabled:boolean;revision:number;events:WebsiteEvent[];checkedAt:string|null;succeededAt:string|null;error:string|null;hasWebhook:boolean;intervalDays?:number};
const button='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm text-text-primary disabled:opacity-50';
export default function WebsiteConnection({organizationId,companyId,website,approved}:({organizationId:string;companyId?:never}|{companyId:string;organizationId?:never}) & {website:string;approved:boolean}) {
 const t=useTranslations('WebsiteSync'),companyText=useTranslations('CompanyWebsiteSync'),locale=useLocale();
 const id=companyId??organizationId,endpoint=companyId?'/api/companies/website':'/api/organizations/website',ownerKey=companyId?'companyId':'organizationId';
 const [intervalDays,setIntervalDays]=useState(7);
 const [source,setSource]=useState<Source|null>(null),[url,setUrl]=useState(website),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setErrorKey]=useState(''),[consent,setConsent]=useState(false),[preview,setPreview]=useState<WebsiteSnapshot|null>(null),[secret,setSecret]=useState<{token:string;url:string}|null>(null),[reload,setReload]=useState(0);
 const operation=useRef(false),controller=useRef<AbortController|null>(null);
 useEffect(()=>{const c=new AbortController();controller.current=c;fetch(`${endpoint}?${ownerKey}=${encodeURIComponent(id)}`,{cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw new Error('load');return r.json();}).then(data=>{if(!c.signal.aborted){setSource(data.source);setIntervalDays(data.source?.intervalDays??7);setUrl(data.source?.sourceUrl||website);}}).catch(()=>{if(!c.signal.aborted)setErrorKey('problem');}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();},[id,endpoint,ownerKey,website,reload]);
 const act=async(action:string)=>{
  if(operation.current||loading)return;if(action==='disconnect'&&!window.confirm(t('removeConfirm')))return;
  operation.current=true;setBusy(true);setErrorKey('');const c=new AbortController();controller.current?.abort();controller.current=c;
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},signal:c.signal,body:JSON.stringify({[ownerKey]:id,action,revision:source?.revision??0,sourceUrl:url,consent,...(companyId?{intervalDays,previewHash:preview?.hash}:{})})});const result=await response.json();
   if(!response.ok)throw new Error(result.error||'problem');if(c.signal.aborted)return;
   if(result.preview){setPreview(result.preview);setUrl(result.preview.sourceUrl);}else{setSource(result.source);setPreview(null);setConsent(false);setSecret(result.token?{token:result.token,url:result.webhookUrl}:null);}
  }catch(e){if(!c.signal.aborted){const code=e instanceof Error?e.message:'';setErrorKey(code==='approval'?'approval':code==='conflict'?'conflict':code==='rate'?'rate':code==='source_url'?'invalid':code.startsWith('source_')?'unsupported':'problem');}}
  finally{if(!c.signal.aborted){operation.current=false;setBusy(false);}}
 };
 useEffect(()=>()=>controller.current?.abort(),[]);
 return <section className="mt-6 min-w-0 rounded-2xl border border-border bg-bg-secondary p-4 sm:p-5" aria-labelledby={`website-${id}`}>
  <h2 id={`website-${id}`} className="flex items-center gap-2 text-lg font-semibold text-text-primary"><Link2 size={21} className="text-gold"/>{t('title')}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-text-secondary">{companyId?companyText('description'):t('description')}</p>
  {loading?<p role="status" className="mt-3 flex items-center gap-2 text-sm text-text-muted"><Loader2 size={16} className="animate-spin"/>{t('loading')}</p>:<>
   {source&&<p className="mt-3 text-sm text-gold">{t(source.enabled?'active':'paused')}{source.checkedAt&&` · ${t('lastCheck')}: ${new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'}).format(new Date(source.checkedAt))}`}</p>}
   {!approved&&<p className="mt-3 text-sm text-text-secondary">{companyId?companyText('approval'):t('approval')}</p>}
   {(source?.error||error)&&<p role="alert" className="mt-3 text-sm text-red-400">{companyId&&error==='approval'?companyText('approval'):t(error||'problem')}</p>}
   <label className="mt-4 block text-sm text-text-secondary">{t('url')}<input type="url" value={url} disabled={busy||!approved} onChange={e=>{setUrl(e.target.value);setPreview(null);setConsent(false);}} className="mt-2 min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 py-2 text-text-primary"/></label>
   {companyId&&<div className="mt-4 flex flex-wrap items-end gap-3"><label className="block min-w-0 max-w-full text-sm text-text-secondary">{companyText('interval')}<select disabled={busy||!approved} value={intervalDays} onChange={e=>setIntervalDays(Number(e.target.value))} className="mt-2 block min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 text-text-primary">{[3,7,14,28].map(days=><option key={days} value={days}>{companyText('everyDays',{days})}</option>)}</select></label>{source&&source.intervalDays!==intervalDays&&<button type="button" className={button} disabled={busy||!approved} onClick={()=>void act('schedule')}>{companyText('saveInterval')}</button>}</div>}
   <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={button} disabled={busy||!approved||!url} onClick={()=>void act('preview')}>{busy&&<Loader2 size={16} className="animate-spin"/>}{t('preview')}</button>
    {source?.enabled&&<><button type="button" className={button} disabled={busy} onClick={()=>void act('sync')}>{t('refresh')}</button><button type="button" className={button} disabled={busy} onClick={()=>void act('pause')}>{t('pause')}</button></>}
    {source&&<button type="button" className={button} disabled={busy} onClick={()=>void act('disconnect')}>{t('remove')}</button>}
    {error&&<button type="button" className={button} disabled={busy} onClick={()=>{setLoading(true);setErrorKey('');setReload(n=>n+1);}}>{t('refresh')}</button>}
   </div>
   {preview&&<div className="mt-4"><p className="mb-3 text-sm text-gold">{t('ready',{count:preview.events.length})}</p><WebsiteEvents events={preview.events}/><label className="mt-4 flex min-h-11 items-start gap-3 text-sm text-text-secondary"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0"/>{companyId?companyText('consent'):t('consent')}</label><button type="button" disabled={busy||!consent} onClick={()=>void act('connect')} className={`${button} mt-3 bg-gold text-black`}>{t('activate')}</button></div>}
   {source?.enabled&&<details className="mt-4"><summary className="flex min-h-11 cursor-pointer items-center text-sm text-gold">{t('push')}</summary><p className="max-w-3xl text-sm leading-6 text-text-secondary">{companyId?companyText('pushHelp'):t('pushHelp')}</p><div className="mt-3 flex flex-wrap gap-2"><a download href="/integrations/cinegenius-school-sync.zip" className={button}>{t('download')}</a><button type="button" className={button} disabled={busy} onClick={()=>void act('token')}>{t('token')}</button></div>{secret&&<div className="mt-3 space-y-2"><p className="text-sm text-text-secondary">{t('tokenWarning')}</p><label className="block text-sm text-text-secondary">{t('connectionUrl')}<input readOnly value={secret.url} onFocus={e=>e.target.select()} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-primary px-3 text-text-primary"/></label><label className="block text-sm text-text-secondary">{t('token')}<input readOnly autoComplete="off" value={secret.token} onFocus={e=>e.target.select()} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-primary px-3 font-mono text-text-primary"/></label></div>}</details>}
  </>}
 </section>;
}

'use client';
import CompanyServiceImport from './CompanyServiceImport';
import {isServiceCsv} from '@/lib/company-service-import';
import CompanyCatalogEditor from './CompanyCatalogEditor';
import CompanyCatalogPhotos from './CompanyCatalogPhotos';
import MediaImage from '@/components/MediaImage';
import CompanyCatalogMapping, { catalogCategoryTitle } from './CompanyCatalogMapping';
import {inspectCatalogMapping} from '@/lib/company-catalog-mapping';
import {useEffect,useRef,useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import {MapPin} from 'lucide-react';
import Link from 'next/link';
import CurrencySelect from '@/components/CurrencySelect';
import OfferModerationStatus from '@/components/OfferModerationStatus';
import {decodeCatalogFile} from '@/lib/company-catalog-file';
import {CATALOG_COLUMNS,COMPANY_CATALOG_FILE_BYTES,parseCatalogCsv,type CatalogEquipment,type CatalogIssue} from '@/lib/company-catalog';
import {DEPARTMENTS} from '@/lib/marketplaceCategories';

type Summary={limits:{catalog:number;marketplace:number;storage:number;plan:string};published:number;total:number;selected:string[];service_selected?:number;categories:string[]};
type Preview={revision:string;created:number;updated:number;unchanged:number;ignored:string[];sample:Array<{name:string;catalog_reference:string;category:string;catalog_mode:string}>};
class CatalogRequestError extends Error {
 readonly status:number;
 readonly issues:CatalogIssue[];
 constructor(status:number,message:string,issues:CatalogIssue[]=[]){
  super(message);
  this.status=status;
  this.issues=issues;
 }
}
type ManagerProps={companyId:string;slug:string;canEdit:boolean;showMapInvite:boolean};
export default function CompanyCatalogManager(props:ManagerProps){
 const {userId}=useAuth();return userId?<Manager key={`${userId}:${props.companyId}`} {...props} account={userId}/>:null;
}
function Manager({companyId,slug,canEdit,showMapInvite,account}:ManagerProps&{account:string}){
 const t=useTranslations('CompanyCatalog'),ui=useTranslations(),taxonomy=useTranslations('MarketplaceCatalog');
 const [data,setData]=useState<CatalogEquipment[]>([]),[summary,setSummary]=useState<Summary|null>(null),[count,setCount]=useState(0),[q,setQ]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(0),[refresh,setRefresh]=useState(0),[loadedKey,setLoadedKey]=useState('');
 const [editing,setEditing]=useState<CatalogEquipment|null>(null),[importOpen,setImportOpen]=useState(false);
 const [serviceFile,setServiceFile]=useState<{text:string;name:string;generation:number}>();
 const servicePanel=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(serviceFile)servicePanel.current?.scrollIntoView({block:'start'});},[serviceFile]);
 const [addingPhotos,setAddingPhotos]=useState(false);
 const [defaultMode,setDefaultMode]=useState('rent'),[defaultCurrency,setDefaultCurrency]=useState('EUR');
 const defaults={mode:defaultMode,currency:defaultCurrency};
 const [csv,setCsv]=useState(''),[filename,setFilename]=useState(''),[preview,setPreview]=useState<Preview|null>(null),[issues,setIssues]=useState<CatalogIssue[]>([]),[acceptIgnored,setAcceptIgnored]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [csvError,setCsvError]=useState(''),[previewLoading,setPreviewLoading]=useState(false);
 const [originalCsv,setOriginalCsv]=useState('');
 const [mapping,setMapping]=useState<ReturnType<typeof inspectCatalogMapping>|null>(null);
 const [mappingOpen,setMappingOpen]=useState(false);
 const [mappingVersion,setMappingVersion]=useState(0);
 const fileInput=useRef<HTMLInputElement>(null);
 const feedback=useRef<HTMLDivElement>(null),saved=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{
  if(!importOpen||(!preview&&!csvError))return;
  const target=feedback.current;
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'start'});
 },[preview,csvError,importOpen]);
 const fileGeneration=useRef(0),alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const key=new URLSearchParams({scope:'manage',company:companyId,q,status,page:String(page)}).toString();
 useEffect(()=>{const controller=new AbortController();const timer=setTimeout(()=>{
  fetch(`/api/company-catalog?${key}`,{signal:controller.signal,cache:'no-store'}).then(async r=>{const b=await r.json();if(!r.ok)throw new Error(b.error);return b;}).then(b=>{if(!controller.signal.aborted){setData(b.data);setSummary(b.summary);setCount(b.count);setLoadedKey(key);}}).catch(()=>{if(!controller.signal.aborted)setError(t('unavailable'));});
 },180);return()=>{clearTimeout(timer);controller.abort();};},[key,refresh,t]);
 async function post(payload:Record<string,unknown>){
  const r=await fetch('/api/company-catalog',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({company_id:companyId,account,...payload}),signal:AbortSignal.timeout(60_000)});
  const b=await r.json().catch(()=>null);
  if(!r.ok||!b)throw new CatalogRequestError(r.status,b?.error??t('unavailable'),b?.issues);
  return b;
 }
 async function action(work:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await work();}catch(e){if(alive.current)setError(e instanceof Error?e.message:t('unavailable'));}finally{if(alive.current)setBusy(false);}}
 function resetPreview(){
  setPreview(null);setIssues([]);setCsvError('');setAcceptIgnored(false);setMapping(null);setMappingOpen(false);
 }
 async function previewCsv(file?:File,reviewedCsv?:string){
  const generation=++fileGeneration.current;
  const current=()=>alive.current&&generation===fileGeneration.current;
  resetPreview();setNotice('');setPreviewLoading(true);setBusy(true);
  let text=reviewedCsv??csv;
  try{
   if(file){
    setCsv('');setOriginalCsv('');setFilename('');text='';
    if(!/\.(csv|tsv|txt)$/i.test(file.name)||!file.size||file.size>COMPANY_CATALOG_FILE_BYTES){
     setCsvError(t('csvFileHelp'));return;
    }
    const bytes=await file.arrayBuffer();
    if(!current())return;
    try{text=decodeCatalogFile(new Uint8Array(bytes));}
    catch{setCsvError(t('csvFileHelp'));return;}
    if(isServiceCsv(text)){
     setServiceFile({text,name:file.name,generation});
     if(fileInput.current)fileInput.current.value='';
     setImportOpen(false);
     return;
    }
    setServiceFile(undefined);
    setFilename(file.name);setOriginalCsv(text);
   }
   setCsv(text);
   // Revalidate locally after a change of defaults, before sending catalog data.
   const parsed=parseCatalogCsv(text,undefined,defaults);
   if(parsed.issues.length||parsed.ignored.length){
    const proposed=inspectCatalogMapping(text);
    if(proposed.categories.length||(proposed.headers.length&&proposed.available.length)){
     setMappingVersion(generation);setMapping(proposed);
     setMappingOpen(parsed.issues.length>0);
    }
   }
   if(parsed.issues.length){
    if(fileInput.current)fileInput.current.value='';
    setIssues(parsed.issues);setCsvError(t('csvFixRows'));return;
   }
   const result=await post({action:'preview',csv:text,defaults});
   if(current())setPreview(result);
  }catch(e){
   if(current())showCsvError(e);
  }finally{
   if(current()){
    if(!text&&fileInput.current)fileInput.current.value='';
    setPreviewLoading(false);setBusy(false);
   }
  }
 }
 function showCsvError(e:unknown){
  if(e instanceof CatalogRequestError){
   if(e.status===409||e.status===422)resetPreview();
   if(e.status===422&&fileInput.current)fileInput.current.value='';
   if(e.issues.length){setIssues(e.issues);setCsvError(t('csvFixRows'));return;}
   if(e.status===409){setCsvError(e.message);return;}
   if(e.status===413){setCsvError(t('csvFileHelp'));return;}
  }
  setCsvError(t('unavailable'));
 }
 async function confirmImport(){
  if(busy||!preview||(preview.ignored.length&&!acceptIgnored))return;
  setBusy(true);setCsvError('');setNotice('');
  try{
   const result=await post({action:'import',csv,defaults,revision:preview.revision,acceptIgnored});
   if(!alive.current)return;
   resetPreview();setCsv('');setOriginalCsv('');setFilename('');
   if(fileInput.current)fileInput.current.value='';
   setQ('');setStatus('');setPage(0);
   const counts=t('previewCounts',{created:result.created,updated:result.updated,unchanged:result.unchanged});
   setNotice(result.created||result.updated?`${t('saved')} · ${counts}`:counts);
   setRefresh(n=>n+1);
   window.requestAnimationFrame(()=>saved.current?.scrollIntoView({block:'center'}));
  }catch(e){
   if(alive.current)showCsvError(e);
  }finally{
   if(alive.current)setBusy(false);
  }
 }
 const control='min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary';
 const buttonBase='inline-flex min-h-11 max-w-full items-center justify-center rounded-xl border border-border px-4 py-2 text-center text-sm font-medium whitespace-normal [overflow-wrap:anywhere] disabled:opacity-50';
 const button=`${buttonBase} text-gold`;
 return <section className="min-w-0 space-y-6">
  <header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-semibold">{t('title')}</h2><Link className={button} href={`/companies/${encodeURIComponent(slug)}#catalog`}>{t('publicCatalog')} ↗</Link></header>
  {summary&&<div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-border bg-bg-secondary p-4"><p className="text-sm text-text-muted">{t('published')}</p><p className="text-xl font-semibold">{summary.published} / {summary.limits.catalog}</p></div><div className="rounded-xl border border-border bg-bg-secondary p-4"><p className="text-sm text-text-muted">{t('marketplace')}</p><p className="text-xl font-semibold">{summary.selected.length + (summary.service_selected ?? 0)} / {summary.limits.marketplace}</p></div></div>}
  {canEdit&&!editing&&!addingPhotos&&<div className="flex flex-wrap gap-3">
   <button type="button" disabled={busy} className={`${buttonBase} bg-gold text-bg-primary max-sm:w-full`} onClick={()=>{setNotice('');setAddingPhotos(true);}}>{ui('FundusCompany.start')}</button>
   <button type="button" disabled={busy} className={`${button} max-sm:w-full`} onClick={()=>setEditing({id:crypto.randomUUID(),name:'',category:''})}>{t('newItem')}</button>
  </div>}
  {canEdit&&addingPhotos&&<CompanyCatalogPhotos categories={summary?.categories} companyId={companyId} account={account}
   onClose={()=>setAddingPhotos(false)} onSaved={complete=>{
    setQ('');setStatus('draft');setPage(0);setLoadedKey('');setRefresh(n=>n+1);
    if(complete){setAddingPhotos(false);setNotice(ui('FundusCompany.saved'));window.requestAnimationFrame(()=>saved.current?.scrollIntoView({block:'center'}));}
   }}/>}
  {canEdit&&editing&&<CompanyCatalogEditor categories={summary?.categories} key={editing.id} companyId={companyId} account={account} item={editing} onSaved={()=>{
   setEditing(null);setRefresh(n=>n+1);setNotice(t('saved'));
   if(showMapInvite&&!csv&&summary?.total===0)window.requestAnimationFrame(()=>saved.current?.scrollIntoView({block:'center'}));
  }} onClose={()=>setEditing(null)}/>}
  {canEdit&&<div ref={servicePanel} className="scroll-mt-24">
   <CompanyServiceImport key={serviceFile?.generation??0} account={account} companyId={companyId} initial={serviceFile} onSaved={()=>setRefresh(n=>n+1)}/>
  </div>}
  {canEdit&&<details data-ph-no-capture data-sentry-mask className="min-w-0 rounded-xl border border-border bg-bg-secondary p-4" open={importOpen} onToggle={e=>setImportOpen(e.currentTarget.open)}>
   <summary className="min-h-11 cursor-pointer font-semibold">{t('importTitle')}</summary>
   <div className="space-y-4 pt-3"><p className="max-w-3xl text-sm leading-6 text-text-secondary">{t('importHelp')}</p>
    <a className={button} href={`/api/company-catalog?${new URLSearchParams({scope:'manage',company:companyId,template:'1'})}`} download>{t('template')}</a>
    <details><summary className="min-h-11 cursor-pointer text-sm text-gold">{t('categoryCodes')}</summary><ul className="max-h-60 overflow-y-auto space-y-2 text-xs text-text-secondary">{DEPARTMENTS.filter(d=>d.id!=='dienstleistungen').flatMap(d=>d.groups).map(g=><li key={g.id}>{catalogCategoryTitle(g.id,taxonomy)}: <code>{g.id}</code></li>)}</ul></details>
    <label className="block space-y-2 text-sm"><span>{t('file')}</span><input ref={fileInput} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" disabled={busy} onChange={e=>{
     const file=e.currentTarget.files?.[0];
     if(file)void previewCsv(file);
    }} className="block min-h-11 max-w-full file:mr-3 file:rounded-xl file:border file:border-border file:bg-bg-primary file:px-4 file:py-3 file:text-text-primary"/></label>
    {filename&&<p className="break-all text-xs text-text-muted">{filename}</p>}
    <div className="space-y-2"><p className="text-sm text-text-muted">{t('importDefaults')}</p><div className="grid gap-3 sm:grid-cols-2">
     <label className="min-w-0 text-sm">{ui('MarketplaceOffer.mode')}<select className={control} disabled={busy} value={defaultMode} onChange={e=>{setDefaultMode(e.target.value);if(csv)resetPreview();}}><option value="rent">{ui('MarketplaceOffer.rent')}</option><option value="sale">{ui('MarketplaceOffer.sale')}</option><option value="both">{ui('MarketplaceOffer.both')}</option></select></label>
     <fieldset className="min-w-0" disabled={busy}><CurrencySelect value={defaultCurrency} onChange={value=>{setDefaultCurrency(value);if(csv)resetPreview();}}/></fieldset>
    </div></div>
    {previewLoading&&<p role="status" className="text-sm">{t('csvPreviewLoading')}</p>}
    <div ref={feedback} tabIndex={-1} className="scroll-mt-24 space-y-3 [overflow-wrap:anywhere]">
     {csv&&originalCsv!==csv&&<button type="button" className={button} disabled={busy}
      onClick={()=>void previewCsv(undefined,originalCsv)}>{t('aiReset')}</button>}
     {mapping&&!previewLoading&&<div className="min-w-0 rounded-xl border border-border bg-bg-primary/40 px-3">
      <button type="button" disabled={busy} aria-expanded={mappingOpen}
       className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-start text-sm font-semibold text-gold"
       onClick={()=>setMappingOpen(open=>!open)}>
       {t('aiTitle')}<span aria-hidden="true">{mappingOpen?'−':'+'}</span>
      </button>
      {mappingOpen&&<div className="pb-3">
       <CompanyCatalogMapping key={mappingVersion} account={account} companyId={companyId} csv={csv} mapping={mapping}
        onApply={text=>void previewCsv(undefined,text)}/>
      </div>}
     </div>}
     {csvError&&<div role="alert" className="space-y-2 text-sm">
      <p className="font-semibold">{mapping && issues.length ? t('aiFixRows') : csvError}</p>
      {issues.length>0&&<ul className="max-h-48 space-y-2 overflow-y-auto">{issues.map((issue,i)=><li key={i}>{t('rowIssue',{row:issue.row,field:CATALOG_COLUMNS.some(key=>key===issue.field)?t(`aiFields.${issue.field}`):issue.field||'CSV'})} · {t(`issues.${issue.code}`)}</li>)}</ul>}
     </div>}
     {csv&&!mappingOpen&&!preview&&!previewLoading&&!issues.length&&<button type="button" disabled={busy} className={button} onClick={()=>void previewCsv()}>{t('preview')}</button>}
     {preview&&!mappingOpen&&<div className="space-y-3 rounded-xl border border-gold/30 bg-gold/5 p-3 sm:p-4">
      <h3 className="font-semibold">{t('preview')}</h3>
      <p className="text-sm">{t('previewCounts',{created:preview.created,updated:preview.updated,unchanged:preview.unchanged})}</p>
      <ul tabIndex={0} aria-label={t('preview')} className="max-h-36 space-y-2 overflow-y-auto text-sm text-text-secondary">{preview.sample.map(row=><li key={row.catalog_reference}>{row.catalog_reference} · {row.name}<span className="block text-xs text-text-muted">{catalogCategoryTitle(row.category,taxonomy)} · {row.catalog_mode==='sale'?ui('MarketplaceOffer.sale'):row.catalog_mode==='both'?ui('MarketplaceOffer.both'):ui('MarketplaceOffer.rent')}</span></li>)}</ul>
      {preview.updated>0&&<p className="text-sm font-semibold">{t('csvUpdateWarning')}</p>}
      {preview.created+preview.updated>0&&<p className="text-sm">{t('csvPreviewHelp')}</p>}
      {preview.ignored.length>0&&<label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 h-5 w-5 shrink-0 accent-gold" type="checkbox" disabled={busy} checked={acceptIgnored} onChange={e=>setAcceptIgnored(e.target.checked)}/><span>{t('ignoredConfirm')} {preview.ignored.join(', ')}</span></label>}
      <button type="button" disabled={busy||(preview.ignored.length>0&&!acceptIgnored)} className={`${buttonBase} w-full bg-gold text-bg-secondary sm:w-auto`} onClick={()=>void confirmImport()}>{t('importSave')}</button>
      {preview.created+preview.updated>0&&<p className="text-sm text-text-secondary">{t('reviewHelp')}</p>}
     </div>}
    </div>
   </div>
  </details>}
  {error&&<div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-400"><p>{error}</p><button className={button} onClick={()=>{setError('');setRefresh(n=>n+1);}}>{t('retry')}</button></div>}{notice&&<p ref={saved} role="status" className="text-sm text-gold">{notice}</p>}
  {canEdit&&showMapInvite&&!editing&&!addingPhotos&&!busy&&!csv&&<aside className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-bg-secondary p-4 [overflow-wrap:anywhere]">
   <div className="min-w-0 flex-1 basis-72">
    <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary"><MapPin aria-hidden="true" className="shrink-0 text-gold" size={17}/>{t('mapInvite')}</h3>
    <p className="mt-1 text-sm leading-6 text-text-secondary">{t('mapInviteHint')}</p>
   </div>
   <Link className={button} href={`/company-setup?company_id=${encodeURIComponent(companyId)}&focus=map`}>{t('mapSettings')}</Link>
  </aside>}
  <div className="grid gap-3 sm:grid-cols-2"><label className="min-w-0 text-sm text-text-secondary">{t('searchLabel')}<input type="search" className={control} value={q} onChange={e=>{setQ(e.target.value);setPage(0);}}/></label><label className="min-w-0 text-sm text-text-secondary">{t('status')}<select className={control} value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="">{ui('common.all')}</option><option value="published">{t('published')}</option><option value="draft">{t('unpublished')}</option></select></label></div>
  {loadedKey!==key?<p role="status">{ui('MarketplaceNavigation.loading')}</p>:<><p className="text-sm text-text-muted">{ui('props.results',{count})}</p><div className="space-y-3">
   {data.map(item=><article key={item.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-bg-secondary p-4">
    {item.images?.[0]&&<MediaImage src={item.images[0]} alt="" width={68} height={80} className="h-20 w-[68px] rounded-lg bg-bg-primary object-contain" loading="lazy"/>}
    <div className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]"><h3 className="break-words font-semibold">{item.name}</h3><p className="mt-1 text-xs text-text-muted">{item.catalog_reference&&item.catalog_reference!==item.id&&item.catalog_reference+' · '}{catalogCategoryTitle(item.category,taxonomy)}</p><OfferModerationStatus item={item}/></div>
    {canEdit&&<div className="flex flex-wrap items-center gap-3"><button className={button} disabled={busy||!!editing||addingPhotos} onClick={()=>{setEditing(item);window.requestAnimationFrame(()=>document.querySelector('[data-catalog-editor]')?.scrollIntoView({block:'start',behavior:'smooth'}));}}>{t('editItem')}</button><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-gold" disabled={busy} checked={summary?.selected.includes(item.id)??false} onChange={e=>{const selected=e.target.checked;void action(async()=>{await post({action:'select',id:item.id,selected});if(alive.current)setRefresh(n=>n+1);});}}/>{t('marketplace')}</label>
     {item.published&&<button className={button} disabled={busy} onClick={()=>void action(async()=>{await post({action:'hide',id:item.id,revision:item.content_revision});if(alive.current)setRefresh(n=>n+1);})}>{ui('OfferModeration.hide')}</button>}
     {!item.published&&item.moderation_status!=='pending'&&<button className={button} disabled={busy} onClick={()=>void action(async()=>{const r=await fetch(`/api/company-equipment/${encodeURIComponent(item.id)}/submit`,{method:'POST'});const b=await r.json();if(!r.ok)throw new Error(b.error??t('unavailable'));if(alive.current)setRefresh(n=>n+1);})}>{t('submit')}</button>}
    </div>}
   </article>)}
  </div><div className="flex flex-wrap justify-between gap-3"><button className={button} disabled={page===0||busy} onClick={()=>setPage(n=>n-1)}>{t('previous')}</button><span className="self-center text-sm text-text-muted">{page+1} / {Math.max(1,Math.ceil(count/24))}</span><button className={button} disabled={(page+1)*24>=count||busy} onClick={()=>setPage(n=>n+1)}>{t('next')}</button></div></>}
 </section>;
}

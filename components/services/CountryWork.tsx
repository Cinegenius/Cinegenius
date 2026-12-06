"use client";
import {useEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import Link from 'next/link';
import {useUnsavedForm} from '@/lib/use-form-draft';
import {COUNTRY_ADMIN_RIGHTS} from '@/lib/country-admin';
export type CountryRight={country:string;rights:{kind:string;canDecide:boolean}[]};
const kinds=COUNTRY_ADMIN_RIGHTS;
const control='min-h-11 min-w-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm';
type Member={user_id:string;display_name:string|null;country:string;kind:string;active:boolean;can_decide:boolean};
export default function CountryWork({admin,rights}:{admin:boolean;rights:CountryRight[];account:string;onAccessChanged:()=>Promise<void>}){
 const t=useTranslations('CountryAdmin');
 return <section className="rounded-2xl border border-border bg-bg-secondary p-5"><h2 className="font-display text-2xl">{t(admin?'globalTitle':'countryTitle')}</h2><p className="mt-2 text-sm text-text-secondary">{t('intro')}</p><Link href="/services/admin" className={control+' mt-4 inline-flex items-center text-gold'}>{t('openWorkspace')}</Link>{!admin&&<p className="mt-2 text-xs text-text-muted">{rights.map(r=>r.country).join(' · ')}</p>}</section>;
}
export function CountryMembers({country,call,kindLabel,onChanged}:{country:string;call:(action:string,payload:Record<string,unknown>)=>Promise<unknown>;kindLabel:(kind:string)=>string;onChanged:()=>Promise<void>}){
 const t=useTranslations('ManagedServices');
 const [email,setEmail]=useState(''),[selected,setSelected]=useState<string[]>([]),[decide,setDecide]=useState(false);
 const [busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState('');
 const [rows,setRows]=useState<Member[]>([]),[page,setPage]=useState(0),[tick,setTick]=useState(0);
 const [loadError,setLoadError]=useState(''),[refreshError,setRefreshError]=useState('');
 const pending=useRef(false),generation=useRef(0);
 useUnsavedForm(busy||dirty);
 // The parent keys this form by country and account. Stop remaining grants on departure.
 useEffect(()=>{generation.current+=1;return()=>{generation.current+=1;};},[]);
 useEffect(()=>{
  let live=true;
  queueMicrotask(()=>{if(live){setRows([]);setLoadError('');}});
  void call('members',{country,page}).then(data=>{if(live)setRows(data as Member[]);}).catch(e=>{if(live)setLoadError(e instanceof Error?e.message:t('unavailable'));});
  return()=>{live=false;};
 },[call,country,page,tick,t]);
 function edited(){setDirty(true);setStatus('');setError('');}
 function choose(next:string[]){setSelected(next);edited();}
 async function refresh(version:number){
  setTick(n=>n+1);setRefreshError('');
  try{await onChanged();}catch{
   if(generation.current===version)setRefreshError(t('rightsRefreshFailed'));
  }
 }
 async function grant(){
  if(pending.current||!selected.length)return;
  pending.current=true;setBusy(true);setError('');setStatus('');
  const version=generation.current,requested=kinds.filter(kind=>selected.includes(kind));
  let completed=0;
  try{
   for(const kind of requested){
    if(generation.current!==version)return;
    await call('grant',{country,email,kind,canDecide:decide,active:true});
    if(generation.current!==version)return;
    completed+=1;
    setSelected(current=>current.filter(value=>value!==kind));
   }
  }catch(e){if(generation.current===version)setError(e instanceof Error?e.message:t('unavailable'));}
  finally{
   if(generation.current===version){
    if(completed){
     setStatus(t(completed===requested.length?'rightsGranted':'rightsPartlyGranted',{count:completed}));
     if(completed===requested.length)setDirty(false);
     await refresh(version);
    }
    if(generation.current===version){pending.current=false;setBusy(false);}
   }
  }
 }
 async function revoke(member:Member){
  if(pending.current)return;
  pending.current=true;setBusy(true);setError('');setStatus('');
  const version=generation.current;
  try{
   await call('grant',{country,userId:member.user_id,kind:member.kind,active:false,canDecide:false});
   if(generation.current===version){setStatus(t('saved'));await refresh(version);}
  }catch(e){if(generation.current===version)setError(e instanceof Error?e.message:t('unavailable'));}
  finally{if(generation.current===version){pending.current=false;setBusy(false);}}
 }
 return <details className="min-w-0 rounded-xl border border-border p-3">
  <summary className="min-h-11 cursor-pointer py-2 text-gold">{t('reviewAccess')}</summary>
  <p className="my-3 text-sm text-text-muted">{t('countryAccessHelp')}</p>
  <form className="space-y-3" onSubmit={e=>{e.preventDefault();void grant();}} onChange={edited}>
   <fieldset disabled={busy} className="min-w-0 space-y-4">
    <label className="block text-sm">{t('accountEmail')}<input type="email" required className={control+' block w-full'} value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <fieldset className="min-w-0">
     <legend className="text-sm font-medium">{t('reviewAreas')}</legend>
     <div className="my-2 flex flex-wrap gap-2">
      <button type="button" className={control+' text-gold disabled:opacity-50'} disabled={selected.length===kinds.length} onClick={()=>choose([...kinds])}>{t('selectAllAreas')}</button>
      <button type="button" className={control+' disabled:opacity-50'} disabled={!selected.length} onClick={()=>choose([])}>{t('clearAreas')}</button>
     </div>
     <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {kinds.map(kind=><label key={kind} className={'flex min-h-11 min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm '+(selected.includes(kind)?'border-gold bg-gold/10':'border-border')}>
       <input type="checkbox" className="h-4 w-4 shrink-0 accent-gold" value={kind} checked={selected.includes(kind)} onChange={e=>setSelected(current=>e.target.checked?[...current,kind]:current.filter(value=>value!==kind))}/>
       <span className="break-words">{kindLabel(kind)}</span>
      </label>)}
     </div>
     <p className="mt-2 text-sm text-text-muted" aria-live="polite">{t('areasSelected',{count:selected.length,total:kinds.length})}</p>
    </fieldset>
    <label className="block text-sm">{t('access')}<select aria-label={t('access')} className={'cg-form-select '+control+' block w-full'} value={decide?'decide':'view'} onChange={e=>setDecide(e.target.value==='decide')}><option value="view">{t('reviewOnly')}</option><option value="decide">{t('reviewDecide')}</option></select></label>
    <button type="submit" disabled={!selected.length} className={control+' text-gold disabled:opacity-50'}>{t(busy?'saving':'grant')}</button>
   </fieldset>
  </form>
  {status&&<p role="status" className="mt-3 text-sm text-gold">{status}</p>}
  {error&&<p role="alert" className="mt-3 text-sm">{error}</p>}
  {(loadError||refreshError)&&<div className="mt-3 text-sm"><p role="alert">{loadError||refreshError}</p><button type="button" disabled={busy} className={control} onClick={()=>void refresh(generation.current)}>{t('refresh')}</button></div>}
  <ul className="mt-3 divide-y divide-border">{rows.map(m=><li key={m.user_id+':'+m.kind} className="py-3 text-sm"><p className="break-words">{m.display_name||m.user_id} · {kindLabel(m.kind)} · {t(!m.active?'inactive':m.can_decide?'reviewDecide':'reviewOnly')}</p>{m.active&&<button type="button" disabled={busy} className={control+' mt-2'} onClick={()=>void revoke(m)}>{t('revoke')}</button>}</li>)}</ul>
  <div className="flex gap-2"><button className={control} type="button" disabled={busy||page===0} onClick={()=>setPage(n=>n-1)}>{t('previous')}</button><button className={control} type="button" disabled={busy||rows.length<50} onClick={()=>setPage(n=>n+1)}>{t('next')}</button></div>
 </details>;
}

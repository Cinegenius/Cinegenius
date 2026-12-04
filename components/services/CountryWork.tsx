"use client";
import {useEffect,useState} from 'react';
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
 const t=useTranslations('ManagedServices');const [email,setEmail]=useState(''),[kind,setKind]=useState('company'),[decide,setDecide]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[rows,setRows]=useState<Member[]>([]),[page,setPage]=useState(0),[tick,setTick]=useState(0),[saved,setSaved]=useState(false);
 useUnsavedForm(busy||Boolean(email)&&!saved);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live){setRows([]);setError('');}});void call('members',{country,page}).then(data=>{if(live)setRows(data as Member[]);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[call,country,page,tick]);
 async function save(payload:Record<string,unknown>){if(busy)return;setBusy(true);setError('');try{await call('grant',{country,...payload});setSaved(true);setTick(n=>n+1);await onChanged();}catch(e){setError(e instanceof Error?e.message:t('unavailable'));}finally{setBusy(false);}}
 return <details className="rounded-xl border border-border p-3"><summary className="min-h-11 cursor-pointer py-2 text-gold">{t('reviewAccess')}</summary><p className="my-3 text-sm text-text-muted">{t('accessHelp')}</p>
  <form className="space-y-3" onSubmit={e=>{e.preventDefault();void save({email,kind,canDecide:decide,active:true});}} onChange={()=>setSaved(false)}><fieldset disabled={busy} className="space-y-3">
   <label className="block text-sm">{t('accountEmail')}<input type="email" required className={control+' block w-full'} value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label className="block text-sm">{t('area')}<select aria-label={t('area')} className={'cg-form-select '+control+' block w-full'} value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(k=><option key={k} value={k}>{kindLabel(k)}</option>)}</select></label>
   <label className="block text-sm">{t('access')}<select aria-label={t('access')} className={'cg-form-select '+control+' block w-full'} value={decide?'decide':'view'} onChange={e=>setDecide(e.target.value==='decide')}><option value="view">{t('reviewOnly')}</option><option value="decide">{t('reviewDecide')}</option></select></label><button className={control+' text-gold'}>{t(busy?'saving':'grant')}</button></fieldset>
  </form>{saved&&<p role="status">{t('saved')}</p>}{error&&<div><p role="alert">{error}</p><button type="button" className={control} onClick={()=>setTick(n=>n+1)}>{t('refresh')}</button></div>}
  <ul className="mt-3 divide-y divide-border">{rows.map(m=><li key={m.user_id+':'+m.kind} className="py-3 text-sm"><p className="break-words">{m.display_name||m.user_id} · {kindLabel(m.kind)} · {t(!m.active?'inactive':m.can_decide?'reviewDecide':'reviewOnly')}</p>{m.active&&<button type="button" disabled={busy} className={control+' mt-2'} onClick={()=>void save({userId:m.user_id,kind:m.kind,active:false,canDecide:false})}>{t('revoke')}</button>}</li>)}</ul>
  <div className="flex gap-2"><button className={control} type="button" disabled={page===0} onClick={()=>setPage(n=>n-1)}>{t('previous')}</button><button className={control} type="button" disabled={rows.length<50} onClick={()=>setPage(n=>n+1)}>{t('next')}</button></div>
 </details>;
}

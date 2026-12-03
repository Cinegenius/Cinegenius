'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import Link from 'next/link';
import {COUNTRY_CODES} from '@/lib/places/countries';
import {countryName} from '@/lib/places/core';
import {useUnsavedForm} from '@/lib/use-form-draft';
import {useFormNavigation} from '@/contexts/FormDraftContext';
export type CountryRight={country:string;rights:{kind:string;canDecide:boolean}[]};
const kinds=['company','profile','location','market'];
const control='min-h-11 min-w-0 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm';
type Queue={rows:{id:string;title:string;kind:string;country:string|null;status:string}[];total:number;canDecide:boolean};
type Member={user_id:string;display_name:string|null;country:string;kind:string;active:boolean;can_decide:boolean};
export default function CountryWork({admin,rights,account,onAccessChanged}:{admin:boolean;rights:CountryRight[];account:string;onAccessChanged:()=>Promise<void>}){
 const t=useTranslations('ManagedServices'),labels=useTranslations('AdminReview'),status=useTranslations('OfferModeration'),locale=useLocale(),{leave}=useFormNavigation();
 const [country,setCountry]=useState(admin?'':rights[0]?.country??''),[kind,setKind]=useState(admin?'company':rights[0]?.rights[0]?.kind??'company'),[queue,setQueue]=useState<Queue|null>(null),[counts,setCounts]=useState<Record<string,number>>({}),[page,setPage]=useState(0),[error,setError]=useState(''),[tick,setTick]=useState(0),[revoked,setRevoked]=useState(false);
 const current=useRef(true);useEffect(()=>{current.current=true;return()=>{current.current=false;};},[]);
 const call=useCallback(async(action:string,payload:Record<string,unknown>)=>{const response=await fetch('/api/managed-services/country',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000),body:JSON.stringify({accountId:account,action,...payload})});const b=await response.json();if(!current.current)throw new Error(t('accountChanged'));if(!response.ok){if([401,403].includes(response.status)){setRevoked(true);setQueue(null);}throw new Error(b.error||t('unavailable'));}return b.data;},[account,t]);
 const permitted=admin?kinds:rights.find(r=>r.country===country)?.rights.map(r=>r.kind)??[];
 const permissionsKey=permitted.join(',');
 const kindLabel=(k:string)=>labels('types.'+(k==='company'?'company':k==='profile'?'profile':'listing'))+(k==='location'?` · ${t('location')}`:k==='market'?` · ${t('market')}`:'');
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live)setCounts({});});void Promise.all(permissionsKey.split(',').filter(Boolean).map(async k=>[k,(await call('queue',{country:country||null,kind:k,page:0})).total] as const)).then(rows=>{if(live)setCounts(Object.fromEntries(rows));}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[country,permissionsKey,tick,call]);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live){setQueue(null);setError('');}});void Promise.resolve().then(()=>call('queue',{country:country||null,kind,page})).then(q=>{if(live)setQueue(q);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[country,kind,page,tick,call]);
 if(revoked)return <p role="alert">{t('denied')}</p>;
 return <section className="space-y-4 rounded-2xl border border-border p-4" aria-label={t('countryTasks')}>
  <h2 className="font-display text-xl">{t('countryTasks')}</h2>
  <label className="block text-sm">{t('country')}<select aria-label={t('country')} className={control+' mt-2 w-full'} value={country} onChange={e=>{const value=e.target.value;leave(()=>{setCountry(value);setKind(admin?'company':rights.find(r=>r.country===value)?.rights[0]?.kind??'company');setPage(0);});}}>{admin&&<option value="">{t('allCountries')}</option>}{(admin?COUNTRY_CODES:rights.map(r=>r.country)).map(c=><option value={c} key={c}>{countryName(c,locale)}</option>)}</select></label>
  <nav className="grid gap-2 sm:grid-cols-2" aria-label={t('countryTasks')}>{permitted.map(k=><button type="button" key={k} aria-pressed={kind===k} className={control+' flex items-center justify-between gap-3 text-left'+(kind===k?' border-gold text-gold':'')} onClick={()=>leave(()=>{setKind(k);setPage(0);})}><span>{kindLabel(k)}</span><span>{counts[k]??'—'}</span></button>)}</nav>
  {error&&<p role="alert">{error}</p>}
  {!queue&&!error&&<p role="status">{t('loading')}</p>}
  {queue&&<><p className="text-sm text-text-muted">{t(queue.canDecide?'reviewDecide':'reviewOnly')}</p><ul className="divide-y divide-border">{queue.rows.map(row=><li className="flex flex-wrap items-center justify-between gap-3 py-3" key={row.kind+row.id}><div className="min-w-0"><strong className="block break-words">{row.title||labels('untitled')}</strong><span className="text-xs text-text-muted">{status('statuses.'+row.status)} · {row.country?countryName(row.country,locale):t('unassigned')}</span></div><Link href={`/services/review/${row.kind}/${row.id}`} className={control+' text-gold'}>{t('view')}</Link></li>)}</ul>{queue.rows.length===0&&<p className="text-sm text-text-muted">{t('empty')}</p>}</>}
  <div className="flex flex-wrap gap-2"><button type="button" className={control} onClick={()=>leave(()=>setTick(n=>n+1))}>{t('refresh')}</button><button type="button" className={control} disabled={page===0} onClick={()=>setPage(n=>n-1)}>{t('previous')}</button><button type="button" className={control} disabled={!queue||(page+1)*30>=queue.total} onClick={()=>setPage(n=>n+1)}>{t('next')}</button></div>
  {admin&&country&&<CountryMembers key={country} country={country} kindLabel={kindLabel} call={call} onChanged={onAccessChanged}/>}
 </section>;
}
function CountryMembers({country,call,kindLabel,onChanged}:{country:string;call:(action:string,payload:Record<string,unknown>)=>Promise<unknown>;kindLabel:(kind:string)=>string;onChanged:()=>Promise<void>}){
 const t=useTranslations('ManagedServices');const [email,setEmail]=useState(''),[kind,setKind]=useState('company'),[decide,setDecide]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[rows,setRows]=useState<Member[]>([]),[page,setPage]=useState(0),[tick,setTick]=useState(0),[saved,setSaved]=useState(false);
 useUnsavedForm(busy||Boolean(email)&&!saved);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live)setRows([]);});void call('members',{country,page}).then(data=>{if(live)setRows(data as Member[]);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[call,country,page,tick]);
 async function save(payload:Record<string,unknown>){if(busy)return;setBusy(true);setError('');try{await call('grant',{country,...payload});setSaved(true);setTick(n=>n+1);await onChanged();}catch(e){setError(e instanceof Error?e.message:t('unavailable'));}finally{setBusy(false);}}
 return <details className="rounded-xl border border-border p-3"><summary className="min-h-11 cursor-pointer py-2 text-gold">{t('reviewAccess')}</summary><p className="my-3 text-sm text-text-muted">{t('accessHelp')}</p>
  <form className="space-y-3" onSubmit={e=>{e.preventDefault();void save({email,kind,canDecide:decide,active:true});}} onChange={()=>setSaved(false)}><fieldset disabled={busy} className="space-y-3">
   <label className="block text-sm">{t('accountEmail')}<input type="email" required className={control+' block w-full'} value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label className="block text-sm">{t('area')}<select className={control+' block w-full'} value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(k=><option key={k} value={k}>{kindLabel(k)}</option>)}</select></label>
   <label className="block text-sm">{t('access')}<select className={control+' block w-full'} value={decide?'decide':'view'} onChange={e=>setDecide(e.target.value==='decide')}><option value="view">{t('reviewOnly')}</option><option value="decide">{t('reviewDecide')}</option></select></label><button className={control+' text-gold'}>{t(busy?'saving':'grant')}</button></fieldset>
  </form>{saved&&<p role="status">{t('saved')}</p>}{error&&<p role="alert">{error}</p>}
  <ul className="mt-3 divide-y divide-border">{rows.map(m=><li key={m.user_id+':'+m.kind} className="py-3 text-sm"><p className="break-words">{m.display_name||m.user_id} · {kindLabel(m.kind)} · {t(!m.active?'inactive':m.can_decide?'reviewDecide':'reviewOnly')}</p>{m.active&&<button type="button" disabled={busy} className={control+' mt-2'} onClick={()=>void save({userId:m.user_id,kind:m.kind,active:false,canDecide:false})}>{t('revoke')}</button>}</li>)}</ul>
  <div className="flex gap-2"><button className={control} type="button" disabled={page===0} onClick={()=>setPage(n=>n-1)}>{t('previous')}</button><button className={control} type="button" disabled={rows.length<50} onClick={()=>setPage(n=>n+1)}>{t('next')}</button></div>
 </details>;
}

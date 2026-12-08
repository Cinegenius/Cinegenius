'use client';
import AdminBackLink from '@/components/admin/AdminBackLink';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useUser} from '@clerk/nextjs';
import {useLocale,useTranslations} from 'next-intl';
import Link from 'next/link';
import {Building2,CheckCircle2,ClipboardList,Globe2,MessageSquare,ShieldCheck,Users,MapPin,BriefcaseBusiness,Newspaper,Flag,Package,Film} from 'lucide-react';
import {COUNTRY_CODES} from '@/lib/places/countries';
import {countryName} from '@/lib/places/core';
import {COUNTRY_ADMIN_AREAS,type CountryAdminArea,type CountryAdminOverview,type CountryAdminRow,type CountryAdminAccount} from '@/lib/country-admin';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {useViewState} from '@/lib/use-view-state';
import {CountryMembers} from './CountryWork';
import CountryAdminItem,{CountryContact} from './CountryAdminItem';

export const countryControl='min-h-11 min-w-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';
export type CountryCall=(action:string,payload?:Record<string,unknown>)=>Promise<unknown>;
const icons={people:Users,profile:ShieldCheck,company:Building2,location:MapPin,market:Package,job:BriefcaseBusiness,project:Film,news:Newspaper,community:MessageSquare,report:Flag,support:MessageSquare};
export default function CountryAdminWorkspace(){
 const {user,isLoaded}=useUser(),t=useTranslations('ManagedServices');
 if(!isLoaded)return <p role="status">{t('loading')}</p>;
 if(!user)return <p role="alert">{t('denied')}</p>;
 return <CountryAdminSession key={user.id} account={user.id}/>;
}
export function CountryAdminSession({account}:{account:string}){
 const t=useTranslations('CountryAdmin'),m=useTranslations('ManagedServices'),locale=useLocale(),{leave}=useFormNavigation();
 const [overview,setOverview]=useState<CountryAdminOverview|null>(null),[error,setError]=useState(''),[revoked,setRevoked]=useState(false),[tick,setTick]=useState(0),[selection,setSelection]=useState<CountryAdminRow|null>(null);
 const [country,setCountry]=useViewState<string|null>('countryAdmin.country',null);
 const [area,setArea]=useViewState<CountryAdminArea>('countryAdmin.area','people');
 const [unassigned,setUnassigned]=useViewState('countryAdmin.unassigned',false);
 const mounted=useRef(true),generation=useRef(0),initialized=useRef(false);
 useEffect(()=>{mounted.current=true;const current=++generation.current;return()=>{mounted.current=false;generation.current=current+1;};},[]);
 const call=useCallback<CountryCall>(async(action,payload={})=>{
  const current=generation.current;
  const r=await fetch('/api/managed-services/admin',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(action==='accounts'||action==='list'&&payload.area==='support'?45000:15000),body:JSON.stringify({action,accountId:account,...payload})});
  const b=await r.json();if(!mounted.current||generation.current!==current)throw new Error(m('accountChanged'));
  if(!r.ok){if(r.status===401||r.status===403){setRevoked(true);setOverview(null);setSelection(null);}throw new Error(b.error||m('unavailable'));}return b.data;
 },[account,m]);
 const refresh=useCallback(async()=>{
  const result=await call('overview') as CountryAdminOverview;setOverview(result);setError('');
  if(!result.admin){
   setCountry(current=>result.rights.some(r=>r.country===current)?current:result.rights[0]?.country??null);
   setSelection(current=>current&&result.rights.some(r=>r.country===current.country&&r.rights.some(right=>right.kind===current.area))?current:null);
  }
  if(!initialized.current){initialized.current=true;if(!result.admin)setArea(current=>result.rights.some(r=>r.rights.some(right=>right.kind===current))?current:result.rights[0]?.rights.find(r=>r.kind!=='apps')?.kind as CountryAdminArea??'people');}
 },[call,setCountry,setArea]);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live)void refresh().catch(e=>{if(live)setError(e.message);});});return()=>{live=false;};},[refresh,tick]);
 useEffect(()=>{const onFocus=()=>{void refresh().catch(e=>setError(e.message));};window.addEventListener('focus',onFocus);return()=>window.removeEventListener('focus',onFocus);},[refresh]);
 const membersCall=useCallback(async(action:string,payload:Record<string,unknown>)=>{
  const r=await fetch('/api/managed-services/country',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({accountId:account,action,...payload})});const b=await r.json();
  if(!mounted.current)throw new Error(m('accountChanged'));if(!r.ok)throw new Error(b.error||m('unavailable'));return b.data;
 },[account,m]);
 if(revoked)return <p role="alert">{m('denied')}</p>;
 if(!overview)return <div><p role={error?'alert':'status'}>{error||m('loading')}</p>{error&&<button className={countryControl+' mt-3'} onClick={()=>void refresh().catch(e=>setError(e.message))}>{m('refresh')}</button>}</div>;
 const countries=(overview.admin?[...new Set(overview.counts.map(c=>c.country).filter((c):c is string=>Boolean(c)))]:overview.rights.map(r=>r.country)).sort((a,b)=>new Intl.Collator(locale).compare(countryName(a,locale),countryName(b,locale)));
 const permitted=overview.admin?COUNTRY_ADMIN_AREAS:overview.rights.find(r=>r.country===country)?.rights.map(r=>r.kind).filter((kind):kind is CountryAdminArea=>kind!=='apps')??[];
 const visible=overview.counts.filter(c=>!country||c.country===country);
 const pending=visible.reduce((n,c)=>n+c.pending,0),verifications=visible.filter(c=>c.area==='profile').reduce((n,c)=>n+c.pending,0);
 const supportPending=visible.filter(c=>c.area==='support').reduce((n,c)=>n+c.pending,0);
 const visibleCountries=new Set(visible.map(c=>c.country).filter(Boolean)).size;
 const currentArea=permitted.includes(area)?area:permitted[0];
 const rightsVersion=JSON.stringify(overview.rights);
 const canReviewApps=overview.admin||overview.rights.some(r=>r.rights.some(right=>right.kind==='apps'));
 const changed=()=>{setSelection(null);setTick(n=>n+1);};
 return <div className="space-y-6 text-text-primary" data-country-admin data-ph-no-capture data-sentry-mask>
  <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 text-sm font-semibold text-gold">{t('brand')} · {t('administration')}</p><h1 className="font-display text-3xl sm:text-4xl">{t(overview.admin?'globalTitle':'countryTitle')}</h1><p className="mt-2 max-w-2xl text-sm text-text-secondary">{t(overview.admin?'globalHelp':'countryHelp')}</p></div><div className="flex flex-wrap gap-2"><AdminBackLink className={countryControl} href="/services">{t('teamAndServices')}</AdminBackLink>{overview.admin&&<AdminBackLink className={countryControl} href="/admin">{t('mainAdmin')}</AdminBackLink>}</div></header>
  <div className="flex flex-wrap items-end justify-between gap-3"><label className="min-w-0 text-sm">{m('country')}<select aria-label={m('country')} className={'cg-form-select '+countryControl+' mt-1 block w-full min-w-52'} value={country??''} onChange={e=>{const value=e.target.value;leave(()=>{setCountry(value||null);setSelection(null);setUnassigned(false);});}}>{overview.admin&&<option value="">{m('allCountries')}</option>}{(overview.admin?COUNTRY_CODES:countries).map(code=><option key={code} value={code}>{countryName(code,locale)}</option>)}</select></label><button className={countryControl} onClick={()=>leave(()=>{setError('');setTick(n=>n+1);})}>{m('refresh')}</button></div>
  <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">{[{icon:ClipboardList,n:pending,label:t('openTasks')},{icon:ShieldCheck,n:verifications,label:t('areas.profile')},{icon:MessageSquare,n:supportPending,label:t('supportReplyNeeded')},{icon:Globe2,n:visibleCountries,label:t('countriesWithEntries')}].map(({icon:Icon,n,label})=><div key={label} className="rounded-2xl border border-border bg-bg-secondary p-3 sm:p-4"><Icon size={20} className="text-gold"/><strong className="mt-2 block text-2xl sm:text-3xl tabular-nums">{n}</strong><span className="break-words text-xs sm:text-sm text-text-secondary">{label}</span></div>)}</div>
  {overview.admin&&!country&&<div className="flex flex-wrap gap-2">{countries.map(code=><button key={code} className={countryControl} onClick={()=>leave(()=>{setCountry(code);setSelection(null);setUnassigned(false);})}>{countryName(code,locale)} <span className="ml-2 text-gold">{overview.counts.filter(c=>c.country===code).reduce((n,c)=>n+c.pending,0)}</span></button>)}{overview.counts.some(c=>!c.country&&c.pending>0)&&<button className={countryControl+' w-full text-left text-gold'} onClick={()=>leave(()=>{setUnassigned(true);setArea(overview.counts.find(c=>!c.country&&c.pending>0)!.area);setSelection(null);})}>{t('unknownHelp',{count:overview.counts.filter(c=>!c.country).reduce((n,c)=>n+c.pending,0)})}</button>}</div>}
  {error&&<p role="alert">{error}</p>}
  <div className="grid items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]"><nav aria-label={t('areasLabel')} className="flex gap-2 overflow-x-auto rounded-2xl border border-border bg-bg-secondary p-2 lg:flex-col lg:overflow-visible">{permitted.map(a=>{const Icon=icons[a];const count=visible.filter(c=>c.area===a).reduce((n,c)=>n+c.pending,0);return <button key={a} aria-pressed={currentArea===a} className={'flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 py-3 text-left text-sm '+(currentArea===a?'bg-gold/10 text-gold':'text-text-secondary')} onClick={()=>leave(()=>{setArea(a);setSelection(null);})}><Icon size={18} aria-hidden/><span className="flex-1">{t('areas.'+a)}</span><span className="tabular-nums">{count}</span></button>;})}</nav>
   <section className="min-w-0 rounded-2xl border border-border bg-bg-secondary p-4 sm:p-5" aria-label={currentArea?t('areas.'+currentArea):t('areasLabel')}>
    <div hidden={Boolean(selection)}>{currentArea?<CountryQueue key={`${country}:${currentArea}:${unassigned}:${rightsVersion}`} refreshToken={tick} unassigned={unassigned} admin={overview.admin} country={country} area={currentArea} call={call} onSelect={setSelection} canContact={overview.admin||Boolean(overview.rights.find(r=>r.country===country)?.rights.some(r=>r.kind==='support'&&r.canDecide))}/>:canReviewApps?<Link href="/services/apps" className={countryControl+" inline-flex items-center text-gold"}>{t('areas.apps')}</Link>:<p>{m('denied')}</p>}</div>
    {selection&&<CountryAdminItem key={selection.kind+selection.id+rightsVersion+tick} row={selection} call={call} onBack={()=>leave(()=>{setSelection(null);setTick(n=>n+1);})} onChanged={changed} onSupportChanged={()=>{void refresh().catch(e=>setError(e.message));}}/>}
   </section>
  </div>
  {canReviewApps&&<Link href="/services/apps" className={countryControl+" my-4 inline-flex items-center text-gold"}>{t("areas.apps")}</Link>}
  {overview.admin&&country&&<CountryMembers key={country} country={country} call={membersCall} kindLabel={kind=>t('areas.'+kind)} onChanged={refresh}/>}
 </div>;
}
function CountryQueue({refreshToken,country,area,call,onSelect,canContact,unassigned,admin}:{refreshToken:number;unassigned:boolean;admin:boolean;country:string|null;area:CountryAdminArea;call:CountryCall;onSelect:(row:CountryAdminRow)=>void;canContact:boolean}){
 const t=useTranslations('CountryAdmin'),m=useTranslations('ManagedServices'),locale=useLocale(),{leave}=useFormNavigation();
 const [retry,setRetry]=useState(0);
 const viewKey=`countryAdmin.queue.${country??'all'}.${area}.${unassigned?'unassigned':'normal'}`;
 const [filter,setFilter]=useViewState(viewKey+'.filter',unassigned?'unassigned':'pending');
 const [search,setSearch]=useViewState(viewKey+'.search','');
 const [page,setPage]=useViewState(viewKey+'.page',0);
 const [query,setQuery]=useState<string|null>(null),[data,setData]=useState<{rows:(CountryAdminRow|CountryAdminAccount)[];total:number}|null>(null),[error,setError]=useState('');
 useEffect(()=>{const timer=setTimeout(()=>setQuery(search.trim()),300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{if(query===null)return;let live=true;queueMicrotask(()=>{if(live){setData(null);setError('');}});void call(filter==='setup'?'accounts':'list',{country,area,filter:filter==='setup'?'all':filter,search:query,page}).then(result=>{if(live)setData(result as typeof data);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[call,country,area,filter,query,page,refreshToken,retry]);
 return <><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl">{t('areas.'+area)}</h2>{data&&<span className="text-sm text-text-muted">{t(area==='support'?'supportResults':'results',{count:data.total})}</span>}</div><div className="my-4 flex flex-wrap gap-2"><label className="min-w-0 flex-1"><span className="sr-only">{t('search')}</span><input type="search" maxLength={100} value={search} placeholder={t('search')} onChange={e=>{const value=e.target.value;leave(()=>{setSearch(value);setPage(0);});}} className={countryControl+' w-full'}/></label><label><span className="sr-only">{t('filter')}</span><select aria-label={t('filter')} className={'cg-form-select '+countryControl} value={filter} onChange={e=>{const value=e.target.value;leave(()=>{setFilter(value);setPage(0);});}}>{['pending','all','reviewed',...(area==='people'?['setup']:[]),...(admin&&!country?['unassigned']:[])].map(f=><option key={f} value={f}>{t(area==='support'&&f==='pending'?'supportReplyNeeded':'filters.'+f)}</option>)}</select></label></div>
  {error&&<div><p role="alert">{error}</p><button className={countryControl+' mt-2'} onClick={()=>setRetry(n=>n+1)}>{m('refresh')}</button></div>}{!data&&!error&&<p role="status">{m('loading')}</p>}
  {area==='support'&&<p className="mb-3 text-sm text-text-muted">{t('supportQueueHelp')}</p>}
  {data&&<ul className="divide-y divide-border">{data.rows.map(row=>'kind'in row?<li key={row.kind+row.id}><button className="flex min-h-16 w-full flex-wrap items-center gap-3 py-3 text-left hover:text-gold focus-visible:outline-2 focus-visible:outline-gold" onClick={()=>leave(()=>onSelect(row))}><div className="min-w-0 basis-48 flex-1"><strong className="block break-words text-sm">{row.title||t(row.kind==='support'||row.kind==='person'?'unnamedMember':'untitledItem')}</strong><span className="mt-1 block text-xs text-text-muted">{row.country?countryName(row.country,locale):t('countryUnassigned')}{row.assignment?.assignedTo&&` · ${row.assignment.assignedName||t('assigned')}`}</span>{row.support&&<><span className="mt-1 block truncate text-xs text-text-secondary">{row.support.subject}</span><span className="mt-1 line-clamp-2 break-words text-sm text-text-secondary">{row.support.createdAt?`${row.support.fromSupport?t('supportSender'):t('memberSender')}: `:''}{row.support.preview||t(row.support.hasAttachments?'attachmentMessage':'noMessage')}</span>{row.support.createdAt&&<time dateTime={row.support.createdAt} className="mt-1 block text-xs text-text-muted">{new Date(row.support.createdAt).toLocaleString(locale)}</time>}</>}</div><span className={'max-w-full break-words rounded-full px-2 py-1 text-xs '+(row.pending?'bg-gold/10 text-gold':'text-text-secondary')}>{t.has('statuses.'+row.status)?t('statuses.'+row.status):t(row.pending?'openTasks':'noOpenTask')}</span><span aria-hidden>→</span></button></li>:<li key={row.userId} className="py-3"><strong className="block break-words text-sm">{row.name||t('untitled')}</strong><p className="break-words text-sm text-text-secondary">{row.email}</p><p className="mt-1 text-xs text-text-muted">{row.country?countryName(row.country,locale):t('countryUnassigned')} · {t('filters.setup')}</p>{canContact&&<CountryContact kind="account" id={row.userId} country={row.country} call={call}/>}</li>)}</ul>}
  {data?.rows.length===0&&<p className="flex items-center gap-2 py-8 text-sm text-text-muted"><CheckCircle2 size={18}/>{m('empty')}</p>}
  <div className="mt-4 flex justify-between gap-3"><button className={countryControl} disabled={!page} onClick={()=>leave(()=>setPage(p=>p-1))}>{m('previous')}</button><button className={countryControl} disabled={!data||(page+1)*30>=data.total} onClick={()=>leave(()=>setPage(p=>p+1))}>{m('next')}</button></div>
 </>;
}

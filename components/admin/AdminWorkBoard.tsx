'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {useUser} from '@clerk/nextjs';
import {useFormatter,useLocale,useTranslations} from 'next-intl';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {ClipboardList,History,ArrowRight,RefreshCw} from 'lucide-react';
import {useViewState} from '@/lib/use-view-state';
import {useUnsavedForm} from '@/lib/use-form-draft';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {adminReviewBack} from '@/lib/admin-navigation';
import {COUNTRY_CODES} from '@/lib/places/countries';
import {countryName} from '@/lib/places/core';
import {COUNTRY_ADMIN_KINDS,COUNTRY_ADMIN_RIGHTS,type CountryAdminRow} from '@/lib/country-admin';
import {WORK_ACTIONS,WORK_FILTERS,workDestination,type WorkFilter,type WorkAction,type WorkData,type WorkRow,type HistoryData,type HistoryRow,type WorkPerson} from '@/lib/admin-work';
import {CaseRow,type Call as ServiceCall} from '@/components/services/ServiceWorkspace';
import type {ServiceCase} from '@/lib/managed-services';
import CountryAdminItem from '@/components/services/CountryAdminItem';
import AdminBackLink from './AdminBackLink';

const control='min-h-11 min-w-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50';
type Call=(endpoint:string,body:Record<string,unknown>)=>Promise<unknown>;
export default function AdminWorkBoard({history=false,detail}:{history?:boolean;detail?:{kind:string;id:string}}){
 const {user,isLoaded}=useUser(),m=useTranslations('ManagedServices');
 if(!isLoaded)return <p role="status">{m('loading')}</p>;
 if(!user)return <p role="alert">{m('denied')}</p>;
 return <Board key={`${user.id}:${history}`} account={user.id} history={history} detail={detail}/>;
}
export function Board({account,history,detail}:{account:string;history:boolean;detail?:{kind:string;id:string}}){
 const t=useTranslations('AdminWork'),m=useTranslations('ManagedServices'),c=useTranslations('CountryAdmin'),locale=useLocale(),format=useFormatter();
 const {leave}=useFormNavigation(),router=useRouter();
 const [country,setCountry]=useViewState<string>('work.country',''),[area,setArea]=useViewState<string>('work.area',''),[search,setSearch]=useViewState('work.search','');
 const [filter,setFilter]=useViewState<WorkFilter>('work.filter','open'),[page,setPage]=useViewState('work.page',0),[actor,setActor]=useViewState<{id:string;name:string}|null>('work.actor',null);
 const [showFilters,setShowFilters]=useViewState('work.filtersOpen',false);
 const [query,setQuery]=useState(''),[data,setData]=useState<WorkData|HistoryData|null>(null),[loadedKey,setLoadedKey]=useState(''),[error,setError]=useState(''),[denied,setDenied]=useState(false),[tick,setTick]=useState(0),[editing,setEditing]=useState<WorkRow|null>(null);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const call=useCallback<Call>(async(endpoint,body)=>{
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(30000),body:JSON.stringify({...body,accountId:account})});
  const result=await response.json();if(!alive.current)throw new Error(m('accountChanged'));
  if(!response.ok){if([401,403].includes(response.status)){setDenied(true);setData(null);setEditing(null);}throw new Error(result.error||m('unavailable'));}return result.data;
 },[account,m]);
 const workCall=useCallback((body:Record<string,unknown>)=>call('/api/managed-services/work',body),[call]);
 const countryCall=useCallback((action:string,body:Record<string,unknown>={})=>call('/api/managed-services/admin',{...body,action}),[call]);
 useEffect(()=>{const timer=setTimeout(()=>setQuery(search.trim()),250);return()=>clearTimeout(timer);},[search]);
 const key=JSON.stringify({action:history?'history':'list',country:country||null,area:area||null,filter,search:query,page,actor:actor?.id??null,tick});
 useEffect(()=>{let current=true;void Promise.resolve().then(()=>workCall(JSON.parse(key))).then(next=>{if(current){setData(next as WorkData|HistoryData);setLoadedKey(key);setError('');}}).catch(e=>{if(current){setError(e.message);setData(null);setLoadedKey(key);}});return()=>{current=false;};},[key,workCall]);
 const refresh=()=>{setEditing(null);setTick(n=>n+1);};
 const back=()=>leave(()=>{if(adminReviewBack(window.history.state,window.location.pathname,account,true).back)router.back();else router.replace('/services/tasks');});
 const date=(value:string|null)=>value?format.dateTime(new Date(value),{dateStyle:'medium',timeStyle:'short',timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}):'—';
 const change=(action:()=>void)=>leave(()=>{action();setPage(0);setEditing(null);});
 const current=loadedKey===key?data:null;
 const item=detail?.id,kind=detail?.kind;
 if(denied)return <div role="alert" className="space-y-3"><p>{m('denied')}</p><button className={control} onClick={()=>{setDenied(false);setTick(n=>n+1);}}>{m('retry')}</button></div>;
 return <main className="site-container min-w-0 space-y-5 py-6 pb-28" data-ph-no-capture data-sentry-mask>
  <header className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h1 className="flex items-center gap-3 font-display text-2xl sm:text-3xl">{history?<History aria-hidden size={25}/>:<ClipboardList aria-hidden size={25}/>} {t(history?'historyTitle':'tasksTitle')}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-text-muted">{t(history?'historyIntro':'tasksIntro')}</p></div><AdminBackLink href="/services/admin" className={control}>{m('back')}</AdminBackLink></header>
  <nav className="flex flex-wrap gap-2" aria-label={t('navigation')}><Link className={control+(!history?' border-gold text-gold':'')} href="/services/tasks" aria-current={!history?'page':undefined}>{t('tasksTitle')}</Link><Link className={control+(history?' border-gold text-gold':'')} href="/services/history" aria-current={history?'page':undefined}>{t('historyTitle')}</Link></nav>
  {!history&&item&&kind==='case'?<CaseDetail key={item+tick} id={item} account={account} call={call} onBack={back} onChanged={refresh}/>:!history&&item&&kind&&(COUNTRY_ADMIN_KINDS as readonly string[]).includes(kind)?<CountryAdminItem key={`${kind}:${item}:${tick}`} row={{kind,id:item} as CountryAdminRow} call={countryCall} onBack={back} onChanged={refresh} onSupportChanged={refresh}/>:<>
  <button type="button" className={control+' sm:hidden'} aria-expanded={showFilters} aria-controls="admin-work-filters" onClick={()=>setShowFilters(v=>!v)}>{t('filtersLabel')}{country||area||query?' •':''}</button>
  <section id="admin-work-filters" className={(showFilters?'grid':'hidden')+' min-w-0 gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-4'} aria-label={t('filtersLabel')}>
   <label className="min-w-0 text-sm">{m('country')}<select aria-label={m('country')} className={control+' mt-1 w-full'} value={country} onChange={e=>change(()=>setCountry(e.target.value))}><option value="">{t('allCountries')}</option><option value="unassigned">{c('countryUnassigned')}</option>{COUNTRY_CODES.map(code=><option key={code} value={code}>{countryName(code,locale)}</option>)}</select></label>
   <label className="min-w-0 text-sm">{t('area')}<select aria-label={t('area')} className={control+' mt-1 w-full'} value={area} onChange={e=>change(()=>setArea(e.target.value))}><option value="">{t('allAreas')}</option>{COUNTRY_ADMIN_RIGHTS.map(value=><option key={value} value={value}>{c('areas.'+value)}</option>)}</select></label>
   <label className="min-w-0 text-sm sm:col-span-2">{t('search')}<input type="search" className={control+' mt-1 w-full'} value={search} maxLength={100} onChange={e=>change(()=>setSearch(e.target.value))}/></label>
  </section>
  {!history&&<div className="flex flex-wrap gap-2" role="group" aria-label={t('taskFilters')}>{WORK_FILTERS.map(value=><button key={value} type="button" className={control+(filter===value?' border-gold bg-gold/10 text-gold':'')} aria-pressed={filter===value} onClick={()=>change(()=>setFilter(value))}>{t('filters.'+value)} <span className="ml-1 tabular-nums">{current&&'counts'in current?format.number(current.counts[value]):'—'}</span></button>)}</div>}
  {history&&actor&&<button className={control+' text-gold'} onClick={()=>change(()=>setActor(null))}>{actor.name} · {t('clearPerson')}</button>}
  <div className="flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm text-text-muted">{current?t('results',{count:current.total}):error?'':m('loading')}</p><button className={control+' inline-flex items-center gap-2'} onClick={()=>leave(refresh)}><RefreshCw aria-hidden size={16}/>{m('refresh')}</button></div>
  {error&&<p role="alert" className="rounded-xl border border-error/40 p-4 text-error">{error}</p>}
  {current?.namesUnavailable&&<p role="status" className="text-sm text-text-muted">{t('namesUnavailable')}</p>}
  {current&&<section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-bg-secondary">
   {current.rows.length===0?<p className="p-6 text-sm text-text-muted">{m('empty')}</p>:<ul className="divide-y divide-border">{history?(current.rows as HistoryRow[]).map(row=>{
    const name=row.actorName||t(row.actor==='deleted-account'?'deletedPerson':'unknownPerson');
    const href=workDestination({...row,id:undefined},current.admin);
    const action=row.action.startsWith('task.')?t('actions.'+row.action.slice(5)):m.has('events.'+row.action)?m('events.'+row.action):c.has('actions.'+row.action)?c('actions.'+row.action):row.action.replaceAll('_',' ');
    return <li key={row.id} className="min-w-0 space-y-2 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><p className="min-w-0 break-words font-medium">{action}</p><span className="text-xs text-text-muted">{t('outcomes.'+(['succeeded','failed','started'].includes(row.outcome??'')?row.outcome:'unknown'))}</span></div><p className="break-words text-sm">{row.title||t('unavailableItem')}</p><div className="flex flex-wrap items-center gap-x-3 text-xs text-text-muted"><button className="min-h-11 text-gold" onClick={()=>change(()=>setActor({id:row.actor,name}))}>{name}</button><time dateTime={row.created_at}>{date(row.created_at)}</time><span>{row.country?countryName(row.country,locale):c('countryUnassigned')}</span></div>{row.reason&&<p className="whitespace-pre-wrap break-words text-sm text-text-secondary">{row.reason}</p>}{href&&<Link href={href} className="inline-flex min-h-11 items-center gap-2 text-sm text-gold">{t('openItem')}<ArrowRight size={16}/></Link>}</li>;
   }):(current.rows as WorkRow[]).map(row=><li key={row.kind+row.id} className="min-w-0 p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="break-words font-medium">{row.title||t('unavailableItem')}</p><p className="mt-1 break-words text-xs text-text-muted">{row.country?countryName(row.country,locale):c('countryUnassigned')} · {c('areas.'+row.area)} · {t('states.'+row.state)}</p><p className="mt-2 break-words text-sm text-text-secondary">{t('responsible')}: {row.assigned_to===account?m('you'):row.assignedName||(row.assigned_to?t('unknownPerson'):t('filters.unassigned'))}</p>{row.follow_up_at&&<p className="mt-1 text-sm text-gold">{t('followUp')}: <time dateTime={row.follow_up_at}>{date(row.follow_up_at)}</time></p>}</div><div className="flex shrink-0 flex-wrap gap-2"><Link href={workDestination(row,current.admin)!} className={control+' inline-flex items-center gap-2 text-gold'}>{t('openItem')}<ArrowRight aria-hidden size={16}/></Link>{row.can_edit&&row.state!=='done'&&(current.admin||!row.assigned_to||row.assigned_to===account)&&<button className={control} onClick={()=>leave(()=>setEditing(row))}>{t('organize')}</button>}</div></div>{editing?.id===row.id&&editing.kind===row.kind&&<TaskEditor key={row.kind+row.id+row.work_revision} row={row} call={workCall} onDone={refresh} onClose={()=>leave(()=>setEditing(null))}/>}</li>)}</ul>}
  </section>}
  <div className="flex flex-wrap items-center justify-between gap-2"><button className={control} disabled={page===0} onClick={()=>leave(()=>setPage(n=>n-1))}>{m('previous')}</button><span className="text-sm">{format.number(page+1)}</span><button className={control} disabled={!current||(page+1)*current.pageSize>=current.total} onClick={()=>leave(()=>setPage(n=>n+1))}>{m('next')}</button></div>
  {history&&<p className="max-w-3xl text-xs leading-5 text-text-muted">{t('historyLimits')}</p>}
  </>}
 </main>;
}
function TaskEditor({row,call,onDone,onClose}:{row:WorkRow;call:(body:Record<string,unknown>)=>Promise<unknown>;onDone:()=>void;onClose:()=>void}){
 const t=useTranslations('AdminWork'),m=useTranslations('ManagedServices');
 const [operation,setOperation]=useState<WorkAction>('take'),[target,setTarget]=useState(row.assigned_to??''),[followUp,setFollowUp]=useState(()=>{if(!row.follow_up_at)return '';const d=new Date(row.follow_up_at);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}),[people,setPeople]=useState<WorkPerson[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[saved,setSaved]=useState(false);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useUnsavedForm(!saved&&(busy||dirty));
 async function candidates(){setPeople(null);setError('');try{const result=await call({action:'candidates',kind:row.kind,id:row.id}) as {people:WorkPerson[]};if(alive.current)setPeople(result.people);}catch(e){if(alive.current)setError(e instanceof Error?e.message:m('unavailable'));}}
 async function submit(event:React.FormEvent){event.preventDefault();if(busy)return;setBusy(true);setError('');try{
  const instant=followUp?new Date(followUp).toISOString():null;
  await call({action:'update',kind:row.kind,id:row.id,revision:row.revision,workRevision:row.work_revision,operation,target:target||null,followUp:instant});
  if(alive.current){setSaved(true);setDirty(false);onDone();}
 }catch(e){if(alive.current)setError(e instanceof Error?e.message:m('unavailable'));}finally{if(alive.current)setBusy(false);}}
 return <form onSubmit={submit} className="mt-4 space-y-3 border-t border-border pt-4"><fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2"><label className="min-w-0 text-sm">{t('action')}<select aria-label={t('action')} className={control+' mt-1 w-full'} value={operation} onChange={e=>{setOperation(e.target.value as WorkAction);setDirty(true);if(e.target.value==='handoff')void candidates();}}>{WORK_ACTIONS.filter(action=>row.source_status!=='changes_requested'||!['resume','waiting'].includes(action)).map(action=><option key={action} value={action}>{t('actions.'+action)}</option>)}</select></label>
  {operation==='handoff'&&<label className="min-w-0 text-sm">{t('responsible')}<select aria-label={t('responsible')} className={control+' mt-1 w-full'} value={target} disabled={!people} onChange={e=>{setTarget(e.target.value);setDirty(true);}}><option value="">{t('filters.unassigned')}</option>{people?.map(person=><option key={person.id} value={person.id} disabled={!person.name}>{person.name||t('unknownPerson')}</option>)}</select></label>}
  {operation==='schedule'&&<label className="min-w-0 text-sm">{t('followUp')}<input className={control+' mt-1 block w-full max-w-full'} type="datetime-local" aria-label={t('followUp')} value={followUp} onChange={e=>{setFollowUp(e.target.value);setDirty(true);}}/><span className="mt-1 block text-xs text-text-muted">{t('followUpHelp')}</span></label>}
  <div className="flex flex-wrap gap-2 sm:col-span-2"><button className={control+' border-gold text-gold'} disabled={operation==='handoff'&&(!people||Boolean(target&&!people.some(p=>p.id===target&&p.name)))}>{m(busy?'saving':'save')}</button><button type="button" className={control} onClick={onClose}>{m('close')}</button>{operation==='handoff'&&!people&&error&&<button type="button" className={control} onClick={()=>void candidates()}>{m('retry')}</button>}</div></fieldset>{error&&<p role="alert" className="text-sm text-error">{error}</p>}</form>;
}

function CaseDetail({id,account,call,onBack,onChanged}:{id:string;account:string;call:Call;onBack:()=>void;onChanged:()=>void}){
 const m=useTranslations('ManagedServices'),[data,setData]=useState<{scope:string;row:ServiceCase}|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let live=true;call('/api/managed-services/work',{action:'case',kind:'case',id}).then(value=>{if(live){setData(value as typeof data);setError('');}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[id,call,retry]);
 const serviceCall=useCallback<ServiceCall>(async(action,payload={},scope=null)=>await call('/api/managed-services',{action,payload,scope}) as never,[call]);
 return <section className="space-y-4"><button className={control} onClick={onBack}>{m('back')}</button>{error&&<div role="alert"><p>{error}</p><button className={control} onClick={()=>setRetry(n=>n+1)}>{m('retry')}</button></div>}{data?<ul><CaseRow initiallyOpen row={data.row} scope={data.scope} account={account} call={serviceCall} reload={onChanged}/></ul>:!error&&<p role="status">{m('loading')}</p>}</section>;
}

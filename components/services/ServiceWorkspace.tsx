'use client';
import AdminBackLink from '@/components/admin/AdminBackLink';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useUser } from '@clerk/nextjs';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import Image from '@/components/MediaImage';
import {useFormDraft,useUnsavedForm} from '@/lib/use-form-draft';
import FormDraftStatus from '@/components/FormDraftStatus';
import CountryWork, {type CountryRight} from './CountryWork';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import { COUNTRY_CODES } from '@/lib/places/countries';
import { countryName } from '@/lib/places/core';
import { CASE_STATES, type ServiceAction, type ServiceCase, type ServiceChatMessage, type ServiceContact, type ServiceListing, type ServiceMember, type ServiceProfile, type ServiceScope, type ServiceVendor } from '@/lib/managed-services';

const control='min-h-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50';
const field=control+' w-full min-w-0';
const panel='min-w-0 rounded-2xl border border-border bg-bg-secondary p-4 space-y-4';
export type Call=<T>(action:ServiceAction,payload?:Record<string,unknown>,scope?:string|null)=>Promise<T>;
const blankContact=():ServiceContact=>({name:'',role:'',email:'',phone:'',language:''});

export default function ServiceWorkspace() {
 const {user,isLoaded}=useUser(),t=useTranslations('ManagedServices');
 const [attempt,setAttempt]=useState(0);
 if(!isLoaded)return <p role="status">{t('loading')}</p>;
 if(!user)return <Link className={control} href="/sign-in?redirect_url=%2Fservices">{t('signIn')}</Link>;
 return <Workspace key={`${user.id}:${attempt}`} account={user.id} onRetry={()=>setAttempt(n=>n+1)}/>;
}
function Workspace({account,onRetry}:{account:string;onRetry:()=>void}) {
 const t=useTranslations('ManagedServices'),locale=useLocale(),{leave}=useFormNavigation();
 const [overview,setOverview]=useState<{admin:boolean;scopes:ServiceScope[];reviewCountries:CountryRight[]}|null>(null),[scope,setScope]=useState(''),[error,setError]=useState(''),[denied,setDenied]=useState(false);
 const alive=useRef(true);
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const call=useCallback<Call>(async(action,payload={},selected=null)=>{
  const response=await fetch('/api/managed-services',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify({accountId:account,action,scope:selected,payload})});
  const body=await response.json();
  if(!alive.current)throw new Error(t('accountChanged'));
  if(!response.ok){if([401,403].includes(response.status)){setDenied(true);setOverview(null);}throw new Error(body.error||t('unavailable'));}
  return body.data;
 },[account,t]);
 const load=useCallback(async()=>{try{const next=await call<{admin:boolean;scopes:ServiceScope[];reviewCountries:CountryRight[]}>('overview');setOverview(next);setScope(current=>next.scopes.some(s=>s.id===current)?current:next.scopes[0]?.id??'');setError('');}catch(e){if(alive.current)setError(e instanceof Error?e.message:t('unavailable'));}},[call,t]);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live)void load();});return()=>{live=false;};},[load]);
 useEffect(()=>{
  const refresh=()=>{if(document.visibilityState==='visible')void load();};
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  const timer=window.setInterval(refresh,60000);
  return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);window.clearInterval(timer);};
 },[load]);
 if(denied)return <div className={panel+' space-y-3'}><p role="alert">{t('denied')}</p><div className="flex flex-wrap gap-2"><button type="button" className={control} onClick={onRetry}>{t('retry')}</button><Link href="/dashboard" className={control}>{t('back')}</Link></div></div>;
 const name=(s:ServiceScope)=>`${t(s.service)} · ${countryName(s.country,locale)}`;
 return <div data-ph-no-capture data-sentry-mask className="space-y-5 pb-24">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-2xl text-text-primary">{t('title')}</h1><p className="mt-1 text-sm text-text-muted">{t('intro')}</p></div><AdminBackLink className={control} href={overview?.admin?'/admin':'/dashboard'}>{t('back')}</AdminBackLink></header>
  {error&&<p role="alert" className="text-error">{error}</p>}
  {!overview?<button className={control} onClick={()=>void load()}>{t(error?'retry':'loading')}</button>:<>
   {(overview.admin||overview.reviewCountries?.length>0)&&<CountryWork key={JSON.stringify(overview.reviewCountries)} admin={overview.admin} rights={overview.reviewCountries??[]} account={account} onAccessChanged={load}/>}
   <Link className={control+' inline-flex text-gold'} href="/services/offers">{t('offersWorkspace')}</Link>
   {overview.admin&&<OpenScope call={call} onSaved={load}/>}
   {overview.scopes.length>0?<label className="block text-sm text-text-secondary">{t('area')}<select className={field+' mt-2'} value={scope} onChange={e=>{const value=e.target.value;leave(()=>setScope(value));}}>{overview.scopes.map(s=><option key={s.id} value={s.id}>{name(s)}</option>)}</select></label>:<p className={panel}>{t('noAccess')}</p>}
   {(scope||overview.admin||overview.reviewCountries?.length>0)&&<ScopeWorkspace key={scope} account={account} admin={overview.admin} scope={scope||null} call={call}/>}
  </>}
 </div>;
}
export function OpenScope({call,onSaved}:{call:Call;onSaved:()=>Promise<void>}) {
 const t=useTranslations('ManagedServices'),locale=useLocale();
 const [country,setCountry]=useState(''),[service,setService]=useState('location');
 return <details className={panel}><summary className="min-h-11 cursor-pointer py-2 text-sm text-gold">{t('openScope')}</summary>
  <SaveForm action={async()=>{await call('openScope',{country,service});await onSaved();}}>
   <label className="block text-sm">{t('country')}<select required className={field} value={country} onChange={e=>setCountry(e.target.value)}><option value="">{t('choose')}</option>{COUNTRY_CODES.map(code=><option value={code} key={code}>{countryName(code,locale)}</option>).sort((a,b)=>String(a.props.children).localeCompare(String(b.props.children),locale))}</select></label>
   <label className="block text-sm">{t('area')}<select className={field} value={service} onChange={e=>setService(e.target.value)}><option value="location">{t('location')}</option><option value="market">{t('market')}</option></select></label>
  </SaveForm>
 </details>;
}
function SaveForm({action,children,onDone,label,draft}:{action:()=>Promise<void>;children:React.ReactNode;onDone?:()=>void;label?:string;draft?:ReturnType<typeof useFormDraft>}) {
 const t=useTranslations('ManagedServices'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);const pending=useRef(false),alive=useRef(true);
 useUnsavedForm(busy);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function submit(e:FormEvent){e.preventDefault();if(pending.current||(draft&&!draft.loaded))return;pending.current=true;setBusy(true);setError('');setSaved(false);try{await action();await draft?.complete();if(alive.current){setSaved(true);onDone?.();}}catch(e){if(alive.current)setError(e instanceof Error?e.message:t('unavailable'));}finally{pending.current=false;if(alive.current)setBusy(false);}}
 return <form onSubmit={submit} className="space-y-3" onChange={()=>{setSaved(false);draft?.resume();}}><fieldset disabled={busy} className="min-w-0 space-y-3">{children}<button className={control+' text-gold'} type="submit" disabled={Boolean(draft&&!draft.loaded)}>{busy?t('saving'):label??t('save')}</button></fieldset>{draft&&<FormDraftStatus draft={draft}/ >}{error&&<p role="alert" className="text-error text-sm">{error}</p>}{saved&&<p role="status" className="text-success text-sm">{t('saved')}</p>}</form>;
}
function ScopeWorkspace({call,scope,admin,account}:{call:Call;scope:string|null;admin:boolean;account:string}) {
 const t=useTranslations('ManagedServices'),{leave}=useFormNavigation(),[tab,setTab]=useState(scope?'cases':'chat');
 const tabs=[...(scope?['cases','vendors','listings']:[]),'chat','directory','profile',...(admin&&scope?['members']:[]),...(scope||admin?['audit']:[])];
 return <section className="space-y-4"><nav aria-label={t('sections')} className="flex flex-wrap gap-2">{tabs.map(item=><button key={item} className={control+(tab===item?' border-gold text-gold':'')} aria-pressed={tab===item} onClick={()=>leave(()=>setTab(item))}>{t(item)}</button>)}</nav>
  <div key={tab}>
   {tab==='vendors'&&scope&&<Vendors call={call} scope={scope}/>}
   {tab==='listings'&&scope&&<Listings call={call} scope={scope} admin={admin}/>}
   {tab==='cases'&&scope&&<Cases call={call} scope={scope} account={account}/>}
   {tab==='chat'&&<Chats call={call} scope={scope} admin={admin} account={account}/>}
   {tab==='directory'&&<Directory call={call}/>}
   {tab==='profile'&&<TeamProfile call={call} account={account}/>}
   {tab==='members'&&scope&&<Members call={call} scope={scope}/>}
   {tab==='audit'&&<Paged action="audit" scope={admin?null:scope} call={call}>{(rows:Array<{actor:string;action:string;created_at:string}>)=><ul className={panel}>{rows.map((r,i)=><li key={i} className="border-b border-border py-2 text-sm break-words">{t('events.'+r.action)} · {r.actor}<br/><time>{new Date(r.created_at).toLocaleString()}</time></li>)}</ul>}</Paged>}
  </div>
 </section>;
}
function Paged<T>({action,scope,call,children,payload={}}:{action:ServiceAction;scope?:string|null;call:Call;children:(rows:T[],reload:()=>void)=>React.ReactNode;payload?:Record<string,unknown>}) {
 const t=useTranslations('ManagedServices'),{leave}=useFormNavigation(),[rows,setRows]=useState<T[]>([]),[page,setPage]=useState(0),[tick,setTick]=useState(0),[error,setError]=useState(''),[loading,setLoading]=useState(true);const serialized=JSON.stringify(payload);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live){setLoading(true);setRows([]);}});call<T[]>(action,{...JSON.parse(serialized),page},scope).then(data=>{if(live){setRows(data);setError('');}}).catch(e=>{if(live){setRows([]);setError(e.message);}}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[action,scope,call,page,tick,serialized]);
 return <div className="space-y-4">{loading?<p role="status">{t('loading')}</p>:error?<p role="alert">{error}</p>:<>{rows.length===0&&<p className="text-sm text-text-muted">{t('empty')}</p>}{children(rows,()=>setTick(x=>x+1))}</>}
  <div className="flex flex-wrap gap-2"><button type="button" className={control} onClick={()=>leave(()=>setTick(x=>x+1))}>{t('refresh')}</button><button type="button" className={control} disabled={page===0||loading} onClick={()=>leave(()=>setPage(p=>p-1))}>{t('previous')}</button><button type="button" className={control} disabled={rows.length<50||loading} onClick={()=>leave(()=>setPage(p=>p+1))}>{t('next')}</button><span className="self-center text-sm text-text-muted">{page+1}</span></div>
 </div>;
}
function Vendors({call,scope}:{call:Call;scope:string}) {
 const t=useTranslations('ManagedServices'),{leave}=useFormNavigation(),[editor,setEditor]=useState<ServiceVendor|null>(null),[refresh,setRefresh]=useState(0);
 const create=()=>setEditor({id:crypto.randomUUID(),scope_id:scope,name:'',contacts:[blankContact()],notes:'',mandate:'',revision:0});
 return <div className="space-y-4"><p className="text-sm text-text-muted">{t('privateContacts')}</p><button className={control} onClick={()=>leave(create)}>{t('addVendor')}</button>
  {editor&&<VendorEditor key={editor.id} vendor={editor} call={call} onClose={()=>setEditor(null)} onSaved={()=>{setEditor(null);setRefresh(x=>x+1);}}/>}
  <Paged<ServiceVendor> key={refresh} action="vendors" scope={scope} call={call}>{rows=><ul className="space-y-2">{rows.map(v=><li key={v.id} className={panel}><div className="flex flex-wrap items-center justify-between gap-2"><strong className="break-words">{v.name}</strong><button className={control} onClick={()=>leave(()=>setEditor(v))}>{t('edit')}</button></div><p className="text-sm text-text-muted">{t('contactsCount',{count:v.contacts.length})}</p></li>)}</ul>}</Paged>
 </div>;
}
export function VendorEditor({vendor,call,onClose,onSaved}:{vendor:ServiceVendor;call:Call;onClose:()=>void;onSaved:(vendor:ServiceVendor)=>void}) {
 const t=useTranslations('ManagedServices'),{leave}=useFormNavigation(),[value,setValue]=useState(vendor);
 const draft=useFormDraft({formKey:`service:${vendor.scope_id}:vendor:${vendor.revision===0?'new':vendor.id}`,endpoint:'/api/managed-services/drafts',value,restore:saved=>setValue({...saved,scope_id:vendor.scope_id,...(vendor.revision?{id:vendor.id}:{})})});
 return <section className={panel}><div className="flex justify-between gap-2"><h2 className="text-lg">{t('vendorRecord')}</h2><button className={control} onClick={()=>leave(onClose)}>{t('close')}</button></div>
  <SaveForm draft={draft} action={async()=>{await call('vendor',{id:value.id,name:value.name,contacts:value.contacts,links:value.links??[],notes:value.notes,mandate:value.mandate,revision:value.revision},value.scope_id);}} onDone={()=>onSaved({...value,revision:value.revision+1})}>
   <label className="block text-sm">{t('vendorName')}<input required maxLength={160} className={field} value={value.name} onChange={e=>setValue({...value,name:e.target.value})}/></label>
   {value.contacts.map((contact,index)=><fieldset key={index} className="space-y-2 rounded-xl border border-border p-3"><legend className="text-sm">{t('contact')} {index+1}</legend>{(['name','role','email','phone','language'] as const).map(key=><label className="block text-sm" key={key}>{t(key)}<input type={key==='email'?'email':key==='phone'?'tel':'text'} required={key==='name'} maxLength={key==='email'?254:160} className={field} value={contact[key]} onChange={e=>setValue({...value,contacts:value.contacts.map((c,i)=>i===index?{...c,[key]:e.target.value}:c)})}/></label>)}<button type="button" className={control} onClick={()=>setValue({...value,contacts:value.contacts.filter((_,i)=>i!==index)})}>{t('removeContact')}</button></fieldset>)}
   <button type="button" className={control} disabled={value.contacts.length>=20} onClick={()=>setValue({...value,contacts:[...value.contacts,blankContact()]})}>{t('addContact')}</button>
   <p className="text-sm text-text-muted">{t('privateContacts')}</p>
   {(value.links??[]).map((link,index)=><fieldset key={index} className="space-y-2 rounded-xl border border-border p-3"><legend>{t('privateLink')} {index+1}</legend><label className="block text-sm">{t('linkLabel')}<input required maxLength={160} className={field} value={link.label} onChange={e=>setValue({...value,links:value.links?.map((l,i)=>i===index?{...l,label:e.target.value}:l)})}/></label><label className="block text-sm">{t('linkUrl')}<input required type="url" pattern="https://.*" maxLength={2000} className={field} value={link.url} onChange={e=>setValue({...value,links:value.links?.map((l,i)=>i===index?{...l,url:e.target.value}:l)})}/></label><button type="button" className={control} onClick={()=>setValue({...value,links:value.links?.filter((_,i)=>i!==index)})}>{t('removeLink')}</button></fieldset>)}
   <button type="button" className={control} disabled={(value.links??[]).length>=20} onClick={()=>setValue({...value,links:[...value.links??[],{label:'',url:''}]})}>{t('addLink')}</button>
   <label className="block text-sm">{t('mandate')}<textarea rows={3} maxLength={2000} className={field} value={value.mandate} onChange={e=>setValue({...value,mandate:e.target.value})}/></label>
   <label className="block text-sm">{t('notes')}<textarea rows={4} maxLength={5000} className={field} value={value.notes} onChange={e=>setValue({...value,notes:e.target.value})}/></label>
  </SaveForm>
 </section>;
}
function Listings({call,scope,admin}:{call:Call;scope:string;admin:boolean}) {
 const t=useTranslations('ManagedServices'),[tick,setTick]=useState(0);
 return <div className="space-y-4"><Link href={`/services/offers?scope=${scope}`} className={control+' inline-flex text-gold'}>{t('offersWorkspace')}</Link>{admin&&<Assignment call={call} scope={scope} onSaved={()=>setTick(x=>x+1)}/>}
  <Paged<ServiceListing> key={tick} action="listings" scope={scope} call={call}>{(rows,reload)=><ul className="space-y-3">{rows.map(row=><ListingRow key={row.id+':'+row.content_revision} listing={row} admin={admin} call={call} reload={reload}/>)}</ul>}</Paged>
  <p className="text-xs text-text-muted">{t('listingReview')}</p>
 </div>;
}
function Assignment({call,scope,onSaved}:{call:Call;scope:string;onSaved:()=>void}) {
 const t=useTranslations('ManagedServices'),[q,setQ]=useState(''),[results,setResults]=useState<ServiceListing[]>([]),[selected,setSelected]=useState<ServiceListing|null>(null),[vendor,setVendor]=useState(''),[confirmed,setConfirmed]=useState(false),[error,setError]=useState('');
 return <details className={panel}><summary className="min-h-11 cursor-pointer py-2 text-gold text-sm">{t('assignExisting')}</summary><p className="text-sm text-text-muted">{t('keepListing')}</p>
  <form className="flex flex-wrap gap-2" onSubmit={async e=>{e.preventDefault();setSelected(null);setResults([]);setConfirmed(false);try{setResults(await call('searchListings',{q},scope));setError('');}catch(e){setError(e instanceof Error?e.message:t('unavailable'));}}}><label className="flex-1 min-w-0 text-sm">{t('search')}<input minLength={2} required className={field} value={q} onChange={e=>setQ(e.target.value)}/></label><button className={control}>{t('search')}</button></form>
  {error&&<p role="alert">{error}</p>}
  <ul className="space-y-2">{results.map(row=><li key={row.id}><button className={control+' w-full text-left break-words'} onClick={()=>{setSelected(row);setConfirmed(false);}} aria-pressed={selected?.id===row.id}>{row.title} · {row.city}</button></li>)}</ul>
  {selected&&<SaveForm action={async()=>{await call('assign',{listingId:selected.id,vendorId:vendor,expectedScope:selected.scope_id??null,expectedVendor:selected.vendor_id??null,confirmed},scope);setSelected(null);setResults([]);onSaved();}}>
   <strong className="block break-words">{selected.title}</strong>
   <Paged<ServiceVendor> action="vendors" scope={scope} call={call}>{rows=><label className="block text-sm">{t('vendorRecord')}<select className={field} required value={vendor} onChange={e=>setVendor(e.target.value)}><option value="">{t('choose')}</option>{rows.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}</Paged>
   <label className="flex min-h-11 items-start gap-3 text-sm"><input required type="checkbox" className="mt-1 size-5 shrink-0" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>{t(selected.scope_id?'confirmTransfer':'confirmAssign')}</span></label>
  </SaveForm>}
 </details>;
}
function ListingRow({listing,call,reload,admin}:{admin:boolean;listing:ServiceListing;call:Call;reload:()=>void}) {
 const t=useTranslations('ManagedServices'),{leave}=useFormNavigation(),[open,setOpen]=useState(false),[release,setRelease]=useState(false);
 const href=`/${listing.type==='location'?'locations':listing.type==='vehicle'?'vehicles':'props'}/${listing.id}`;
 return <li className={panel}><div className="flex flex-wrap justify-between gap-3"><strong className="break-words">{listing.title}</strong>{listing.published&&<Link href={href} className={control}>{t('view')}</Link>}</div><p className="text-sm text-text-muted">{listing.city} · {t(listing.published?'published':'private')}</p>
  <button type="button" className={control+' text-gold'} aria-expanded={open} onClick={()=>leave(()=>setOpen(!open))}>{t(open?'close':'edit')}</button>
  {open&&<ListingEditor listing={listing} call={call} reload={reload}/>}
  {admin&&<details className="border-t border-border pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm text-text-muted">{t('releaseService')}</summary><SaveForm label={t('releaseService')} action={async()=>{await call('unassign',{listingId:listing.id,expectedScope:listing.scope_id,expectedVendor:listing.vendor_id,confirmed:release},listing.scope_id);}} onDone={reload}><label className="flex min-h-11 items-start gap-3 text-sm"><input required type="checkbox" className="mt-1 size-5 shrink-0" checked={release} onChange={e=>setRelease(e.target.checked)}/><span>{t('confirmRelease')}</span></label></SaveForm></details>}
 </li>;
}
function ListingEditor({listing,call,reload}:{listing:ServiceListing;call:Call;reload:()=>void}) {
 const t=useTranslations('ManagedServices'),[title,setTitle]=useState(listing.title),[description,setDescription]=useState(listing.description??''),[revision,setRevision]=useState(listing.content_revision);
 const draft=useFormDraft({formKey:`service:${listing.scope_id}:listing:${listing.id}`,endpoint:'/api/managed-services/drafts',value:{title,description,revision},restore:saved=>{setTitle(saved.title);setDescription(saved.description);setRevision(saved.revision);}});
 return <SaveForm draft={draft} action={async()=>{await call('editListing',{listingId:listing.id,revision,title,description},listing.scope_id);}} onDone={reload}>
   <label className="block text-sm">{t('listingTitle')}<input required maxLength={200} className={field} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="block text-sm">{t('description')}<textarea rows={6} maxLength={5000} className={field} value={description} onChange={e=>setDescription(e.target.value)}/></label><p className="text-xs text-text-muted">{t('listingReview')}</p>
 </SaveForm>;
}
function Cases({call,scope,account}:{call:Call;scope:string;account:string}) {
 return <Paged<ServiceCase> action="cases" scope={scope} call={call}>{(rows,reload)=><ul className="space-y-3">{rows.map(row=><CaseRow key={row.id+':'+row.revision} row={row} call={call} scope={scope} account={account} reload={reload}/>)}</ul>}</Paged>;
}
export function CaseRow({row,call,scope,account,reload,initiallyOpen=false}:{row:ServiceCase;call:Call;scope:string;account:string;reload:()=>void;initiallyOpen?:boolean}) {
 const t=useTranslations('ManagedServices'),{leave}=useFormNavigation(),[open,setOpen]=useState(initiallyOpen);
 return <li className={panel}><strong className="block break-words">{row.title}</strong><p className="text-sm text-text-muted">{t('states.'+row.status)} · {row.assigned_to===account?t('mine'):row.assigned_name|| (row.assigned_to?t('colleague'):t('unassigned'))}</p><button type="button" className={control+' text-gold'} aria-expanded={open} onClick={()=>leave(()=>setOpen(!open))}>{t(open?'close':'openCase')}</button>{open&&<><CaseEditor item={row} call={call} scope={scope} onSaved={reload}/><div className="mt-5"><MessagePanel call={call} scope={scope} caseId={row.id} account={account}/></div></>}</li>;
}
function CaseEditor({item,call,scope,onSaved}:{item:ServiceCase;call:Call;scope:string;onSaved:()=>void}) {
 const t=useTranslations('ManagedServices'),[status,setStatus]=useState(item.status),[notes,setNotes]=useState(item.notes),[take,setTake]=useState(false),[revision,setRevision]=useState(item.revision);
 const draft=useFormDraft({formKey:`service:${scope}:case:${item.id}`,endpoint:'/api/managed-services/drafts',value:{status,notes,take,revision},restore:saved=>{setStatus(saved.status);setNotes(saved.notes);setTake(saved.take);setRevision(saved.revision);}});
 return <SaveForm draft={draft} action={async()=>{await call('case',{id:item.id,revision,status,notes,take},scope);}} onDone={onSaved}><label className="block text-sm">{t('status')}<select className={field} value={status} onChange={e=>setStatus(e.target.value as ServiceCase['status'])}>{CASE_STATES.map(s=><option key={s} value={s}>{t('states.'+s)}</option>)}</select></label><label className="flex min-h-11 items-center gap-2 text-sm"><input className="size-5" type="checkbox" checked={take} onChange={e=>setTake(e.target.checked)}/>{t('take')}</label><label className="block text-sm">{t('notes')}<textarea rows={3} className={field} maxLength={5000} value={notes} onChange={e=>setNotes(e.target.value)}/></label></SaveForm>;
}
function Chats({call,scope,admin,account}:{call:Call;scope:string|null;admin:boolean;account:string}) {
 const t=useTranslations('ManagedServices'),{leave}=useFormNavigation(),[channel,setChannel]=useState('international');
 return <div className="space-y-4"><p className="text-sm text-text-muted">{t('chatPrivacy')}</p><label className="block text-sm">{t('channel')}<select aria-label={t('channel')} className={field} value={channel} onChange={e=>{const value=e.target.value;leave(()=>setChannel(value));}}><option value="international">{t('international')}</option>{scope&&<option value="team">{t('team')}</option>}{admin&&<option value="admins">{t('admins')}</option>}</select></label><MessagePanel key={channel} call={call} scope={channel==='team'?scope:null} channel={channel} account={account}/></div>;
}
function MessagePanel({call,scope,channel,caseId,account}:{call:Call;scope:string|null;channel?:string;caseId?:string;account:string}) {
 const t=useTranslations('ManagedServices'),[text,setText]=useState(''),[key,setKey]=useState(()=>crypto.randomUUID()),[tick,setTick]=useState(0);
 const draft=useFormDraft({formKey:`service:${scope??'global'}:${caseId?'reply':'chat'}:${caseId??channel}`,endpoint:'/api/managed-services/drafts',value:{text,key},restore:saved=>{setText(saved.text);setKey(saved.key);}});
 return <section className={panel}><h2 className="font-semibold">{t(caseId?'customerChat':'internalChat')}</h2>
  <Paged<ServiceChatMessage> key={tick} call={call} action={caseId?'caseMessages':'chat'} scope={scope} payload={caseId?{id:caseId}:{channel}}>{rows=><ol className="max-h-[55dvh] space-y-3 overflow-y-auto overscroll-contain">{rows.map(m=><li key={m.id} className="rounded-xl border border-border p-3"><p className="text-xs text-text-muted break-words">{m.sender_id===account?t('you'):m.fromService?t('serviceTeam'):m.display_name||t(caseId?'customer':'colleague')} · <time>{new Date(m.created_at).toLocaleString()}</time></p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-text-primary">{m.content}</p>{m.attachments?.map(file=><a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="mt-2 flex min-h-11 items-center break-all text-sm text-gold">{file.name}</a>)}</li>)}</ol>}</Paged>
  <SaveForm draft={draft} label={t('send')} action={async()=>{await call(caseId?'reply':'postChat',caseId?{id:caseId,content:text,key}:{channel,content:text,key},scope);setText('');setKey(crypto.randomUUID());setTick(x=>x+1);}}><label className="block text-sm">{t(caseId?'replyToCustomer':'message')}<textarea required rows={3} maxLength={5000} className={field} value={text} onChange={e=>{setText(e.target.value);setKey(crypto.randomUUID());}}/></label></SaveForm>
 </section>;
}
function Directory({call}:{call:Call}) {
 const t=useTranslations('ManagedServices'),locale=useLocale();
 return <Paged<ServiceProfile> action="directory" call={call}>{rows=><ul className="grid gap-3 sm:grid-cols-2">{rows.map(p=><li key={p.user_id} className={panel}><div className="flex items-center gap-3"><span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-bg-elevated text-gold">{p.avatar?<Image unoptimized src={p.avatar} width={48} height={48} alt=""/>:p.display_name.slice(0,2)}</span><strong className="break-words">{p.display_name}</strong></div><p className="text-sm break-words">{p.role}</p>{p.main_admin&&<p className="text-xs text-gold">{t('admins')}</p>}{p.review_countries?.map(country=><p key={country} className="text-xs text-text-muted">{t('countryTasks')} · {countryName(country,locale)}</p>)}<p className="text-sm text-text-muted break-words">{p.languages}</p><ul className="text-xs text-text-muted">{p.scopes?.map(s=><li key={s.id}>{t(s.service)} · {countryName(s.country,locale)}</li>)}</ul></li>)}</ul>}</Paged>;
}
function TeamProfile({call,account}:{call:Call;account:string}) {
 return <Paged<ServiceProfile> action="directory" payload={{own:true}} call={call}>{rows=><ProfileForm call={call} profile={rows.find(p=>p.user_id===account)}/>}</Paged>;
}
function ProfileForm({call,profile}:{call:Call;profile?:ServiceProfile}) {
 const t=useTranslations('ManagedServices'),[name,setName]=useState(profile?.display_name??''),[role,setRole]=useState(profile?.role??''),[languages,setLanguages]=useState(profile?.languages??''),[photo,setPhoto]=useState(profile?.use_photo??false);
 const draft=useFormDraft({formKey:'service:global:profile:own',endpoint:'/api/managed-services/drafts',value:{name,role,languages,photo},restore:saved=>{setName(saved.name);setRole(saved.role);setLanguages(saved.languages);setPhoto(saved.photo);}});
 return <div className={panel}><p className="text-sm text-text-muted">{t('profileVisibility')}</p><SaveForm draft={draft} action={async()=>{await call('profile',{name,role,languages,usePhoto:photo});}}>
  <label className="block text-sm">{t('name')}<input className={field} required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label className="block text-sm">{t('role')}<input className={field} maxLength={100} value={role} onChange={e=>setRole(e.target.value)}/></label><label className="block text-sm">{t('languages')}<input className={field} maxLength={150} value={languages} onChange={e=>setLanguages(e.target.value)}/></label><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5" checked={photo} onChange={e=>setPhoto(e.target.checked)}/>{t('usePhoto')}</label>
 </SaveForm></div>;
}
export function Members({call,scope}:{call:Call;scope:string}) {
 const t=useTranslations('ManagedServices'),[email,setEmail]=useState(''),[active,setActive]=useState(true),[tick,setTick]=useState(0);
 return <div className="space-y-4"><p className="text-sm text-text-muted">{t('accessHelp')}</p><SaveForm action={async()=>{await call('member',{email,active},scope);setTick(x=>x+1);}}><label className="block text-sm">{t('accountEmail')}<input required type="email" maxLength={254} className={field} value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="block text-sm">{t('access')}<select className={field} value={active?'active':'inactive'} onChange={e=>setActive(e.target.value==='active')}><option value="active">{t('grant')}</option><option value="inactive">{t('revoke')}</option></select></label></SaveForm>
  <Paged<ServiceMember> key={tick} action="members" scope={scope} call={call}>{rows=><ul className={panel}>{rows.map(m=><li key={m.user_id} className="border-b border-border py-3 text-sm break-all">{m.display_name||m.user_id} · {t(m.active?'active':'inactive')}{m.active&&<SaveForm label={t('revoke')} action={async()=>{await call('member',{targetUserId:m.user_id,active:false},scope);setTick(x=>x+1);}}><span className="sr-only">{t('revoke')} {m.display_name||m.user_id}</span></SaveForm>}</li>)}</ul>}</Paged>
 </div>;
}

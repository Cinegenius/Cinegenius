'use client';
import {useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import Link from 'next/link';
import MediaImage from '@/components/MediaImage';
import {COUNTRY_CODES} from '@/lib/places/countries';
import {countryName} from '@/lib/places/core';
import {useUnsavedForm} from '@/lib/use-form-draft';
import type {CountryAdminDetail,CountryAdminRow} from '@/lib/country-admin';
import {countryControl as control,type CountryCall} from './CountryAdminWorkspace';

export default function CountryAdminItem({row,call,onBack,onChanged}:{row:CountryAdminRow;call:CountryCall;onBack:()=>void;onChanged:()=>void}){
 const t=useTranslations('CountryAdmin'),m=useTranslations('ManagedServices');
 const [detail,setDetail]=useState<CountryAdminDetail|null>(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;void call('detail',{kind:row.kind,id:row.id}).then(result=>{if(live)setDetail(result as CountryAdminDetail);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[call,row.kind,row.id]);
 return <><button className={control+' mb-4'} onClick={onBack}>← {m('back')}</button>{error&&<p role="alert">{error}</p>}{!detail&&!error&&<p role="status">{m('loading')}</p>}{detail&&<ItemForm detail={detail} call={call} onChanged={onChanged}/>}<p className="mt-4 text-xs text-text-muted">{t('privateHelp')}</p></>;
}
function ItemForm({detail,call,onChanged}:{detail:CountryAdminDetail;call:CountryCall;onChanged:()=>void}){
 const t=useTranslations('CountryAdmin'),m=useTranslations('ManagedServices'),review=useTranslations('AdminReview'),locale=useLocale();
 const [note,setNote]=useState(detail.work?.note??''),[decision,setDecision]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[country,setCountry]=useState(detail.item.country??''),[fields,setFields]=useState(detail.projectFields??{});
 const dirty=!saved&&(note!==(detail.work?.note??'')||Boolean(reason)||JSON.stringify(fields)!==JSON.stringify(detail.projectFields??{}));
 useUnsavedForm(busy||dirty);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const label=(key:string)=>t.has('fields.'+key)?t('fields.'+key):review.has('fields.'+key)?review('fields.'+key):key.replaceAll('_',' ');
 async function run(action:string,payload:Record<string,unknown>){
  if(busy)return;setBusy(true);setError('');
  try{await call(action,{kind:detail.item.kind,id:detail.item.id,revision:detail.item.revision,...payload});if(alive.current){setSaved(true);onChanged();}}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:m('unavailable'));}finally{if(alive.current)setBusy(false);}
 }
 return <div className="space-y-5"><header><h2 className="break-words font-display text-2xl">{detail.item.title||t('untitled')}</h2><p className="mt-2 text-sm text-text-muted">{detail.item.country?countryName(detail.item.country,locale):m('unassigned')} · {m(detail.canDecide?'reviewDecide':'reviewOnly')}</p></header>
  {detail.reviewHref&&<Link href={detail.reviewHref} className={control+' inline-flex items-center text-gold'}>{t('openReview')} →</Link>}
  {detail.publicHref&&<Link href={detail.publicHref} className={control+' ml-2 inline-flex items-center'}>{review('publicView')}</Link>}
  {detail.images.length>0&&<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{detail.images.map((image,index)=><a href={image.src} key={image.src} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-border"><MediaImage unoptimized width={600} height={450} src={image.src} alt={t('image',{number:index+1})} className="aspect-[4/3] w-full object-contain" loading="lazy"/></a>)}</div>}
  <dl className="divide-y divide-border">{detail.fields.map(field=><div key={field.key} className="py-2 text-sm"><dt className="text-text-muted">{label(field.key)}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{typeof field.value==='boolean'?review(field.value?'yes':'no'):Array.isArray(field.value)?field.value.filter(v=>typeof v==='string'||typeof v==='number').join(', '):typeof field.value==='object'?t('structuredDetails'):String(field.value)}</dd></div>)}</dl>
  {detail.item.kind==='person'&&<p className="rounded-xl border border-border p-3 text-sm text-text-secondary">{t('profileReviewHelp')}</p>}
  <form className="space-y-3 border-t border-border pt-4" onSubmit={e=>{e.preventDefault();void run('work',{workRevision:detail.work?.revision??0,payload:{note,state:detail.work?.state??'open',take:false}});}}>
   <h3 className="font-semibold">{t('workTitle')}</h3><p className="text-sm text-text-muted">{detail.work?.assignedTo?t('assigned'):t('unassignedWork')}</p>
   <fieldset disabled={busy||!detail.canDecide} className="space-y-3"><label className="block text-sm">{t('internalNote')}<textarea aria-label={t('internalNote')} maxLength={2000} rows={3} className={control+' mt-1 block w-full'} value={note} onChange={e=>{setSaved(false);setNote(e.target.value);}}/></label>
    <div className="flex flex-wrap gap-2"><button className={control} type="button" onClick={()=>void run('work',{workRevision:detail.work?.revision??0,payload:{note,state:'in_progress',take:true}})}>{m('take')}</button><button className={control}>{m(busy?'saving':'save')}</button>{['person','community','support'].includes(detail.item.kind)&&<button type="button" className={control+' text-gold'} onClick={()=>void run('work',{workRevision:detail.work?.revision??0,payload:{note,state:'reviewed',take:false}})}>{t('completeReview')}</button>}</div>
   </fieldset>
  </form>
  {detail.actions.length>0&&<form className="space-y-3 border-t border-border pt-4" onSubmit={e=>{e.preventDefault();void run('decide',{decision,reason,payload:{confirmed,fields}});}}>
   <h3 className="font-semibold">{t('decision')}</h3><fieldset disabled={busy} className="space-y-3">
    <label className="block text-sm">{t('decision')}<select aria-label={t('decision')} className={'cg-form-select '+control+' mt-1 block w-full'} required value={decision} onChange={e=>{setDecision(e.target.value);setConfirmed(false);}}><option value="">{m('choose')}</option>{detail.actions.map(action=><option value={action} key={action}>{t('actions.'+action)}</option>)}</select></label>
    {decision==='edit'&&detail.projectFields&&<div className="grid gap-3 sm:grid-cols-2">{['title','type','year','director','description',...(detail.item.kind==='project_draft'?['alt_title','production_company','episode_title','season_number']:[])].map(key=><label key={key} className={'min-w-0 text-sm '+(key==='description'?'sm:col-span-2':'')}>{label(key)}{key==='description'?<textarea aria-label={label(key)} rows={4} maxLength={10000} className={control+' mt-1 block w-full'} value={String(fields[key]??'')} onChange={e=>setFields(f=>({...f,[key]:e.target.value}))}/>:<input maxLength={500} required={key==='title'||key==='type'} type={key==='year'||key==='season_number'?'number':'text'} className={control+' mt-1 block w-full'} value={String(fields[key]??'')} onChange={e=>setFields(f=>({...f,[key]:e.target.value}))}/>}</label>)}</div>}
    <label className="block text-sm">{review('reason')}<textarea aria-label={review('reason')} required minLength={5} maxLength={500} rows={3} className={control+' mt-1 block w-full'} value={reason} onChange={e=>{setSaved(false);setReason(e.target.value);}}/></label>
    <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{t('confirmDecision')}</label>
    <button className={control+' text-gold'} disabled={!decision||!confirmed||reason.trim().length<5}>{m(busy?'saving':'save')}</button>
   </fieldset>
  </form>}
  {detail.canAssign&&<details className="border-t border-border pt-4"><summary className="min-h-11 cursor-pointer text-sm text-gold">{t('assignCountry')}</summary><form className="space-y-3" onSubmit={e=>{e.preventDefault();void run('assignCountry',{country,reason});}}><fieldset disabled={busy} className="space-y-3"><p className="text-sm text-text-muted">{t('assignHelp')}</p><select aria-label={m('country')} required className={'cg-form-select '+control+' w-full'} value={country} onChange={e=>setCountry(e.target.value)}><option value="">{m('choose')}</option>{COUNTRY_CODES.map(c=><option key={c} value={c}>{countryName(c,locale)}</option>)}</select><label className="block text-sm">{review('reason')}<input required minLength={5} maxLength={500} className={control+' mt-1 block w-full'} value={reason} onChange={e=>{setSaved(false);setReason(e.target.value);}}/></label><button className={control}>{m('save')}</button></fieldset></form></details>}
  {detail.item.kind==='support'&&<SupportThread id={detail.item.id} canReply={detail.canDecide} call={call}/>}
  {detail.canContact&&<CountryContact kind={detail.item.kind} id={detail.item.id} country={detail.item.country} revision={detail.item.revision} call={call}/>}
  {error&&<p role="alert">{error}</p>}
  <details className="border-t border-border pt-4"><summary className="min-h-11 cursor-pointer text-sm">{m('audit')}</summary><ol className="space-y-3 text-sm">{detail.history.map((event,index)=><li key={index} className="border-l-2 border-border pl-3"><span className="text-text-muted">{new Date(event.created_at).toLocaleString(locale)}</span><p>{t.has('actions.'+event.action)?t('actions.'+event.action):event.action.startsWith('work.')?t('workTitle'):t('decision')}</p><p className="whitespace-pre-wrap break-words text-text-secondary">{event.reason}</p></li>)}</ol>{detail.history.length===0&&<p className="text-sm text-text-muted">{m('empty')}</p>}</details>
 </div>;
}
export function CountryContact({kind,id,country,revision,call}:{kind:string;id:string;country:string|null;revision?:string;call:CountryCall}){
 const t=useTranslations('CountryAdmin'),m=useTranslations('ManagedServices'),a=useTranslations('AdminAccounts');
 const [content,setContent]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false);
 const key=useRef<string|null>(null),alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);useUnsavedForm(busy||Boolean(content));
 async function send(){if(busy||!content.trim())return;setBusy(true);setError('');key.current??=crypto.randomUUID();try{await call('contact',{kind,id,country,revision,payload:{content,key:key.current}});if(alive.current){setContent('');setSent(true);key.current=null;}}catch(e){if(alive.current)setError(e instanceof Error?e.message:m('unavailable'));}finally{if(alive.current)setBusy(false);}}
 return <details className="mt-3 border-t border-border pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm text-gold">{a('sendSupport')}</summary><form className="space-y-3" onSubmit={e=>{e.preventDefault();void send();}}><p className="text-xs text-text-muted">{t('supportHelp')}</p><label className="block text-sm">{m('message')}<textarea aria-label={m('message')} className={control+' mt-1 block w-full'} required maxLength={5000} rows={4} disabled={busy} value={content} onChange={e=>{setContent(e.target.value);setSent(false);key.current=null;}}/></label><button className={control} disabled={busy||!content.trim()}>{m(busy?'saving':'send')}</button>{sent&&<p role="status">{m('saved')}</p>}{error&&<p role="alert">{error}</p>}</form></details>;
}
type SupportMessage={id:string;content:string;createdAt:string;fromSupport:boolean;hasAttachments:boolean;attachments?:{id:string;name:string;url:string}[]};
function SupportThread({id,canReply,call}:{id:string;canReply:boolean;call:CountryCall}){
 const t=useTranslations('CountryAdmin'),m=useTranslations('ManagedServices'),locale=useLocale();
 const [messages,setMessages]=useState<SupportMessage[]|null>(null),[page,setPage]=useState(0),[content,setContent]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[tick,setTick]=useState(0);
 const key=useRef<string|null>(null);useUnsavedForm(busy||Boolean(content));
 useEffect(()=>{let live=true;void call('supportMessages',{kind:'support',id,page}).then(rows=>{if(live)setMessages(rows as SupportMessage[]);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[call,id,page,tick]);
 async function reply(){if(busy||!content.trim())return;setBusy(true);setError('');key.current??=crypto.randomUUID();try{await call('supportReply',{kind:'support',id,payload:{content,key:key.current}});setContent('');key.current=null;setPage(0);setTick(n=>n+1);}catch(e){setError(e instanceof Error?e.message:m('unavailable'));}finally{setBusy(false);}}
 return <section className="space-y-3 border-t border-border pt-4"><h3 className="font-semibold">{m('customerChat')}</h3><p className="text-xs text-text-muted">{t('supportHelp')}</p>{messages?<ol className="space-y-3">{[...messages].reverse().map(message=><li key={message.id} className={'rounded-xl border border-border p-3 text-sm '+(message.fromSupport?'bg-gold/5':'')}><strong>{message.fromSupport?t('supportSender'):m('customer')}</strong><p className="whitespace-pre-wrap break-words">{message.content}</p>{message.attachments?.map(f=><a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="block min-h-11 break-words py-2 text-gold">{f.name}</a>)}<time className="text-xs text-text-muted">{new Date(message.createdAt).toLocaleString(locale)}</time></li>)}</ol>:<p role="status">{m('loading')}</p>}<div className="flex gap-2"><button className={control} disabled={!page} onClick={()=>setPage(n=>n-1)}>{m('previous')}</button><button className={control} disabled={!messages||messages.length<50} onClick={()=>setPage(n=>n+1)}>{m('next')}</button></div>{canReply&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();void reply();}}><label className="block text-sm">{m('replyToCustomer')}<textarea aria-label={m('replyToCustomer')} maxLength={5000} rows={4} required disabled={busy} className={control+' mt-1 block w-full'} value={content} onChange={e=>{setContent(e.target.value);key.current=null;}}/></label><button className={control+' text-gold'} disabled={busy||!content.trim()}>{m(busy?'saving':'send')}</button></form>}{error&&<p role="alert">{error}</p>}</section>;
}

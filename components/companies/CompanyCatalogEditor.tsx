'use client';
import ProfileLinksEditor from '@/components/ProfileLinksEditor';
import {profileLinksForEdit} from '@/lib/profile-links';
import {useState,useRef,useLayoutEffect} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import FormDraftStatus from '@/components/FormDraftStatus';
import {useFormDraft} from '@/lib/use-form-draft';
import {DEPARTMENTS} from '@/lib/marketplaceCategories';
import {marketplaceCategoryLabel} from '@/lib/marketplace-offer';
import CurrencySelect from '@/components/CurrencySelect';
import MediaImage from '@/components/MediaImage';
import type {CatalogEquipment} from '@/lib/company-catalog';

export default function CompanyCatalogEditor({companyId,account,item,onSaved,onClose}:{companyId:string;account:string;item:CatalogEquipment;onSaved:()=>void;onClose:()=>void}){
 const t=useTranslations('CompanyCatalog'),market=useTranslations('MarketplaceOffer'),taxonomy=useTranslations('MarketplaceCatalog'),ui=useTranslations();
 const {userId}=useAuth(),owner=useRef(userId);useLayoutEffect(()=>{owner.current=userId;return()=>{owner.current=undefined;};},[userId]);
 const [value,setValue]=useState({profileLinks:profileLinksForEdit(item.profile_links),id:item.id,reference:item.catalog_reference??(item.content_revision?item.id:''),name:item.name,category:item.category,mode:item.catalog_mode??'rent',currency:item.currency??'EUR',rent_price:item.price_on_request?'':String(item.price_day??''),sale_price:String(item.catalog_sale_price??''),unit:item.catalog_rent_unit??'day',quantity:String(item.quantity??1),brand:item.brand??'',model:item.model??'',description:item.description??'',images:item.images??[] as string[],revision:item.content_revision??null});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),pending=useRef(false);
 const same=account===userId;
 const draft=useFormDraft({formKey:`company-catalog:${companyId}:${item.content_revision?item.id:"new"}`,value,restore:setValue,busy,enabled:same});
 const set=(key:string,next:string)=>{draft.resume();setValue(v=>({...v,[key]:next}));};
 const control='mt-1 min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 text-base text-text-primary';
 async function save(){if(pending.current||!same||!draft.loaded)return;pending.current=true;setError('');try{
  if(!await draft.flush())throw new Error(t('unavailable'));if(owner.current!==account)return;setBusy(true);
  const r=await fetch('/api/company-catalog',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',company_id:companyId,account,id:value.id,revision:value.revision,values:value}),signal:AbortSignal.timeout(30000)});const body=await r.json();if(owner.current!==account)return;if(!r.ok)throw new Error(body.error??t('unavailable'));
  await draft.complete();if(owner.current===account)onSaved();
 }catch(e){if(owner.current===account)setError(e instanceof Error?e.message:t('unavailable'));}finally{pending.current=false;if(owner.current===account)setBusy(false);}}
 async function upload(file:File|undefined){if(!file||pending.current||!same||!draft.loaded)return;pending.current=true;setBusy(true);setError('');try{
  if(file.size>10*1024*1024)throw new Error(t('invalid'));
  const form=new FormData();form.set('file',file);const response=await fetch('/api/upload',{method:'POST',body:form,signal:AbortSignal.timeout(30000)});const body=await response.json();if(owner.current!==account)return;if(!response.ok||typeof body.url!=='string')throw new Error(body.error??t('unavailable'));draft.resume();setValue(v=>({...v,images:[...v.images,body.url]}));
 }catch(e){if(owner.current===account)setError(e instanceof Error?e.message:t('unavailable'));}finally{pending.current=false;if(owner.current===account)setBusy(false);}}
 const fields=[['name',t('name')],['brand',market('fields.manufacturer')],['model',market('fields.model')],['quantity',market('fields.quantity')]];
 return <form data-catalog-editor onSubmit={e=>{e.preventDefault();void save();}} className="min-w-0 space-y-4 rounded-2xl border border-border bg-bg-secondary p-4 sm:p-6">
  <h3 className="text-lg font-semibold">{t('editItem')}</h3><FormDraftStatus draft={draft}/>
  <fieldset disabled={busy||!same||!draft.loaded} className="grid min-w-0 gap-4 sm:grid-cols-2">
   <label className="min-w-0 text-sm text-text-secondary">{t('reference')}<input className={control} value={value.reference} readOnly={value.revision!==null} maxLength={120} onChange={e=>set('reference',e.target.value)}/></label>
   {fields.map(([key,label])=><label key={key} className="min-w-0 text-sm text-text-secondary">{label}<input className={control} value={value[key as keyof typeof value] as string} inputMode={key==='quantity'?'numeric':undefined} maxLength={key==='name'?200:120} onChange={e=>set(key,e.target.value)}/></label>)}
   <label className="min-w-0 text-sm text-text-secondary">{ui('MarketplaceNavigation.category')}<select className={control} value={value.category} onChange={e=>set('category',e.target.value)}><option value="">{market('choose')}</option>{value.category&&!DEPARTMENTS.some(d=>d.groups.some(g=>g.id===value.category))&&<option value={value.category}>{marketplaceCategoryLabel(value.category,taxonomy)}</option>}{DEPARTMENTS.filter(d=>d.id!=='dienstleistungen').map(d=><optgroup key={d.id} label={taxonomy(`categories.${d.id}`)}>{d.groups.map(g=><option key={g.id} value={g.id}>{marketplaceCategoryLabel(g.id,taxonomy)}</option>)}</optgroup>)}</select></label>
   <label className="min-w-0 text-sm text-text-secondary">{market('mode')}<select className={control} value={value.mode} onChange={e=>{draft.resume();setValue(v=>({...v,mode:e.target.value,...(e.target.value==='sale'?{rent_price:''}:e.target.value==='rent'?{sale_price:''}:{})}));}}>{['rent','sale','both'].map(mode=><option key={mode} value={mode}>{market(mode)}</option>)}</select></label>
   <CurrencySelect value={value.currency} onChange={v=>set('currency',v)}/>
   {value.mode!=='sale'&&<><label className="text-sm text-text-secondary">{market('rentPrice')}<input className={control} inputMode="decimal" value={value.rent_price} placeholder={market('request')} onChange={e=>set('rent_price',e.target.value)}/></label><label className="text-sm text-text-secondary">{market('unit')}<select className={control} value={value.unit} onChange={e=>set('unit',e.target.value)}>{['hour','day','week','month','project'].map(unit=><option value={unit} key={unit}>{market(unit)}</option>)}</select></label></>}
   {value.mode!=='rent'&&<label className="text-sm text-text-secondary">{market('salePrice')}<input className={control} inputMode="decimal" value={value.sale_price} placeholder={market('request')} onChange={e=>set('sale_price',e.target.value)}/></label>}
   <label className="text-sm text-text-secondary sm:col-span-2">{ui('AdminReview.fields.description')}<textarea className={`${control} min-h-36 py-3`} rows={5} maxLength={6000} value={value.description} onChange={e=>set('description',e.target.value)}/></label>
   <div className="min-w-0 sm:col-span-2"><ProfileLinksEditor value={profileLinksForEdit(value.profileLinks)} onChange={links=>{draft.resume();setValue(v=>({...v,profileLinks:links}));}}/></div>
   <div className="min-w-0 space-y-3 sm:col-span-2"><p className="text-sm text-text-secondary">{t('images')}</p><div className="flex flex-wrap gap-3">{value.images.map((src,index)=><div className="w-24" key={src}><MediaImage src={src} alt="" width={96} height={72} className="h-20 w-24 rounded-lg object-contain"/><button type="button" className="min-h-11 w-full text-sm text-gold" onClick={()=>{draft.resume();setValue(v=>({...v,images:v.images.filter((_,i)=>i!==index)}));}}>{t('remove')}</button></div>)}</div><input className="min-h-11 max-w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp" aria-label={t('images')} disabled={value.images.length>=12||busy} onChange={e=>{void upload(e.target.files?.[0]);e.target.value='';}}/></div>
  </fieldset>
  {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
  <p className="text-sm text-text-muted">{t('reviewHelp')}</p>
  <div className="flex flex-wrap gap-3"><button type="submit" disabled={busy||!same||!draft.loaded} className="min-h-11 rounded-xl bg-gold px-5 py-3 font-semibold text-bg-primary disabled:opacity-40">{market('saveDraft')}</button><button type="button" disabled={busy} className="min-h-11 rounded-xl border border-border px-5 py-3" onClick={()=>void draft.flush().then(saved=>{if(saved&&owner.current===account)onClose();})}>{t('close')}</button></div>
 </form>;
}

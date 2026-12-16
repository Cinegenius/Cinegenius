'use client';
import ProfileLinksEditor from '@/components/ProfileLinksEditor';
import {profileLinksForEdit} from '@/lib/profile-links';
import {useCallback,useEffect,useState,type ChangeEvent,type ReactNode} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {useFormDraft} from '@/lib/use-form-draft';
import FormDraftStatus from '@/components/FormDraftStatus';
import AppDescriptionEditor from './AppDescriptionEditor';
import BrowseSelect from '@/components/BrowseSelect';
import MediaImage from '@/components/MediaImage';
import {APP_CATEGORIES,APP_PLATFORMS,APP_PRICING,emptyAppContent,validateAppContent,appUuid,type AppContent,type CatalogApp} from '@/lib/app-catalog';
import {appCountryOptions,appLanguageOptions} from './AppBrowse';
import AppProfileChoice from './AppProfileChoice';
import {mergeAppCatalogDraft} from '@/lib/app-catalog-draft';
export const appControl='min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary focus:border-gold focus:outline-none';
export type AppCall=(body:Record<string,unknown>)=>Promise<unknown>;
export default function AppEditor({initial,call,onBack,onSaved}:{initial:CatalogApp|null;call:AppCall;onBack:()=>void;onSaved:(app:CatalogApp)=>void}){
 const t=useTranslations('Apps'),locale=useLocale(),{leave}=useFormNavigation();
 const [value,setValue]=useState(()=>({id:initial?.id??crypto.randomUUID(),revision:initial?.revision??0,content:initial?.content??emptyAppContent()}));
 const [validationAttempt,setValidationAttempt]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[invalid,setInvalid]=useState(''),[rights,setRights]=useState(false);
 // Focus only after rendering the error and re-enabling a failed save.
 useEffect(()=>{if(!busy&&invalid){const target=document.getElementById(invalid==='links'?'app-links.ios':invalid==='website'?'app-profileLinks':`app-${invalid}`);target?.focus({preventScroll:true});target?.scrollIntoView({block:'center',behavior:'instant'});}},[busy,invalid,validationAttempt]);
 const restore=useCallback((saved:typeof value)=>{const parsed=validateAppContent(saved.content);if(parsed.content&&appUuid(saved.id)&&Number.isSafeInteger(saved.revision))setValue({...saved,content:parsed.content});},[]);
 const draft=useFormDraft({formKey:`app-catalog:${initial?.id??'new'}`,value,restore,merge:mergeAppCatalogDraft,busy});
 const c=value.content;
 const set=<K extends keyof AppContent>(key:K,v:AppContent[K])=>{draft.resume();setValue(old=>({...old,content:{...old.content,[key]:v}}));};
 async function upload(event:ChangeEvent<HTMLInputElement>,kind:'logo'|'main'|'screenshots'){
  const file=event.target.files?.[0];event.target.value='';if(!file)return;
  if(kind==='screenshots'&&(!c.screenshots.length||c.screenshots.length>=6))return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024){setError(t('errors.upload'));return;}
  setBusy(true);setError('');try{const data=new FormData();data.append('file',file);data.append('upload_id',crypto.randomUUID().replaceAll('-',''));const res=await fetch('/api/upload',{method:'POST',body:data,signal:AbortSignal.timeout(30000)});const json=await res.json();if(!res.ok||typeof json.url!=='string')throw new Error(t('errors.upload'));if(kind==='logo')set('logo',json.url);else if(kind==='main')set('screenshots',[json.url,...c.screenshots.slice(1)]);else set('screenshots',[...c.screenshots,json.url].slice(0,6));}catch{setError(t('errors.upload'));}finally{setBusy(false);}
 }
 async function save(submit:boolean){
  setError('');setInvalid('');const validation=validateAppContent(c,submit);const field=validation.field;
  if(field||submit&&!rights){const name=field??'rights';setInvalid(name);setValidationAttempt(n=>n+1);setError(t('errors.field',{field:fieldName(name)}));return;}
  setBusy(true);try{const app=await call({action:'save',...value,content:validation.content,submit,rights}) as CatalogApp;await draft.complete();onSaved(app);}catch(e){setError(e instanceof Error?e.message:t('errors.unavailable'));if(e instanceof Error&&'field' in e&&typeof e.field==='string'&&fieldName(e.field)){setInvalid(e.field);setValidationAttempt(n=>n+1);setError(e.field==='profileAssociation'?e.message:t('errors.field',{field:fieldName(e.field)}));}}finally{setBusy(false);}
 }
 const linksLabel=useTranslations('ProfileLinks')('title');
 const label=(key:string)=>t(`fields.${key}`);
 const fieldName=(key:string):string=>{
  if(key==='profileLinks'||key==='website')return linksLabel;
  if(key==='rights')return t('rights');
  if(key==='profileAssociation')return t('profileLink.label');
  if(key==='links')return label('platforms');
  if(key.startsWith('links.')&&(APP_PLATFORMS as readonly string[]).includes(key.slice(6)))return t(`platforms.${key.slice(6)}`);
  return ['name','publisher','summary','description','category','publisherCountry','countries','languages','pricing','priceNote','website','logo','screenshots'].includes(key)?label(key):'';
 };
 const selectField=(key:string,children:ReactNode)=><div className="app-editor-field min-w-0" data-invalid={invalid===key||undefined}><label htmlFor={`app-${key}`} className="mb-1 block text-sm">{label(key)}</label>{children}</div>;
 const uploadClass='app-editor-upload mt-2 block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-border bg-bg-primary p-2 text-sm disabled:opacity-50';
 const field=(key:'name'|'publisher'|'summary'|'description'|'priceNote'|'website',max:number,multi=false)=><label className="block text-sm" key={key} htmlFor={`app-${key}`}>{label(key)}{multi?<textarea id={`app-${key}`} rows={5} maxLength={max} value={c[key]} aria-invalid={invalid===key} onChange={e=>set(key,e.target.value)} className={`${appControl} mt-1`}/>:<input id={`app-${key}`} type={key==='website'?'url':'text'} maxLength={max} value={c[key]} aria-invalid={invalid===key} onChange={e=>set(key,e.target.value)} className={`${appControl} mt-1`}/>}</label>;
 return <div className="rounded-2xl border border-border bg-bg-secondary p-4 sm:p-7">
  <button type="button" className="mb-3 min-h-11 text-gold" onClick={()=>leave(onBack)} disabled={busy}>← {t('manage')}</button><h2 className="font-display text-2xl font-bold">{initial?t('edit'):t('present')}</h2><p className="mb-3 mt-2 text-sm text-text-secondary">{t('freeListing')}</p>
  {initial?.status==='approved'&&<p className="mb-4 rounded-xl border border-gold/30 bg-gold/10 p-3 text-sm">{t('editNotice')}</p>}
  <FormDraftStatus draft={draft}/>
  <form className="app-editor-form mt-5 space-y-6" onSubmit={e=>{e.preventDefault();void save(true);}} noValidate>
   <AppProfileChoice value={c.profileAssociation} onChange={v=>set('profileAssociation',v)} call={call} disabled={busy}/>
   <fieldset disabled={busy} className="grid min-w-0 gap-4 disabled:opacity-70 sm:grid-cols-2"><legend className="sr-only">{t('basics')}</legend>{field('name',100)}{field('publisher',160)}
    {selectField('category',<BrowseSelect id="app-category" label={label('category')} value={c.category} options={APP_CATEGORIES.map(value=>({value,label:t(`categories.${value}`)}))} onChange={v=>set('category',v as AppContent['category'])}/>)}
    {selectField('publisherCountry',<BrowseSelect id="app-publisherCountry" label={label('publisherCountry')} value={c.publisherCountry} options={[{value:'',label:t('choose')},...appCountryOptions(locale)]} onChange={v=>set('publisherCountry',v)}/>)}
    <div className="sm:col-span-2">{field('summary',180)}</div><div className="sm:col-span-2"><AppDescriptionEditor value={c.description} onChange={value=>{if(invalid==='description')setInvalid('');set('description',value);}} invalid={invalid==='description'} className={appControl}/></div><div id="app-profileLinks" tabIndex={-1} className="sm:col-span-2"><ProfileLinksEditor value={profileLinksForEdit(c.profileLinks,c.website)} onChange={links=>{set('profileLinks',links);set('website',links[0]?.url??'');}} disabled={busy}/></div>
   </fieldset>
   <fieldset disabled={busy} className="min-w-0 space-y-3"><legend className="mb-2 text-lg font-semibold">{label('platforms')}</legend><p className="text-sm text-text-muted">{t('linksHelp')}</p><div className="grid gap-3 sm:grid-cols-2">{APP_PLATFORMS.map(p=><label key={p} className="block text-sm">{t(`platforms.${p}`)}<input type="url" id={`app-links.${p}`} className={`${appControl} mt-1`} value={c.links[p]??''} maxLength={2000} aria-invalid={invalid===`links.${p}`||invalid==='links'} onChange={e=>set('links',{...c.links,[p]:e.target.value})}/></label>)}</div><span id="app-links" tabIndex={-1} className="sr-only">{label('platforms')}</span></fieldset>
   <fieldset disabled={busy} className="min-w-0"><legend className="mb-3 text-lg font-semibold">{t('availability')}</legend>
    <label className="mb-3 flex min-h-11 items-center gap-2"><input type="checkbox" checked={c.worldwide} onChange={e=>set('worldwide',e.target.checked)}/>{t('worldwide')}</label>
    <div className="grid min-w-0 items-start gap-4 sm:grid-cols-2">
     {!c.worldwide&&selectField('countries',<><BrowseSelect id="app-countries" label={label('countries')} value="" options={[{value:'',label:t('addCountry')},...appCountryOptions(locale).filter(o=>!c.countries.includes(o.value))]} onChange={v=>{if(v)set('countries',[...c.countries,v]);}}/><div className="mt-2 flex flex-wrap gap-1">{c.countries.map(code=><button type="button" key={code} onClick={()=>set('countries',c.countries.filter(v=>v!==code))} className="min-h-11 rounded-lg border border-border px-2 text-sm" aria-label={t('remove',{name:new Intl.DisplayNames([locale],{type:'region'}).of(code)||code})}>{new Intl.DisplayNames([locale],{type:'region'}).of(code)} ×</button>)}</div></>)}
     <div className={c.worldwide?'sm:col-span-2':undefined}>{selectField('languages',<><BrowseSelect id="app-languages" label={label('languages')} value="" options={[{value:'',label:t('addLanguage')},...appLanguageOptions(locale).filter(o=>!c.languages.includes(o.value))]} onChange={v=>{if(v)set('languages',[...c.languages,v]);}}/><div className="mt-2 flex flex-wrap gap-1">{c.languages.map(code=><button type="button" key={code} className="min-h-11 rounded-lg border border-border px-2 text-sm" onClick={()=>set('languages',c.languages.filter(v=>v!==code))} aria-label={t('remove',{name:new Intl.DisplayNames([locale],{type:'language'}).of(code)||code})}>{new Intl.DisplayNames([locale],{type:'language'}).of(code)} ×</button>)}</div></>)}</div>
     {selectField('pricing',<BrowseSelect id="app-pricing" label={label('pricing')} value={c.pricing} options={APP_PRICING.map(value=>({value,label:t(`pricing.${value}`)}))} onChange={v=>set('pricing',v as AppContent['pricing'])}/>)}{field('priceNote',160)}
    </div>
   </fieldset>
   <fieldset disabled={busy} className="min-w-0 space-y-4"><legend className="mb-2 text-lg font-semibold">{t('mediaOptional')}</legend><p className="text-sm text-text-muted">{t('mediaHelp')}</p><label className="block text-sm">{label('logo')}<input id="app-logo" type="file" accept="image/png,image/jpeg,image/webp" className={uploadClass} onChange={e=>void upload(e,'logo')}/></label>{c.logo&&<div className="flex items-center gap-3"><MediaImage src={c.logo} alt={label('logo')} width={80} height={80} className="h-20 w-20 rounded-xl object-contain"/><button type="button" className="min-h-11 text-gold" onClick={()=>set('logo','')}>{t('remove',{name:label('logo')})}</button></div>}
    <div className="space-y-3" data-app-main-image>
     <label className="block text-sm">{label('mainImage')}<input id="app-screenshots" type="file" accept="image/png,image/jpeg,image/webp" className={uploadClass} onChange={e=>void upload(e,'main')}/></label>
     {c.screenshots[0]&&<div className="max-w-xl"><MediaImage src={c.screenshots[0]} alt={label('mainImage')} width={480} height={270} className="aspect-video w-full rounded-xl object-contain"/><button type="button" className="min-h-11 text-sm text-gold" onClick={()=>set('screenshots',c.screenshots.slice(1))}>{t('remove',{name:label('mainImage')})}</button></div>}
    </div>
    <div className="space-y-3" data-app-additional-images>
     <label className="block text-sm">{label('additionalImages')}<input id="app-gallery" type="file" accept="image/png,image/jpeg,image/webp" disabled={!c.screenshots.length||c.screenshots.length>=6} aria-describedby={!c.screenshots.length?'app-main-first':undefined} className={uploadClass} onChange={e=>void upload(e,'screenshots')}/></label>
     {!c.screenshots.length&&<p id="app-main-first" className="text-sm text-text-muted">{t('mediaMainFirst')}</p>}
     <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{c.screenshots.slice(1).map((src,i)=><div key={src}><MediaImage src={src} alt={`${label('additionalImages')} ${i+1}`} width={240} height={140} className="aspect-video w-full rounded-xl object-contain"/><button type="button" className="block min-h-11 text-left text-sm text-gold" onClick={()=>set('screenshots',[src,...c.screenshots.filter(v=>v!==src)])}>{t('mediaSetMain')}</button><button type="button" className="min-h-11 text-sm text-text-secondary" onClick={()=>set('screenshots',c.screenshots.filter(v=>v!==src))}>{t('remove',{name:String(i+1)})}</button></div>)}</div>
    </div>
   </fieldset>
   <label className="flex min-h-11 items-start gap-3 text-sm leading-relaxed"><input id="app-rights" type="checkbox" className="mt-1" checked={rights} aria-invalid={invalid==='rights'} onChange={e=>setRights(e.target.checked)} disabled={busy}/>{t('rights')}</label><p className="text-xs text-text-muted">{t('reviewNotice')}</p>
   {error&&<p id="app-form-error" role="alert" className="rounded-xl border border-red-400/50 p-3 text-sm">{error}</p>}
   <div className="flex flex-wrap gap-3"><button type="button" disabled={busy} onClick={()=>void save(false)} className="min-h-11 rounded-xl border border-border px-4 py-2 disabled:opacity-50">{t('saveDraft')}</button><button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-gold px-5 py-2 font-semibold text-bg-primary disabled:opacity-50">{busy?t('saving'):t('submit')}</button></div>
  </form>
 </div>;
}

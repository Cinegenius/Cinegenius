'use client';
import AdminBackLink from '@/components/admin/AdminBackLink';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type FormEvent} from 'react';
import {useUser} from '@clerk/nextjs';
import {useLocale,useTranslations} from 'next-intl';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {LockKeyhole,Plus,Search,ArrowLeft,MapPin} from 'lucide-react';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {useFormDraft,useUnsavedForm} from '@/lib/use-form-draft';
import FormDraftStatus from '@/components/FormDraftStatus';
import PlaceField from '@/components/PlaceField';
import {listingCurrency} from '@/lib/currency';
import CurrencySelect from '@/components/CurrencySelect';
import ListingImageManager from '@/components/ListingImageManager';
import {LOCATION_CATEGORIES} from '@/lib/location-categories';
import {ANIMAL_SPECIES} from '@/lib/animal-taxonomy';
import {marketplaceCategory} from '@/lib/marketplaceCategories';
import MarketplaceOfferFields from '@/components/MarketplaceOfferFields';
import ListingPriceOptions from '@/components/ListingPriceOptions';
import {marketplaceDraft,marketplaceMetadataPatch,marketplaceBasePrice} from '@/lib/marketplace-offer';
import ListingProductionFields from '@/components/ListingProductionFields';
import {productionContext,productionDetailsDraft} from '@/lib/listing-production-details';
import {countryName} from '@/lib/places/core';
import {type ServiceScope,type ServiceVendor,serviceName} from '@/lib/managed-services';
import {OFFER_TYPES,offerPreview,type ServiceOfferRow,type ServiceOfferDetail} from '@/lib/service-offers';
import {VendorEditor,type Call} from './ServiceWorkspace';
const control='min-h-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50';
const field=control+' w-full min-w-0';
const panel='rounded-2xl border border-border bg-bg-secondary p-4 sm:p-5';
type Request=<T>(action:string,payload?:Record<string,unknown>,legacy?:boolean,scope?:string|null)=>Promise<T>;
type Overview={admin:boolean;scopes:ServiceScope[]};
export default function ServiceOffers(){
 const {user,isLoaded}=useUser(),t=useTranslations('ManagedServices');
 const [attempt,setAttempt]=useState(0);
 if(!isLoaded)return <p role="status">{t('loading')}</p>;
 if(!user)return <Link href="/sign-in?redirect_url=%2Fservices%2Foffers">{t('signIn')}</Link>;
 return <Workspace key={`${user.id}:${attempt}`} account={user.id} onRetry={()=>setAttempt(n=>n+1)}/>;
}
function Workspace({account,onRetry}:{account:string;onRetry:()=>void}){
 const t=useTranslations('ManagedServices'),locale=useLocale(),query=useSearchParams(),{leave}=useFormNavigation();
 const [overview,setOverview]=useState<Overview|null>(null),[rows,setRows]=useState<ServiceOfferRow[]>([]),[total,setTotal]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(true),[denied,setDenied]=useState(false);
 const [overviewError,setOverviewError]=useState('');
 const [filters,setFilters]=useState({country:'',service:'',city:'',status:'',q:'',scope:query.get('scope')??''}),[page,setPage]=useState(0),[tick,setTick]=useState(0),[selected,setSelected]=useState<string|null>(null),[creating,setCreating]=useState(false);
 const alive=useRef(true);useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const call=useCallback<Request>(async(action,payload={},legacy=false,scope=null)=>{
  const response=await fetch(`/api/managed-services${legacy?'':'/offers'}`,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(20000),body:JSON.stringify({accountId:account,action,payload,scope})});
  const body=await response.json();if(!alive.current)throw new Error(t('accountChanged'));
  if(!response.ok){if([401,403].includes(response.status)){setOverview(null);setRows([]);setSelected(null);setCreating(false);setDenied(true);}throw new Error(body.error||t('unavailable'));}
  return body.data;
 },[account,t]);
 const legacy=useCallback<Call>((action,payload,scope)=>call(action,payload,true,scope),[call]);
 useEffect(()=>{let current=true;queueMicrotask(()=>{if(current)void call<Overview>('overview',{},true).then(o=>{if(current){setOverview(o);setOverviewError('');}}).catch(e=>{if(current)setOverviewError(e.message);});});return()=>{current=false;};},[call,tick]);
 const filterKey=JSON.stringify(filters);
 useEffect(()=>{
  let current=true;const timer=setTimeout(()=>{setBusy(true);setError('');setRows([]);call<{rows:ServiceOfferRow[];total:number}>('list',{...JSON.parse(filterKey),page}).then(d=>{if(current){setRows(d.rows);setTotal(d.total);}}).catch(e=>{if(current)setError(e.message);}).finally(()=>{if(current)setBusy(false);});},200);
  return()=>{current=false;clearTimeout(timer);};
 },[call,filterKey,page,tick]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')setTick(n=>n+1);};window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);const timer=setInterval(refresh,60000);return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);clearInterval(timer);};},[]);
 const update=(key:keyof typeof filters,value:string)=>{setFilters(f=>({...f,[key]:value}));setPage(0);};
 const countries=[...new Set(overview?.scopes.map(s=>s.country)??[])].sort((a,b)=>countryName(a,locale).localeCompare(countryName(b,locale),locale));
 if(denied)return <section className={panel+' space-y-3'}><p role="alert">{t('denied')}</p><div className="flex flex-wrap gap-2"><button type="button" className={control} onClick={onRetry}>{t('retry')}</button><Link href="/dashboard" className={control}>{t('back')}</Link></div></section>;
 if(selected)return <OfferEditor key={selected} id={selected} account={account} call={call} legacy={legacy} onClose={()=>leave(()=>{setSelected(null);setTick(x=>x+1);})}/>;
 return <div data-ph-no-capture data-sentry-mask className="space-y-5">
  <header className="flex flex-wrap items-start justify-between gap-3"><div><AdminBackLink className="inline-flex min-h-11 items-center gap-2 text-sm text-text-muted" href="/services"><ArrowLeft size={16}/>{t('title')}</AdminBackLink><h1 className="font-display text-3xl">{t('offersWorkspace')}</h1><p className="mt-2 max-w-3xl text-sm text-text-muted">{t(overview?.admin?'offersAllIntro':'offersTeamIntro')}</p></div><button className={control+' inline-flex items-center gap-2 border-gold text-gold'} disabled={!overview?.scopes.length} onClick={()=>leave(()=>setCreating(true))}><Plus size={18}/>{t('newOffer')}</button></header>
  {creating&&overview&&<CreateOffer overview={overview} call={call} legacy={legacy} onClose={()=>leave(()=>setCreating(false))} onCreated={id=>{setCreating(false);setSelected(id);}}/>}
  <section className={panel+' grid gap-3 sm:grid-cols-2 lg:grid-cols-5'} aria-label={t('filters')}>
   <label className="sm:col-span-2 lg:col-span-2"><span className="mb-1 flex items-center gap-2 text-sm"><Search size={15}/>{t('searchOffers')}</span><input className={field} value={filters.q} maxLength={120} onChange={e=>update('q',e.target.value)}/></label>
   <label className="text-sm">{t('country')}<select aria-label={t('country')} className={field+' mt-1'} value={filters.country} onChange={e=>update('country',e.target.value)}><option value="">{t('allCountries')}</option>{countries.map(c=><option key={c} value={c}>{countryName(c,locale)}</option>)}</select></label>
   <label className="text-sm">{t('city')}<input className={field+' mt-1'} value={filters.city} maxLength={120} onChange={e=>update('city',e.target.value)}/></label>
   <label className="text-sm">{t('area')}<select aria-label={t('area')} className={field+' mt-1'} value={filters.service} onChange={e=>update('service',e.target.value)}><option value="">{t('allAreas')}</option><option value="location">{t('location')}</option><option value="market">{t('market')}</option></select></label>
   <label className="text-sm">{t('status')}<select aria-label={t('status')} className={field+' mt-1'} value={filters.status} onChange={e=>update('status',e.target.value)}><option value="">{t('allStatuses')}</option>{['draft','pending','approved','owner_published','changes_requested','rejected','hidden','legacy_review_required'].map(s=><option value={s} key={s}>{t('offerStatuses.'+s)}</option>)}</select></label>
   {filters.scope&&<button className={control+' self-end'} onClick={()=>update('scope','')}>{t('clearTeamFilter')}</button>}
   <p className="flex items-center gap-2 self-end py-2 text-sm text-text-muted sm:col-span-2 lg:col-span-3"><LockKeyhole size={16}/>{t('internalOnly')}</p>
  </section>
  {(overviewError||error)&&<div role="alert" className={panel+' space-y-2'}><p>{overviewError||error}</p><button className={control} onClick={()=>setTick(x=>x+1)}>{t('retry')}</button></div>}
  <section className="overflow-hidden rounded-2xl border border-border bg-bg-secondary" aria-busy={busy}>
   <div className="flex flex-wrap justify-between gap-2 border-b border-border px-4 py-3"><h2 className="text-sm font-semibold">{t('offersCount',{count:total})}</h2><span className="text-xs text-text-muted">{t('orderedByPlace')}</span></div>
   {busy?<p role="status" className="p-5">{t('loading')}</p>:!error&&rows.length===0?<div className="space-y-3 p-5"><p>{t('noOffers')}</p>{overview?.admin&&<p className="text-sm text-text-muted">{t('importHint')}</p>}</div>:<ul className="divide-y divide-border">{rows.map(row=><li key={row.id}>
    <button className="grid min-h-20 w-full gap-2 px-4 py-3 text-left hover:bg-bg-elevated focus-visible:outline-2 focus-visible:outline-gold sm:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)]" onClick={()=>leave(()=>setSelected(row.id))}>
     <div className="min-w-0"><strong className="block break-words text-sm">{row.title}</strong><span className="text-xs text-text-muted">{t(row.service==='location'?'location':'market')} · {t('offerTypes.'+row.type)}</span></div>
     <div className="min-w-0 text-sm"><span className="flex items-center gap-1"><MapPin size={13}/>{countryName(row.country,locale)}</span><span className="block break-words text-text-muted">{row.city||t('notSet')}</span></div>
     <div className="min-w-0 break-words text-sm"><span className="block">{row.vendor_name}</span><span className="text-xs text-text-muted">{t(row.contact_complete?'privateContactStored':'contactMissing')}</span></div>
     <div><span className={`inline-block rounded-full px-2 py-1 text-xs ${row.published?'bg-gold/10 text-gold':'bg-bg-elevated text-text-secondary'}`}>{t('offerStatuses.'+row.moderation_status)}</span></div>
    </button>
   </li>)}</ul>}
  </section>
  <nav className="flex items-center justify-between gap-3" aria-label={t('pages')}><button className={control} disabled={!page||busy} onClick={()=>setPage(p=>p-1)}>{t('previous')}</button><span className="text-sm text-text-muted">{page+1} / {Math.max(1,Math.ceil(total/30))}</span><button className={control} disabled={(page+1)*30>=total||busy} onClick={()=>setPage(p=>p+1)}>{t('next')}</button></nav>
 </div>;
}
function CreateOffer({overview,call,legacy,onClose,onCreated}:{overview:Overview;call:Request;legacy:Call;onClose:()=>void;onCreated:(id:string)=>void}){
 const t=useTranslations('ManagedServices'),locale=useLocale(),[scope,setScope]=useState(overview.scopes.length===1?overview.scopes[0].id:''),[vendor,setVendor]=useState(''),[vendors,setVendors]=useState<ServiceVendor[]>([]),[vendorPage,setVendorPage]=useState(0),[title,setTitle]=useState(''),[type,setType]=useState('location'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const id=useRef(crypto.randomUUID()),pending=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);useUnsavedForm(!!title||busy);
 const selected=overview.scopes.find(s=>s.id===scope);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(!live)return;setVendors([]);if(!scope)return;void legacy<ServiceVendor[]>('vendors',{page:vendorPage},scope).then(v=>{if(live)setVendors(v);}).catch(e=>{if(live)setError(e.message);});});return()=>{live=false;};},[legacy,scope,vendorPage]);
 async function create(e:FormEvent){e.preventDefault();if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const d=await call<ServiceOfferDetail>('create',{id:id.current,scope,vendor:vendor||id.current,newVendor:!vendor,title,type:selected?.service==='location'?'location':type==='location'?'prop':type});if(alive.current)onCreated(d.listing.id);}catch(e){if(alive.current)setError(e instanceof Error?e.message:t('unavailable'));}finally{pending.current=false;if(alive.current)setBusy(false);}}
 return <section className={panel+' space-y-4'}><div className="flex justify-between gap-2"><h2 className="font-semibold">{t('newOffer')}</h2><button type="button" className={control} onClick={onClose}>{t('close')}</button></div><form onSubmit={create} className="space-y-4"><fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
  <label className="text-sm">{t('responsibleTeam')}<select aria-label={t('responsibleTeam')} required className={field+' mt-1'} value={scope} onChange={e=>{setScope(e.target.value);setVendor('');setVendorPage(0);id.current=crypto.randomUUID();}}><option value="">{t('choose')}</option>{overview.scopes.map(s=><option key={s.id} value={s.id}>{t(s.service)} · {countryName(s.country,locale)}</option>)}</select></label>
  {selected?.service==='market'&&<label className="text-sm">{t('offerType')}<select aria-label={t('offerType')} className={field+' mt-1'} value={type==='location'?'prop':type} onChange={e=>setType(e.target.value)}>{OFFER_TYPES.filter(t=>t!=='location').map(s=><option key={s} value={s}>{t('offerTypes.'+s)}</option>)}</select></label>}
  <details className="text-sm sm:col-span-2"><summary className="min-h-11 cursor-pointer py-3">{t('existingVendor')}</summary><label className="block text-sm">{t('vendorRecord')}<select aria-label={t('vendorRecord')} className={field+' mt-1'} value={vendor} onChange={e=>setVendor(e.target.value)}><option value="">{t('contactLater')}</option>{vendors.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>{(vendorPage>0||vendors.length>=50)&&<div className="mt-2 flex gap-2"><button type="button" className={control} disabled={!vendorPage} onClick={()=>setVendorPage(n=>n-1)}>{t('previous')}</button><button type="button" className={control} disabled={vendors.length<50} onClick={()=>setVendorPage(n=>n+1)}>{t('next')}</button></div>}</details>
  <label className="text-sm">{t('offerTitle')}<input required maxLength={200} className={field+' mt-1'} value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <p className="text-sm text-text-muted sm:col-span-2">{t('createDraftHint')}</p><button className={control+' text-gold'} type="submit">{t(busy?'saving':'createDraft')}</button>
 </fieldset></form>{error&&<p role="alert" className="text-error">{error}</p>}</section>;
}
function OfferEditor({id,account,call,legacy,onClose}:{id:string;account:string;call:Request;legacy:Call;onClose:()=>void}){
 const t=useTranslations('ManagedServices'),[detail,setDetail]=useState<ServiceOfferDetail|null>(null),[error,setError]=useState(''),[tick,setTick]=useState(0),[tab,setTab]=useState<'public'|'private'>('public');const {leave}=useFormNavigation();
 useEffect(()=>{let live=true;call<ServiceOfferDetail>('get',{id}).then(d=>{if(live){setDetail(d);setError('');}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[id,call,tick]);
 useEffect(()=>{const check=()=>{if(document.visibilityState==='visible')void call<ServiceOfferDetail>('get',{id}).catch(e=>setError(e.message));};window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);const timer=setInterval(check,60000);return()=>{window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);clearInterval(timer);};},[call,id]);
 return <div data-ph-no-capture data-sentry-mask className="space-y-4"><button className={control+' inline-flex items-center gap-2'} onClick={onClose}><ArrowLeft size={16}/>{t('offersWorkspace')}</button>
  {error&&<div role="alert"><p>{error}</p><button className={control} onClick={()=>setTick(n=>n+1)}>{t('retry')}</button></div>}
  {!detail?<p role="status">{t('loading')}</p>:<><header><p className="text-sm text-gold">{serviceName(detail.scope.service)}</p><h1 className="mt-1 break-words font-display text-2xl">{detail.listing.title}</h1></header><nav className="flex flex-wrap gap-2" aria-label={t('sections')}><button aria-pressed={tab==='public'} className={control+(tab==='public'?' border-gold text-gold':'')} onClick={()=>leave(()=>setTab('public'))}>{t('publicOffer')}</button><button aria-pressed={tab==='private'} className={control+' inline-flex items-center gap-2'+(tab==='private'?' border-gold text-gold':'')} onClick={()=>leave(()=>setTab('private'))}><LockKeyhole size={16}/>{t('privateProvider')}</button></nav>
   {tab==='public'&&<div className={panel+' text-sm'}><p className="font-semibold">{t('beforeSubmit')}</p><ul className="mt-2 space-y-1 text-text-muted">{!detail.listing.city&&<li>{t('city')}</li>}{!detail.listing.category&&<li>{t('category')}</li>}{!detail.vendor.mandate.trim()&&<li><button className="min-h-11 text-gold underline" onClick={()=>leave(()=>setTab('private'))}>{t('mandate')}</button></li>}</ul><span>{t('offerStatuses.'+detail.listing.moderation_status)}</span></div>}{tab==='private'?<div className="space-y-3"><p className="rounded-xl border border-gold/30 bg-gold/5 p-3 text-sm">{t('providerPrivacy')}</p><VendorEditor key={detail.vendor.id+':'+detail.vendor.revision} vendor={detail.vendor} call={legacy} onClose={()=>leave(()=>setTab('public'))} onSaved={()=>setTick(n=>n+1)}/></div>:<OfferForm key={id+':'+detail.revision+':'+tick} detail={detail} account={account} call={call} onSaved={setDetail} onReload={()=>setTick(n=>n+1)}/>}
  </>}
 </div>;
}
function OfferForm({detail,account,call,onSaved,onReload}:{detail:ServiceOfferDetail;account:string;call:Request;onSaved:(d:ServiceOfferDetail)=>void;onReload:()=>void}){
 const t=useTranslations('ManagedServices'),all=useTranslations(),l=detail.listing;
 const [value,setValue]=useState({revision:detail.revision,title:l.title,description:l.description??'',city:[l.city,l.place_region_name,detail.scope.country].filter(Boolean).join(', '),selectedCityId:l.place_city_id??'',category:l.category??'',price:Number(l.price)||0,currency:listingCurrency(l.metadata),images:[l.image_url,...l.extra_images??[]].filter((v):v is string=>!!v),production_details:productionDetailsDraft(l.metadata?.production_details),priceOnRequest:l.metadata?.price_on_request===true,priceNegotiable:l.metadata?.price_negotiable===true,marketDraft:marketplaceDraft(l.category??'',Number(l.price)||0,l.metadata)});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[uploads,setUploads]=useState({uploading:false,failed:0}),[saved,setSaved]=useState(false);
 const pending=useRef(false),alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const draft=useFormDraft({formKey:`service:${detail.scope.id}:listing:${l.id}`,endpoint:'/api/managed-services/drafts',value,restore:v=>setValue(v)});
 const preview=useCallback((ref:string)=>offerPreview(l.id,ref),[l.id]);
 const context=productionContext(l.type,value.category);
 const market=l.type==='prop'||l.type==='vehicle';
 const options=l.type==='location'?LOCATION_CATEGORIES.map(c=>({value:c.value,label:all('menu.'+c.messageKey)})):ANIMAL_SPECIES.map(c=>({value:c.category,label:all('FilmAnimals.species.'+c.id)}));
 useUnsavedForm(busy||uploads.uploading);
 async function save(submit:boolean){
  if(pending.current||!draft.loaded||uploads.uploading||uploads.failed)return;pending.current=true;setBusy(true);setError('');
  try{const details=market&&marketplaceCategory(value.category,l.type)?.subcategory?marketplaceMetadataPatch(value.marketDraft):null;let d=await call<ServiceOfferDetail>('save',{id:l.id,revision:value.revision,fields:{...value,...(details?{marketplace:details.marketplace,price:marketplaceBasePrice(value.marketDraft),currency:details.price_currency,priceOnRequest:details.price_on_request,priceNegotiable:details.price_negotiable,production_details:details.production_details}: {})}});setValue(v=>({...v,revision:d.revision}));if(submit)d=await call<ServiceOfferDetail>('submit',{id:l.id,revision:d.revision});await draft.complete();if(alive.current){setSaved(true);onSaved(d);}}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:t('unavailable'));}finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 return <form className={panel+' space-y-5'} onSubmit={e=>{e.preventDefault();void save(false);}} onChange={()=>{setSaved(false);draft.resume();}}>
  <fieldset disabled={busy} className="min-w-0 space-y-5">
   <p className="text-sm text-text-muted">{t('publicOfferHint')}</p>
   <label className="block text-sm">{t('offerTitle')}<input required maxLength={200} className={field+' mt-1'} value={value.title} onChange={e=>setValue({...value,title:e.target.value})}/></label>
   <label className="block text-sm">{t('description')}<textarea rows={5} maxLength={5000} className={field+' mt-1'} value={value.description} onChange={e=>setValue({...value,description:e.target.value})}/></label>
   <PlaceField value={value.city} lockedCountry={detail.scope.country} selectedCityId={value.selectedCityId} onChange={(city,cityId)=>setValue({...value,city,selectedCityId:cityId??''})}/>
   {market?<MarketplaceOfferFields vehicleOnly={l.type==='vehicle'} value={value.marketDraft} onChange={marketDraft=>setValue({...value,marketDraft,category:marketDraft.category})}/>:<>
    <label className="block text-sm">{t('category')}<select aria-label={t('category')} className={field+' mt-1'} value={value.category} onChange={e=>setValue({...value,category:e.target.value})}><option value="">{t('choose')}</option>{value.category&&!options.some(o=>o.value===value.category)&&<option value={value.category}>{value.category}</option>}{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    <ListingPriceOptions onRequest={value.priceOnRequest} negotiable={value.priceNegotiable} onChange={v=>setValue({...value,...v})}/>
    <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">{t('price')}<input className={field+' mt-1'} type="number" min={0} max={1e9} step="0.01" value={value.price} onChange={e=>setValue({...value,price:Number(e.target.value)})}/></label><label className="text-sm">{t('currency')}<CurrencySelect value={value.currency} onChange={currency=>setValue({...value,currency})}/></label></div>
   </>}
   {detail.serviceOwned?<ListingImageManager value={value.images} onChange={images=>setValue(v=>({...v,images}))} onStatusChange={setUploads} previewUrl={preview} uploadUrl={`/api/managed-services/offers/upload?id=${l.id}&revision=${value.revision}&account=${encodeURIComponent(account)}`}/>:<p className="text-sm text-text-muted">{t('transferFirst')}</p>}
   {!market&&context&&<ListingProductionFields context={context} value={value.production_details} onChange={production_details=>setValue({...value,production_details})}/>}
   <div className="flex flex-wrap gap-3"><button className={control+' text-gold'} disabled={!draft.loaded||uploads.uploading||!!uploads.failed} type="submit">{t(busy?'saving':'save')}</button><button className={control+' border-gold text-gold'} disabled={!draft.loaded||uploads.uploading||!!uploads.failed} type="button" onClick={()=>void save(true)}>{t('submitOffer')}</button></div>
   <p className="text-xs text-text-muted">{t('listingReview')}</p>
  </fieldset>
  <FormDraftStatus draft={draft}/>{error&&<div role="alert" className="space-y-2"><p className="text-error">{error}</p><button type="button" className={control} onClick={async()=>{if(window.confirm(t('reloadDiscard'))){await draft.complete();onReload();}}}>{t('refresh')}</button></div>}{saved&&<p role="status">{t('saved')}</p>}
 </form>;
}

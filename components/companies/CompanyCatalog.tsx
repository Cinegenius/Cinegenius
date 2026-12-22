'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useLocale,useTranslations} from 'next-intl';
import {Package} from 'lucide-react';
import ListingImage from '@/components/ListingImage';
import CurrencySelect from '@/components/CurrencySelect';
import {marketplaceCategoryLabel} from '@/lib/marketplace-offer';
import {listingPriceLabel} from '@/lib/listing-price';
import {catalogItemHref,catalogPriceMetadata,type CatalogEquipment} from '@/lib/company-catalog';

export type CatalogPreview = {data: CatalogEquipment[]; count: number; categories: string[]; total: number};

export default function CompanyCatalog({slug,initial}:{slug:string;initial:CatalogPreview|null}){
 const t=useTranslations('CompanyCatalog'),ui=useTranslations(),market=useTranslations('MarketplaceOffer'),categories=useTranslations('MarketplaceCatalog'),locale=useLocale();
 const [q,setQ]=useState(''),[category,setCategory]=useState(''),[mode,setMode]=useState(''),[sort,setSort]=useState('name'),[currency,setCurrency]=useState('EUR'),[page,setPage]=useState(0),[retry,setRetry]=useState(0);
 const params=new URLSearchParams({slug,q,category,mode,sort,page:String(page),currency});
 const key=params.toString();
 const [result,setResult]=useState<(CatalogPreview & {key:string})|null>(()=>initial ? {...initial,key} : null),[error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();const timer=setTimeout(()=>{
  fetch(`/api/company-catalog?${key}`,{signal:controller.signal,cache:'no-store'}).then(async r=>{const body=await r.json();if(!r.ok)throw new Error();return body;}).then(body=>{if(!controller.signal.aborted){setResult({key,data:body.data,count:body.count,categories:body.summary.categories,total:body.summary.total});setError('');}}).catch(()=>{if(!controller.signal.aborted)setError(key);});
 },180);return()=>{clearTimeout(timer);controller.abort();};},[key,retry]);
 const busy=result?.key!==key,errorHere=error===key,items=busy?[]:result?.data??[];
 const reset=(fn:()=>void)=>{fn();setPage(0);};
 const control='min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary';
 if(result?.total===0&&!q&&!category&&!mode&&!errorHere)return null;
 return <section id="catalog" className="min-w-0 space-y-4 scroll-mt-24" aria-label={t('title')}>
  <h2 className="flex items-center gap-2 text-xl font-semibold"><Package size={20} className="text-gold"/>{t('title')}</h2>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="min-w-0 text-sm text-text-secondary">{ui('props.searchPlaceholder')}<input className={control} type="search" value={q} onChange={e=>reset(()=>setQ(e.target.value))}/></label>
   <label className="min-w-0 text-sm text-text-secondary">{ui('MarketplaceNavigation.category')}<select className={control} value={category} onChange={e=>reset(()=>setCategory(e.target.value))}><option value="">{ui('common.all')}</option>{result?.categories.map(id=><option key={id} value={id}>{marketplaceCategoryLabel(id,categories)}</option>)}</select></label>
   <label className="min-w-0 text-sm text-text-secondary">{market('mode')}<select className={control} value={mode} onChange={e=>reset(()=>setMode(e.target.value))}><option value="">{ui('common.all')}</option><option value="rent">{market('rent')}</option><option value="sale">{market('sale')}</option></select></label>
   <label className="min-w-0 text-sm text-text-secondary">{t('sort')}<select className={control} value={sort} onChange={e=>reset(()=>setSort(e.target.value))}><option value="name">{t('nameSort')}</option><option value="price-asc">{ui('props.sortPriceAsc')}</option><option value="price-desc">{ui('props.sortPriceDesc')}</option></select></label>
   {sort!=='name'&&<div className="sm:col-span-2"><CurrencySelect value={currency} onChange={value=>reset(()=>setCurrency(value))}/><p className="mt-1 text-xs text-text-muted">{market(mode==='sale'?'salePrice':'rentPrice')} · {currency}</p></div>}
  </div>
  {errorHere?<div role="alert" className="text-sm text-red-400">{t('unavailable')} <button className="min-h-11 px-3 underline" onClick={()=>setRetry(v=>v+1)}>{t('retry')}</button></div>:busy?<p role="status" className="text-sm text-text-muted">{ui('MarketplaceNavigation.loading')}</p>:<>
   <p className="text-sm text-text-muted" role="status">{ui('props.results',{count:result?.count??0})}</p>
   <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,160px),1fr))] gap-3">
    {items.map(item=><Link key={item.id} href={catalogItemHref(slug,item.id)} className="browse-card min-w-0 overflow-hidden rounded-xl border border-border bg-bg-secondary">
     <div className="relative aspect-[4/3] overflow-hidden bg-bg-elevated">
      {item.images?.[0]
       ? <ListingImage src={item.images[0]} alt="" fill className="bg-white object-contain" loading="lazy" mediaSize="thumbnail" sizes="(max-width:640px) 45vw,240px"/>
       : <Package aria-hidden="true" size={30} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-text-muted"/>}
     </div>
     <div className="space-y-2 p-3"><span className="text-xs font-medium text-gold">{market(item.catalog_mode==='sale'?'sale':item.catalog_mode==='both'?'both':'rent')}</span><h3 className="line-clamp-2 min-h-10 text-sm font-semibold">{item.name}</h3><p className="text-xs text-text-secondary">{listingPriceLabel(item.price_day??0,catalogPriceMetadata(item),'',locale,market)}</p>{typeof item.available==='boolean'&&<p className={item.available?'text-xs text-emerald-400':'text-xs text-text-muted'}>{ui(item.available?'common.available':'common.unavailable')}</p>}</div>
    </Link>)}
   </div>
   {(page>0||(result?.count??0)>(page+1)*24)&&<div className="flex flex-wrap items-center justify-between gap-3"><button className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" disabled={page===0} onClick={()=>setPage(n=>n-1)}>{t('previous')}</button><span className="text-sm text-text-muted">{page+1} / {Math.ceil((result?.count??0)/24)}</span><button className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" disabled={(page+1)*24>=(result?.count??0)} onClick={()=>setPage(n=>n+1)}>{t('next')}</button></div>}
  </>}
 </section>;
}

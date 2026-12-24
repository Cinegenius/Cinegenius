'use client';
import {useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {useLocale,useTranslations} from 'next-intl';
import MobileBrowseControls from '@/components/MobileBrowseControls';
import BrowseSelect from '@/components/BrowseSelect';
import DirectoryCategorySections from '@/components/DirectoryCategorySections';
import type {DirectorySection} from '@/lib/directory-sections';
import AppCard from './AppCard';
import styles from './AppBrowse.module.css';
import {APP_CATEGORIES,APP_PLATFORMS,APP_PRICING,type CatalogApp} from '@/lib/app-catalog';
import type {AppFilters} from '@/lib/app-catalog-server';
import {COUNTRY_CODES} from '@/lib/places/countries';
const languages=['ar','cs','de','en','es','fr','hi','hu','it','ja','ko','nl','pl','pt','ru','sv','tr','uk','zh'];
export function appCountryOptions(locale:string){const names=new Intl.DisplayNames([locale],{type:'region'});return COUNTRY_CODES.map(value=>({value,label:names.of(value)??value})).sort((a,b)=>a.label.localeCompare(b.label,locale));}
export function appLanguageOptions(locale:string){const names=new Intl.DisplayNames([locale],{type:'language'});return languages.map(value=>({value,label:names.of(value)??value})).sort((a,b)=>a.label.localeCompare(b.label,locale));}
export default function AppBrowse({filters,rows,total,failed,sections=null}:{filters:AppFilters;rows:CatalogApp[];total:number;failed:boolean;sections?:DirectorySection<CatalogApp>[]|null}){
 const sectionText=useTranslations('DirectorySections');
 const t=useTranslations('Apps'),locale=useLocale(),router=useRouter(),[query,setQuery]=useState(filters.q),[pending,start]=useTransition();
 const change=(patch:Partial<AppFilters>)=>{const next={...filters,q:query,page:0,...patch};const p=new URLSearchParams({country:next.country||'all'});for(const [key,v] of Object.entries(next))if(v!==''&&v!==0)p.set(key,String(v));start(()=>router.push(`/apps?${p}`,{scroll:false}));};
 const choices=(ids:readonly string[],key:string)=>[{value:'',label:t('any')},...ids.map(value=>({value,label:t(`${key}.${value}`)}))];
 const count=[filters.category,filters.platform,filters.country,filters.language,filters.pricing].filter(Boolean).length;
 return <div className={styles.browse} aria-busy={pending}>
  <MobileBrowseControls query={query} onQueryChange={setQuery} onSearch={()=>change({q:query})} searchPlaceholder={t('search')} sortValue={filters.sort} sortOptions={[{value:'newest',label:t('newest')},{value:'name',label:t('alphabetical')}]} onSortChange={sort=>change({sort})} categoryLabel={t('fields.category')} allCategoryLabel={t('any')} categories={choices(APP_CATEGORIES,'categories')} categoryValue={filters.category} onCategoryChange={category=>change({category})} resultSummary={t('results',{count:total})} resultCount={failed?null:total} filterCount={count} onReset={()=>{setQuery('');change({q:'',category:'',platform:'',country:'',language:'',pricing:'',sort:'newest'});}} resetLabel={t('reset')} showResultsLabel={t('showResults')}>
   <BrowseSelect label={t('fields.platforms')} value={filters.platform} options={choices(APP_PLATFORMS,'platforms')} onChange={platform=>change({platform})}/>
   <BrowseSelect label={t('fields.countries')} value={filters.country} options={[{value:'',label:t('any')},...appCountryOptions(locale)]} onChange={country=>change({country})}/>
   <BrowseSelect label={t('fields.languages')} value={filters.language} options={[{value:'',label:t('any')},...appLanguageOptions(locale)]} onChange={language=>change({language})}/>
   <BrowseSelect label={t('fields.pricing')} value={filters.pricing} options={choices(APP_PRICING,'pricing')} onChange={pricing=>change({pricing})}/>
  </MobileBrowseControls>
  {filters.category&&<button type="button" className="mb-4 min-h-11 text-sm text-gold" onClick={()=>change({category:'',q:''})}>{sectionText('back')}</button>}
  {failed?<div role="alert" className="rounded-xl border border-border bg-bg-secondary p-6"><p>{t('errors.unavailable')}</p><button className="min-h-11 text-gold" onClick={()=>router.refresh()}>{t('retry')}</button></div>:rows.length?sections?<DirectoryCategorySections sections={sections} label={id=>t(`categories.${id}`)} onSelect={category=>change({category})} renderCard={app=><AppCard key={app.id} app={app} compact preview/>}/>:<div className={`${styles.list} grid gap-4 sm:grid-cols-2 xl:grid-cols-3`}>{rows.map(app=><AppCard key={app.id} app={app}/>)}</div>:<div className="rounded-2xl border border-border bg-bg-secondary p-8 text-center"><h2 className="text-xl font-semibold">{t('empty')}</h2><p className="mt-2 text-text-secondary">{t('emptyHint')}</p></div>}
  {!failed&&!sections&&total>24&&<nav aria-label={t('pages')} className="my-6 flex items-center justify-center gap-4"><button disabled={filters.page===0||pending} className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" onClick={()=>change({page:filters.page-1})}>{t('previous')}</button><span>{filters.page+1} / {Math.ceil(total/24)}</span><button disabled={(filters.page+1)*24>=total||pending} className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" onClick={()=>change({page:filters.page+1})}>{t('next')}</button></nav>}
 </div>;
}

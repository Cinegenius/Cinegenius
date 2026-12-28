'use client';
import {useOptimistic,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {useNativeAppAppearance} from '@/lib/use-native-app-appearance';
import {useLocale,useTranslations} from 'next-intl';
import MobileBrowseControls, {MobileFilterField} from '@/components/MobileBrowseControls';
import BrowseSelect from '@/components/BrowseSelect';
import DirectoryCategorySections from '@/components/DirectoryCategorySections';
import type {DirectorySection} from '@/lib/directory-sections';
import AppCard from './AppCard';
import styles from './AppBrowse.module.css';
import {APP_CATEGORIES,APP_PLATFORMS,APP_PRICING,type CatalogApp} from '@/lib/app-catalog';
import type {AppFacets,AppFilters} from '@/lib/app-catalog-server';
import {COUNTRY_CODES} from '@/lib/places/countries';
const languages=['ar','cs','de','en','es','fr','hi','hu','it','ja','ko','nl','pl','pt','ru','sv','tr','uk','zh'];
export function appCountryOptions(locale:string){const names=new Intl.DisplayNames([locale],{type:'region'});return COUNTRY_CODES.map(value=>({value,label:names.of(value)??value})).sort((a,b)=>a.label.localeCompare(b.label,locale));}
export function appLanguageOptions(locale:string, values:readonly string[]=languages) {
 const names=new Intl.DisplayNames([locale],{type:'language'});
 return values.map(value=>{
  try { return {value,label:names.of(value)??value}; }
  catch { return {value,label:value}; }
 }).sort((a,b)=>a.label.localeCompare(b.label,locale));
}
export default function AppBrowse({filters:initialFilters,facets,rows,total,failed,sections=null}:{filters:AppFilters;facets:AppFacets|null;rows:CatalogApp[];total:number;failed:boolean;sections?:DirectorySection<CatalogApp>[]|null}){
 const sectionText=useTranslations('DirectorySections');
 const nativeAppearance=useNativeAppAppearance();
 const [filters,showFilters]=useOptimistic(initialFilters);
 const t=useTranslations('Apps'),locale=useLocale(),router=useRouter(),[query,setQuery]=useState(filters.q),[pending,start]=useTransition();
 const change=(patch:Partial<AppFilters>)=>{const next={...filters,q:query,page:0,...patch};const p=new URLSearchParams({country:next.country||'all'});for(const [key,v] of Object.entries(next))if(v!==''&&v!==0)p.set(key,String(v));start(()=>{showFilters(next);router.push(`/apps?${p}`,{scroll:false});});};
 const choices=(ids:readonly string[],key:string)=>[{value:'',label:t('any')},...ids.map(value=>({value,label:t(`${key}.${value}`)}))];
 const categoryValues = filters.category ? filters.category.split(',') : [];
 const availableLanguages = new Set(facets?.language);
 if (filters.language) availableLanguages.add(filters.language);
 const options = {
  category: choices(APP_CATEGORIES.filter(id => categoryValues.includes(id) || facets?.category.includes(id)),'categories'),
  platform: choices(APP_PLATFORMS.filter(id => filters.platform === id || facets?.platform.includes(id)),'platforms'),
  country: [{value:'',label:t('any')},...appCountryOptions(locale).filter(({value}) => filters.country === value || facets?.worldwide || facets?.country.includes(value))],
  language: [{value:'',label:t('any')},...appLanguageOptions(locale,[...availableLanguages])],
  pricing: choices(APP_PRICING.filter(id => filters.pricing === id || facets?.pricing.includes(id)),'pricing'),
 };
 const changeCategories = (values:string[]) => change({category:values.join(',')});
 const chips = [
  ...categoryValues.map(value => ({id:`category:${value}`,label:t(`categories.${value}`),onRemove:()=>changeCategories(categoryValues.filter(id=>id!==value))})),
  ...(['platform','country','language','pricing'] as const).flatMap(id => {
  const value = filters[id];
  if (!value) return [];
  return [{id, label: options[id].find(option => option.value === value)?.label ?? value, onRemove: () => change({[id]:''})}];
  }),
 ];
 return <div className={styles.browse} aria-busy={pending}>
  <MobileBrowseControls categoryPlacement="toolbar" onClearSearch={()=>{setQuery('');if(filters.q)change({q:''});}} query={query} onQueryChange={setQuery} onSearch={()=>change({q:query})} searchPlaceholder={t('search')} sortValue={filters.sort} sortOptions={[{value:'newest',label:t('newest')},{value:'name',label:t('alphabetical')}]} onSortChange={sort=>change({sort})} categoryLabel={t('fields.category')} allCategoryLabel={t('any')} categories={options.category} categoryValue={categoryValues[0] ?? ''} categoryValues={categoryValues} onCategoryValuesChange={changeCategories} onCategoryChange={category=>change({category})} resultSummary={t('results',{count:total})} resultCount={failed?null:total} filterCount={chips.length} chips={chips} onReset={()=>{setQuery('');change({q:'',category:'',platform:'',country:'',language:'',pricing:'',sort:'newest'});}} resetLabel={t('reset')} showResultsLabel={t('showResults')}>
   {(['platform','country','language','pricing'] as const).filter(id => options[id].length > 1).map(id => {
    const label = t(`fields.${({platform:'platforms',country:'countries',language:'languages',pricing:'pricing'})[id]}`);
    return <MobileFilterField key={id} label={label}>
     <BrowseSelect label={label} value={filters[id]} options={options[id]} onChange={value=>change({[id]:value})} triggerClassName="browse-filter-select"/>
    </MobileFilterField>;
   })}
  </MobileBrowseControls>
  {nativeAppearance&&filters.category&&<button type="button" className="mb-4 min-h-11 text-sm text-gold" onClick={()=>change({category:'',q:''})}>{sectionText('back')}</button>}
  {failed?<div role="alert" className="rounded-xl border border-border bg-bg-secondary p-6"><p>{t('errors.unavailable')}</p><button className="min-h-11 text-gold" onClick={()=>router.refresh()}>{t('retry')}</button></div>:rows.length?sections?<DirectoryCategorySections sections={sections} label={id=>t(`categories.${id}`)} onSelect={category=>change({category})} renderCard={app=><AppCard key={app.id} app={app} compact preview/>}/>:<div className={`${styles.list} grid gap-4 sm:grid-cols-2 xl:grid-cols-3`}>{rows.map(app=><AppCard key={app.id} app={app}/>)}</div>:<div className="rounded-2xl border border-border bg-bg-secondary p-8 text-center"><h2 className="text-xl font-semibold">{t('empty')}</h2><p className="mt-2 text-text-secondary">{t('emptyHint')}</p></div>}
  {!failed&&!sections&&total>24&&<nav aria-label={t('pages')} className="my-6 flex items-center justify-center gap-4"><button disabled={filters.page===0||pending} className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" onClick={()=>change({page:filters.page-1})}>{t('previous')}</button><span>{filters.page+1} / {Math.ceil(total/24)}</span><button disabled={(filters.page+1)*24>=total||pending} className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" onClick={()=>change({page:filters.page+1})}>{t('next')}</button></nav>}
 </div>;
}

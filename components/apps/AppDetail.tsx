import {useLocale,useTranslations} from 'next-intl';
import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import AppScreenshots from './AppScreenshots';
import AppDescription from './AppDescription';
import {AppLogo,AppPlatforms} from './AppCard';
import AppOutbound from './AppOutbound';
import {type CatalogApp} from '@/lib/app-catalog';
export default function AppDetail({app,review=false,providerHref=null}:{app:CatalogApp;review?:boolean;providerHref?:string|null}){
 const t=useTranslations('Apps'),locale=useLocale(),c=app.content,regions=new Intl.DisplayNames([locale],{type:'region'}),languages=new Intl.DisplayNames([locale],{type:'language'});
 const media=(url:string)=>review?`/api/apps/review-media?id=${app.id}&ref=${encodeURIComponent(url)}`:url;
 return <article className="min-w-0 space-y-5">
  <header className="min-w-0 rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7">
   <div className="flex flex-wrap items-start justify-between gap-5">
    <div className="flex min-w-0 flex-1 items-center gap-4"><AppLogo content={{...c,logo:c.logo?media(c.logo):''}} large/><div className="min-w-0">
     <p className="mb-1 break-words text-xs font-semibold uppercase tracking-wider text-gold">{t(`categories.${c.category}`)}</p>
     <h1 className="break-words font-display text-3xl font-bold sm:text-4xl">{c.name}</h1>
     {!review&&providerHref?<Link href={providerHref} className="mt-2 inline-flex min-h-11 items-center gap-1 break-words text-sm text-text-secondary underline underline-offset-4">{c.publisher}<ArrowUpRight size={14} className="shrink-0" aria-hidden="true"/></Link>:<p className="mt-2 break-words text-sm text-text-secondary">{c.publisher}</p>}
    </div></div>
    {!review&&<div className="w-full sm:w-auto"><AppOutbound id={app.id} content={c}/></div>}
   </div>
   <p className="mb-4 mt-2 max-w-2xl break-words text-xl font-medium leading-snug text-text-primary sm:text-2xl">{c.summary}</p>
   <div className="flex flex-wrap items-center gap-4"><AppPlatforms content={c}/><span className="text-xs text-gold">{t(`pricing.${c.pricing}`)}</span>{c.priceNote&&<span className="text-sm text-text-secondary">{c.priceNote}</span>}</div>
  </header>
  <AppScreenshots key={`${app.id}:${review}:${c.screenshots.join('|')}`} images={c.screenshots.map(media)} name={c.name} review={review}/>
  {c.description&&<div className="rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7"><AppDescription text={c.description}/></div>}
  <footer className="rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7">
   <dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-text-muted">{t('fields.countries')}</dt><dd className="mt-1">{c.worldwide?t('worldwide'):c.countries.map(code=>regions.of(code)||code).join(', ')}</dd></div><div><dt className="text-text-muted">{t('fields.languages')}</dt><dd className="mt-1">{c.languages.map(code=>{try{return languages.of(code)||code;}catch{return code;}}).join(', ')}</dd></div></dl>
   {c.website&&<a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="mt-4 inline-flex min-h-11 items-center text-gold underline">{t('website')}</a>}
   <p className="mt-4 text-xs leading-relaxed text-text-muted">{t('providerNotice')}</p>
  </footer>
 </article>;
}

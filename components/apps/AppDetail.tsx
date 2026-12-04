import {useLocale,useTranslations} from 'next-intl';
import MediaImage from '@/components/MediaImage';
import {AppLogo,AppPlatforms} from './AppCard';
import AppOutbound from './AppOutbound';
import {type CatalogApp} from '@/lib/app-catalog';
export default function AppDetail({app,review=false}:{app:CatalogApp;review?:boolean}){
 const t=useTranslations('Apps'),locale=useLocale(),c=app.content,regions=new Intl.DisplayNames([locale],{type:'region'}),languages=new Intl.DisplayNames([locale],{type:'language'});
 const media=(url:string)=>review?`/api/apps/review-media?id=${app.id}&ref=${encodeURIComponent(url)}`:url;
 return <article className="min-w-0 rounded-2xl border border-border bg-bg-secondary p-5 sm:p-8">
  <header className="flex flex-wrap items-center gap-4"><AppLogo content={{...c,logo:c.logo?media(c.logo):''}} large/><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wider text-gold">{t(`categories.${c.category}`)}</p><h1 className="my-1 break-words font-display text-3xl font-bold sm:text-4xl">{c.name}</h1><p className="text-sm text-text-secondary">{c.publisher} · {regions.of(c.publisherCountry)||c.publisherCountry}</p></div></header>
  <p className="my-5 max-w-3xl text-lg text-text-secondary">{c.summary}</p><AppPlatforms content={c}/>
  <div className="my-5 flex flex-wrap items-center gap-3"><span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-sm font-semibold text-gold">{t(`pricing.${c.pricing}`)}</span>{c.priceNote&&<span className="text-sm text-text-secondary">{c.priceNote}</span>}</div>
  {!review&&<AppOutbound id={app.id} content={c}/>}
  {!!c.screenshots.length&&<div className="my-7 flex snap-x gap-4 overflow-x-auto pb-3" tabIndex={0} aria-label={t('fields.screenshots')}>{c.screenshots.map((src,i)=><div key={src} className="relative aspect-video w-[90%] shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-bg-primary sm:w-[65%]"><MediaImage src={media(src)} alt={`${t('screenshot',{name:c.name})} ${i+1}`} fill sizes="(max-width:640px) 85vw, 700px" className="object-contain" unoptimized={review}/></div>)}</div>}
  <p className="max-w-3xl whitespace-pre-wrap break-words text-sm leading-7 text-text-secondary">{c.description}</p>
  <dl className="mt-7 grid gap-4 border-t border-border pt-5 text-sm sm:grid-cols-2"><div><dt className="text-text-muted">{t('fields.countries')}</dt><dd className="mt-1">{c.worldwide?t('worldwide'):c.countries.map(code=>regions.of(code)||code).join(', ')}</dd></div><div><dt className="text-text-muted">{t('fields.languages')}</dt><dd className="mt-1">{c.languages.map(code=>{try{return languages.of(code)||code;}catch{return code;}}).join(', ')}</dd></div></dl>
  {c.website&&<a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="mt-4 inline-flex min-h-11 items-center text-gold underline">{t('website')}</a>}
  <p className="mt-4 text-xs leading-relaxed text-text-muted">{t('providerNotice')}</p>
 </article>;
}

import Link from 'next/link';
import {useTranslations} from 'next-intl';
import {ArrowUpRight,AppWindow,Smartphone,Monitor,Globe} from 'lucide-react';
import MediaImage from '@/components/MediaImage';
import {APP_PLATFORMS,type CatalogApp,type AppContent} from '@/lib/app-catalog';
export function AppLogo({content,large=false}:{content:AppContent;large?:boolean}){
 return <div className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-bg-primary ${large?'h-24 w-24':'h-14 w-14'}`}>
  {content.logo?<MediaImage src={content.logo} alt="" fill sizes={large?'96px':'56px'} className="object-contain p-1"/>:<AppWindow className="text-gold" size={large?44:27} aria-hidden="true"/>}
 </div>;
}
export function AppPlatforms({content}:{content:AppContent}){
 const t=useTranslations('Apps');return <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">{APP_PLATFORMS.filter(p=>content.links[p]).map(p=>{const Icon=p==='ios'||p==='android'?Smartphone:p==='web'?Globe:Monitor;return <span key={p} className="inline-flex items-center gap-1"><Icon size={13} aria-hidden="true"/>{t(`platforms.${p}`)}</span>;})}</span>;
}
export default function AppCard({app,compact=false,preview=false}:{app:CatalogApp;compact?:boolean;preview?:boolean}){
 const t=useTranslations('Apps'),c=app.content;
 return <Link data-app-entry="" href={`/apps/${app.id}`} className={`${preview?"directory-app-preview":""} browse-card group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-bg-secondary ${compact?'p-3':'p-4'} transition-colors hover:border-gold/60 focus-visible:outline-2 focus-visible:outline-gold sm:p-5`}>
  <div data-app-identity="" className="flex min-w-0 items-center gap-3"><AppLogo content={c}/><div className="min-w-0 flex-1"><h3 className={`break-words font-bold leading-tight text-text-primary group-hover:text-gold ${compact?'line-clamp-2 text-lg sm:text-xl':'text-xl'}`}>{c.name}</h3><p className="mt-1 truncate text-xs text-text-muted">{t(`categories.${c.category}`)}</p></div><ArrowUpRight size={18} className="shrink-0 text-gold" aria-hidden="true"/></div>
  {c.screenshots[0]&&<div data-app-screenshot="" className={`relative mt-4 aspect-[2.1] overflow-hidden rounded-xl bg-bg-primary ${compact?'hidden sm:block':''}`}><MediaImage src={c.screenshots[0]} alt={t('screenshot',{name:c.name})} fill sizes="(max-width:640px) 90vw, 380px" className="object-contain"/></div>}
  <p className={`leading-relaxed text-text-secondary ${compact?'mb-3 mt-2 line-clamp-1 text-xs sm:mt-3 sm:line-clamp-2 sm:text-sm':'mb-4 mt-3 line-clamp-3 text-sm'}`}>{c.summary}</p>
  <div data-app-details="" className={`mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-border/60 ${compact?'pt-2 sm:pt-3':'pt-3'}`}><AppPlatforms content={c}/><span title={c.priceNote||undefined} className="max-w-40 truncate text-sm font-semibold text-gold">{c.priceNote||t(`pricing.${c.pricing}`)}</span></div>
 </Link>;
}

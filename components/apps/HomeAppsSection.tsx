import Link from 'next/link';
import {useTranslations} from 'next-intl';
import {ArrowRight,Plus} from 'lucide-react';
import HomeCardRail from '@/components/HomeCardRail';
import AppCard from './AppCard';
import type {CatalogApp} from '@/lib/app-catalog';
export default function HomeAppsSection({rows}:{rows:CatalogApp[]}){
 const t=useTranslations('Apps');
 return <section className="site-container py-5 sm:py-7" aria-labelledby="home-apps-title"><div className="home-section-divider min-w-0">
  <div className="mb-3 flex items-center justify-between gap-3"><div><p className="mb-1 hidden text-xs font-semibold uppercase tracking-wider text-gold sm:block">{t("badge")}</p><h2 id="home-apps-title" className="font-display text-2xl font-bold sm:text-4xl">{t('title')}</h2><p className="mt-1 text-sm text-text-secondary">{t('subtitle')}</p></div><Link href="/apps" className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm text-gold">{t('all')}<ArrowRight size={16} aria-hidden="true"/></Link></div>
  {!!rows.length&&<HomeCardRail id="home-apps" labelledBy="home-apps-title" hint={t('swipe')} itemCount={rows.length} variant="apps">{rows.map(app=><AppCard key={app.id} app={app} compact/>)}</HomeCardRail>}
  <Link href="/apps/manage" className="mt-3 flex min-h-16 items-center justify-between gap-3 rounded-xl border border-border bg-bg-secondary/95 px-4 py-3 hover:border-gold/60"><span><span className="block text-sm font-semibold">{t('invite')}</span><span className="text-xs text-text-muted">{t('freeListing')}</span></span><span className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-gold"><Plus size={20}/><span className="hidden sm:inline">{t('present')}</span></span></Link>
 </div></section>;
}

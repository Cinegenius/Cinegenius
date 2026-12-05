import Link from 'next/link';
import {useTranslations} from 'next-intl';
import type {CatalogApp} from '@/lib/app-catalog';
import AppCard from './AppCard';

export default function ProfileAppCards({rows,total=rows.length}:{rows:CatalogApp[];total?:number}){
 const t=useTranslations('Apps');
 if(!rows.length)return null;
 return <section className="my-6 min-w-0" aria-label={t('title')}>
  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
   <h2 className="font-display text-xl font-semibold">{t('title')}</h2>
   <Link href="/apps" className="inline-flex min-h-11 items-center text-sm text-gold">{t('profileLink.catalog')} →</Link>
  </div>
  {total>rows.length&&<p className="mb-3 text-sm text-text-muted">{t('profileLink.preview',{shown:rows.length,total})}</p>}
  <ul className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3">{rows.map(app=><li className="min-w-0" key={app.id}><AppCard app={app} compact/></li>)}</ul>
 </section>;
}

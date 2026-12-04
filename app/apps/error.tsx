'use client';
import {useTranslations} from 'next-intl';
export default function AppsError({reset}:{reset:()=>void}){const t=useTranslations('Apps');return <main className="site-container py-28"><p role="alert">{t('errors.unavailable')}</p><button className="min-h-11 text-gold" onClick={reset}>{t('retry')}</button></main>;}

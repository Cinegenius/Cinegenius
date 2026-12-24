import Link from 'next/link';
import {useTranslations} from 'next-intl';
import {AppWindow, ArrowRight, Plus} from 'lucide-react';
import MediaImage from '@/components/MediaImage';
import {APP_PLATFORMS, type CatalogApp} from '@/lib/app-catalog';
import styles from './HomeAppsSection.module.css';

export default function HomeAppsSection({rows}: {rows: CatalogApp[]}) {
  const t = useTranslations('Apps'), tc = useTranslations('common');
  return <section className={`home-apps ${styles.section}`} aria-labelledby="home-apps-title">
    <div className="home-row-heading">
      <h2 id="home-apps-title"><AppWindow aria-hidden="true"/><span>{t('title')}</span></h2>
      <Link href="/apps" id="home-apps-all" aria-labelledby="home-apps-title home-apps-all" title={t('all')}>{tc('viewAll')}<ArrowRight size={15} aria-hidden="true"/></Link>
    </div>
    {rows.length ? <ul id="home-apps" className={styles.list}>
      {rows.slice(0, 3).map(({id, content}) => {
        const platforms = APP_PLATFORMS.filter(key => content.links[key]).map(key => t(`platforms.${key}`));
        const info = [t(`categories.${content.category}`), ...platforms].join(' · ');
        const price = content.priceNote || t(`pricing.${content.pricing}`);
        return <li key={id}>
          <Link href={`/apps/${id}`} className={styles.row}>
            <span className={styles.logo}>
              {content.logo
                ? <MediaImage src={content.logo} alt="" fill mediaSize="thumbnail" sizes="(min-width: 1024px) 60px, 48px" className="object-contain"/>
                : <AppWindow size={28} aria-hidden="true"/>}
            </span>
            <span className={styles.details}>
              <strong dir="auto">{content.name}</strong>
              <span title={info}>{info}</span>
            </span>
            <span title={price} dir="auto" className={styles.price}>{price}</span>
            <ArrowRight size={15} aria-hidden="true" className="rtl:rotate-180"/>
          </Link>
        </li>;
      })}
    </ul> : <p className={styles.empty}>{t('empty')}</p>}
    <div className={styles.invite}>
      <Link href="/apps/manage"><Plus size={15} aria-hidden="true"/>{t('present')}</Link>
      <span>{t('freeListing')}</span>
    </div>
  </section>;
}

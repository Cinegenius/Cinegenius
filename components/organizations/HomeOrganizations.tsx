import NewsObservation from '@/components/organizations/NewsObservation';
import { TranslatedText } from '@/components/ContentTranslation';
import Link from 'next/link';
import localFont from 'next/font/local';
import ListingImage from '@/components/ListingImage';
import {newsPreviewImage} from '@/lib/news-gallery';
import {ArrowRight, ArrowUpRight} from 'lucide-react';
import {getLocale, getTranslations} from 'next-intl/server';
import {organizationDiscovery, latestOrganizationEntries} from '@/lib/organization-discovery';
import {newsRegion} from '@/lib/news-region-server';
import {homeNewsFacets} from '@/lib/news-discovery';
import {homeNewsTopic} from '@/lib/news-topic-server';
import {isOrganizationTopic, type OrganizationTopic} from '@/lib/organization-taxonomy';
import {homeNewsLayout, homeNewsSection} from '@/lib/home-news-layout';
import HomeNewsRegion from './HomeNewsRegion';
import {countryCode} from '@/lib/places/core';
import styles from './HomeOrganizations.module.css';

const masthead = localFont({src: './fonts/news-wordmark.ttf', weight: '850', display: 'swap', preload: false});
type Entry = Awaited<ReturnType<typeof latestOrganizationEntries>>[number];

export default async function HomeOrganizations() {
 const [t, entryT, editorialT, galleryT, locale, region] = await Promise.all([
  getTranslations('OrganizationDiscovery'), getTranslations('Organizations'), getTranslations('HomeNews'), getTranslations('NewsGallery'), getLocale(), newsRegion(),
 ]);
 const topic = await homeNewsTopic(region.cookieName);
 const selectedTopic = topic.selection === 'all' ? '' : topic.selection;
 const newsHref = `/news?${new URLSearchParams({country: region.selection, topic: topic.selection})}`;
 let organizations: Awaited<ReturnType<typeof organizationDiscovery>>['organizations'] = [];
 let entries: Entry[] = [], illustrated: Entry[] = [], codes: string[] = [], failed = false;
 let topics: OrganizationTopic[] = [];
 try {
  const results = await Promise.all([
   organizationDiscovery(1, 6, '', countryCode(region.country) ? {country:region.country,region:'',city:''} : null),
   latestOrganizationEntries(region.country, selectedTopic, 6),
   latestOrganizationEntries(region.country, selectedTopic, 6, true),
   homeNewsFacets(region.country, selectedTopic),
  ]);
  organizations = results[0].organizations; entries = results[1]; illustrated = results[2];
  codes = results[3].codes; topics = results[3].topics;
 } catch {
  console.error('homepage_organization_discovery_unavailable');
  failed = true;
 }
 const dates = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeZone: 'Europe/Berlin'});
 const {front, briefs, briefsSection} = homeNewsLayout(entries, illustrated);
 const sectionLabel = (section: string) => ['education', 'networking', 'technology', 'latest'].includes(section)
  ? editorialT(section) : isOrganizationTopic(section) ? entryT(`topic.${section}`) : editorialT('latest');
 const sectionHref = (section: string) => `/news?${new URLSearchParams({country: region.selection, topic: isOrganizationTopic(section) ? section : topic.selection})}`;
 function article(entry: Entry, variant: 'lead' | 'secondary' | 'brief') {
  const org = (Array.isArray(entry.organization) ? entry.organization[0] : entry.organization) as unknown as {slug: string; name: string};
  if (!org?.slug) return null;
  const date = entry.entry_type === 'news' ? entry.created_at : entry.starts_at;
  const photo = variant !== 'brief' ? newsPreviewImage(entry.image_url, entry.image_gallery) : null;
  const href = `/news/${org.slug}/${entry.slug}`;
  return <article key={entry.id} data-news-observation className={`${styles.article} ${styles[variant]} ${photo ? styles.withPhoto : ''}`}>
   <NewsObservation id={entry.id}/>
   <Link href={href} className={`${styles.storyLink} min-h-11`}>
    {photo && <div className={styles.photo}>
     <ListingImage src={photo.url} alt="" fill sizes={variant === 'lead' ? '(max-width: 700px) 90vw, (max-width: 1100px) 40vw, 290px' : '(max-width: 700px) 100px, 260px'} loading="lazy" mediaSize="thumbnail" className={styles.image}/>
    </div>}
    <div className={styles.copy}>
     <div className={styles.meta}><span>{entryT(`entryType.${entry.entry_type}`)}</span>{date && Number.isFinite(Date.parse(date)) && <time dateTime={date}>{dates.format(new Date(date))}</time>}</div>
     <h4><TranslatedText kind="news" id={entry.id} field="title">{entry.title}</TranslatedText></h4>
     {variant !== 'brief' && entry.summary && <p className={styles.summary}><TranslatedText kind="news" id={entry.id} field="summary">{entry.summary}</TranslatedText></p>}
     <p className={styles.publisher}>{org.name}</p>
     {variant === 'lead' && <span className={styles.read}>{entryT('openEntry')} <ArrowRight size={14} aria-hidden="true"/></span>}
    </div>
   </Link>
   {photo?.creator && <details className={styles.credits}>
    <summary className="min-h-11">{galleryT('creator')}: {photo.creator}</summary>
    <div>
     <p>{editorialT('previewCrop')}</p>
     {photo.licenseName && !photo.licenseUrl && <p>{photo.licenseName}</p>}
     {photo.sourceUrl && <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className="min-h-11">{photo.imageTitle || galleryT('source')}</a>}
     {photo.licenseUrl && <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" className="min-h-11">{photo.licenseName}</a>}
     {photo.changes && <p>{galleryT('changes')}: {photo.changes}</p>}
     {photo.attribution && <p>{photo.attribution}</p>}
     {photo.credit && photo.credit !== photo.attribution && <p>{photo.credit}</p>}
    </div>
   </details>}
  </article>;
 }
 return <section className="home-section-divider home-section-divider--wide py-5 sm:py-7" aria-labelledby="home-industry-title">
  <div className="site-container"><div className={styles.panel} data-home-news>
   <header className={styles.header}>
    <div className={styles.brand}><h2 id="home-industry-title" className={`${masthead.className} ${styles.masthead}`}>{t('title')}</h2><div><p className={styles.eyebrow}>{t('eyebrow')}</p><p className={styles.deck}>{editorialT('deck')}</p></div></div>
    <Link href={newsHref} className={`${styles.all} min-h-11`}>{t('allEntries')}<ArrowRight size={16} aria-hidden="true"/></Link>
   </header>
   <div className={styles.filters}><HomeNewsRegion key={region.cookieName} region={region} codes={codes} topic={topic} topics={topics} empty={!front.length} failed={failed}/></div>
   {front.length > 0 && <div className={styles.front} data-count={front.length}>
    {front.map((entry, index) => {
     const section = homeNewsSection(entry);
     const continued = index > 1 && homeNewsSection(front[index - 1]) === section;
     const repeated = front.slice(0, index).some(previous => homeNewsSection(previous) === section);
     return <div key={entry.id} className={`${styles.column} ${continued ? styles.continued : ''}`}>
      {!continued && <h3 className={styles.rubric}><Link href={entry.entry_type === 'workshop' || entry.entry_type === 'training' ? `/news?${new URLSearchParams({country:region.selection, topic:topic.selection, type:entry.entry_type})}` : repeated ? newsHref : sectionHref(section)} className="min-h-11">{repeated ? editorialT('latest') : sectionLabel(section)}<ArrowUpRight size={16} aria-hidden="true"/></Link></h3>}
      {article(entry, index === 0 ? 'lead' : 'secondary')}
     </div>;
    })}
   </div>}
   {briefs.length > 0 && <section className={styles.briefs} aria-labelledby="home-news-briefs-title">
    <div className={styles.briefsHeader}><h3 id="home-news-briefs-title">{sectionLabel(briefsSection)}</h3><Link href={sectionHref(briefsSection)} className="min-h-11">{t('allEntries')}<ArrowRight size={14} aria-hidden="true"/></Link></div>
    <div className={styles.briefsGrid}>{briefs.map(entry => article(entry, 'brief'))}</div>
   </section>}
   {organizations.length > 0 && <nav className={styles.organizations} aria-label={t('organizations')}>
    <h3>{t('organizations')}</h3><ul>{organizations.map(org => <li key={org.id}><Link href={`/organizations/${org.slug}`} className="min-h-11">{org.name}</Link></li>)}</ul>
    <Link href="/organizations" className={`${styles.orgAll} min-h-11`}>{t('allOrganizations')}<ArrowRight size={14} aria-hidden="true"/></Link>
   </nav>}
  </div></div>
 </section>;
}

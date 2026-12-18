import Link from 'next/link';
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

import {NewsMasthead, NewsStory, NewsOrganizations} from './NewsEditorial';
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
 function article(entry: Entry, variant: 'lead' | 'secondary' | 'compact' | 'brief') {
  const date = entry.entry_type === 'news' ? entry.created_at : entry.starts_at;
  return <NewsStory key={entry.id} entry={entry} variant={variant} level="h4" labels={{type:entryT(`entryType.${entry.entry_type}`), date:date && Number.isFinite(Date.parse(date)) ? dates.format(new Date(date)) : undefined, dateTime:date || undefined, read:entryT('openEntry'), creator:galleryT('creator'), source:galleryT('source'), changes:galleryT('changes')}}/>;
 }
 return <section className="home-section-divider home-section-divider--wide py-5 sm:py-7" aria-labelledby="home-industry-title">
  <div className="site-container"><div className={styles.panel} data-home-news>
   <NewsMasthead id="home-industry-title" title={t('title')} eyebrow={t('eyebrow')} deck={editorialT('deck')} action={<Link href={newsHref} className="min-h-11">{t('allEntries')}<ArrowRight size={16} aria-hidden="true"/></Link>}/>
   <div className={styles.filters}><HomeNewsRegion key={region.cookieName} region={region} codes={codes} topic={topic} topics={topics} empty={!front.length} failed={failed}/></div>
   {front.length > 0 && <div className={styles.front} data-count={front.length}>
    {front.map((entry, index) => {
     const section = homeNewsSection(entry);
     const continued = index > 1 && homeNewsSection(front[index - 1]) === section;
     const repeated = front.slice(0, index).some(previous => homeNewsSection(previous) === section);
     return <div key={entry.id} className={`${styles.column} ${continued ? styles.continued : ''}`}>
      {!continued && <h3 className={styles.rubric}><Link href={entry.entry_type === 'workshop' || entry.entry_type === 'training' ? `/news?${new URLSearchParams({country:region.selection, topic:topic.selection, type:entry.entry_type})}` : repeated ? newsHref : sectionHref(section)} className="min-h-11">{repeated ? editorialT('latest') : sectionLabel(section)}<ArrowUpRight size={16} aria-hidden="true"/></Link></h3>}
      {article(entry, index === 0 ? 'lead' : index === 2 ? 'compact' : 'secondary')}
     </div>;
    })}
   </div>}
   {briefs.length > 0 && <section className={styles.briefs} aria-labelledby="home-news-briefs-title">
    <div className={styles.briefsHeader}><h3 id="home-news-briefs-title">{sectionLabel(briefsSection)}</h3><Link href={sectionHref(briefsSection)} className="min-h-11">{t('allEntries')}<ArrowRight size={14} aria-hidden="true"/></Link></div>
    <div className={styles.briefsGrid}>{briefs.map(entry => article(entry, 'brief'))}</div>
   </section>}
   {organizations.length > 0 && <NewsOrganizations organizations={organizations} title={t('organizations')} allLabel={t('allOrganizations')}/>}

  </div></div>
 </section>;
}

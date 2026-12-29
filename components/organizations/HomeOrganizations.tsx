import Link from 'next/link';
import {ArrowRight, ArrowUpRight, Newspaper, PenLine} from 'lucide-react';
import {getLocale, getNow, getTranslations} from 'next-intl/server';
import {organizationDiscovery, latestOrganizationEntries} from '@/lib/organization-discovery';
import {newsRegion} from '@/lib/news-region-server';
import {homeNewsFacets} from '@/lib/news-discovery';
import {homeNewsTopic} from '@/lib/news-topic-server';
import {JOURNAL_TOPICS, isOrganizationTopic, type OrganizationTopic} from '@/lib/organization-taxonomy';
import {homeNewsLayout, homeNewsSection} from '@/lib/home-news-layout';
import HomeNewsRegion from './HomeNewsRegion';
import {countryCode} from '@/lib/places/core';
import styles from './HomeOrganizations.module.css';

import {journalClass, NewsMasthead, NewsStory, NewsOrganizations} from './NewsEditorial';
type Entry = Awaited<ReturnType<typeof latestOrganizationEntries>>[number];

export default async function HomeOrganizations() {
 const [t, entryT, editorialT, galleryT, locale, region, now, common] = await Promise.all([
  getTranslations('OrganizationDiscovery'), getTranslations('Organizations'), getTranslations('HomeNews'), getTranslations('NewsGallery'), getLocale(), newsRegion(), getNow(), getTranslations("common"),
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
  codes = results[3].codes;
  topics = JOURNAL_TOPICS.filter(value => results[3].topics.includes(value) || value === selectedTopic);
 } catch {
  console.error('homepage_organization_discovery_unavailable');
  failed = true;
 }
 const dates = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeZone: 'Europe/Berlin'});
 const {front, briefs} = homeNewsLayout(entries, illustrated);
 const selected = [...briefs, ...front.slice(1)].slice(0, 3);
 // Keep the lead and story selection intact, grouping related briefs in first-seen order.
 const headlines = [...new Set(selected.map(entry => entry.topic))]
  .flatMap(key => selected.filter(entry => entry.topic === key));
 const sectionLabel = (section: string) => ['education', 'networking', 'technology', 'latest'].includes(section)
  ? editorialT(section) : isOrganizationTopic(section) ? entryT(`topic.${section}`) : editorialT('latest');
 const sectionHref = (section: string) => `/news?${new URLSearchParams({country: region.selection, topic: isOrganizationTopic(section) ? section : topic.selection})}`;
 function article(entry: Entry, variant: 'lead' | 'secondary' | 'compact' | 'brief') {
  const date = entry.entry_type === 'news' ? entry.created_at : entry.starts_at;
  return <NewsStory key={entry.id} scope={region.cookieName} entry={entry} variant={variant} level="h4" labels={{type:entryT(`entryType.${entry.entry_type}`), topic:isOrganizationTopic(entry.topic) ? entryT(`topic.${entry.topic}`) : undefined, date:date && Number.isFinite(Date.parse(date)) ? dates.format(new Date(date)) : undefined, dateTime:date || undefined, read:entryT('openEntry'), creator:galleryT('creator'), source:galleryT('source'), changes:galleryT('changes')}}/>;
 }
 return <section className={`home-section-divider home-section-divider--wide py-5 sm:py-7 ${styles.section}`} aria-labelledby="home-industry-title">
  <div className={`site-container ${styles.container}`}><div className={`${styles.panel} ${journalClass}`} data-home-news data-film-journal="home">
   <NewsMasthead icon={<Newspaper className={styles.newsIcon} aria-hidden="true" />} journal={{name:editorialT('nameplate'), label:editorialT('journal'), date:new Intl.DateTimeFormat(locale, {weekday:'long', day:'numeric', month:'short', timeZone:'Europe/Berlin'}).format(now), scope:region.cookieName}} id="home-industry-title" title={t('title')} eyebrow={t('eyebrow')} deck={editorialT('deck')} subtitle={editorialT('filmWorld')}
    action={<div className={styles.newsActions} data-home-news-actions="">
      <Link href="/organization-dashboard" id="home-news-submit" className={`min-h-11 ${styles.publish}`}>
        <PenLine size={16} aria-hidden="true"/>
        <span className={styles.nativeLabel}>{editorialT('publishNews')}</span>
        <span className={styles.webLabel}>{editorialT('publishPrompt')}{' '}<strong>{editorialT('submitNews')}</strong></span>
      </Link>
      <Link href={newsHref} id="home-news-all" data-home-all="" className={`min-h-11 ${styles.allNews}`} title={editorialT('allNews')} aria-labelledby="home-industry-title home-news-all"><span className={styles.nativeLabel}>{editorialT('allNews')}</span><span className={styles.webLabel}>{common('viewAll')}</span><ArrowRight size={16} aria-hidden="true"/></Link>
    </div>}/>
   <HomeNewsRegion key={region.cookieName} region={region} codes={codes} topic={topic} topics={topics} empty={!front.length} failed={failed}/>
   {front.length > 0 && <div className={styles.front} data-count={front.length}>
    <div className={styles.column}>
     <h3 className={styles.rubric}><Link href={front[0].entry_type === 'workshop' || front[0].entry_type === 'training' ? `/news?${new URLSearchParams({country:region.selection, topic:topic.selection, type:front[0].entry_type})}` : sectionHref(homeNewsSection(front[0]))} className="min-h-11">{sectionLabel(homeNewsSection(front[0]))}<ArrowUpRight size={14} aria-hidden="true"/></Link></h3>
     {article(front[0], 'lead')}
    </div>
    {headlines.length > 0 && <div className={styles.headlines}>
     <h3 className={styles.rubric}><Link href={newsHref} className="min-h-11">{editorialT('current')}<ArrowUpRight size={14} aria-hidden="true"/></Link></h3>
     {headlines.map(entry => <div key={entry.id} className={styles.column}>{article(entry, 'brief')}</div>)}
    </div>}
   </div>}
   {organizations.length > 0 && <NewsOrganizations organizations={organizations} title={t('organizations')} allLabel={t('allOrganizations')}/>}

  </div></div>
 </section>;
}

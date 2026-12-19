import Link from 'next/link';
import {getLocale, getTranslations} from 'next-intl/server';
import type {OrganizationNewsEntry} from '@/lib/organization-data';
import {isOrganizationTopic} from '@/lib/organization-taxonomy';
import {newsPreviewImage} from '@/lib/news-gallery';
import {NewsOrganizations, NewsStory} from './NewsEditorial';
import styles from './NewsDirectoryContent.module.css';

/** Rearrange only the current approved page; retain every result and its paging. */
export default async function NewsDirectoryContent({entries, now, previousHref, nextHref}: {
 entries: OrganizationNewsEntry[]; now: Date; previousHref: string | null; nextHref: string | null;
}) {
 const [t, discovery, gallery, editorial, locale] = await Promise.all([getTranslations('Organizations'), getTranslations('OrganizationDiscovery'), getTranslations('NewsGallery'), getTranslations('HomeNews'), getLocale()]);
 const dates = new Intl.DateTimeFormat(locale, {dateStyle:'medium', timeZone:'Europe/Berlin'});
 const eventDates = new Intl.DateTimeFormat(locale, {dateStyle:'medium', timeStyle:'short', timeZone:'Europe/Berlin'});
 const pictured = entries.filter(entry => newsPreviewImage(entry.image_url, entry.image_gallery)).slice(0, 3);
 const selected = new Set(pictured.map(entry => entry.id));
 const front = [...pictured, ...entries.filter(entry => !selected.has(entry.id))].slice(0, 3);
 const frontIds = new Set(front.map(entry => entry.id));
 const remaining = entries.filter(entry => !frontIds.has(entry.id));
 // These publishers are already joined and approved in the current page query.
 const organizations = [...new Map(entries.flatMap(entry => {
  const org = Array.isArray(entry.organization) ? entry.organization[0] : entry.organization;
  return org?.slug ? [[org.slug, {id:org.slug, slug:org.slug, name:org.name, logo_url:org.logo_url}] as const] : [];
 })).values()];
 function story(entry: OrganizationNewsEntry, variant: 'lead' | 'secondary' | 'brief', layout: 'feature' | 'tile' | 'row') {
  const date = entry.entry_type === 'news' ? entry.created_at : entry.starts_at;
  return <NewsStory key={entry.id} entry={entry} variant={variant} layout={layout} level={variant === 'lead' ? 'h2' : 'h3'} labels={{
   type:t(`entryType.${entry.entry_type}`), topic:isOrganizationTopic(entry.topic) ? t(`topic.${entry.topic}`) : undefined,
   date:date && Number.isFinite(Date.parse(date)) ? (entry.entry_type === 'news' ? dates : eventDates).format(new Date(date)) : undefined,
   dateTime:date || undefined, ended:entry.moderation_status === 'ended' || !!(entry.ends_at && new Date(entry.ends_at).getTime() < now.getTime()) ? t('status.ended') : undefined,
   read:t('openEntry'), creator:gallery('creator'), source:gallery('source'), changes:gallery('changes'),
  }}/>;
 }
 return <section className={`site-container ${styles.content}`} data-news-editorial>
  {entries.length > 0 ? <>
   <div className={styles.front} data-count={front.length}>{story(front[0], 'lead', 'feature')}{front.length > 1 && <div className={styles.headlines}>{front.slice(1).map(entry => story(entry, 'brief', 'row'))}</div>}</div>
   {remaining.length > 0 && <section className={styles.more} aria-labelledby="news-more-title"><h2 id="news-more-title">{editorial('latest')}</h2><div className={styles.grid}>{remaining.map((entry,index) => story(entry,'secondary', index % 5 < 3 ? 'tile' : 'row'))}</div></section>}
  </> : <p className={styles.empty}>{t('empty')}</p>}
  <nav className={styles.pagination} aria-label={t('newsTitle')}>
   {previousHref ? <Link className="min-h-11" href={previousHref}>← {t('previous')}</Link> : <span/>}
   {nextHref && <Link className="min-h-11" href={nextHref}>{t('next')} →</Link>}
  </nav>
  <NewsOrganizations organizations={organizations} title={discovery('organizations')} allLabel={discovery('allOrganizations')}/>
  <div className={styles.manage}><Link className="min-h-11" href="/organization-dashboard">{t('manageOrganization')} →</Link></div>
 </section>;
}

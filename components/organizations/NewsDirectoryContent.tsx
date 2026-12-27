import Link from 'next/link';
import {getLocale, getTranslations} from 'next-intl/server';
import type {OrganizationNewsEntry} from '@/lib/organization-data';
import {isOrganizationTopic} from '@/lib/organization-taxonomy';
import {newsPreviewImage} from '@/lib/news-gallery';
import {NewsOrganizations, NewsStory} from './NewsEditorial';
import NewsMemberInvitation from './NewsMemberInvitation';
import styles from './NewsDirectoryContent.module.css';

/** Rearrange only the current approved page; retain every result and its paging. */
export default async function NewsDirectoryContent({entries, scope, now, previousHref, nextHref}: {
 scope: string; entries: OrganizationNewsEntry[]; now: Date; previousHref: string | null; nextHref: string | null;
}) {
 const [t, discovery, gallery, editorial, locale] = await Promise.all([getTranslations('Organizations'), getTranslations('OrganizationDiscovery'), getTranslations('NewsGallery'), getTranslations('HomeNews'), getLocale()]);
 const dates = new Intl.DateTimeFormat(locale, {dateStyle:'medium', timeZone:'Europe/Berlin'});
 const eventDates = new Intl.DateTimeFormat(locale, {dateStyle:'medium', timeStyle:'short', timeZone:'Europe/Berlin'});
 const lead = entries.find(entry => newsPreviewImage(entry.image_url, entry.image_gallery)) || entries[0];
 const headlines = entries.filter(entry => entry.id !== lead?.id).slice(0, 3);
 const frontIds = new Set([lead?.id, ...headlines.map(entry => entry.id)]);
 const remaining = entries.filter(entry => !frontIds.has(entry.id));
 const groups = [...new Set(remaining.map(entry => entry.topic || 'latest'))].slice(0, 3).map(topic => ({
  topic, entries: remaining.filter(entry => (entry.topic || 'latest') === topic).slice(0, 3),
 }));
 const groupedIds = new Set(groups.flatMap(group => group.entries.map(entry => entry.id)));
 const continuation = remaining.filter(entry => !groupedIds.has(entry.id));
 // These publishers are already joined and approved in the current page query.
 const organizations = [...new Map(entries.flatMap(entry => {
  const org = Array.isArray(entry.organization) ? entry.organization[0] : entry.organization;
  return org?.slug ? [[org.slug, {id:org.slug, slug:org.slug, name:org.name, logo_url:org.logo_url}] as const] : [];
 })).values()];
 function story(entry: OrganizationNewsEntry, variant: 'lead' | 'secondary' | 'brief', layout?: 'feature' | 'tile' | 'row') {
  const date = entry.entry_type === 'news' ? entry.created_at : entry.starts_at;
  return <NewsStory key={entry.id} scope={scope} entry={entry} variant={variant} layout={layout} level={variant === 'lead' ? 'h2' : 'h3'} labels={{
   type:t(`entryType.${entry.entry_type}`), topic:isOrganizationTopic(entry.topic) ? t(`topic.${entry.topic}`) : undefined,
   date:date && Number.isFinite(Date.parse(date)) ? (entry.entry_type === 'news' ? dates : eventDates).format(new Date(date)) : undefined,
   dateTime:date || undefined, ended:entry.moderation_status === 'ended' || !!(entry.ends_at && new Date(entry.ends_at).getTime() < now.getTime()) ? t('status.ended') : undefined,
   read:t('openEntry'), creator:gallery('creator'), source:gallery('source'), changes:gallery('changes'),
  }}/>;
 }
 return <section className={`site-container ${styles.content}`} data-news-editorial>
  {entries.length > 0 ? <>
   <div className={styles.front} data-count={headlines.length + 1}>
    {story(lead, 'lead', 'feature')}
    {headlines.length > 0 && <section className={styles.headlines} aria-labelledby="news-current-title"><h2 id="news-current-title">{editorial('current')}</h2>{headlines.map(entry => story(entry, 'brief'))}</section>}
   </div>
   {!previousHref && <NewsMemberInvitation />}
   {remaining.length > 0 && <section className={styles.more} aria-labelledby="news-more-title"><h2 id="news-more-title">{editorial('latest')}</h2><div className={styles.grid}>{groups.map(group => <section key={group.topic} className={styles.topicGroup} aria-label={isOrganizationTopic(group.topic) ? t(`topic.${group.topic}`) : editorial('latest')}>
    <h3>{isOrganizationTopic(group.topic) ? t(`topic.${group.topic}`) : editorial('latest')}</h3>
    {group.entries.map(entry => story(entry, 'secondary', 'tile'))}
   </section>)}</div>{continuation.length > 0 && <div className={styles.feed}>{continuation.map(entry => story(entry, 'secondary', 'row'))}</div>}</section>}
  </> : <p className={styles.empty}>{t('empty')}</p>}
  <nav className={styles.pagination} aria-label={t('newsTitle')}>
   {previousHref ? <Link className="min-h-11" href={previousHref}>← {t('previous')}</Link> : <span/>}
   {nextHref && <Link className="min-h-11" href={nextHref}>{t('next')} →</Link>}
  </nav>
  <NewsOrganizations organizations={organizations} title={discovery('organizations')} allLabel={discovery('allOrganizations')}/>
  <div className={styles.manage}><Link className="min-h-11" href="/organization-dashboard">{t('manageOrganization')} →</Link></div>
 </section>;
}

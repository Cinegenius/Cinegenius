import type {ReactNode} from 'react';
import Link from 'next/link';
import {ArrowRight, Building2} from 'lucide-react';
import ListingImage from '@/components/ListingImage';
import {TranslatedText} from '@/components/ContentTranslation';
import NewsObservation from './NewsObservation';
import {newsPreviewImage} from '@/lib/news-gallery';
import {ownedNewsVideo} from '@/lib/owned-news-videos';
import NewsVideoPreview from './NewsVideoPreview';
import NewsBookmarks from './NewsBookmarks';
import styles from './NewsEditorial.module.css';

export const journalClass = styles.journal;

export function NewsMasthead({title, eyebrow, deck, subtitle, journal, id, level = 'h2', action, titleAction}: {
 title: string; eyebrow: string; deck: string; subtitle?: string; journal?: {name: string; label: string; date: string; scope: string}; id?: string; level?: 'h1' | 'h2' | 'p'; action?: ReactNode; titleAction?: ReactNode;
}) {
 const Heading = level;
 return <header className={styles.masthead}>
  <p className="sr-only"><span translate="no">CineGenius</span> · {eyebrow}</p>
  {journal && <div className={styles.dateline}><span>{journal.label}</span><span>{journal.date}</span></div>}
  <div className={styles.brand}>
   <div className={styles.titleLine}><Heading id={id} className={styles.word}>
    <span className={styles.legacy}>{title}</span>
    {journal && <span className={styles.nameplate}>{journal.name}<span aria-hidden="true">.</span></span>}
   </Heading><div className={styles.edition}><p className={styles.subtitle}>{subtitle || deck}</p>{subtitle && <p className={styles.deck}>{deck}</p>}</div></div>
   {(titleAction || action) && <div className={styles.actions}>{journal && <NewsBookmarks scope={journal.scope}/>}{titleAction}{action}</div>}
  </div>
 </header>;
}

export function NewsTopicLinks({label, topics}: {label: string; topics: {value: string; label: string; href: string; active: boolean}[]}) {
 return <nav aria-label={label} className={styles.topicLinks} data-news-topics>{topics.map(topic => <Link key={topic.value} href={topic.href} aria-current={topic.active ? 'page' : undefined} className="min-h-11">{topic.label}</Link>)}</nav>;
}

export type NewsStoryEntry = {
 id: string; slug: string; title: string; summary: string | null; image_url: string | null; image_gallery?: unknown; city?: string | null;
 organization: {id?: string; name: string; slug: string} | {id?: string; name: string; slug: string}[];
};
type StoryLabels = {type: string; topic?: string; date?: string; dateTime?: string; read: string; ended?: string; creator: string; source: string; changes: string};

/** Public, approved entries only. Image rights and original composition stay intact. */
export function NewsStory({entry, labels, scope, variant = 'secondary', level = 'h3', layout}: {
 entry: NewsStoryEntry; scope?: string; labels: StoryLabels; variant?: 'lead' | 'secondary' | 'compact' | 'brief'; level?: 'h2' | 'h3' | 'h4';
 layout?: 'feature' | 'tile' | 'row';
}) {
 const org = Array.isArray(entry.organization) ? entry.organization[0] : entry.organization;
 if (!org?.slug) return null;
 const video = ownedNewsVideo(org.id || '', entry.id);
 const photo = newsPreviewImage(entry.image_url, entry.image_gallery);
 const href = `/news/${org.slug}/${entry.slug}`;
 const Heading = level;
 const heading = <Heading><TranslatedText kind="news" id={entry.id} field="title">{entry.title}</TranslatedText></Heading>;
 const meta = <div className={styles.meta}><span>{labels.topic || labels.type}</span>{labels.topic && <span>{labels.type}</span>}{labels.date && <time dateTime={labels.dateTime}>{labels.date}</time>}{labels.ended && <span>{labels.ended}</span>}</div>;
 const picture = photo ? <span className={styles.photo}><ListingImage ambient={variant === 'lead'} src={photo.url} alt={photo.altText || ''} width={1280} height={960} loading="lazy" mediaSize="thumbnail" sizes={layout === 'feature' ? '(max-width: 700px) 100vw, 740px' : variant === 'lead' || layout === 'tile' ? '(max-width: 700px) 100vw, 360px' : '100px'} className={styles.image}/></span> : null;
 const copy = <div className={styles.copy}>
  {meta}{heading}
  {variant === 'lead' && entry.summary && <p className={styles.summary}><TranslatedText kind="news" id={entry.id} field="summary">{entry.summary}</TranslatedText></p>}
  {variant === 'lead' && <p className={styles.publisher}>{org.name}{entry.city ? ` · ${entry.city}` : ''}</p>}
  {variant === 'lead' && <span className={styles.read}>{labels.read}<ArrowRight size={15} aria-hidden="true"/></span>}
 </div>;
 const preview = video && <NewsVideoPreview video={video} entryId={entry.id} title={entry.title} poster={photo?.url || null}>{picture}</NewsVideoPreview>;
 const linkedCopy = <Link href={href} className="min-h-11">{copy}</Link>;
 return <article data-news-observation data-editorial-story={entry.id} data-news-layout={layout} className={`${styles.story} ${styles[variant]} ${photo ? styles.withPhoto : ''} ${video ? styles.withVideo : ''} ${layout ? `${styles.directory} ${styles[layout]}` : ''}`}>
  <NewsObservation id={entry.id}/>
  {scope && <NewsBookmarks scope={scope} article={{href, title:entry.title}}/>}
  {video ? <div className={styles.storyLink}>{variant === 'lead' ? <>{linkedCopy}{preview}</> : <>{preview}{linkedCopy}</>}</div> : <Link href={href} className={`${styles.storyLink} min-h-11`}>
   {variant === 'lead' ? <>{copy}{picture}</> : <>{picture}{copy}</>}
  </Link>}
  {photo && (photo.creator || photo.sourceUrl || photo.licenseName || photo.credit || photo.attribution) && <details className={styles.credits}>
   <summary className="min-h-11">{photo.creator ? `${labels.creator}: ${photo.creator}` : labels.source}</summary>
   <div>
    {photo.licenseName && !photo.licenseUrl && <p>{photo.licenseName}</p>}
    {photo.sourceUrl && <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className="min-h-11">{photo.imageTitle || labels.source}</a>}
    {photo.licenseUrl && <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" className="min-h-11">{photo.licenseName}</a>}
    {photo.changes && <p>{labels.changes}: {photo.changes}</p>}
    {photo.attribution && <p>{photo.attribution}</p>}
    {photo.credit && photo.credit !== photo.attribution && <p>{photo.credit}</p>}
   </div>
  </details>}
 </article>;
}

export function NewsOrganizations({organizations, title, allLabel, href = '/organizations'}: {
 organizations: {id: string; name: string; slug: string; logo_url?: string | null}[]; title: string; allLabel: string; href?: string;
}) {
 return <nav className={styles.organizations} aria-label={title} data-news-organizations>
  <div className={styles.sectionHeader}><h3>{title}</h3><Link href={href} className="min-h-11">{allLabel}<ArrowRight size={14} aria-hidden="true"/></Link></div>
  {organizations.length > 0 && <ul>{organizations.map(org => <li key={org.id}><Link href={`/organizations/${org.slug}`} title={org.name} className={`${styles.organization} min-h-11`}>
   <span className={styles.logo}>{org.logo_url ? <ListingImage src={org.logo_url} alt="" width={105} height={53} loading="lazy" mediaSize="thumbnail" className={styles.logoImage}/> : <Building2 size={22} aria-hidden="true"/>}</span><span className={styles.organizationName}>{org.name}</span>
  </Link></li>)}</ul>}
 </nav>;
}

import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import MediaImage from '@/components/MediaImage';
import { TranslatedText } from '@/components/ContentTranslation';
import { publicCompanyNews } from '@/lib/company-news-server';

export default async function PublicCompanyNewsSection({ companyId }: { companyId: string }) {
  const [t, locale] = await Promise.all([getTranslations('CompanyNews'), getLocale()]);
  let entries: Awaited<ReturnType<typeof publicCompanyNews>>;
  try { entries = await publicCompanyNews(companyId); }
  catch { return <section className="my-6 min-w-0"><h2 className="font-serif text-xl">{t('publicTitle')}</h2><p className="mt-3 text-sm text-text-muted">{t('unavailable')}</p></section>; }
  if (!entries.length) return null;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Europe/Berlin' });
  return <section className="my-6 min-w-0" aria-labelledby={`company-news-${companyId}`}>
    <h2 id={`company-news-${companyId}`} className="mb-4 font-serif text-xl text-text-primary">{t('publicTitle')}</h2>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">{entries.map(entry => {
      const href = `/news/${encodeURIComponent(entry.publisher.slug)}/${encodeURIComponent(entry.slug)}`;
      return <article key={entry.id} className="browse-card min-w-0 p-4">
        {entry.image && <figure className="mb-3 min-w-0"><Link href={href} tabIndex={-1} aria-hidden="true"><MediaImage src={entry.image.url} alt="" width={480} height={270} className="max-h-48 w-full rounded-lg object-contain" /></Link>{(entry.image.creator || entry.image.credit || entry.image.attribution || entry.image.licenseName) && <figcaption className="mt-1 break-words text-xs text-text-muted">{[entry.image.creator || entry.image.credit || entry.image.attribution, entry.image.licenseName].filter(Boolean).join(' · ')}</figcaption>}</figure>}
        <h3 className="break-words text-lg font-semibold text-text-primary"><Link className="block min-h-11 hover:text-gold" href={href}><TranslatedText kind="news" id={entry.id} field="title">{entry.title}</TranslatedText></Link></h3>
        <time className="mt-1 block text-xs text-text-muted" dateTime={entry.created_at}>{dates.format(new Date(entry.created_at))}</time>
        {entry.summary && <p className="mt-3 line-clamp-3 break-words text-sm leading-6 text-text-secondary"><TranslatedText kind="news" id={entry.id} field="summary">{entry.summary}</TranslatedText></p>}
        <Link className="mt-3 inline-flex min-h-11 max-w-full items-center break-words text-sm text-gold" href={`/organizations/${encodeURIComponent(entry.publisher.slug)}`}>{t('publisher', { publisher: entry.publisher.name })}</Link>
      </article>;
    })}</div>
  </section>;
}

import {publicPageMetadata} from '@/lib/public-page-metadata';
import NewsObservation from "@/components/organizations/NewsObservation";
import { TranslatedText } from "@/components/ContentTranslation";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, getLocale, getNow } from "next-intl/server";
import NewsGallery from "@/components/organizations/NewsGallery";
import OwnedNewsVideo from "@/components/organizations/OwnedNewsVideo";
import { ownedNewsVideo } from "@/lib/owned-news-videos";
import PageHeader from "@/components/PageHeader";
import ContextBackLink from "@/components/ContextBackLink";
import {ArrowLeft} from "lucide-react";
import NewsBookmarks from "@/components/organizations/NewsBookmarks";
import { newsRegion } from "@/lib/news-region-server";
import {journalClass, NewsMasthead} from "@/components/organizations/NewsEditorial";
import styles from "./NewsArticle.module.css";
import { approvedEntryBySlugs } from "@/lib/organization-data";
import { publicCompanyForPublisher } from "@/lib/company-news-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({params}:{params:Promise<{organizationSlug:string;entrySlug:string}>}){
 const {organizationSlug,entrySlug}=await params;const result=await approvedEntryBySlugs(organizationSlug,entrySlug);if(!result)notFound();
 return publicPageMetadata(`/news/${encodeURIComponent(result.organization.slug)}/${encodeURIComponent(result.entry.slug)}`,result.entry.title,result.entry.summary);
}

export default async function EntryPage({ params }: { params: Promise<{ organizationSlug: string; entrySlug: string }> }) {
  const { organizationSlug, entrySlug } = await params;
  const result = await approvedEntryBySlugs(organizationSlug, entrySlug);
  if (!result) notFound();
  const { entry, organization, entryLocale } = result;
  const video = ownedNewsVideo(organization.id, entry.id);
  if (organization.slug !== organizationSlug || entry.slug !== entrySlug) permanentRedirect(`/news/${encodeURIComponent(organization.slug)}/${encodeURIComponent(entry.slug)}`);
  const [t, companyText, company, discovery, editorial, nav, ui] = await Promise.all([getTranslations("Organizations"), getTranslations("CompanyNews"), publicCompanyForPublisher(organization.id).catch(() => null), getTranslations("OrganizationDiscovery"), getTranslations("HomeNews"), getTranslations("nav"), getTranslations("Ui")]);
  const [locale, now, { cookieName: scope }] = await Promise.all([getLocale(), getNow(), newsRegion("all")]);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Berlin" });
  const journalDate = new Intl.DateTimeFormat(locale, {weekday:"long", day:"numeric", month:"short", year:"numeric", timeZone:"Europe/Berlin"}).format(now);
  const ended = entry.moderation_status === "ended" || (entry.ends_at && new Date(entry.ends_at).getTime() < now.getTime());
  return <main data-news-entry="v1" data-film-journal="article" className={`min-h-screen bg-bg-primary ${journalClass} ${styles.paper}`}>
    <div data-news-observation><NewsObservation id={entry.id} event="news_view" /><div className={styles.nativeHeader}><PageHeader badge={t(`entryType.${entry.entry_type}`)} title={<TranslatedText kind="news" id={entry.id} field="title">{entry.title}</TranslatedText>} description={entry.summary ? <TranslatedText kind="news" id={entry.id} field="summary">{entry.summary}</TranslatedText> : t("entryFallbackDescription")} /></div></div>
    <div className={styles.websiteHeader}>
      <NewsMasthead level="p" title={discovery("title")} eyebrow={discovery("eyebrow")} deck={editorial("deck")} subtitle={editorial("filmWorld")}
        journal={{name: editorial("nameplate"), label: editorial("journal"), date: journalDate, scope}}
        action={<ContextBackLink href="/news" className={styles.back}><ArrowLeft size={16} aria-hidden="true"/>{discovery("title")}</ContextBackLink>} />
    </div>
    <article className={`site-container max-w-4xl py-8 sm:py-12 ${styles.reading}`}>
      <header className={styles.articleHeader}>
        <div className={styles.kicker}>
          <p className={styles.rubric}>{entry.topic ? t(`topic.${entry.topic}`) : t(`entryType.${entry.entry_type}`)}</p>
          <NewsBookmarks scope={scope} article={{href: `/news/${organization.slug}/${entry.slug}`, title: entry.title}} />
        </div>
        <h1 lang={entryLocale} dir="auto"><TranslatedText kind="news" id={entry.id} field="title">{entry.title}</TranslatedText></h1>
        {entry.summary && <p className={styles.standfirst} lang={entryLocale} dir="auto"><TranslatedText kind="news" id={entry.id} field="summary">{entry.summary}</TranslatedText></p>}
        <div className={styles.byline}><Link href={`/organizations/${organization.slug}`}>{organization.name}</Link>{entry.created_at && <time dateTime={entry.created_at}>{new Intl.DateTimeFormat(locale, {dateStyle:"medium", timeZone:"Europe/Berlin"}).format(new Date(entry.created_at))}</time>}</div>
      </header>
      {entry.publication_authority === "editorial" && <p className="mb-5 text-xs text-text-muted">{t("editorialNote")}</p>}
      {video ? <OwnedNewsVideo {...video} labels={{music: ui("text_8ff93160579529"), photo: ui("text_494e0843d958b9")}} className={styles.video} entryId={entry.id} title={entry.title} poster={entry.image_url} />
        : <NewsGallery naturalSize className={styles.gallery} entryId={entry.id} cover={entry.image_url} gallery={entry.image_gallery} />}
      <div className={`mb-8 flex flex-wrap gap-3 text-sm text-text-secondary ${styles.details}`}>
        {entry.topic && <span className={styles.repeatTopic}>{t(`topic.${entry.topic}`)}</span>}
        {entry.entry_type !== "news" && <span>{t(`format.${entry.format}`)}</span>}
        {entry.city && <><span className={entry.entry_type === "news" ? styles.repeatTopic : undefined}>·</span><span>{entry.city}</span></>}
      </div>
      {entry.entry_type !== "news" && <div className="mb-7 space-y-2 text-text-secondary">
        {ended && <p className="font-semibold text-gold">{t("status.ended")}</p>}
        {entry.starts_at && <p>{t("startsAt")}: <time dateTime={entry.starts_at}>{dates.format(new Date(entry.starts_at))}</time></p>}
        {entry.ends_at && <p>{t("endsAt")}: <time dateTime={entry.ends_at}>{dates.format(new Date(entry.ends_at))}</time></p>}
        {(entry.starts_at || entry.ends_at) && <p className="text-xs text-text-muted">{t("timeZoneNotice")}</p>}
        {entry.venue && <p className="break-words">{t("venue")}: {entry.venue}</p>}
      </div>}
      {entry.description && <div lang={entryLocale} dir="auto" className={`whitespace-pre-wrap break-words text-base leading-8 text-text-secondary ${styles.body}`}><TranslatedText kind="news" id={entry.id} field="description">{entry.description}</TranslatedText></div>}
      <div className={`mt-10 flex flex-wrap gap-3 ${styles.actions}`}>
        {entry.registration_url && !ended && <a href={entry.registration_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-bg-primary">{t("registerExternal")}</a>}
        {video ? video.destinations.map(destination => <Link key={destination.href} href={destination.href} className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-text-secondary">{nav(destination.label)}</Link>)
          : entry.external_url && <a href={entry.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-text-secondary">{t("moreInformation")}</a>}
        {company && <Link href={`/companies/${encodeURIComponent(company.slug)}`} className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-gold">{companyText("companyProfile", { company: company.name })}</Link>}
        <Link href={`/organizations/${organization.slug}`} className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-text-secondary">{organization.name}</Link>
      </div>
    </article>
  </main>;
}

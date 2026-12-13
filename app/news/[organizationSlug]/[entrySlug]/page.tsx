import {publicPageMetadata} from '@/lib/public-page-metadata';
import NewsObservation from "@/components/organizations/NewsObservation";
import { TranslatedText } from "@/components/ContentTranslation";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, getLocale, getNow } from "next-intl/server";
import NewsGallery from "@/components/organizations/NewsGallery";
import PageHeader from "@/components/PageHeader";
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
  const { entry, organization } = result;
  if (organization.slug !== organizationSlug || entry.slug !== entrySlug) permanentRedirect(`/news/${encodeURIComponent(organization.slug)}/${encodeURIComponent(entry.slug)}`);
  const [t, companyText, company] = await Promise.all([getTranslations("Organizations"), getTranslations("CompanyNews"), publicCompanyForPublisher(organization.id).catch(() => null)]);
  const locale = await getLocale();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Berlin" });
  const now = await getNow();
  const ended = entry.moderation_status === "ended" || (entry.ends_at && new Date(entry.ends_at).getTime() < now.getTime());
  return <main data-news-entry="v1" className="min-h-screen bg-bg-primary">
    <div data-news-observation><NewsObservation id={entry.id} event="news_view" /><PageHeader badge={t(`entryType.${entry.entry_type}`)} title={<TranslatedText kind="news" id={entry.id} field="title">{entry.title}</TranslatedText>} description={entry.summary ? <TranslatedText kind="news" id={entry.id} field="summary">{entry.summary}</TranslatedText> : t("entryFallbackDescription")} /></div>
    <article className="site-container max-w-4xl py-8 sm:py-12">
      {entry.publication_authority === "editorial" && <p className="mb-5 text-xs text-text-muted">{t("editorialNote")}</p>}
      <NewsGallery entryId={entry.id} cover={entry.image_url} gallery={entry.image_gallery} />
      <div className="mb-8 flex flex-wrap gap-3 text-sm text-text-secondary">
        {entry.topic && <span>{t(`topic.${entry.topic}`)}</span>}
        {entry.entry_type !== "news" && <span>{t(`format.${entry.format}`)}</span>}
        {entry.city && <><span>·</span><span>{entry.city}</span></>}
      </div>
      {entry.entry_type !== "news" && <div className="mb-7 space-y-2 text-text-secondary">
        {ended && <p className="font-semibold text-gold">{t("status.ended")}</p>}
        {entry.starts_at && <p>{t("startsAt")}: <time dateTime={entry.starts_at}>{dates.format(new Date(entry.starts_at))}</time></p>}
        {entry.ends_at && <p>{t("endsAt")}: <time dateTime={entry.ends_at}>{dates.format(new Date(entry.ends_at))}</time></p>}
        {(entry.starts_at || entry.ends_at) && <p className="text-xs text-text-muted">{t("timeZoneNotice")}</p>}
        {entry.venue && <p className="break-words">{t("venue")}: {entry.venue}</p>}
      </div>}
      {entry.description && <div className="whitespace-pre-wrap break-words text-base leading-8 text-text-secondary"><TranslatedText kind="news" id={entry.id} field="description">{entry.description}</TranslatedText></div>}
      <div className="mt-10 flex flex-wrap gap-3">
        {entry.registration_url && !ended && <a href={entry.registration_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-bg-primary">{t("registerExternal")}</a>}
        {entry.external_url && <a href={entry.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-text-secondary">{t("moreInformation")}</a>}
        {company && <Link href={`/companies/${encodeURIComponent(company.slug)}`} className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-gold">{companyText("companyProfile", { company: company.name })}</Link>}
        <Link href={`/organizations/${organization.slug}`} className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-text-secondary">{organization.name}</Link>
      </div>
    </article>
  </main>;
}

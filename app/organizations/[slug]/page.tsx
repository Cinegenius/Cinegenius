import {Files, Layers, MapPin, MapPinned} from 'lucide-react';
import look from '@/components/schools/Institution.module.css';
import OrganizationIntro from './OrganizationIntro';
import styles from './OrganizationProfile.module.css';
import ProfileLinks from '@/components/ProfileLinks';
import {publicPageMetadata} from '@/lib/public-page-metadata';
import WebsitePublic from '@/components/schools/WebsitePublic';
import { TranslatedText } from "@/components/ContentTranslation";
import Link from "next/link";
import { db } from "@/lib/db";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Image from "@/components/MediaImage";
import NativeNewsSections from "@/components/app/NativeNewsSections";
import PageHeader from "@/components/PageHeader";
import { approvedOrganizationBySlug } from "@/lib/organization-data";
import { parsePublicEntryFilters, publicEntryHref } from '@/lib/public-organization-entries';
import { publicOrganizationEntries } from '@/lib/public-organization-entries-server';
import PublicOrganizationEntries from '@/components/organizations/PublicOrganizationEntries';
import OrganizationNewsCards, {OrganizationEntryImage} from '@/components/organizations/OrganizationNewsCards';

export const dynamic = "force-dynamic";

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const result=await approvedOrganizationBySlug(slug,false);if(!result)notFound();const org=result.organization;
 return publicPageMetadata(`/${org.school_details?'schools':'organizations'}/${encodeURIComponent(org.slug)}`,[org.name,org.city].filter(Boolean).join(' – '),org.description);
}

export default async function OrganizationPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === 'string') query.set(key, value);
  const filters = parsePublicEntryFilters(query);
  const result = await approvedOrganizationBySlug(slug, false);
  if (!result) notFound();
  const { organization } = result;
  if (organization.school_details) permanentRedirect(`/schools/${encodeURIComponent(organization.slug)}${query.size ? `?${query}` : ""}`);
  if (organization.slug !== slug) permanentRedirect(publicEntryHref(`/organizations/${encodeURIComponent(organization.slug)}`, filters));
  const [{ entries, total, page, pages, available, facets }, t, accessT, linked] = await Promise.all([
    publicOrganizationEntries(organization.id, filters),
    getTranslations("Organizations"), getTranslations("OrganizationAccess"),
    db.from("organization_company_links")
      .select("company:companies!inner(name,slug,published)").eq("organization_id", organization.id)
      .eq("status", "accepted").eq("company.published", true).maybeSingle(),
  ]);
  const browse = { total, page, pages, available, facets };
  if (linked.error) throw new Error("organization_company_link_load_failed");
  const company = linked.data?.company as unknown as {name:string;slug:string}|null;
  // Use only approved images in this result set. A filter or page change should
  // keep readers at the results instead of pushing them past a new feature.
  const feature = page===1 && !filters.search && !filters.country && !filters.source && !filters.type && !filters.topic
    ? entries.find(item=>item.image) : undefined;
  const photo=feature?.image;
  return <main data-org-showcase={!!photo} className={`${styles.profile} ${look.institution} min-h-screen bg-bg-primary`}>
    <NativeNewsSections section="organizations" country={organization.place_country_code ?? ""} />
    <PageHeader
      badge={t("organization")}
      title={organization.name}
      description={[organization.city, organization.region].filter(Boolean).join(" · ") || t("organizationFallbackDescription")}
      leading={organization.logo_url ? (
        <div data-org-logo className="mb-4 flex h-24 w-48 max-w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-3 sm:h-28 sm:w-56">
          <Image src={organization.logo_url} alt={organization.name} width={448} height={224} className="h-full w-full object-contain" />
        </div>
      ) : undefined}
    >
        <div data-org-meta className="min-w-0">
          <div data-org-topics className="flex flex-wrap gap-2">{organization.topics.map((topic: string) => <span key={topic} className="rounded-full border border-border px-3 py-2 text-xs text-text-secondary">{t(`topic.${topic}`)}</span>)}</div>
          {company && <p className="mt-5 text-sm text-text-secondary">{accessT("companyLinks")}: <Link className="text-gold" href={`/companies/${company.slug}`}>{company.name}</Link></p>}
          <div data-org-contact className="mt-5 flex flex-wrap gap-3">
            <ProfileLinks value={organization.profile_links} website={organization.website_url}/>
            {organization.public_contact_email && <a className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm text-text-secondary" href={`mailto:${organization.public_contact_email}`}>{t("contact")}</a>}
          </div>
        </div>
    </PageHeader>
    <section data-org-main className="site-container py-6 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
      {feature && photo && <>
        <div className={look.showcase}>
          {organization.logo_url && <div className={look.mark}>
            <Image src={organization.logo_url} alt={organization.name} width={448} height={224} className="p-4" />
          </div>}
          <OrganizationEntryImage key={photo.url} image={photo} title={feature.title} caption={t('openEntry')}
            href={`/news/${encodeURIComponent(organization.slug)}/${encodeURIComponent(feature.slug)}`} />
        </div>
        <dl className={look.summary}>
          {organization.city && <div><dt><MapPin size={18}/>{t('city')}</dt><dd>{organization.city}</dd></div>}
          {organization.region && <div><dt><MapPinned size={18}/>{t('region')}</dt><dd>{organization.region}</dd></div>}
          {organization.topics.length>0 && <div><dt><Layers size={18}/>{t('topics')}</dt>
            <dd>{organization.topics.map((topic:string)=>t(`topic.${topic}`)).join(' · ')}</dd></div>}
          <div><dt><Files size={18}/>{t('organizationEntries')}</dt><dd>{total}</dd></div>
        </dl>
      </>}
      {organization.description && (
        <section className="mb-8 max-w-3xl" aria-labelledby="organization-description">
          <h2 id="organization-description" className="mb-3 font-serif text-xl text-text-primary sm:text-2xl">{t("description")}</h2>
          <OrganizationIntro collapsible={organization.description.length > 240}>
            <TranslatedText kind="organization" id={organization.id} field="description">{organization.description}</TranslatedText>
          </OrganizationIntro>
        </section>
      )}
      <WebsitePublic organizationId={organization.id}/>
      <PublicOrganizationEntries filters={{ ...filters, page: browse.page }} result={browse}>
        <OrganizationNewsCards slug={organization.slug} entries={entries} />
      </PublicOrganizationEntries>
    </section>
  </main>;
}

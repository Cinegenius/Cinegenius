import {publicPageMetadata} from '@/lib/public-page-metadata';
import WebsitePublic from '@/components/schools/WebsitePublic';
import {notFound, permanentRedirect} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import Link from 'next/link';
import {approvedOrganizationBySlug} from '@/lib/organization-data';
import {parseSchool, schoolExternalUrl} from '@/lib/schools';
import SchoolPresentation from '@/components/schools/SchoolPresentation';
import {publicOrganizationEntries} from '@/lib/public-organization-entries-server';
import {parsePublicEntryFilters} from '@/lib/public-organization-entries';
import PublicOrganizationEntries from '@/components/organizations/PublicOrganizationEntries';
import OrganizationNewsCards from '@/components/organizations/OrganizationNewsCards';
export const dynamic = 'force-dynamic';
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const result=await approvedOrganizationBySlug(slug,false);
 if(!result || !parseSchool(result.organization.school_details))notFound();const org=result.organization;
 return publicPageMetadata(`/schools/${encodeURIComponent(org.slug)}`,[org.name,org.city].filter(Boolean).join(' – '),org.description);
}

export default async function SchoolPage({params, searchParams}: {params: Promise<{slug: string}>; searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const {slug} = await params;
  const result = await approvedOrganizationBySlug(slug, false);
  if (!result) notFound();
  const school = parseSchool(result.organization.school_details);
  if (!school) notFound();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === 'string') query.set(key, value);
  if (result.organization.slug !== slug) permanentRedirect(`/schools/${encodeURIComponent(result.organization.slug)}${query.size ? `?${query}` : ""}`);
  const filters = parsePublicEntryFilters(query);
  const [entries, t] = await Promise.all([publicOrganizationEntries(result.organization.id, filters), getTranslations('Schools')]);
  const org = result.organization;
  return <main className="min-h-screen"><div className="site-container py-6 pb-28"><Link href="/schools" className="mb-4 inline-flex min-h-11 items-center text-sm text-gold">{t('directory')}</Link>
    <SchoolPresentation school={school} name={org.name} logo={org.logo_url} city={org.city} description={org.description} profileLinks={org.profile_links} website={schoolExternalUrl(org.website_url)}/>
    <WebsitePublic organizationId={org.id}/>
    <section id="school-exchange" className="scroll-mt-28 py-5"><h2 className="mb-4 font-display text-2xl text-text-primary">{t('exchange')}</h2>
      <PublicOrganizationEntries filters={{...filters, page: entries.page}} result={entries}><OrganizationNewsCards slug={org.slug} entries={entries.entries}/></PublicOrganizationEntries>
    </section>
  </div></main>;
}

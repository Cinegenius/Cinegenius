import {publicPageMetadata} from '@/lib/public-page-metadata';
import WebsitePublic from '@/components/schools/WebsitePublic';
import {notFound, permanentRedirect} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import Link from 'next/link';
import {approvedOrganizationBySlug} from '@/lib/organization-data';
import {parseSchool, schoolExternalUrl} from '@/lib/schools';
import SchoolProfile from '@/components/schools/SchoolProfile';
import {schoolFilms} from '@/lib/school-films';
import {PUBLIC_ENTRY_FILTER_KEYS} from '@/lib/public-organization-entries';
import styles from '@/components/schools/School.module.css';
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
  const org = result.organization;
  const [entries,t,films] = await Promise.all([publicOrganizationEntries(org.id, filters),getTranslations('Schools'),schoolFilms(school.projectIds)]);
  const top = entries.entries[0];
  const filtered = PUBLIC_ENTRY_FILTER_KEYS.some(key=>query.has(key));
  return <SchoolProfile school={school} name={org.name} slug={org.slug} logo={org.logo_url} city={org.city} description={org.description}
    profileLinks={org.profile_links} website={schoolExternalUrl(org.website_url)} films={films}
    notice={top && !filtered ? <Link className={styles.notice} href={`/news/${encodeURIComponent(org.slug)}/${encodeURIComponent(top.slug)}`}>
      <small>{t('exchange')}</small><strong>{top.title}</strong>{top.summary && <p className="line-clamp-2">{top.summary}</p>}</Link> : null}>
    <WebsitePublic organizationId={org.id}/>
    {(!!top || filtered) && <section id="school-exchange" className="scroll-mt-28 py-5"><h2 className="mb-4 text-2xl font-semibold">{t('exchange')}</h2>
      <PublicOrganizationEntries filters={{...filters,page:entries.page}} result={entries}><OrganizationNewsCards slug={org.slug} entries={entries.entries}/></PublicOrganizationEntries>
    </section>}
  </SchoolProfile>;
}

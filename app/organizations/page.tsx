import {publicPageMetadata} from '@/lib/public-page-metadata';
import { getLocale, getTranslations } from 'next-intl/server';
import PageHeader from '@/components/PageHeader';
import OrganizationDirectoryBrowser from '@/components/organizations/OrganizationDirectoryBrowser';
import NativeOrganizations from '@/components/app/NativeOrganizations';
import { organizationDirectory } from '@/lib/organization-directory';
import { parseOrganizationDirectoryFilters } from '@/lib/organization-directory-filters';

export const dynamic = 'force-dynamic';
export async function generateMetadata(){const t=await getTranslations('OrganizationDiscovery');return publicPageMetadata('/organizations',t('organizations'),t('description'));}

export default async function OrganizationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, t, locale] = await Promise.all([searchParams, getTranslations('OrganizationDiscovery'), getLocale()]);
  const filters = parseOrganizationDirectoryFilters(params);
  const data = await organizationDirectory(filters, locale, AbortSignal.timeout(20_000));
  return <NativeOrganizations data={data}>
    <main className="min-h-screen bg-bg-primary" data-frame-directory="organizations">
      <PageHeader directoryTitle={t('organizations')} badge={t('eyebrow')} title={t('organizations')} description={t('description')} />
      <OrganizationDirectoryBrowser data={data} />
    </main>
  </NativeOrganizations>;
}

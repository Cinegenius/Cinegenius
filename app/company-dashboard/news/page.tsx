import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import CompanyNewsSetup from '@/components/companies/CompanyNewsSetup';
import OrganizationDashboardClient from '@/components/organizations/OrganizationDashboardClient';
import { accountResponsiblePerson } from '@/lib/responsible-person-server';
import { companyNewsWorkspace } from '@/lib/company-news-server';
import { companyNewsHref, selectedCompanyPublisher } from '@/lib/company-news';

export const dynamic = 'force-dynamic';

export default async function CompanyNewsPage({ searchParams }: { searchParams: Promise<{ company_id?: string; organization_id?: string; check?: string }> }) {
  const query = await searchParams;
  const { userId } = await auth();
  if (!userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(companyNewsHref(query.company_id ?? '', query.organization_id))}`);
  if (!query.company_id) redirect('/company-dashboard');
  const context = await companyNewsWorkspace(query.company_id, userId);
  if (!context) notFound();
  const publisher = selectedCompanyPublisher(context.publishers, query.organization_id);
  if (!publisher) return <CompanyNewsSetup accountId={userId} company={context.company}
    organizations={context.organizations.map(({ id, name, slug }) => ({ id, name, slug }))}
    publishers={context.publishers.map(({ id, name, slug }) => ({ id, name, slug }))}
    canManageLinks={context.canManageLinks} organizationId={query.organization_id} checked={query.check === '1'} />;
  const [responsiblePerson, t] = await Promise.all([accountResponsiblePerson(userId), getTranslations('CompanyNews')]);
  return <div className="pt-20">{!context.company.published && <p className="site-container pt-4 text-sm text-text-secondary">{t('notPublished')}</p>}<OrganizationDashboardClient key={`${userId}:${context.company.id}:${publisher.id}`} accountId={userId}
    initialWorkspace={{ organizations: [publisher], entries: [] }} responsiblePerson={responsiblePerson}
    publishingContext={{ kind: 'company', organizationId: publisher.id, title: t('title', { company: context.company.name }),
      description: t('editorDescription', { company: context.company.name, publisher: publisher.name }),
      backHref: `/company-dashboard?company_id=${encodeURIComponent(context.company.id)}`, backLabel: t('backDashboard') }} /></div>;
}

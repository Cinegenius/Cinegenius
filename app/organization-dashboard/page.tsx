import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { accountResponsiblePerson } from '@/lib/responsible-person-server';
import { organizationWorkspace } from '@/lib/organization-data';
import { companyNewsWorkspace } from '@/lib/company-news-server';
import { companyNewsHref } from '@/lib/company-news';
import OrganizationDashboardClient from '@/components/organizations/OrganizationDashboardClient';

export const dynamic = 'force-dynamic';

export default async function OrganizationDashboardPage({ searchParams }: { searchParams: Promise<{ company_id?: string; create?: string; returnTo?: string }> }) {
  const query = await searchParams;
  const { userId } = await auth();
  const setupRequested = query.create === '1' && Boolean(query.company_id);
  if (!userId) {
    const target = setupRequested ? `/organization-dashboard?${new URLSearchParams({ company_id: query.company_id!, create: '1' })}` : '/organization-dashboard';
    redirect(`/sign-in?redirect_url=${encodeURIComponent(target)}`);
  }
  if (setupRequested) {
    // This resolver verifies current company membership and organization access.
    // A caller-supplied returnTo never becomes a navigation destination.
    const context = await companyNewsWorkspace(query.company_id!, userId);
    if (!context) notFound();
    const [responsiblePerson, t] = await Promise.all([accountResponsiblePerson(userId), getTranslations('CompanyNews')]);
    return <OrganizationDashboardClient key={`${userId}:company-setup:${context.company.id}`} accountId={userId}
      initialWorkspace={{ organizations: context.organizations, entries: [] }} responsiblePerson={responsiblePerson}
      organizationSetup={{ companyId: context.company.id, name: context.company.name,
        backHref: companyNewsHref(context.company.id), backLabel: t('title', { company: context.company.name }),
        description: t('setupHelp') }} />;
  }
  const [workspace, responsiblePerson] = await Promise.all([
    organizationWorkspace(userId, false),
    accountResponsiblePerson(userId),
  ]);
  return <OrganizationDashboardClient key={userId} accountId={userId} initialWorkspace={workspace} responsiblePerson={responsiblePerson} />;
}

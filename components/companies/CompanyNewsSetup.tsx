'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { useTranslations } from 'next-intl';
import OrganizationAccessPanel from '@/components/organizations/OrganizationAccessPanel';
import { companyNewsHref, companyPublisherSetupHref, type CompanyNewsPublisher } from '@/lib/company-news';
import type { CompanyNewsCompany } from '@/lib/company-news-server';

type Props = {
  accountId: string; company: CompanyNewsCompany; organizations: CompanyNewsPublisher[];
  publishers: CompanyNewsPublisher[]; canManageLinks: boolean; organizationId?: string; checked: boolean;
};
const button = 'inline-flex min-h-11 min-w-11 max-w-full items-center justify-center rounded-xl border border-border px-4 py-2 text-sm text-gold';

export default function CompanyNewsSetup(props: Props) {
  const { user, isLoaded } = useUser();
  return isLoaded && user?.id === props.accountId ? <Setup key={`${user.id}:${props.company.id}:${props.organizationId ?? ''}`} {...props} /> : null;
}

function Setup({ company, organizations, publishers, canManageLinks, organizationId, checked }: Props) {
  const t = useTranslations('CompanyNews');
  const [selected, setSelected] = useState(organizations.some(org => org.id === organizationId) ? organizationId! : '');
  const [linksVersion, setLinksVersion] = useState(0);
  const companyHref = `/companies/${encodeURIComponent(company.slug)}`;
  return <main className="site-container min-w-0 pb-28 pt-24 sm:pt-28">
    <Link href={`/company-dashboard?company_id=${encodeURIComponent(company.id)}`} className={button}>{t('backDashboard')}</Link>
    <h1 className="mt-6 break-words font-display text-3xl text-text-primary sm:text-4xl">{t('title', { company: company.name })}</h1>
    <p className="mt-3 max-w-3xl text-sm leading-6 text-text-secondary">{t('description')}</p>
    {!company.published && <p className="mt-4 max-w-3xl rounded-xl border border-border p-4 text-sm text-text-secondary">{t('notPublished')}</p>}
    {publishers.length > 0 && <div className="mt-6 flex flex-wrap gap-3">{publishers.map(publisher => <Link key={publisher.id} href={companyNewsHref(company.id, publisher.id)} className={button}>{t('writeWithPublisher', { publisher: publisher.name })}</Link>)}</div>}
    <section className="mt-6 min-w-0 rounded-2xl border border-border bg-bg-secondary p-4 sm:p-6">
      <h2 className="text-xl font-semibold text-text-primary">{t('setupTitle')}</h2>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-text-secondary">{t('setupHelp')}</p>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-text-muted">{t('rightsHelp')}</p>
      {checked && <p role="status" className="mt-3 text-sm text-gold">{t('notLinked')}</p>}
      {organizations.length > 0 ? <>
        <label className="mt-5 block max-w-xl text-sm text-text-primary">{t('choosePublisher')}
          <select className="mt-2 min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 text-base" value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="">{t('choosePlaceholder')}</option>
            {organizations.map(organization => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
          </select>
        </label>
        <Link className={`${button} mt-3`} href={companyPublisherSetupHref(company.id)}>{t('createPublisher')}</Link>
        {selected && <div className="mt-6 min-w-0">
          <h3 className="font-semibold text-text-primary">{t('requestStep')}</h3>
          <OrganizationAccessPanel key={selected} organizationId={selected} companySlug={company.slug} linkOnly />
        </div>}
      </> : <div className="mt-5 space-y-3"><p className="max-w-3xl text-sm leading-6 text-text-secondary">{t('noPublisher')}</p><Link className={button} href={companyPublisherSetupHref(company.id)}>{t('createPublisher')}</Link></div>}
      <div className="mt-6 min-w-0">
        <h3 className="font-semibold text-text-primary">{t('confirmStep')}</h3>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-text-secondary">{t('confirmHelp')}</p>
        {canManageLinks && <><button type="button" className={`${button} mt-3`} onClick={() => setLinksVersion(version => version + 1)}>{t('reloadLinks')}</button><OrganizationAccessPanel key={`${company.id}:${linksVersion}`} companyId={company.id} linkOnly /></>}
      </div>
      {selected && <Link href={companyNewsHref(company.id, selected, true)} className={`${button} mt-5`}>{t('continue')}</Link>}
    </section>
    <Link href={companyHref} className={`${button} mt-6`}>{t('companyProfile', { company: company.name })}</Link>
  </main>;
}

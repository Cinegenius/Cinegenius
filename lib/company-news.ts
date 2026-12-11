export type CompanyNewsPublisher = { id: string; name: string; slug: string };
export type CompanyPublisherLink = { organization_id: string; company_id: string; status: string };

/** A company association is not a grant of organization access. */
export function writableCompanyPublishers<T extends CompanyNewsPublisher>(companyId: string, writable: T[], links: CompanyPublisherLink[]): T[] {
  const accepted = new Set(links.filter(link => link.company_id === companyId && link.status === 'accepted').map(link => link.organization_id));
  return writable.filter(organization => accepted.has(organization.id));
}

/** A forged or obsolete selection must never fall back to another publisher. */
export function selectedCompanyPublisher<T extends CompanyNewsPublisher>(publishers: T[], requested?: string): T | null {
  if (requested) return publishers.find(publisher => publisher.id === requested) ?? null;
  return publishers.length === 1 ? publishers[0] : null;
}

export function companyNewsHref(companyId: string, organizationId?: string, check = false) {
  const query = new URLSearchParams({ company_id: companyId });
  if (organizationId) query.set('organization_id', organizationId);
  if (check) query.set('check', '1');
  return `/company-dashboard/news?${query}`;
}

export function companyPublisherSetupHref(companyId: string) {
  return `/organization-dashboard?${new URLSearchParams({ company_id: companyId, returnTo: companyNewsHref(companyId), create: '1' })}`;
}

export function relationRows<T>(value: T | T[] | null | undefined): T[] {
  return value == null ? [] : Array.isArray(value) ? value : [value];
}

type PublicCompanyLink = { company_id: string; status: string; company: { id: string; published: boolean } | { id: string; published: boolean }[] | null };
type PublicCompanyPublisher = { id: string; name: string; slug: string; moderation_status: string; links: PublicCompanyLink[] | null };

export type PublicCompanyNewsRow = {
  id: string; slug: string; title: string; summary: string | null; created_at: string;
  entry_type: string; moderation_status: string; ends_at: string | null;
  image_url: string | null; image_gallery: unknown;
  organization: PublicCompanyPublisher | PublicCompanyPublisher[] | null;
};

/** Explicit public projection after checking every current visibility boundary. */
export function publicCompanyNewsRows(rows: PublicCompanyNewsRow[], companyId: string, now: number) {
  return rows.flatMap(row => {
    if (row.entry_type !== 'news' || row.moderation_status !== 'approved' || (row.ends_at != null && !(Date.parse(row.ends_at) >= now))) return [];
    const organization = relationRows(row.organization).find(org => org.moderation_status === 'approved'
      && relationRows(org.links).some(link => link.company_id === companyId && link.status === 'accepted'
        && relationRows(link.company).some(company => company.id === companyId && company.published === true)));
    if (!organization) return [];
    return [{ id: row.id, slug: row.slug, title: row.title, summary: row.summary, created_at: row.created_at,
      image_url: row.image_url, image_gallery: row.image_gallery,
      publisher: { id: organization.id, slug: organization.slug, name: organization.name } }];
  });
}

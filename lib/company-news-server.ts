import { selectedNewsLocale } from '@/lib/news-language-server';
import { newsEditionColumns, publicNewsCopy } from '@/lib/public-news-editions';
import 'server-only';
import { db } from '@/lib/db';
import { getCompanyAccess } from '@/lib/company-access';
import { canCompanyRole } from '@/lib/company-roles';
import { organizationWorkspace } from '@/lib/organization-data';
import { newsPreviewImage } from '@/lib/news-gallery';
import { publicCompanyNewsRows, relationRows, writableCompanyPublishers, type CompanyPublisherLink, type PublicCompanyNewsRow } from '@/lib/company-news';

const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export type CompanyNewsCompany = { id: string; name: string; slug: string; published: boolean };

/** Fresh request-scoped reads only. No implicit profile, membership or link writes. */
export async function companyNewsWorkspace(companyId: string, userId: string) {
  if (!uuid(companyId)) return null;
  const access = await getCompanyAccess(companyId, userId);
  if (!access || !canCompanyRole(access.role, 'edit_company')) return null;
  const [{ data: company, error: companyError }, workspace, { data: links, error: linkError }] = await Promise.all([
    db.from('companies').select('id,name,slug,published').eq('id', companyId).maybeSingle(),
    organizationWorkspace(userId, false),
    db.from('organization_company_links').select('organization_id,company_id,status').eq('company_id', companyId).eq('status', 'accepted'),
  ]);
  if (companyError || linkError) throw new Error('company_news_unavailable');
  if (!company) return null;
  const publishers = writableCompanyPublishers(companyId, workspace.organizations, (links ?? []) as CompanyPublisherLink[]);
  return { company: company as CompanyNewsCompany, organizations: workspace.organizations, publishers,
    canManageLinks: access.role === 'owner' || access.role === 'admin' };
}

/** All four public boundaries are joined and checked in the same query. */
export async function publicCompanyNews(companyId: string) {
  if (!uuid(companyId)) return [];
  const now = Date.now();
  const locale = await selectedNewsLocale();
  const { data, error } = await db.from('organization_entries')
    .select('id,slug,title,summary,created_at,entry_type,moderation_status,ends_at,image_url,image_gallery' + newsEditionColumns(locale, 'card') + ',organization:organizations!inner(id,name,slug,moderation_status,links:organization_company_links!inner(company_id,status,company:companies!inner(id,published)))')
    .eq('entry_type', 'news').eq('moderation_status', 'approved')
    .eq('organization.moderation_status', 'approved')
    .eq('organization.links.company_id', companyId).eq('organization.links.status', 'accepted')
    .eq('organization.links.company.published', true)
    .or(`ends_at.is.null,ends_at.gte.${new Date(now).toISOString()}`)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(6);
  if (error || !data) throw new Error('company_news_unavailable');
  return publicCompanyNewsRows((data as unknown as PublicCompanyNewsRow[]).map(row => publicNewsCopy(row, locale)), companyId, now).map(({ image_url, image_gallery, ...entry }) => ({
    ...entry, image: newsPreviewImage(image_url, image_gallery),
  }));
}

/** A revoked association or private company must disappear from article backlinks. */
export async function publicCompanyForPublisher(organizationId: string): Promise<Pick<CompanyNewsCompany, 'id' | 'name' | 'slug'> | null> {
  if (!uuid(organizationId)) return null;
  const { data, error } = await db.from('organization_company_links')
    .select('status,company:companies!inner(id,name,slug,published),organization:organizations!inner(moderation_status)')
    .eq('organization_id', organizationId).eq('status', 'accepted')
    .eq('company.published', true).eq('organization.moderation_status', 'approved').maybeSingle();
  if (error) throw new Error('company_news_unavailable');
  if (!data || data.status !== 'accepted') return null;
  const organization = relationRows(data.organization).find(row => row.moderation_status === 'approved');
  const company = relationRows(data.company).find(row => row.published === true);
  return organization && company ? { id: company.id, name: company.name, slug: company.slug } : null;
}

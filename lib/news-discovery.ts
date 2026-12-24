import 'server-only';
import { selectedNewsLocale } from '@/lib/news-language-server';
import { newsTitleFilter } from '@/lib/public-news-editions';
import { cache } from 'react';
import { db } from '@/lib/db';
import { collectFacetRows } from '@/lib/browse-facets';
import { newsEntryCountry, newsMatchesCountry, newsCountryCodes } from '@/lib/news-region';
import { ORGANIZATION_TOPICS, type OrganizationTopic } from '@/lib/organization-taxonomy';

export type NewsIndexRow = {
  id: string; entry_type: string; topic: string | null; place_country_code: string | null;
  city: string | null; starts_at: string | null; ends_at: string | null; created_at: string;
  moderation_status: string;
  organization: {place_country_code: string | null; region: string | null} | {place_country_code: string | null; region: string | null}[];
};

/** The existing facet scan doubles as a light public discovery index. Read every
 * metadata page (no 1,000-row ceiling), never bodies, photos or private contacts.
 * React cache deduplicates within this render only; approvals aren't cached across requests. */
export const newsDiscoveryIndex = cache(async (search = ''): Promise<NewsIndexRow[]> => {
  const filter = search ? newsTitleFilter(search, await selectedNewsLocale()) : '';
  return collectFacetRows<NewsIndexRow>((from, to) => {
    let query = db.from('organization_entries')
      .select('id,entry_type,topic,place_country_code,city,starts_at,ends_at,created_at,moderation_status,organization:organizations!inner(place_country_code,region,moderation_status)')
      .in('moderation_status', ['approved', 'ended']).eq('organization.moderation_status', 'approved');
    if (filter) query = query.or(filter);
    return query.order('created_at', {ascending: false}).order('id').range(from, to);
  });
});

export function regionalNews(rows: NewsIndexRow[], country = '', currentOnly = false, now = Date.now()) {
  return rows.filter(row => {
    if (!newsMatchesCountry(row, country)) return false;
    return !currentOnly || (row.moderation_status === 'approved' && (row.entry_type === 'news' || new Date(row.ends_at ?? row.starts_at ?? '').getTime() >= now));
  });
}

export async function newsCountries(currentOnly = false) {
  return newsCountryCodes(regionalNews(await newsDiscoveryIndex(), '', currentOnly).map(row => ({country: newsEntryCountry(row)})));
}

/** Each choice has current public content under the other selected filter.
 * Reuses the metadata scan already used for country selection, never article bodies. */
export async function homeNewsFacets(country = '', topic: OrganizationTopic | '' = '') {
  const rows = regionalNews(await newsDiscoveryIndex(), '', true);
  const regional = regionalNews(rows, country);
  return {
    topics: ORGANIZATION_TOPICS.filter(value => regional.some(row => row.topic === value)),
    codes: newsCountryCodes(rows.filter(row => !topic || row.topic === topic).map(row => ({country: newsEntryCountry(row)}))),
  };
}

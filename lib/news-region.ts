import { countryCode, UNASSIGNED_COUNTRY } from '@/lib/places/core';
import { COUNTRY_CODES } from '@/lib/places/countries';

export function newsCountryChoice(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (['auto', 'all', UNASSIGNED_COUNTRY].includes(value)) return value;
  return countryCode(value) || undefined;
}

export function resolvedNewsCountry(choice: string, profileCountry = '', requestCountry = '') {
  if (choice === 'all') return '';
  if (choice !== 'auto') return newsCountryChoice(choice) ?? '';
  return countryCode(requestCountry) || countryCode(profileCountry);
}

type NewsPlace = {place_country_code?: string | null; city?: string | null};
type NewsSource = NewsPlace & {region?: string | null};
/** Source country is an editorial fallback, never a verified event location.
 * A specific entry location wins; ambiguous legacy city names stay unassigned.
 * Only explicit country labels in the source's region may supply a fallback. */
export function newsEntryCountry(entry: NewsPlace & {organization: NewsSource | NewsSource[] | null}): string {
  const own = countryCode(entry.place_country_code ?? '');
  if (own) return own;
  if (entry.city?.trim()) return '';
  const source = Array.isArray(entry.organization) ? entry.organization[0] : entry.organization;
  if (!source) return '';
  const canonical = countryCode(source.place_country_code ?? '');
  if (canonical) return canonical;
  const explicit = [...new Set((source.region ?? '').split(/[·,;/]/).map(part => countryCode(part.trim())).filter(Boolean))];
  return explicit.length === 1 ? explicit[0] : '';
}

/** Country-neutral news is relevant in every country. An unassigned event or
 * workshop is still an unknown venue, not an international event. Keep source
 * and entry geography intact rather than assigning a fictitious country. */
export function newsMatchesCountry(entry: NewsPlace & {entry_type: string; organization: NewsSource | NewsSource[] | null}, country = '') {
  if (!country) return true;
  const effective = newsEntryCountry(entry);
  if (country === UNASSIGNED_COUNTRY) return !effective;
  return effective === country || (!effective && entry.entry_type === 'news' && Boolean(countryCode(country)));
}

/** A country with no local publisher still has results when neutral news exists. */
export function newsCountryCodes(facets: {type: string; country: string}[]) {
  const codes = new Set(facets.map(row => row.country || UNASSIGNED_COUNTRY));
  if (facets.some(row => row.type === 'news' && !row.country)) {
    for (const country of COUNTRY_CODES) codes.add(country);
  }
  return [...codes];
}

export type NewsRegion = {selection: string; country: string; cookieName: string};

/** Store only an explicit preference, never the inferred profile/network country. */
export function rememberNewsCountry(cookieName: string, selection: string) {
  const canonical = newsCountryChoice(selection);
  if (!/^cg_news_country_(guest|[a-f0-9]{16})$/.test(cookieName) || !canonical) return false;
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${cookieName}=${canonical}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    return document.cookie.split(';').some(cookie => cookie.trim() === `${cookieName}=${canonical}`);
  } catch { return false; }
}

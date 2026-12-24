import type { BrowsePlace } from "./browse-geography";
import { COUNTRY_CODES } from "./places/countries";
import { protectedMediaKey } from "./protected-media";

export const HOME_COMPANY_ROTATION_MS = 15 * 60 * 1000;
const countries = new Set<string>(COUNTRY_CODES);
type Candidate = { id: string; place_country_code?: string | null; logo_url?: string | null };

/** Accept the same protected uploads and public image sources as the logo renderer. */
export function homeCompanyLogo(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const src = raw.trim();
  if (!src || src.length > 2048 || /[\\\s]/.test(src)) return null;
  if (protectedMediaKey(src)) return src;
  if (src.startsWith("/")) {
    return /^\/(?!api\/|\/)(?!.*\.\.\/).+\.(?:avif|webp|png|jpe?g|gif|svg)$/i.test(src) ? src : null;
  }
  try {
    const url = new URL(src);
    return url.protocol === "https:" && !url.username && !url.password && !url.port
      && /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname)
      && /^\/storage\/v1\/(?:object|render\/image)\/public\/[^/]+\/.+/.test(url.pathname) ? src : null;
  } catch {
    return null;
  }
}
const countryOf = (row: Candidate) => countries.has(row.place_country_code ?? "") ? row.place_country_code! : "";

/** Four from the visitor's country and two from other known countries.
 * Rotate over the whole published pool, independently of registration dates.
 * Unknown locations fill spare slots, but cannot count as international.
 * With no country preference, rotate globally. No browser timer or polling.
 */
export function selectHomeCompanies<T extends Candidate>(companies: readonly T[], now: number, preferred: BrowsePlace | null = null, limit = 6): T[] {
  const unique = new Map<string, T>();
  for (const company of companies) if (company.id && !unique.has(company.id) && homeCompanyLogo(company.logo_url)) unique.set(company.id, company);
  const ordered = [...unique.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const epoch = Math.floor(now / HOME_COMPANY_ROTATION_MS);
  const rotate = (rows: T[]) => {
    if (!rows.length) return rows;
    const start = ((epoch % rows.length) + rows.length) % rows.length;
    return [...rows.slice(start), ...rows.slice(0, start)];
  };
  const country = preferred?.country;
  if (!country || !countries.has(country)) return rotate(ordered).slice(0, limit);

  const local = rotate(ordered.filter(row => countryOf(row) === country));
  const international = rotate(ordered.filter(row => countryOf(row) && countryOf(row) !== country));
  const unassigned = rotate(ordered.filter(row => !countryOf(row)));
  return [
    ...local.slice(0, 4), ...international.slice(0, 2),
    ...local.slice(4), ...international.slice(2), ...unassigned,
  ].slice(0, limit);
}

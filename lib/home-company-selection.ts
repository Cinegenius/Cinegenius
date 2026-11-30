import type { BrowsePlace } from "./browse-geography";
import { COUNTRY_CODES } from "./places/countries";

export const HOME_COMPANY_ROTATION_MS = 15 * 60 * 1000;
const countries = new Set<string>(COUNTRY_CODES);
type Candidate = { id: string; place_country_code?: string | null };
const countryOf = (row: Candidate) => countries.has(row.place_country_code ?? "") ? row.place_country_code! : "";

/** Four from the visitor's country and two from other known countries.
 * Rotate over the whole published pool, independently of registration dates.
 * Unknown locations fill spare slots, but cannot count as international.
 * With no country preference, rotate globally. No browser timer or polling.
 */
export function selectHomeCompanies<T extends Candidate>(companies: readonly T[], now: number, preferred: BrowsePlace | null = null): T[] {
  const unique = new Map<string, T>();
  for (const company of companies) if (company.id && !unique.has(company.id)) unique.set(company.id, company);
  const ordered = [...unique.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const epoch = Math.floor(now / HOME_COMPANY_ROTATION_MS);
  const rotate = (rows: T[]) => {
    if (!rows.length) return rows;
    const start = ((epoch % rows.length) + rows.length) % rows.length;
    return [...rows.slice(start), ...rows.slice(0, start)];
  };
  const country = preferred?.country;
  if (!country || !countries.has(country)) return rotate(ordered).slice(0, 6);

  const local = rotate(ordered.filter(row => countryOf(row) === country));
  const international = rotate(ordered.filter(row => countryOf(row) && countryOf(row) !== country));
  const unassigned = rotate(ordered.filter(row => !countryOf(row)));
  return [
    ...local.slice(0, 4), ...international.slice(0, 2),
    ...local.slice(4), ...international.slice(2), ...unassigned,
  ].slice(0, 6);
}

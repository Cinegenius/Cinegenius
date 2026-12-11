import type { SearchArea } from "./unified-search";

export const HOME_MAP_AREAS = ["crew", "locations", "marketplace", "companies", "jobs", "animals", "projects", "news", "organizations"] as const satisfies readonly SearchArea[];
/** Distinct hues for the dense anonymous overview; one source for pins and legend. */
export const HOME_MAP_COLORS: Record<typeof HOME_MAP_AREAS[number], string> = {
  crew: "#fb7185",
  locations: "#38bdf8",
  marketplace: "#facc15",
  companies: "#a78bfa",
  jobs: "#a3e635",
  animals: "#34d399",
  projects: "#fb923c",
  news: "#e2e8f0",
  organizations: "#e879f9",
};
/** Request-local identity for deduplication; never sent to the browser. */
export type HomeMapCandidate = { id: string; area: SearchArea; lat: number; lng: number };
/** Anonymous city totals only: no member/offer IDs, names, photos, cities or links. */
export type HomeMapPoint = { area: SearchArea; lat: number; lng: number; count: number };

export function aggregateHomeMapPoints(entries: HomeMapCandidate[]): HomeMapPoint[] {
  const seen = new Set<string>(), totals = new Map<string, HomeMapPoint>();
  for (const entry of entries) {
    if (!Number.isFinite(entry.lat) || !Number.isFinite(entry.lng) || Math.abs(entry.lat) > 90 || Math.abs(entry.lng) > 180) continue;
    const point = `${entry.area}:${entry.lat}:${entry.lng}`, identity = `${point}:${entry.id}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const current = totals.get(point);
    if (current) current.count++;
    else totals.set(point, { area: entry.area, lat: entry.lat, lng: entry.lng, count: 1 });
  }
  return [...totals.values()];
}

import "server-only";
import { db } from "./db";
import { profileAccessFor } from "./profile-privacy-server";
import { projectProfilePrivacy } from "./profile-privacy";
import { isPeopleDirectoryProfile } from "./profile-provider-filters";
import { publicLocationFields } from "./profile-locations-server";
import { mappedLocations } from "./profile-locations";
import { PLACE_COLUMNS } from "./places/core";
import { publicMapPoint } from "./places/public-map-point";
import { executeUnifiedSearch } from "./unified-search-server";
import type { SearchArea, SearchPlan } from "./unified-search";
import { HOME_MAP_AREAS, aggregateHomeMapPoints, type HomeMapCandidate, type HomeMapPoint } from "./home-map";

type Row = Record<string, unknown>;
const PAGE = 120;

async function peopleAndCompanies(area: "crew" | "companies", locale: string, signal: AbortSignal): Promise<HomeMapCandidate[]> {
  const entries: HomeMapCandidate[] = [];
  for (let offset = 0; ; offset += PAGE) {
    signal.throwIfAborted();
    const query = area === "crew"
      ? db.from("profiles").select(`${PLACE_COLUMNS},user_id,display_name,location,role,positions,profile_type,profile_types,crew`).not("display_name", "is", null).neq("display_name", "").order("user_id")
      : db.from("companies").select(`${PLACE_COLUMNS},id,city,location_settings`).eq("published", true).order("id");
    const { data, error } = await query.range(offset, offset + PAGE - 1).abortSignal(signal);
    if (error) throw new Error("home_map_unavailable");
    const rows = (data ?? []) as unknown as Row[];
    const ids = area === "crew" ? rows.map(row => String(row.user_id)) : [];
    const [permissions, preferences] = await Promise.all([
      profileAccessFor(ids, null, { signal, throwOnError: true }),
      ids.length ? db.from("user_settings").select("user_id,show_in_home_crew").in("user_id", ids).abortSignal(signal) : Promise.resolve({ data: [], error: null }),
    ]);
    if (preferences.error) throw new Error("home_map_unavailable");
    const excluded = new Set((preferences.data ?? []).filter(row => row.show_in_home_crew !== true).map(row => row.user_id));
    for (const stored of rows) {
      let row = stored;
      if (area === "crew") {
        const id = String(row.user_id), access = permissions.get(id);
        if (!access?.profile || !access.map || excluded.has(id)) continue;
        row = projectProfilePrivacy(row, access);
        if (!isPeopleDirectoryProfile(row)) continue;
      }
      const entityId = String(row.user_id ?? row.id);
      // Canonical city centres only. The request-local entity identity is discarded below.
      const projected = { ...row, ...publicLocationFields(row, locale, area === "companies") };
      for (const place of mappedLocations(projected)) {
        if (typeof place.lat !== "number" || typeof place.lng !== "number") continue;
        entries.push({ id: entityId, area, lat: place.lat, lng: place.lng });
      }
    }
    if (rows.length < PAGE) break;
  }
  return entries;
}

async function searchArea(area: SearchArea, locale: string, signal: AbortSignal): Promise<HomeMapCandidate[]> {
  if (area === "crew" || area === "companies") return peopleAndCompanies(area, locale, signal);
  const plan: SearchPlan = { version: 1, searches: [{ area, query: "", department: "", places: [] }] };
  const entries: HomeMapCandidate[] = [];
  let offset = 0;
  for (;;) {
    const { groups } = await executeUnifiedSearch(plan, locale, null, signal, { area, wishIndex: 0, offset }, "map");
    const group = groups[0];
    for (const result of group.results) {
      if (!result.mapPoint) continue;
      // The overview never exposes a location's published 500 m area: use its town.
      const point = publicMapPoint({ location: result.subtitle });
      if (point.lat === null || point.lng === null) continue;
      entries.push({ id: String(result.sourceId ?? result.id), area, lat: point.lat, lng: point.lng });
    }
    if (group.nextOffset === null) break;
    if (group.nextOffset <= offset) throw new Error("home_map_pagination");
    offset = group.nextOffset;
  }
  return entries;
}

/** Public-only data, freshly checked per request. No AI, geolocation or shared permission cache. */
export async function getHomeMapEntries(locale: string, signal: AbortSignal): Promise<HomeMapPoint[]> {
  const batches: HomeMapCandidate[][] = new Array(HOME_MAP_AREAS.length);
  let next = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < HOME_MAP_AREAS.length) {
      const index = next++;
      batches[index] = await searchArea(HOME_MAP_AREAS[index], locale, signal);
    }
  }));
  return aggregateHomeMapPoints(batches.flat());
}

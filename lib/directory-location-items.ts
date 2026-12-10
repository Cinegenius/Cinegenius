import type { DirectoryMapItem } from "../components/DirectoryMap";
import { discoveryLocations } from "./profile-locations";
import { placeDisplay } from "./places/core";
import { hasCoordinates, inMapBounds, type MapBounds } from "./location-map";

export function directoryLocationItems(item: DirectoryMapItem, row: object, locale: string, acceptsPlace?: (place: object) => boolean): DirectoryMapItem[] {
  const record = row as Record<string, unknown>;
  const first = { ...item, entityId: item.id };
  const items = [(!acceptsPlace || acceptsPlace(row)) ? first : {...first, lat: null, lng: null}, ...discoveryLocations(record).slice(1).filter(place => place.map_visible === true && place.kind !== "work_area" && (!acceptsPlace || acceptsPlace(place))).map(place => ({
    ...item, entityId: item.id, id: `${item.id}:place:${String(place.id)}`,
    title: place.label ? `${item.title} · ${String(place.label)}` : item.title,
    city: placeDisplay(place, String(place.location ?? place.city ?? ""), locale),
    lat: typeof place.lat === "number" ? place.lat : null, lng: typeof place.lng === "number" ? place.lng : null,
  }))];
  // Public locations use city centres. A headquarters and a branch in the same
  // city must not inflate the cluster. Deduplicate only within this entity and
  // only after visibility/filtering; other companies and other cities remain.
  const seen = new Set<string>();
  return items.filter(candidate => {
    const point = { lat: candidate.lat ?? null, lng: candidate.lng ?? null };
    if (!hasCoordinates(point)) return true;
    const key = `${point.lat}:${point.lng}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
/** Count profiles/companies once, even when several branches are inside the map. */
export function directoryEntityCounts(items: readonly DirectoryMapItem[], bounds: MapBounds | null) {
  const total = new Set<string>(), mapped = new Set<string>(), visible = new Set<string>();
  for (const item of items) {
    const id = item.entityId ?? item.id; total.add(id);
    const point = { lat: item.lat ?? null, lng: item.lng ?? null };
    if (!hasCoordinates(point)) continue;
    mapped.add(id); if (!bounds || inMapBounds(point, bounds)) visible.add(id);
  }
  return { total: total.size, mapped: mapped.size, visible: visible.size, outside: mapped.size - visible.size, unmapped: total.size - mapped.size };
}

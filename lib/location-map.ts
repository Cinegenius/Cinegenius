export type MapBounds = { south: number; north: number; west: number; east: number };
export function hasCoordinates<T extends { lat: number | null; lng: number | null }>(row: T): row is T & { lat: number; lng: number } {
  return typeof row.lat === "number" && Number.isFinite(row.lat) && Math.abs(row.lat) <= 90
    && typeof row.lng === "number" && Number.isFinite(row.lng) && Math.abs(row.lng) <= 180;
}
export function inMapBounds(row: { lat: number | null; lng: number | null }, bounds: MapBounds) {
  if (!hasCoordinates(row) || row.lat < bounds.south || row.lat > bounds.north) return false;
  if (bounds.east - bounds.west >= 360) return true;
  // Keep the two edges of the single world distinct, including exactly +180°.
  if (bounds.west >= -180 && bounds.east <= 180 && bounds.west <= bounds.east) {
    return row.lng >= bounds.west && row.lng <= bounds.east;
  }
  const west = ((bounds.west + 180) % 360 + 360) % 360 - 180;
  const east = ((bounds.east + 180) % 360 + 360) % 360 - 180;
  return west <= east ? row.lng >= west && row.lng <= east : row.lng >= west || row.lng <= east;
}

/** Distance is calculated locally; a visitor's coordinates are never put in the URL. */
export function locationDistanceKm(a: [number, number], b: [number, number]): number {
  const radians = Math.PI / 180;
  const dLat = (b[0] - a[0]) * radians, dLng = (b[1] - a[1]) * radians;
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * radians) * Math.cos(b[0] * radians) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, value))));
}

/** Counts only the permission-filtered results supplied by the caller.
 * A missing/invalid coordinate is never a point outside the viewport. */
export function mapResultCounts(items: readonly { lat?: number | null; lng?: number | null }[], bounds: MapBounds | null) {
  let mapped = 0, visible = 0;
  for (const item of items) {
    const point = { lat: item.lat ?? null, lng: item.lng ?? null };
    if (!hasCoordinates(point)) continue;
    mapped++;
    if (!bounds || inMapBounds(point, bounds)) visible++;
  }
  return { total: items.length, mapped, visible, outside: mapped - visible, unmapped: items.length - mapped };
}

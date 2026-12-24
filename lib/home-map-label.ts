import { locationDistanceKm } from "./location-map";
import type { Map as VectorMap } from "maplibre-gl";

/**
 * Only use names of public towns from already loaded basemap tiles.
 * A coarse tile or ambiguous result is not evidence of a particular city.
 */
export function homeMapLabel(map: Pick<VectorMap, "querySourceFeatures"> | null, lat: number, lng: number, locale: string) {
  if (!map?.querySourceFeatures) return "";
  const names = new Set<string>();
  const features = map.querySourceFeatures("openmaptiles", {
    sourceLayer: "place", filter: ["in", "class", "city", "town", "village"],
  });
  for (const { geometry, properties } of features) {
    if (geometry.type !== "Point") continue;
    const [x, y] = geometry.coordinates;
    if (locationDistanceKm([lat, lng], [y, x]) > 1) continue;
    const name = properties[`name:${locale.split("-")[0]}`] ?? properties["name:latin"] ?? properties.name;
    if (typeof name === "string" && name.trim()) names.add(name.trim());
  }
  return names.size === 1 ? [...names][0] : "";
}

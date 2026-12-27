import "server-only";
import { placeCatalog } from "@/lib/places/catalog";
import { publicMapPoint } from "@/lib/places/public-map-point";
import type { CrewNear } from "@/lib/genie-search";

export function resolveCrewNear(id: string, radius: string, locale: string): CrewNear | null {
  if (!/^[1-9]\d{0,2}$/.test(radius) || Number(radius) > 200) return null;
  const city = placeCatalog.cities.find(entry => entry.id === id);
  if (!city) return null;
  const point = publicMapPoint({ place_city_id: city.id, place_country_code: city.country, place_status: "verified" });
  return point.lat !== null && point.lng !== null ? { id, name: city.names[locale] ?? city.name, lat: point.lat, lng: point.lng, radius: Number(radius) } : null;
}

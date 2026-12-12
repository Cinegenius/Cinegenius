import { countryCode, hasPlaceCity, placeCitySearchAliases, placeDisplay, placeFromRecord, placeKey } from "./places/core";
import { discoveryLocations } from "./profile-locations";

type PublicLocation = Record<string, unknown>;
export type ProfileLocationRow = { place: PublicLocation; primary: boolean; display: string };

function cityIdentity(row: PublicLocation, display: string) {
  const place = placeFromRecord(row);
  const parts = display.split(",").map(part => part.trim()).filter(Boolean);
  const country = countryCode(place.countryCode) || (parts.length > 1 ? countryCode(parts.at(-1)!) : "");
  const name = place.city.trim() || parts[0] || "";
  return { id: place.cityId, country, name, regionId: place.regionId, region: place.region, display: placeKey(display) };
}

/** Presentation only: never merge stored branches, map choices or permissions. */
function sameCity(left: ProfileLocationRow, right: ProfileLocationRow) {
  const a = cityIdentity(left.place, left.display), b = cityIdentity(right.place, right.display);
  if (a.country && b.country && a.country !== b.country) return false;
  if (a.id && b.id) return a.id === b.id;
  if (a.regionId && b.regionId && a.regionId !== b.regionId) return false;
  if (a.region && b.region && !(a.regionId && b.regionId) && placeKey(a.region) !== placeKey(b.region)) return false;
  if (!a.country || !b.country) return a.display === b.display;
  const names = new Set([a.name, ...placeCitySearchAliases(a.name)].map(placeKey));
  return names.has(placeKey(b.name));
}

/** Only use the permission-checked public projection, never nested saved settings. */
export function profileLocationRows(row: object, locale: string): ProfileLocationRow[] {
  const result: ProfileLocationRow[] = [];
  discoveryLocations(row).forEach((place, index) => {
    const display = placeDisplay(place, String(place.location ?? place.city ?? ""), locale).trim();
    if (!display || !hasPlaceCity(display) || place.place_status === "empty") return;
    const item = { place, primary: index === 0, display };
    if (!result.some(existing => sameCity(existing, item))) result.push(item);
  });
  return result;
}

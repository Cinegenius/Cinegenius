import { countryCode, countryName, placeKey } from './core';

/** Editor value is "city, optional region, country". Never guess a country
 * from a name or require a catalogue ID for a small town. */
export function hasMarketplacePlace(raw: string): boolean {
  const parts = raw.split(',');
  return parts.length >= 2 && !!placeKey(parts[0]) && !!countryCode(parts.at(-1) ?? '');
}

/** Use normalized fields at the write boundary. An empty municipality can
 * otherwise be mistaken for a city after removing empty comma-separated parts. */
export function hasStoredMarketplacePlace(place: { city?: unknown; place_country_code?: unknown }): boolean {
  return typeof place.city === 'string' && !!placeKey(place.city)
    && typeof place.place_country_code === 'string' && /^[A-Z]{2}$/.test(place.place_country_code)
    && countryCode(place.place_country_code) === place.place_country_code;
}

/** A mismatched catalogue selection must never silently become a manual place. */
export function validMarketplaceLocation(
  raw: string,
  place: { city: string; place_country_code: string | null; place_city_id: string | null },
  selectedCityId?: unknown,
): boolean {
  return hasMarketplacePlace(raw) && hasStoredMarketplacePlace(place)
    && (!selectedCityId || selectedCityId === place.place_city_id);
}

/** Keep the canonical editor path out of the public-facing preview. */
export function marketplacePlaceLabel(raw: string, locale: string): string {
  const parts = raw.split(',').map(part => part.trim());
  const country = parts.length > 1 && countryCode(parts.at(-1) ?? '');
  if (country) parts[parts.length - 1] = countryName(country, locale);
  return parts.filter((part, i) => part && (i !== 1 || parts.length < 3 || placeKey(part) !== placeKey(parts[0]))).join(', ');
}

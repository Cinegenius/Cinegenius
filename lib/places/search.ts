import { aliases, placeCatalog, cityDistrictName, regionDisplayName, regionAliases } from "./catalog";
import { cityName, placeKey } from "./core";

type City = typeof placeCatalog.cities[number];
type SearchRow = { city: City; terms: string[] };
type Region = { id: string; name: string; aliases: string[] };
type Result = { regions: Region[]; cities: { id: string; name: string; canonicalName: string; regionId: string; district: string; region: string }[] };
const countries = new Map<string, City[]>();
for (const city of placeCatalog.cities) {
  const rows = countries.get(city.country) ?? [];
  rows.push(city); countries.set(city.country, rows);
}
const indices = new Map<string, SearchRow[]>();
const localizedRegions = new Map<string, Region[]>();
const responses = new Map<string, string>();
let responseCharacters = 0;
function remember<T>(cache: Map<string, T>, key: string, value: T, limit: number) {
  cache.delete(key); cache.set(key, value);
  while (cache.size > limit) cache.delete(cache.keys().next().value!);
  return value;
}
function index(country: string) {
  const cached = indices.get(country);
  if (cached) return remember(indices, country, cached, 8);
  return remember(indices, country, (countries.get(country) ?? []).map(city => ({ city, terms: [...new Set(aliases(city).map(placeKey))] })), 8);
}
/** Public catalogue only; no member-derived facets, permissions or free-form resolve results. */
export function searchPlaces(country: string, region: string, query: string, locale: string): Result {
  const q = placeKey(query.slice(0, 120)), key = JSON.stringify([country, region, q, locale]);
  const cached = responses.get(key);
  if (cached !== undefined) {
    remember(responses, key, cached, 128);
    return JSON.parse(cached) as Result;
  }
  const regionKey = JSON.stringify([country, locale]);
  const regions = localizedRegions.get(regionKey) ?? remember(localizedRegions, regionKey, placeCatalog.regions.filter(r => r.country === country).map(r => ({ id: r.id, name: regionDisplayName(r.id, locale), aliases: regionAliases(r) })).sort((a, b) => a.name.localeCompare(b.name, locale)), 64);
  const names = new Map(regions.map(r => [r.id, r.name]));
  const cities = q.length < 2 ? [] : index(country).filter(({ city, terms }) => (!region || city.region === region) && terms.some(term => term.includes(q)))
    .map(({ city }) => ({ id: city.id, name: city.names[locale] ?? cityName(city.id, city.name, locale), canonicalName: city.name, regionId: city.region, district: cityDistrictName(city, locale), region: names.get(city.region) ?? "" }))
    .sort((a, b) => a.name.localeCompare(b.name, locale) || a.district.localeCompare(b.district, locale) || a.id.localeCompare(b.id)).slice(0, 30);
  const serialized = JSON.stringify({ regions, cities });
  // Bound count and payload size, including callers varying arbitrary query keys.
  if (serialized.length <= 200_000) {
    responses.set(key, serialized); responseCharacters += serialized.length;
    while (responses.size > 128 || responseCharacters > 2_000_000) {
      const oldest = responses.keys().next().value!;
      responseCharacters -= responses.get(oldest)!.length; responses.delete(oldest);
    }
  }
  // Callers never receive references into the shared catalogue or cached result.
  return JSON.parse(serialized) as Result;
}

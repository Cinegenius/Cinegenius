import { locationSectionKey } from "./location-directory-sections";
import { locationCategoryMatches } from "./medical-offer-catalog";
import { LOCATION_CATEGORIES } from "./location-categories";
import { isCurrencyCode, listingCurrency } from "./currency";
import { placeKey, placeSearchMatches } from "./places/core";
import { LOCATION_DETAIL_PARAMS, matchesLocationDetails, readLocationDetailFilters, type LocationDetailFilters } from "./location-browse-details";
import { matchesBrowsePlace, type BrowseRadius } from "./browse-radius";

export type LocationLandingFilters = LocationDetailFilters & {
  q: string; cityText: string; country: string; region: string; city: string;
  type: string; moreTypes?: string[]; section?: string; currency?: string; min: string; max: string; sort: string;
  lage: string; power: string; instant: string; verified: string;
};

export const DEFAULT_LOCATION_LANDING_FILTERS: LocationLandingFilters = Object.freeze({
  q: "", cityText: "", country: "", region: "", city: "", type: "", min: "", max: "", sort: "featured", lage: "", power: "", instant: "", verified: "",
});

const PARAMS = ["q", "cityText", "country", "region", "city", "type", "section", "currency", "min", "max", "sort", "lage", "power", "instant", "verified", ...LOCATION_DETAIL_PARAMS] as const;
const SORTS = new Set(["featured", "price-asc", "price-desc", "rating"]);
const KNOWN_TYPES = LOCATION_CATEGORIES.map(category => category.value);
const textKey = (value: string) => value.normalize("NFKC").toLowerCase();

function first(value: string | string[] | undefined): string {
  const item = Array.isArray(value) ? value[0] : value;
  return typeof item === "string" ? item.trim() : "";
}

function text(value: string | string[] | undefined, limit: number): string {
  return first(value).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, limit).trim();
}

/** IDs remain IDs: never infer them from a label or a truncated prefix. */
function identifier(value: string | string[] | undefined): string {
  const id = first(value);
  return id.length <= 100 && !/[\u0000-\u001f\u007f]/.test(id) ? id : "";
}

function category(value: string | string[] | undefined): string {
  const original = identifier(value), key = textKey(original);
  if (key === "all types") return "";
  if (key === "filmstudio") return "Studio";
  return KNOWN_TYPES.find(type => textKey(type) === key) ?? original;
}

// Keep the existing type parameter intact. Custom location names may contain commas.
function moreLocationTypes(value: string | string[] | undefined, primary: string): string[] {
  if (!primary || !value) return [];
  let items: unknown = value;
  if (typeof value === "string") {
    try { items = JSON.parse(value); } catch { return []; }
  }
  if (!Array.isArray(items)) return [];
  const seen = new Set([textKey(primary)]);
  const result: string[] = [];
  for (const item of items) {
    if (typeof item !== "string") continue;
    const name = category(item), key = textKey(name);
    if (!name || seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}

export function selectedLocationTypes(filters: LocationLandingFilters): string[] {
  return filters.type ? [filters.type, ...(filters.moreTypes ?? [])] : [];
}

function price(value: string | string[] | undefined): string {
  const raw = first(value);
  if (raw.length > 20 || !/^\d+(?:[.,]\d{1,6})?$/.test(raw)) return "";
  const amount = Number(raw.replace(",", "."));
  return Number.isFinite(amount) && amount <= 1_000_000 ? String(amount) : "";
}

export function readLocationLandingFilters(params: Record<string, string | string[] | undefined>): LocationLandingFilters {
  const sort = first(params.sort);
  const type = category(params.type), moreTypes = moreLocationTypes(params.moreTypes, type);
  return {
    ...readLocationDetailFilters(params),
    q: text(params.q, 200), cityText: text(params.cityText, 120),
    country: identifier(params.country), region: identifier(params.region), city: identifier(params.city),
    ...(isCurrencyCode(first(params.currency)) ? {currency:first(params.currency)} : {}),
    type, ...(moreTypes.length ? { moreTypes } : {}), ...(identifier(params.section) ? {section: locationSectionKey(identifier(params.section))} : {}), min: price(params.min), max: price(params.max),
    sort: SORTS.has(sort) ? sort : "featured",
    lage: ["Innen", "Außen", "Innen & Außen"].includes(first(params.lage)) ? first(params.lage) : "",
    power: first(params.power) === "1" ? "1" : "",
    instant: first(params.instant) === "1" ? "1" : "",
    verified: first(params.verified) === "1" ? "1" : "",
  };
}

export function locationLandingParams(filters: LocationLandingFilters): URLSearchParams {
  const normalized = readLocationLandingFilters(filters), params = new URLSearchParams();
  for (const key of PARAMS) if (normalized[key] && !(key === "sort" && normalized.sort === "featured")) params.set(key, normalized[key]);
  if (normalized.moreTypes) params.set("moreTypes", JSON.stringify(normalized.moreTypes));
  return params;
}

type FilterableLocation = { title: string; city: string; type: string; price: number; priceOnRequest: boolean; rating: number; metadata?: Record<string, unknown>; instantBook?: boolean; verified?: boolean };
function hasKnownPrice(row: FilterableLocation): boolean {
  return !row.priceOnRequest && Number.isFinite(row.price) && row.price > 0;
}

function locationMatches(row: FilterableLocation, query: string): boolean {
  return textKey(row.city).includes(textKey(query)) || Boolean(placeKey(query) && placeSearchMatches(row, query));
}

export function filterLandingLocations<T extends FilterableLocation>(rows: T[], filters: LocationLandingFilters, categoryLabel: (value: string) => string, radius: BrowseRadius | null = null, options: { requireFacts?: boolean; ignoreCurrency?: boolean } = {}): T[] {
  const f = readLocationLandingFilters(filters), query = textKey(f.q);
  const selected = selectedLocationTypes(f);
  const categoryKeys = new Set(selected.map(textKey));
  const currency = f.currency || (f.min || f.max || f.sort.startsWith("price-") ? "EUR" : "");
  const result = rows.filter(row => {
    if (f.section && locationSectionKey(row.type) !== f.section) return false;
    if (!matchesLocationDetails(row.metadata, f)) return false;
    if (!options.ignoreCurrency && currency && listingCurrency(row.metadata) !== currency) return false;
    if (!matchesBrowsePlace(row, f, radius)) return false;
    const indoorOutdoor = row.metadata?.indoor_outdoor;
    if (options.requireFacts && f.lage && !["innen","außen","beides"].includes(String(indoorOutdoor))) return false;
    if (f.lage && indoorOutdoor && !(indoorOutdoor === "beides" || (f.lage === "Innen" && indoorOutdoor === "innen") || (f.lage === "Außen" && indoorOutdoor === "außen"))) return false;
    if (f.lage === "Innen & Außen" && indoorOutdoor && indoorOutdoor !== "beides") return false;
    if (f.power && row.metadata?.power_available !== true) return false;
    if (f.instant && !row.instantBook) return false;
    if (f.verified && !row.verified) return false;
    if (f.cityText && !radius && !locationMatches(row, f.cityText)) return false;
    if (selected.length) {
      const type = category(row.type);
      if (!categoryKeys.has(textKey(type)) && !selected.some(value => locationCategoryMatches(type, value))) return false;
    }
    if (f.min || f.max) {
      if (!hasKnownPrice(row)) return false;
      if (f.min && row.price < Number(f.min)) return false;
      if (f.max && row.price > Number(f.max)) return false;
    }
    if (query) {
      const rowCategory = category(row.type);
      const terms = [row.title, row.city, row.type, rowCategory, categoryLabel(rowCategory), ...(rowCategory === "Studio" ? ["Filmstudio"] : [])].map(textKey);
      const matches = (value: string) => terms.some(term => term.includes(value)) || Boolean(placeKey(value) && placeSearchMatches(row, value));
      if (!matches(query) && !query.split(/\s+/).every(matches)) return false;
    }
    return true;
  });
  if (f.sort === "featured") return result;
  return result.map((row, index) => ({ row, index })).sort((a, b) => {
    let compared = 0;
    if (f.sort === "rating") {
      const aRating = Number.isFinite(a.row.rating) ? a.row.rating : 0;
      const bRating = Number.isFinite(b.row.rating) ? b.row.rating : 0;
      compared = bRating - aRating;
    } else {
      const aKnown = hasKnownPrice(a.row), bKnown = hasKnownPrice(b.row);
      compared = aKnown !== bKnown ? aKnown ? -1 : 1 : aKnown ? (a.row.price - b.row.price) * (f.sort === "price-desc" ? -1 : 1) : 0;
    }
    return compared || a.index - b.index;
  }).map(({ row }) => row);
}

export function locationLandingCategoryOptions(rows: { type: string }[], labelFn: (value: string) => string, locale: string, selectedType?: string | string[]): { value: string; label: string }[] {
  const values = new Map<string, { value: string; label: string }>();
  for (const row of rows) {
    const value = category(row.type), key = textKey(value);
    if (value && !values.has(key)) values.set(key, { value, label: labelFn(value) });
  }
  for (const choice of Array.isArray(selectedType) ? selectedType : [selectedType]) {
    const selected = category(choice), selectedKey = textKey(selected);
    if (selected) values.set(selectedKey, { value: selected, label: values.get(selectedKey)?.label ?? labelFn(selected) });
  }
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  return [...values.values()].sort((a, b) => collator.compare(a.label, b.label) || a.value.localeCompare(b.value, locale));
}

/** Use the entire directory before pagination or map clipping. Changing a place
 * resets the selected origin, and changing the type resets its parent section. */
export function locationLandingFacets<T extends FilterableLocation>(
  rows: T[], filters: LocationLandingFilters, label: (value: string) => string,
  radius: BrowseRadius | null = null, requireFacts = false, nearbyRows = rows,
) {
  // Avoid repeated sorting. Price sorting implicitly limits the currency.
  const currency = filters.currency || (filters.min || filters.max || filters.sort.startsWith("price-") ? "EUR" : "");
  const base = { ...filters, currency, sort: "featured" };
  const matching = filterLandingLocations(nearbyRows, base, label, radius, { requireFacts });
  const types = filters.type || filters.section
    ? filterLandingLocations(nearbyRows, { ...base, type: "", section: "", moreTypes: undefined }, label, radius, { requireFacts })
    : matching;
  const places = radius || filters.country || filters.region || filters.city || filters.cityText || nearbyRows !== rows
    ? filterLandingLocations(rows, { ...base, country: "", region: "", city: "", cityText: "" }, label, null, { requireFacts })
    : matching;
  const priced = currency
    ? filterLandingLocations(nearbyRows, base, label, radius, { requireFacts, ignoreCurrency: true })
    : matching;
  const currencies = new Set(priced.map(row => listingCurrency(row.metadata)));
  if (currency) currencies.add(currency);
  const settings = filters.lage
    ? filterLandingLocations(nearbyRows, { ...base, lage: "" }, label, radius, { requireFacts })
    : matching;
  const indoor = new Set(settings.map(row => row.metadata?.indoor_outdoor));
  const environments = new Set<string>();
  if (indoor.has("innen") || indoor.has("beides")) environments.add("Innen");
  if (indoor.has("außen") || indoor.has("beides")) environments.add("Außen");
  if (indoor.has("beides")) environments.add("Innen & Außen");
  if (filters.lage) environments.add(filters.lage);
  const flags = {
    power: !!filters.power || matching.some(row => row.metadata?.power_available === true),
    instant: !!filters.instant || matching.some(row => row.instantBook),
    verified: !!filters.verified || matching.some(row => row.verified),
  };
  return { types, places, currencies, environments, flags };
}

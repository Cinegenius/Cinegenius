import "server-only";
import { db } from "@/lib/db";
import { browseCountryChoice } from "@/lib/browse-country";
import { publicMapPoint } from "@/lib/places/public-map-point";
import { UNASSIGNED_COUNTRY, cityName, countryName } from "@/lib/places/core";
import { organizationCityFilter, organizationTopics, type OrganizationDirectoryFilters } from "./organization-directory-filters";
import { isOrganizationTopic, type OrganizationTopic } from "./organization-taxonomy";
import { geographicPage, type BrowsePlace } from "./browse-geography";

export type OrganizationDirectoryEntry = { id: string; slug: string; name: string; logo_url: string | null; city: string; country: string; lat: number | null; lng: number | null; topics: OrganizationTopic[] };
export type OrganizationDirectoryData = { organizations: OrganizationDirectoryEntry[]; cities: { value: string; label: string }[]; countries: { value: string; count: number }[]; topics: { value: OrganizationTopic; count: number }[]; count: number; hasMore: boolean; filters: OrganizationDirectoryFilters };
type Row = { topics?: unknown; id: string; slug: string; name: string; logo_url: string | null; city: string | null; place_city_id: string | null; place_city_name: string | null; place_country_code: string | null; place_status: string | null };
const fields = "id,slug,name,logo_url,topics,city,place_city_id,place_city_name,place_country_code,place_status";
const PAGE_SIZE = 24;

/** Only public seat information. Never treat an organization's service region as its city. */
export async function organizationDirectory(filters: OrganizationDirectoryFilters, locale: string, signal: AbortSignal, preferred: BrowsePlace | null = null): Promise<OrganizationDirectoryData> {
  const country = browseCountryChoice(filters.country);
  if (country === undefined || !Number.isInteger(filters.page) || filters.page < 1 || filters.page > 10000
    || filters.q.length > 120 || filters.city.length > 220 || /[\u0000-\u001f]/.test(filters.q + filters.city)
    || (filters.topic && !isOrganizationTopic(filters.topic))
    || (filters.topics !== undefined && (!Array.isArray(filters.topics) || !filters.topics.every(isOrganizationTopic)))
    || (filters.sort !== undefined && !["name", "newest"].includes(filters.sort))
    || (filters.automatic !== undefined && typeof filters.automatic !== "boolean")) throw new Error("organization_filters_invalid");
  signal.throwIfAborted();
  const base = (projection: string, count = false, head = false, global = false) => {
    let query = db.from("organizations").select(projection, count ? { count: "exact", head } : undefined).eq("moderation_status", "approved");
    if (!global && country === UNASSIGNED_COUNTRY) query = query.or('place_country_code.is.null,place_country_code.eq.""');
    else if (!global && country) query = query.eq("place_country_code", country);
    if (filters.q.trim()) query = query.ilike("name", `%${filters.q.trim().replace(/[\\%_]/g, " ")}%`);
    return query;
  };
  const city = organizationCityFilter(filters.city);
  const selected = organizationTopics(filters);
  const readFacets = async () => {
    const cities = new Map<string, string>(), countries = new Map<string, number>(), topics = new Map<OrganizationTopic, number>();
    // Inspect every approved organization for facets, never just the visible page.
    // Page the narrow projection and retain unique city labels only; no cross-request cache.
    for (let offset = 0; ; offset += 250) {
      signal.throwIfAborted();
      const { data, error } = await base("id,topics,city,place_city_id,place_city_name,place_country_code,place_status", false, false, true).order("id").range(offset, offset + 249).abortSignal(signal);
      if (error) throw new Error("organization_cities_unavailable");
      const rows = (data ?? []) as unknown as Row[];
      for (const row of rows) {
        const rowCountry = browseCountryChoice(row.place_country_code) || UNASSIGNED_COUNTRY;
        const rowTopics = Array.isArray(row.topics) ? [...new Set(row.topics.filter(isOrganizationTopic))] : [];
        const matches = !selected.length || selected.some(topic => rowTopics.includes(topic));
        if (matches) countries.set(rowCountry, (countries.get(rowCountry) ?? 0) + 1);
        if (country && country !== rowCountry) continue;
        // Changing country clears the city, changing a topic keeps it.
        const inCity = !city || ("id" in city
          ? row.place_status === "verified" && row.place_city_id === city.id
          : row.city === city.text && rowCountry === city.country);
        if (inCity) for (const topic of rowTopics) topics.set(topic, (topics.get(topic) ?? 0) + 1);
        if (!matches) continue;
        const verified = row.place_status === "verified" && row.place_city_id && row.place_city_name;
        const name = verified ? cityName(row.place_city_id!, row.place_city_name!, locale) : row.city?.trim();
        const value = verified ? `id:${row.place_city_id}` : row.city && rowCountry !== undefined ? `text:${rowCountry || UNASSIGNED_COUNTRY}:${row.city}` : "";
        const label = [name, !country && rowCountry !== UNASSIGNED_COUNTRY ? countryName(rowCountry, locale) : ""].filter(Boolean).join(" · ");
        if (name && value && value.length <= 220) cities.set(value, label);
      }
      if (rows.length < 250) break;
    }
    return { cities: [...cities].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, locale)), countries: [...countries].map(([value, count]) => ({ value, count })), topics: [...topics].map(([value, count]) => ({ value, count })) };
  };
  const readPage = () => geographicPage(async (clause, range) => {
    signal.throwIfAborted();
    let query = base(fields, true, range === null);
    if (selected.length) query = query.overlaps("topics", selected);
    if (city && "id" in city) query = query.eq("place_city_id", city.id).eq("place_status", "verified");
    else if (city) {
      query = query.eq("city", city.text);
      query = city.country === UNASSIGNED_COUNTRY ? query.or('place_country_code.is.null,place_country_code.eq.""') : query.eq("place_country_code", city.country);
    }
    if (clause) query = query.or(clause);
    query = filters.sort === "name" ? query.order("name", { ascending: true }).order("id") : query.order("created_at", { ascending: false }).order("id");
    if (range) query = query.range(range.from, range.to);
    const result = await query.abortSignal(signal);
    signal.throwIfAborted();
    // A missing exact count is not an empty geographic bucket.
    return result.count === null && !result.error ? { ...result, error: { message: "organization_count_unavailable" } } : result;
  }, (filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1, !country && filters.automatic && !filters.sort ? preferred : null);
  const [{ cities, countries, topics }, { data, error, count }] = await Promise.all([readFacets(), readPage()]);
  if (error || count === null) throw new Error("organization_directory_unavailable");
  const organizations = ((data ?? []) as unknown as Row[]).map(row => ({ id: row.id, slug: row.slug, name: row.name, logo_url: row.logo_url, topics: Array.isArray(row.topics) ? [...new Set(row.topics.filter(isOrganizationTopic))] : [],
    city: row.place_city_name ? cityName(row.place_city_id ?? "", row.place_city_name, locale) : row.city ?? "", country: row.place_country_code ?? "", ...publicMapPoint(row) }));
  if (city && !cities.some(item => item.value === filters.city)) cities.push({ value: filters.city, label: "id" in city ? cityName(city.id, "", locale) : city.text });
  return { organizations, count, hasMore: count > filters.page * PAGE_SIZE, filters, cities, countries, topics };
}

import { publicMapPoint } from "@/lib/places/public-map-point";
import "server-only";
import { db } from "@/lib/db";
import { collectFacetRows } from "@/lib/browse-facets";
import { placeReadFields } from "@/lib/places/catalog";

const listingColumns = "type,category,city,place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,rental_type:metadata->>rental_type";
export const marketplaceFacetColumns = listingColumns + ",catalog_source,catalog_map_visible,provider_kind,price_currency:metadata->>price_currency";

/** Allowlist the output independently of the query. No owners, IDs, descriptions or images. */
export function publicListingFacet(row: Record<string, unknown>, locale: string) {
  return {
    ...publicMapPoint(row), ...placeReadFields(String(row.city ?? ""), row, locale),
    category: String(row.category ?? ""), type: String(row.type), rentalType: String(row.rental_type ?? "miete"),
    provider_kind: row.provider_kind === "company" ? "company" : "private", price_currency: String(row.price_currency ?? "EUR"),
  };
}

export async function listingFacetRows(locale: string, types: readonly string[], marketplace = false) {
  const rows = await collectFacetRows<Record<string, unknown>>((from, to) => db.from(marketplace ? "marketplace_catalog_offers" : "privacy_visible_listings")
    .select(marketplace ? marketplaceFacetColumns : listingColumns)
    .eq("published", true).in("type", [...types]).order("id").range(from, to).returns<Record<string, unknown>[]>());
  const unique = new Map<string, ReturnType<typeof publicListingFacet>>();
  for (const row of rows) {
    const facet = publicListingFacet(row, locale);
    unique.set(JSON.stringify(facet), facet);
  }
  return [...unique.values()];
}

export function marketplaceFacetRows(locale: string) { return listingFacetRows(locale, ["prop", "vehicle"], true); }

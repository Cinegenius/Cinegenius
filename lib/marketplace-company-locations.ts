import { publicLocationFields } from "./profile-locations-server";
import { mappedLocations } from "./profile-locations";
import { hasCoordinates } from "./location-map";

type Row = Record<string, unknown>;
type Offer = Row & { lat: number | null; lng: number | null };

/** Regular advertisements carry a city of their own. Only identify them as a
 * company point at an exact match with its public head office or branch.
 * The catalog projection already checks the head office in its public view. */
export async function publicCompanyOfferPoints(
  offers: Offer[],
  loadPublished: (slugs: string[]) => Promise<Row[]>,
) {
  const regular = (row: Row) => row.catalog_source === "listing" && row.provider_kind === "company";
  const slugs = [...new Set(offers.filter(regular).map(row => row.company_slug)
    .filter((slug): slug is string => typeof slug === "string" && !!slug && slug.length <= 200))];
  const approved = new Set<string>();
  if (slugs.length) {
    for (const company of await loadPublished(slugs)) {
      const fields = publicLocationFields(company, "en", true);
      for (const place of mappedLocations(fields)) {
        if (typeof place.lat === "number" && typeof place.lng === "number") {
          approved.add(JSON.stringify([company.slug, place.lat, place.lng]));
        }
      }
    }
  }
  return offers.map(row => {
    if (!regular(row)) return row;
    const visible = hasCoordinates(row) && approved.has(JSON.stringify([row.company_slug, row.lat, row.lng]));
    return { ...row, company_map_visible: visible, ...(!visible && { lat: null, lng: null }) };
  });
}

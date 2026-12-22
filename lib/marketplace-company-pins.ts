import type { DirectoryMapItem } from "../components/DirectoryMap";
import { hasCoordinates } from "./location-map";

export type CatalogCompany = { slug: string; name: string; standalone?: boolean };
export type DirectoryPin = DirectoryMapItem & { offers?: DirectoryMapItem[] };

/** Only accept the public city point supplied by the listings endpoint. Never
 * geocode a vendor name, address or city to recover a missing permission. */
export function marketplacePinFields(row: Record<string, unknown>) {
  const point = {
    lat: typeof row.lat === "number" ? row.lat : null,
    lng: typeof row.lng === "number" ? row.lng : null,
  };
  const standalone = row.catalog_source === "listing" && row.provider_kind === "company";
  if (!standalone && row.catalog_source !== "company_catalog") return point;
  const visible = standalone ? row.company_map_visible : row.catalog_map_visible;
  const slug = typeof row.company_slug === "string" ? row.company_slug.trim() : "";
  if (visible !== true || !slug || !hasCoordinates(point)) {
    return { lat: null, lng: null };
  }
  const name = typeof row.vendor_name === "string" ? row.vendor_name.trim() : "";
  return { ...point, catalogCompany: { slug, name: name || slug, standalone } };
}

/** Group the already filtered offers, leaving the result list, map totals and
 * native selection IDs intact. Each pin uses its first offer as representative. */
export function groupMarketplacePins(items: DirectoryMapItem[]): DirectoryPin[] {
  const groups = new Map<string, DirectoryMapItem[]>();
  const pins: DirectoryPin[] = [];
  for (const item of items) {
    const company = item.catalogCompany;
    if (!company || !hasCoordinates({ lat: item.lat ?? null, lng: item.lng ?? null })) {
      pins.push(item);
      continue;
    }
    const key = JSON.stringify([company.slug, item.lat, item.lng]);
    const existing = groups.get(key);
    if (existing) existing.push(item);
    else {
      const offers = [item];
      groups.set(key, offers);
      pins.push({ ...item, title: company.name, offers });
    }
  }
  return pins;
}

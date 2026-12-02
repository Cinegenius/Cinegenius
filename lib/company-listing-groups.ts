export const COMPANY_LISTING_GROUPS = [
  "locations", "marketplace", "vehicles", "services", "animals", "crew", "jobs", "other",
] as const;

export type CompanyListingGroup = (typeof COMPANY_LISTING_GROUPS)[number];

const groupsByType: Readonly<Record<string, CompanyListingGroup>> = {
  location: "locations", prop: "marketplace", vehicle: "vehicles", service: "services",
  animal: "animals", creator: "crew", job: "jobs",
};

/** Presentation only: callers provide the already-authorized company listings. */
export function groupCompanyListings<T extends { type: string }>(listings: readonly T[]) {
  const groups = new Map<CompanyListingGroup, T[]>();
  for (const listing of listings) {
    const key = Object.hasOwn(groupsByType, listing.type) ? groupsByType[listing.type] : "other";
    const items = groups.get(key) ?? [];
    items.push(listing);
    groups.set(key, items);
  }
  return COMPANY_LISTING_GROUPS.flatMap(key => {
    const items = groups.get(key);
    return items?.length ? [{ key, items }] : [];
  });
}

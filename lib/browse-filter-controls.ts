import type { SearchBrowseFilters } from "./browse-filters";

/** Presentation state only. The server's closed reader remains authoritative.
 * Keep catalogue/coordinate databases out of the interactive toolbar bundle. */
export function browseFilterControls(value?: SearchBrowseFilters): SearchBrowseFilters {
  const result: Record<string, unknown> = { version: 1 };
  if (!value) return result as SearchBrowseFilters;
  for (const key of ["country", "region", "city"] as const) if (value[key]) result[key] = value[key];
  if (value.radiusKm) result.radiusKm = value.radiusKm;
  for (const key of ["departments", "marketplace", "locationTypes", "companyCategories", "jobTypes", "projectTypes"] as const) {
    if (value[key]?.length) result[key] = [...new Set(value[key])].sort();
  }
  const location: Record<string, unknown> = {};
  for (const key of ["indoorOutdoor", "currency", "min", "max", "sqm", "ceiling", "parking", "loading", "blackout", "natural", "power"] as const) {
    const entry = value.location?.[key];
    if (entry === undefined || entry === "") continue;
    if (["sqm", "ceiling", "parking", "min", "max"].includes(key) && typeof entry === "string") {
      const amount = Number(entry.replace(",", "."));
      if (amount === 0 && !["min", "max"].includes(key)) continue;
      location[key] = Number.isFinite(amount) && amount >= 0 ? String(amount) : entry;
    } else location[key] = entry;
  }
  if (Object.keys(location).length) result.location = location;
  return result as SearchBrowseFilters;
}
export function hasBrowseFilterControls(value?: SearchBrowseFilters): boolean {
  return Object.keys(browseFilterControls(value)).length > 1;
}

type ActiveFilter = { id: string; label: string; onRemove: () => void };

/** A city lookup can set three dependent facets. Render them as a single
 * selection, cleared through the outermost facet's existing reset handler. */
export function directoryFilterChips(chips: ActiveFilter[]): ActiveFilter[] {
  const byPart = (part: string) => chips.find(chip => chip.id === part || chip.id === "place-" + part);
  const country = byPart("country"), region = byPart("region"), city = byPart("city");
  const radius = byPart("radius"), near = byPart("near");
  const parent = country ?? region ?? city;
  if (!parent || !(region || city || near)) return chips;
  const parts = [city ?? near ?? region, country]
    .flatMap(chip => chip?.label.split(", ") ?? []).filter(Boolean);
  const label = [[...new Set(parts)].join(", "), radius?.label].filter(Boolean).join(" · ");
  const group = [country, region, city, radius, near];
  return chips.flatMap(chip => chip === parent ? [{
    id: "place", label, onRemove: () => { parent.onRemove(); radius?.onRemove(); near?.onRemove(); },
  }] : group.includes(chip) ? [] : [chip]);
}

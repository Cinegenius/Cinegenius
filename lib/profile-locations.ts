/** Versioned profile locations. Public discovery consumes only the server projection. */
export type LocationKind = "base" | "work_area" | "branch";
export type ExtraLocation = {
  id: string; label: string; kind: LocationKind; location: string; selectedCityId: string; mapVisible: boolean;
};
export type LocationSettings = { version: 1; primary: { label: string; mapVisible: boolean }; additional: ExtraLocation[] };
export const MAX_EXTRA_LOCATIONS = 20;
export function emptyLocationSettings(): LocationSettings {
  return { version: 1, primary: { label: "", mapVisible: true }, additional: [] };
}
export function readLocationSettings(value: unknown): LocationSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return emptyLocationSettings();
  const raw = value as Partial<LocationSettings>;
  if (raw.version !== 1) return emptyLocationSettings();
  return {
    version: 1,
    primary: { label: typeof raw.primary?.label === "string" ? raw.primary.label.slice(0, 100) : "", mapVisible: raw.primary?.mapVisible !== false },
    additional: (Array.isArray(raw.additional) ? raw.additional : []).filter((item): item is ExtraLocation => !!item && typeof item === "object"
      && typeof item.id === "string" && typeof item.location === "string" && ["base", "branch", "work_area"].includes(item.kind)).slice(0, MAX_EXTRA_LOCATIONS).map(item => ({
      id: item.id.slice(0, 64), label: typeof item.label === "string" ? item.label.slice(0, 100) : "", kind: item.kind,
      location: item.location.slice(0, 300), selectedCityId: typeof item.selectedCityId === "string" ? item.selectedCityId.slice(0, 100) : "",
      mapVisible: item.kind === "branch" && item.mapVisible === true,
    })),
  };
}
export function storedLocationSettings(row: object): unknown {
  const record = row as Record<string, unknown>;
  const crew = record.crew && typeof record.crew === "object" && !Array.isArray(record.crew) ? record.crew as Record<string, unknown> : null;
  return record.location_settings ?? crew?.location_settings;
}
/** Flatten only already permission-checked places, never nested storage payloads. */
export function discoveryLocations(row: object): Record<string, unknown>[] {
  const record = row as Record<string, unknown>;
  const additional = Array.isArray(record.additional_locations) ? record.additional_locations.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item)) : [];
  return [record, ...additional];
}
export function mappedLocations(row: object) {
  return discoveryLocations(row).filter((place, index) => index === 0
    ? place.map_visible !== false
    : place.kind === "branch" && place.map_visible === true);
}
export function swapPrimaryLocation(settings: LocationSettings, index: number, primary: { location: string; selectedCityId: string }, company: boolean) {
  const selected = settings.additional[index];
  if (!selected || selected.kind === "work_area") return null;
  return { primary: { location: selected.location, selectedCityId: selected.selectedCityId }, settings: {
    ...settings, primary: { label: selected.label, mapVisible: company ? selected.mapVisible : settings.primary.mapVisible }, additional: settings.additional.map((item, i) => i === index ? {
      ...item, label: settings.primary.label, kind: company ? "branch" as const : "base" as const,
      ...primary, mapVisible: company && settings.primary.mapVisible,
    } : item),
  } };
}

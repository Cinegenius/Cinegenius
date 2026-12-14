import { profilePlaceWriteFields, placeReadFields } from "./places/catalog";
import { placeKey } from "./places/core";
import { publicMapPoint } from "./places/public-map-point";
import { MAX_EXTRA_LOCATIONS, emptyLocationSettings, storedLocationSettings, type LocationSettings, type ExtraLocation } from "./profile-locations";

/** Only city-level data is accepted, also for branches. Never accept client coordinates or country paths. */
export function normalizeLocationSettings(value: unknown, company = false): LocationSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>, primary = raw.primary as Record<string, unknown> | null;
  if (raw.version !== 1 || !primary || typeof primary !== "object" || Array.isArray(primary)
    || typeof primary.label !== "string" || primary.label.length > 100 || /[\r\n\t]/.test(primary.label)
    || (!company && primary.label !== "")
    || typeof primary.mapVisible !== "boolean" || !Array.isArray(raw.additional) || raw.additional.length > MAX_EXTRA_LOCATIONS) return null;
  const ids = new Set<string>(), places = new Set<string>(), additional: ExtraLocation[] = [];
  for (const value of raw.additional) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.id) || ids.has(item.id)
      || typeof item.label !== "string" || item.label.length > 100 || /[\r\n\t]/.test(item.label)
      || (!company && item.label !== "")
      || typeof item.location !== "string" || item.location.length > 300 || typeof item.selectedCityId !== "string"
      || typeof item.mapVisible !== "boolean" || !(company ? ["branch", "work_area"] : ["base", "work_area"]).includes(String(item.kind))
      || (item.kind === "work_area" && item.mapVisible)) return null;
    const fields = profilePlaceWriteFields(item.location, item.selectedCityId || undefined);
    if (!fields?.place_city_name || !fields.place_country_code || (item.selectedCityId && fields.place_city_id !== item.selectedCityId)) return null;
    const key = [fields.place_country_code, fields.place_city_id || placeKey(fields.place_city_name), item.kind, company ? placeKey(item.label) : ""].join(":");
    if (places.has(key)) return null;
    ids.add(item.id); places.add(key);
    additional.push({ id: item.id, label: item.label.trim(), kind: item.kind as ExtraLocation["kind"], location: fields.location,
      selectedCityId: fields.place_city_id ?? "", mapVisible: company && item.mapVisible });
  }
  return { version: 1, primary: { label: primary.label.trim(), mapVisible: primary.mapVisible }, additional };
}

export function publicLocationFields(row: object, locale = "de", company = false) {
  const record = row as Record<string, unknown>;
  const raw = storedLocationSettings(row);
  const settings = raw === undefined || raw === null ? emptyLocationSettings() : normalizeLocationSettings(raw, company);
  // A malformed stored setting never grants map visibility.
  const primaryVisible = record.map_visible !== false && !!settings?.primary.mapVisible;
  const additional_locations = (settings?.additional ?? []).map(item => {
    const fields = profilePlaceWriteFields(item.location, item.selectedCityId || undefined)!;
    // Personal secondary towns remain searchable, but never create extra Crew pins.
    const map_visible = company && record.map_visible !== false && item.mapVisible && item.kind === "branch";
    return { id: item.id, label: item.label, kind: item.kind, location: fields.location, city: fields.place_city_name,
      ...placeReadFields(fields.location, fields, locale), map_visible, ...publicMapPoint({ ...fields, map_visible }) };
  });
  return { location_settings: settings, primary_location_label: settings?.primary.label ?? "", additional_locations,
    ...publicMapPoint({ ...record, map_visible: primaryVisible }) };
}

import { placeWriteFields } from "./catalog";
import { countryCode, PLACE_COLUMNS } from "./core";

const placeColumns = [...PLACE_COLUMNS.split(","), "place_original"];
export const PROJECT_REVISION_COLUMNS = `${PLACE_COLUMNS},place_original,metadata` as const;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

/** Source drafts edit the production country, not the separately reviewed map location. */
export function projectRevisionPlace(source: Record<string, unknown>, draft: Record<string, unknown>) {
  if (!Object.hasOwn(source, "metadata") || !placeColumns.every(key => Object.hasOwn(source, key))) return null;
  const metadata = { ...record(source.metadata) };
  const details = record(metadata.project_details);
  const data: Record<string, unknown> = { ...draft, metadata };
  // Copy the live sources verbatim. Even creating a missing nested source from
  // a legacy fallback can invalidate an approved place in journal_place_change.
  delete data.location;
  delete data.selected_place_city_id;
  delete data.shoot_locations;
  delete data.country;

  const fields = Object.fromEntries(placeColumns.map(key => [key, source[key]]));
  const previous = text(details.country ?? metadata.country);
  if (!Object.hasOwn(draft, "country")) return { fields, data };
  if (draft.country !== null && typeof draft.country !== "string") return null;
  const next = text(draft.country);
  if (next === previous) return { fields, data };
  const code = countryCode(next);
  if (code && code === countryCode(previous)) return { fields, data };

  // Changing a source while sending unchanged place fields resets the mapping
  // in the database. Never trade a concrete location for a production country.
  const original = text(source.place_original);
  if ((next && !code) || text(metadata.location) || source.place_city_id || text(source.place_city_name) ||
      source.place_region_id || text(source.place_region_name) || (original && !countryCode(original))) return null;

  const replacement = placeWriteFields(code);
  // A source-only change with identical canonical fields also trips the
  // journal. This can occur on older projects with contradictory countries.
  if (placeColumns.every(key => source[key] === replacement[key as keyof typeof replacement])) return null;
  delete metadata.country;
  data.country = code || null;
  return { fields: replacement, data };
}

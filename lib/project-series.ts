import type { ProjectPhase } from "./project-phase";
/** Explicit, admin-reviewed relationships only. Equal titles are not identities. */
export function isSeriesProject(type: unknown): boolean {
  return typeof type === "string" && ["serie", "tv / serie", "tv / episodic", "serie / tv"].includes(type.trim().toLowerCase());
}

export type SeriesEntry = {
  phase?: ProjectPhase | null;
  id: string; title: string; year: number | null; type: string | null;
  series_parent_id?: string | null; season_number?: number | null; episode_number?: number | null; episode_title?: string | null;
  updated_at?: string | null;
};
export type ProjectSeries = { root: SeriesEntry; entries: SeriesEntry[] };

/** Preserve gaps: 2021, 2023–2024 never implies participation in 2022. */
export function projectYears(years: readonly (number | null | undefined)[]): string {
  const sorted = [...new Set(years.filter((year): year is number => Number.isInteger(year)))].sort((a, b) => a - b);
  const ranges: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i]; let end = start;
    while (sorted[i + 1] === end + 1) end = sorted[++i];
    ranges.push(end === start ? String(start) : `${start}–${end}`);
  }
  return ranges.join(", ");
}

export function seriesFields(input: Record<string, unknown>) {
  const parent = input.series_parent_id == null || input.series_parent_id === "" ? null : input.series_parent_id;
  if (input.season_number != null && typeof input.season_number !== "number" && typeof input.season_number !== "string") return null;
  const season = input.season_number == null || input.season_number === "" ? null : Number(input.season_number);
  const rawNumber = input.episode_number;
  if (rawNumber != null && typeof rawNumber !== "number" && typeof rawNumber !== "string") return null;
  if (typeof rawNumber === "string" && rawNumber !== "" && !/^[0-9]{1,4}$/.test(rawNumber)) return null;
  const number = rawNumber == null || rawNumber === "" ? null : Number(rawNumber);
  if (number !== null && (!Number.isInteger(number) || number < 1 || number > 9999)) return null;
  const episode = input.episode_title == null ? "" : input.episode_title;
  if ((parent !== null && (typeof parent !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(parent)))
    || (season !== null && (!Number.isInteger(season) || season < 1 || season > 9999))
    || typeof episode !== "string" || episode.length > 300) return null;
  if (!isSeriesProject(input.type) && (parent || season !== null || number !== null || episode.trim())) return null;
  return { series_parent_id: parent, season_number: season, episode_number: number, episode_title: episode.trim() || null };
}

export function seriesEntryName(entry: SeriesEntry, rootTitle?: string): string {
  return entry.episode_title?.trim() || (entry.title !== rootTitle ? entry.title : "");
}

/** Localized numbering shared by series pages, filmographies and duplicate hints. */
export function seriesEntryNumbers(entry: Pick<SeriesEntry, "season_number" | "episode_number">, translate: (key: "season" | "episode", values: { number: number }) => string): string {
  return [
    entry.season_number != null ? translate("season", { number: entry.season_number }) : "",
    entry.episode_number != null ? translate("episode", { number: entry.episode_number }) : "",
  ].filter(Boolean).join(" · ");
}

export function sortSeriesEntries<T extends SeriesEntry>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => (b.year ?? -1) - (a.year ?? -1)
    || (a.season_number ?? 0) - (b.season_number ?? 0)
    || (a.episode_number ?? 10000) - (b.episode_number ?? 10000)
    || seriesEntryName(a).localeCompare(seriesEntryName(b)) || a.id.localeCompare(b.id));
}

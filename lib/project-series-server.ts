import { readProjectPhase } from "./project-phase";
import { db } from "@/lib/db";
import { isSeriesProject, sortSeriesEntries, type ProjectSeries, type SeriesEntry } from "@/lib/project-series";

export const SERIES_COLUMNS = "id,title,year,type,series_parent_id,season_number,episode_number,episode_title,updated_at,phase:metadata->project_details->>status,legacy_phase:metadata->>status";
function publicSeriesEntry(row: Omit<SeriesEntry, "phase"> & { phase?: unknown; legacy_phase?: unknown }): SeriesEntry {
  const { legacy_phase, ...entry } = row;
  return { ...entry, phase: readProjectPhase(row.phase ?? legacy_phase) };
}
export async function getSeriesEntries(): Promise<SeriesEntry[]> {
  const entries: SeriesEntry[] = [];
  for (let offset = 0; ; offset += 250) {
    const result = await db.from("projects").select(SERIES_COLUMNS).order("id").range(offset, offset + 249);
    if (result.error) throw Error("Unable to load project series");
    entries.push(...(result.data ?? []).filter(entry => isSeriesProject(entry.type)).map(publicSeriesEntry));
    if ((result.data?.length ?? 0) < 250) return entries;
  }
}

export async function getProjectSeries(entry: SeriesEntry): Promise<ProjectSeries | null> {
  if (!isSeriesProject(entry.type)) return null;
  const rootId = entry.series_parent_id || entry.id;
  const entries: SeriesEntry[] = [];
  for (let offset = 0; ; offset += 250) {
    const result = await db.from("projects").select(SERIES_COLUMNS).or(`id.eq.${rootId},series_parent_id.eq.${rootId}`).order("id").range(offset, offset + 249);
    if (result.error) throw Error("Unable to load series entries");
    entries.push(...(result.data ?? []).map(publicSeriesEntry));
    if ((result.data?.length ?? 0) < 250) break;
  }
  const root = entries.find(item => item.id === rootId);
  // A concurrent admin move/delete can change the relationship after the detail
  // read. Keep the original production usable until the next fresh navigation.
  if (!root || !entries.some(item => item.id === entry.id)) return null;
  return { root, entries: sortSeriesEntries(entries) };
}

/** Enrich only already-authorized credits, without loading anybody else's participation. */
export async function withProjectSeries<T extends { projects?: unknown }>(credits: T[]) {
  const parentIds = [...new Set(credits.flatMap(credit => {
    const project = credit.projects as SeriesEntry | null;
    return project?.series_parent_id ? [project.series_parent_id] : [];
  }))];
  const roots = new Map<string, SeriesEntry>();
  for (let i = 0; i < parentIds.length; i += 100) {
    const result = await db.from("projects").select(SERIES_COLUMNS).in("id", parentIds.slice(i, i + 100));
    // Grouping is optional enrichment; a temporary catalogue lookup failure must
    // not take an otherwise authorized profile offline. Original scoped credits remain valid.
    if (result.error) return credits.map(credit => ({ ...credit, series: null }));
    for (const entry of result.data ?? []) roots.set(entry.id, publicSeriesEntry(entry));
  }
  return credits.map(credit => ({ ...credit, series: roots.get((credit.projects as SeriesEntry | null)?.series_parent_id ?? "") ?? null }));
}

import { isSeriesProject, seriesFields, type SeriesEntry } from "@/lib/project-series";
export type ProjectMatch = SeriesEntry;
export type ProjectCandidate = { title?: unknown; type?: unknown; year?: unknown; series_parent_id?: unknown; episode_title?: unknown; season_number?: unknown; episode_number?: unknown };

export function projectDuplicateCandidate(value: ProjectCandidate) {
  if (typeof value.title !== "string" || !value.title.trim() || value.title.length > 500) return null;
  if (value.type != null && (typeof value.type !== "string" || value.type.length > 500)) return null;
  const type = typeof value.type === "string" ? value.type.trim() : "";
  const year = value.year == null || value.year === "" ? null : Number(value.year);
  if (year !== null && (!Number.isInteger(year) || year < 1800 || year > new Date().getFullYear() + 10)) return null;
  const fields = seriesFields(isSeriesProject(type) ? { ...value, type } : { type });
  if (!fields) return null;
  return { title: value.title.trim(), type, year, ...fields };
}
export function isProjectDuplicateError(error: { code?: string; message?: string } | null | undefined) {
  return (error?.code === "PT409" && error.message === "project_duplicate")
    || (error?.code === "23505" && (error.message?.includes("projects_creation_identity_unique") || error.message?.includes("projects_series_episode_number_unique")));
}

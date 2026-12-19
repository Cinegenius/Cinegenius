import { validProjectPhasePatch } from "./project-phase-labels";
import { seriesFields } from "@/lib/project-series";
export const PROJECT_REVIEW_COLUMNS = "id, user_id, source_project_id, published_project_id, draft_data, created_at, updated_at, review_status, review_feedback, submitted_at";
export type ProjectReviewDraft = {
  id: string; user_id: string; source_project_id: string | null; published_project_id: string | null;
  draft_data: Record<string, unknown>; created_at: string; updated_at: string;
  review_status: "draft" | "pending" | "changes_requested" | "approved" | "deleted";
  review_feedback: string | null; submitted_at: string | null;
};

/** Review edits never change the submitter's credits, artwork or rights declaration. */
export function reviewProjectPatch(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const key of ["title", "alt_title", "type", "director", "description", "production_company"]) {
    if (typeof value[key] !== "string" || value[key].length > (key === "description" ? 10000 : 500)) return null;
    patch[key] = value[key].trim();
  }
  if (!patch.title || !patch.type || !validProjectPhasePatch(value)) return null;
  if (Object.hasOwn(value, "status")) patch.status = value.status || null;
  const year = value.year === "" || value.year == null ? null : Number(value.year);
  if (year !== null && (!Number.isInteger(year) || year < 1800 || year > new Date().getFullYear() + 10)) return null;
  const series = seriesFields({ ...value, type: patch.type });
  if (!series) return null;
  const result: Record<string, unknown> = { ...patch, year, ...series };
  // Older forms omit the new field; only an explicit empty value clears it.
  if (!Object.hasOwn(value, "episode_number")) delete result.episode_number;
  return result;
}

export const PROJECT_RESULT_BATCH = 24;
export type ProjectResultWindow = { key: string; count: number };

/** A rendering limit only: search, facets, counts and grouping use the complete catalogue. */
export function projectResultLimit(saved: ProjectResultWindow | null, key: string, total: number): number {
  const count = saved?.key === key && Number.isSafeInteger(saved.count) && saved.count >= PROJECT_RESULT_BATCH
    ? saved.count : PROJECT_RESULT_BATCH;
  return Math.min(total, count);
}

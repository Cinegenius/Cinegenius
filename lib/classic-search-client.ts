import { readSearchPlan, SEARCH_AREAS, type SearchGroup } from "./unified-search";
import type { ClassicSearchRequest, ClassicSearchResolution } from "./classic-search-resolver";

/** A small client reader: never import the resolver's catalogue into the browser. */
export function readClassicResolution(value: unknown, accountId: string, locale: string, input: ClassicSearchRequest): ClassicSearchResolution | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>, echoed = data.input as Record<string, unknown> | undefined;
  if (data.version !== 1 || data.accountId !== accountId || data.locale !== locale || !echoed || Array.isArray(echoed)
    || Object.keys(echoed).length !== Object.keys(input).length || Object.entries(input).some(([key, item]) => echoed[key] !== item)) return null;
  if (data.status === "needs_selection" && data.plan === undefined && ["choose_terms", "choose_place", "choose_scope"].includes(data.reason as string)) {
    return { status: "needs_selection", reason: data.reason as "choose_terms" | "choose_place" | "choose_scope" };
  }
  const plan = data.status === "ready" ? readSearchPlan(data.plan) : null;
  return plan ? { status: "ready", plan } : null;
}

export function classicSearchFailure(status: number): "unauthorized" | "rate_limited" | "invalid" | "unavailable" {
  return status === 401 || status === 403 ? "unauthorized" : status === 429 ? "rate_limited" : status === 400 || status === 413 ? "invalid" : "unavailable";
}

/** Rows retain the shared projection contract; reject malformed transport envelopes. */
export function readClassicGroups(value: unknown): {groups: SearchGroup[]; mapGroups?: SearchGroup[]} | null {
  const groups = (items: unknown): items is SearchGroup[] => Array.isArray(items) && items.every(group => group && typeof group === "object"
    && SEARCH_AREAS.includes(group.area) && Number.isInteger(group.wishIndex) && group.wishIndex >= 0 && group.wishIndex < 6
    && typeof group.label === "string" && Array.isArray(group.results)
    && (group.nextOffset === null || Number.isInteger(group.nextOffset) && group.nextOffset >= 0)
    && group.results.every((row: Record<string, unknown>) => row && typeof row.id === "string" && typeof row.title === "string" && typeof row.type === "string"));
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (!groups(data.groups) || data.mapGroups !== undefined && !groups(data.mapGroups)) return null;
  return {groups: data.groups, ...(data.mapGroups !== undefined ? {mapGroups: data.mapGroups as SearchGroup[]} : {})};
}

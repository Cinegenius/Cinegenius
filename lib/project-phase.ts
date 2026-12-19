/** Public production phase, independent of review/publication state. */
export const PROJECT_PHASE_IDS = Object.freeze([
  "entwicklung", "finanzierung", "vorbereitung", "dreh",
  "postproduktion", "fertiggestellt", "veroeffentlicht",
] as const);

export type ProjectPhase = (typeof PROJECT_PHASE_IDS)[number];
export type ProjectPhaseFilter = ProjectPhase | "planung" | null;
export type ProjectPhaseFilterResult =
  | { valid: true; value: ProjectPhaseFilter }
  | { valid: false };

/** Unknown legacy values stay unknown; no metadata, date or year inference. */
export function readProjectPhase(value: unknown): ProjectPhase | null {
  return typeof value === "string" && PROJECT_PHASE_IDS.includes(value as ProjectPhase)
    ? value as ProjectPhase
    : null;
}

/** Empty/absent means no phase filter. Invalid input is never coerced to that. */
export function parseProjectPhaseFilter(value: unknown): ProjectPhaseFilterResult {
  if (value === undefined || value === null || value === "") return { valid: true, value: null };
  if (value === "planung") return { valid: true, value };
  const phase = readProjectPhase(value);
  return phase === null ? { valid: false } : { valid: true, value: phase };
}

/** Also validates filters at runtime for untyped JavaScript callers. */
export function matchesProjectPhase(value: unknown, filter: unknown): boolean {
  const parsed = parseProjectPhaseFilter(filter);
  if (!parsed.valid) return false;
  if (parsed.value === null) return true;
  const phase = readProjectPhase(value);
  if (parsed.value === "planung") return phase === "entwicklung" || phase === "finanzierung";
  return phase === parsed.value;
}

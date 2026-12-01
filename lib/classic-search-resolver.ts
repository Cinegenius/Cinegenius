import { keywordSearchPlan } from "./unified-search-intent";
import { searchCityCandidates } from "./unified-search-matching";
import { readSearchPlan, SEARCH_AREAS, type SearchPlan, type SearchWish } from "./unified-search";

export type ClassicSearchRequest = { version: 1; mode: "catalogue"; text: string }
  | { version: 1; mode: "terms"; text: string; area: SearchWish["area"] };
export type ClassicSearchResolution = { status: "ready"; plan: SearchPlan }
  | { status: "needs_selection"; reason: "choose_terms" | "choose_place" | "choose_scope" };

export function readClassicSearchRequest(value: unknown): ClassicSearchRequest | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const allowed = body.mode === "terms" ? ["version", "mode", "text", "area"] : ["version", "mode", "text"];
  if (body.version !== 1 || (body.mode !== "catalogue" && body.mode !== "terms")
    || Object.keys(body).some(key => !allowed.includes(key)) || typeof body.text !== "string"
    || !body.text.trim() || body.text.length > (body.mode === "terms" ? 120 : 500)
    || /[\u0000-\u001f<>\\]/.test(body.text)) return null;
  if (body.mode === "terms") {
    if (![...SEARCH_AREAS, "all"].includes(body.area as SearchWish["area"])) return null;
    return { version: 1, mode: "terms", text: body.text, area: body.area as SearchWish["area"] };
  }
  return { version: 1, mode: "catalogue", text: body.text };
}

/** Only the caller can choose a terms search. Unknown prose never falls back to it. */
export function resolveClassicSearch(input: ClassicSearchRequest, locale: string, taxonomy: (key: string) => string): ClassicSearchResolution {
  if (input.mode === "terms") {
    const plan = readSearchPlan({ version: 2, searches: [{ area: input.area, query: input.text, department: "", places: [] }] });
    return plan ? { status: "ready", plan } : { status: "needs_selection", reason: "choose_terms" };
  }
  const plan = keywordSearchPlan(input.text, locale, taxonomy);
  if (!plan) return { status: "needs_selection", reason: "choose_terms" };
  // Existing production suggestions are not explicitly chosen search conditions.
  if (plan.searches.some(wish => wish.recommended)) return { status: "needs_selection", reason: "choose_scope" };
  if (plan.searches.some(wish => wish.places.some(place => place.city && searchCityCandidates(place.city, place.country).length !== 1))) {
    return { status: "needs_selection", reason: "choose_place" };
  }
  return { status: "ready", plan };
}

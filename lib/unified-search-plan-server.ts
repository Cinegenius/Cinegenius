import "server-only";
import { getTranslations } from "next-intl/server";
import { departments } from "./departments";
import { searchCityCandidates } from "./unified-search-matching";
import { readSearchPlan, unifiedSearchHref, type SearchPlan } from "./unified-search";
import { GenieError } from "./genie-error";
import { localSearchPlan } from "./unified-search-intent";

export function validateResolvedSearchPlan(value: unknown): SearchPlan {
  const plan = readSearchPlan(value);
  if (!plan) throw new GenieError("search_unresolved", 422);
  for (const wish of plan.searches) {
    if (wish.department && !departments.some(dept => dept.id === wish.department)) throw new GenieError("search_unresolved", 422);
    for (const place of wish.places) {
      if (place.radiusKm && searchCityCandidates(place.city, place.country).length !== 1) throw new GenieError("search_unresolved", 422);
    }
  }
  return plan;
}

/** The search endpoint accepts the old envelope, but uses only the last
 * user input and the explicit, validated filters. No chat history is needed. */
export async function catalogueSearch(text: string, locale: string, context?: { plan: SearchPlan; wishIndex?: number }) {
  if (context) validateResolvedSearchPlan(context.plan);
  const taxonomy = await getTranslations({ locale, namespace: "Taxonomy" });
  const t = await getTranslations({ locale, namespace: "UnifiedSearch" });
  // Examples are translated as complete phrases, including inflected city
  // names. Map only an unchanged example to its canonical catalogue query.
  const examples = { shoot: "Ich drehe in München", crew: "Kostüm in Berlin und Beleuchter in Hamburg", studio: "Studio und veganes Catering in Zürich" };
  const example = Object.entries(examples).find(([key]) => t(`discovery.examples.${key}`) === text);
  const plan = localSearchPlan(example?.[1] ?? text, locale, taxonomy, context);
  if (!plan) throw new GenieError("search_unresolved", 422);
  const href = unifiedSearchHref(validateResolvedSearchPlan(plan));
  return { reply: t("ready"), links: [{ href, label: t("showResults") }], language: locale };
}

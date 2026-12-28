import { parseProjectPhaseFilter, type ProjectPhaseFilter } from "./project-phase";
import { isAppLocale, type AppLocale } from "./i18n/locales";
import { PROJECT_CATEGORIES, canonicalProjectCategoryId, type ProjectCategoryId } from "./project-category-filter";
import type { BrowseProject, ProjectSort } from "./projects-browse";

export type ProjectPageQuery = { phase?: ProjectPhaseFilter; locale: AppLocale; category: ProjectCategoryId | null; categories?: ProjectCategoryId[]; query: string; country: string; type: string; year: string; director: string; sort: ProjectSort; preferredCountry: string };
export type ProjectPage = {
  revision: string; query: ProjectPageQuery; queryKey: string; items: BrowseProject[]; total: number;
  facets: { phases?: { value: string; label: string }[]; countries: { value: string; label: string }[]; types: { value: string; label: string }[]; years: { value: string; label: string }[]; directors: { value: string; label: string }[]; categories: ProjectCategoryId[] };
  nextCursor: string | null; ticket: string;
};
export const projectPageQueryKey = (q: ProjectPageQuery) => JSON.stringify([q.locale, q.categories ?? q.category, q.query, q.country, q.type, q.year, q.director, q.sort, q.preferredCountry, q.phase ?? null]);
export const projectPageScope = (user: string | null | undefined, session: string | null | undefined) => JSON.stringify([user ?? null, session ?? null]);
export function parseProjectPageQuery(input: unknown): ProjectPageQuery | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const p = input as Record<string, unknown>;
  if (!isAppLocale(p.locale) || typeof p.sort !== "string" || !["recent", "year_desc", "year_asc", "title_asc", "crew_desc"].includes(p.sort)) return null;
  const strings = ["query", "country", "type", "year", "director", "preferredCountry"] as const;
  if (strings.some(key => typeof p[key] !== "string" || (p[key] as string).length > (key === "query" ? 150 : 300))) return null;
  const phase = parseProjectPhaseFilter(p.phase);
  if (!phase.valid) return null;
  const category = canonicalProjectCategoryId(p.category);
  if (p.category !== null && !category) return null;
  let categories: ProjectCategoryId[] | undefined;
  if (p.categories !== undefined) {
    if (category || !Array.isArray(p.categories) || p.categories.length < 2 ||
        p.categories.length > PROJECT_CATEGORIES.length ||
        p.categories.some(id => typeof id !== "string" || canonicalProjectCategoryId(id) !== id) ||
        new Set(p.categories).size !== p.categories.length) return null;
    categories = p.categories;
  }
  if (p.preferredCountry && !/^[A-Z]{2}$/.test(String(p.preferredCountry))) return null;
  return { phase: phase.value, locale: p.locale, category, ...(categories ? { categories } : {}), query: p.query as string, country: p.country as string, type: p.type as string, year: p.year as string, director: p.director as string, sort: p.sort as ProjectSort, preferredCountry: p.preferredCountry as string };
}

/** Exact main-list allowlist. Never detail, edit, private submission or admin routes. */
export function projectMainRoute(path: string): { category: ProjectCategoryId | null } | null {
  if (path === "/projects" || path === "/projects/alle") return { category: null };
  const slug = path.startsWith("/projects/") ? path.slice(10) : "";
  const category = canonicalProjectCategoryId(slug);
  return category && slug === category ? { category } : null;
}

/** A legacy/other-phase response must never acquire the requested filter as an alias. */
export function projectPageMatchesPhase(page: Pick<ProjectPage, "query"> | null | undefined, query: ProjectPageQuery): boolean {
  if (!page?.query) return false;
  const requested = parseProjectPhaseFilter(query.phase), returned = parseProjectPhaseFilter(page.query.phase);
  return requested.valid && returned.valid && requested.value === returned.value;
}

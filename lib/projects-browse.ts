import { PROJECT_CATEGORIES, projectCategoryForType, type ProjectCategoryId } from "./project-category-filter";
import { projectYears } from "./project-series";
import { PROJECT_PHASE_IDS, readProjectPhase, matchesProjectPhase, type ProjectPhase, type ProjectPhaseFilter } from "./project-phase";
import { projectPhaseLabel } from "./project-phase-labels";
import { browsePlaceOptions, matchesPlace } from "./places/core";
import { normalizedCatalogueSearch, projectTypeLabel, projectTypeOptions } from "./project-type-labels";

export type BrowseProject = {
  phase?: ProjectPhase | null;
  matched_phases?: (ProjectPhase | null)[];
  series_parent_id?: string | null;
  season_number?: number | null;
  episode_number?: number | null;
  episode_title?: string | null;
  alt_title?: string | null;
  series_years?: string;
  series_entries?: BrowseProject[];
  matched_years?: number[];
  series_crew_count?: number;
  place_country_code?: string | null;
  id: string;
  title: string;
  year: number | null;
  type: string | null;
  director: string | null;
  poster_url: string | null;
  image_credit?: string | null;
  crew_count: number;
  updated_at: string | null;
  created_at: string | null;
};

export type ProjectSort = "recent" | "year_desc" | "year_asc" | "title_asc" | "crew_desc";

type ProjectBrowseFilters = {
  category?: ProjectCategoryId | null;
  categories?: readonly ProjectCategoryId[];
  phase?: ProjectPhaseFilter;
  query: string;
  country: string;
  type: string;
  year: string;
  director: string;
};

/** Shared by the website and native view: each facet honors all other filters. */
export function projectBrowseSelection(
  projects: readonly BrowseProject[], filters: ProjectBrowseFilters, locale: string, translate: (key: string) => string,
) {
  const needle = normalizedCatalogueSearch(filters.query, locale);
  const byId = new Map(projects.map(project => [project.id, project]));
  const searched = projects.filter(project => !needle || [project.title, project.episode_title ?? "", project.alt_title ?? "", byId.get(project.series_parent_id ?? "")?.title ?? "", byId.get(project.series_parent_id ?? "")?.alt_title ?? "", project.director ?? "", project.type ?? "", projectTypeLabel(project.type ?? "", translate)]
    .some(value => normalizedCatalogueSearch(value, locale).includes(needle)));
  const categories = filters.categories ?? (filters.category ? [filters.category] : []);
  const inCategory = (project: BrowseProject) => {
    if (!categories.length) return true;
    const category = projectCategoryForType(project.type);
    return !!category && categories.includes(category);
  };
  // Keep a real director selected through a temporary zero-result intersection.
  // Drop only names that have disappeared from the entire public catalogue.
  const director = filters.director?.trim() && projects.some(project => project.director === filters.director) ? filters.director : "";
  const matches = (project: BrowseProject, except?: keyof ProjectBrowseFilters) =>
    (except === "categories" || inCategory(project)) &&
    (except === "phase" || matchesProjectPhase(project.phase, filters.phase)) &&
    (except === "country" || matchesPlace(project, "country", filters.country)) &&
    (except === "type" || !filters.type || project.type === filters.type) &&
    (except === "year" || !filters.year || String(project.year) === filters.year) &&
    (except === "director" || !director || project.director === director);
  const forFacet = (facet: keyof ProjectBrowseFilters) => searched.filter(project => matches(project, facet));
  const directors = new Set(forFacet("director").flatMap(project => project.director?.trim() ? [project.director] : []));
  if (director) directors.add(director);
  const available = new Set(forFacet("categories").map(project => projectCategoryForType(project.type)));
  const phaseRows = forFacet("phase");
  return {
    director,
    directors: [...directors].sort((a, b) => a.localeCompare(b, locale)).map(value => ({ value, label: value })),
    categories: PROJECT_CATEGORIES.filter(item => available.has(item.id)).map(item => item.id),
    phases: (["planung", ...PROJECT_PHASE_IDS] as const)
      .filter(phase => phaseRows.some(project => matchesProjectPhase(project.phase, phase)))
      .map(value => ({ value, label: projectPhaseLabel(value, translate) })),
    types: projectTypeOptions(forFacet("type").flatMap(project => project.type?.trim() ? [project.type] : []), translate, locale),
    years: [...new Set(forFacet("year").flatMap(project => project.year === null ? [] : [project.year]))]
      .sort((a, b) => b - a).map(value => ({ value: String(value), label: String(value) })),
    countries: browsePlaceOptions(forFacet("country"), "country", locale),
    projects: collapseProjectSeries(searched.filter(project => matches(project)), categories.length ? projects.filter(inCategory) : projects),
  };
}

export function sortProjects(projects: readonly BrowseProject[], sort: ProjectSort, locale: string): BrowseProject[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  const updatedTime = (project: BrowseProject) => Date.parse(project.updated_at ?? project.created_at ?? "") || 0;
  return [...projects].sort((a, b) => {
    let result = 0;
    if (sort === "recent") result = updatedTime(b) - updatedTime(a);
    if (sort === "year_desc" || sort === "year_asc") {
      // Unknown years belong last in both directions.
      if (a.year === null && b.year !== null) return 1;
      if (b.year === null && a.year !== null) return -1;
      const year = (p: BrowseProject) => p.matched_years?.length ? (sort === "year_desc" ? Math.max(...p.matched_years) : Math.min(...p.matched_years)) : p.year ?? 0;
      result = sort === "year_desc" ? year(b) - year(a) : year(a) - year(b);
    }
    if (sort === "crew_desc") result = b.crew_count - a.crew_count;
    return result || collator.compare(a.title, b.title) || a.id.localeCompare(b.id);
  });
}

/** Filter actual productions first, then fold their approved series. No title heuristics. */
export function collapseProjectSeries(matches: readonly BrowseProject[], catalogue: readonly BrowseProject[]): BrowseProject[] {
  const byId = new Map(catalogue.map(project => [project.id, project]));
  const groups = new Map<string, BrowseProject[]>();
  for (const project of matches) {
    const key = project.series_parent_id && byId.has(project.series_parent_id) ? project.series_parent_id : project.id;
    groups.set(key, [...(groups.get(key) ?? []), project]);
  }
  return [...groups].map(([id, members]) => {
    const root = byId.get(id)!;
    const all = catalogue.filter(project => project.id === id || project.series_parent_id === id);
    if (all.length === 1) return members[0];
    const years = members.flatMap(project => project.year === null ? [] : [project.year]);
    const latest = [...members].sort((a, b) => Date.parse(b.updated_at ?? b.created_at ?? "") - Date.parse(a.updated_at ?? a.created_at ?? ""))[0];
    return { ...root, place_country_code: members[0].place_country_code,
      matched_phases: [...new Set(members.map(project => readProjectPhase(project.phase)))],
      director: [...new Set(members.flatMap(project => project.director ? [project.director] : []))].join(" · ") || null,
      year: years.length ? Math.max(...years) : null, matched_years: years,
      series_years: projectYears(all.map(project => project.year)),
      series_entries: all,
      updated_at: latest.updated_at, crew_count: root.series_crew_count ?? root.crew_count };
  });
}

import { readProjectPhase } from "./project-phase";
import "server-only";
import { db } from "@/lib/db";
import { countryCode } from "@/lib/places/core";
import { projectRecordWithDetails } from "@/lib/project-record";
import { publicProjectMedia } from "@/lib/project-media-rights";
import { projectBrowseSelection, sortProjects, type BrowseProject } from "@/lib/projects-browse";
import { PROJECT_CATEGORIES, projectCategoryForType } from "@/lib/project-category-filter";
import { projectPageQueryKey, type ProjectPage, type ProjectPageQuery } from "@/lib/project-browse-page";
import { readProjectCursor, signProjectCursor } from "@/lib/project-browse-cursor";

export class ProjectPageError extends Error { constructor(public code: "unavailable" | "catalogue_changed" | "invalid_cursor") { super(code); } }
export function projectPagingEnabled() { return process.env.APP_PROJECT_BROWSE_ENABLED === "true" && (process.env.PROJECT_BROWSE_CURSOR_SECRET?.length ?? 0) >= 32; }
type Projection = { revision: string; projects: BrowseProject[] };
// Exactly one public metadata snapshot, no people/credits/licensing notes. Its revision
// is NOT permission: every page/check still calls a fresh, snapshot-consistent RPC.
let cached: Projection | null = null;
let bootstrap: Promise<Projection> | null = null;
async function snapshot(metadata: boolean) {
  const { data, error } = await db.rpc("project_browse_snapshot_v1", { p_metadata: metadata });
  if (error || !data || !/^\d+$/.test(data.revision)) throw new ProjectPageError("unavailable");
  return data as { phase_contract?: number; revision: string; projects: Record<string, unknown>[] | null };
}
export async function projectPagingAvailable() {
  if (!projectPagingEnabled()) return false;
  try { await snapshot(false); return true; } catch { return false; }
}
async function metadataProjection(): Promise<Projection> {
  if (bootstrap) return bootstrap;
  bootstrap = (async () => {
    const data = await snapshot(true);
    if (data.phase_contract !== 1 || !Array.isArray(data.projects) || data.projects.length > 10000) throw new ProjectPageError("unavailable");
    const projects = data.projects.map(raw => {
      const p = raw, details = projectRecordWithDetails(raw);
      return { id: p.id, title: p.title, year: p.year, type: p.type, director: p.director, poster_url: null,
        created_at: p.created_at, updated_at: p.updated_at, series_parent_id: p.series_parent_id,
        phase: readProjectPhase(details.status), season_number: p.season_number, episode_number: p.episode_number, episode_title: p.episode_title, alt_title: details.alt_title,
        place_country_code: countryCode(typeof details.country === "string" ? details.country : ""), crew_count: 0 } as BrowseProject;
    });
    const result = { revision: data.revision, projects };
    if (JSON.stringify(result).length > 10_000_000) throw new ProjectPageError("unavailable");
    cached = result;
    return result;
  })();
  try { return await bootstrap; } finally { bootstrap = null; }
}

export async function readProjectPage(input: ProjectPageQuery, scope: string, translate: (key: string) => string, cursor: string | null, limit = 24): Promise<ProjectPage> {
  if (!projectPagingEnabled() || ![24, 48].includes(limit)) throw new ProjectPageError("unavailable");
  const secret = process.env.PROJECT_BROWSE_CURSOR_SECRET!;
  for (let attempt = 0; attempt < 2; attempt++) {
    const projection = cached ?? await metadataProjection();
    const categories = input.categories ?? (input.category ? [input.category] : []);
    const categoryRows = categories.length ? projection.projects.filter(project => {
      const id = projectCategoryForType(project.type);
      return id && categories.includes(id);
    }) : projection.projects;
    const selected = projectBrowseSelection(categoryRows, input, input.locale, translate);
    const query = { ...input, director: selected.director };
    const key = projectPageQueryKey(query);
    const continuation = cursor ? readProjectCursor(secret, cursor, key, scope) : null;
    if (cursor && !continuation) throw new ProjectPageError("invalid_cursor");
    // Full locale ordering remains in the established TS implementation. Only
    // crew-desc needs SQL to reorder by fresh aggregate counts ahead of title rank.
    const sorted = sortProjects(selected.projects, input.sort === "crew_desc" ? "title_asc" : input.sort, input.locale);
    const offset = continuation?.offset ?? 0;
    const groups = sorted.map((p, rank) => ({ id: p.id, rank, geo: !input.preferredCountry || p.place_country_code === input.preferredCountry ? 0 : 1 }));
    if (continuation && continuation.rev !== projection.revision) throw new ProjectPageError("catalogue_changed");
    const { data, error } = await db.rpc("project_browse_page_v1", { p_revision: projection.revision, p_groups: groups, p_crew_sort: input.sort === "crew_desc", p_offset: offset, p_limit: limit });
    if (error?.code === "PT409") {
      cached = null;
      if (cursor) throw new ProjectPageError("catalogue_changed");
      continue;
    }
    if (error || !data || data.revision !== projection.revision || !Array.isArray(data.items) || data.items.length > limit) throw new ProjectPageError("unavailable");
    const byId = new Map(sorted.map(p => [p.id, p]));
    const seen = new Set<string>();
    const items: BrowseProject[] = data.items.map((row: { id: string; crew_count: number; media: Record<string, unknown> }) => {
      const p = byId.get(row.id);
      if (!p || !row.media || row.media.id !== row.id || seen.has(row.id) || !Number.isSafeInteger(row.crew_count) || row.crew_count < 0) throw new ProjectPageError("unavailable");
      seen.add(row.id);
      // Summary only: no episode/credit arrays hidden within each of the 24 rows.
      const { matched_years, ...summary } = p;
      return { ...summary, poster_url: publicProjectMedia(row.media).poster_url, ...(matched_years?.length ? { matched_years: [Math.min(...matched_years), Math.max(...matched_years)] } : {}), crew_count: row.crew_count };
    });
    return { revision: data.revision, query, queryKey: key, items, total: groups.length,
      facets: { phases: selected.phases, countries: selected.countries, types: selected.types, years: selected.years, directors: selected.directors,
        categories: PROJECT_CATEGORIES.filter(c => projection.projects.some(p => projectCategoryForType(p.type) === c.id)).map(c => c.id) },
      nextCursor: offset + items.length < groups.length ? signProjectCursor(secret, data.revision, key, scope, offset + items.length) : null,
      ticket: signProjectCursor(secret, data.revision, key, scope, 0) };
  }
  throw new ProjectPageError("catalogue_changed");
}

export async function checkProjectPage(query: ProjectPageQuery, scope: string, ticket: string) {
  if (!projectPagingEnabled()) throw new ProjectPageError("unavailable");
  const previous = readProjectCursor(process.env.PROJECT_BROWSE_CURSOR_SECRET!, ticket, projectPageQueryKey(query), scope);
  if (!previous) throw new ProjectPageError("invalid_cursor");
  const current = await snapshot(false);
  return { unchanged: current.revision === previous.rev, revision: current.revision };
}

import { db } from "@/lib/db";
import { publicProjectMedia } from "@/lib/project-media-rights";
import { projectYears, sortSeriesEntries } from "@/lib/project-series";
import type { BrowseProject } from "@/lib/projects-browse";

/** Page before deduplication so eight matching parts do not crowd out other series. */
export async function searchGroupedProjects(search: string, limit: number) {
  const columns = "id,title,year,type,director,poster_url,metadata,created_by,series_parent_id,episode_title,season_number,episode_number";
  const term = search.slice(0, 150).replace(/[%,()\"\\_*]/g, " ").trim();
  const groups = new Map<string, Record<string, unknown>>();
  for (let offset = 0; ; offset += 250) {
    let query = db.from("projects").select(columns).order("year", { ascending: false }).order("id").range(offset, offset + 249);
    if (term) query = query.or(`title.ilike.%${term}%,episode_title.ilike.%${term}%,metadata->project_details->>alt_title.ilike.%${term}%`);
    const result = await query;
    if (result.error) throw Error("Unable to search projects");
    for (const project of result.data ?? []) {
      const id = project.series_parent_id || project.id;
      if (!groups.has(id) || id === project.id) groups.set(id, publicProjectMedia(project));
    }
    if (groups.size >= limit || (result.data?.length ?? 0) < 250) break;
  }
  const ids = [...groups.keys()].slice(0, limit);
  if (!ids.length) return [];
  const roots = await db.from("projects").select(columns).in("id", ids);
  if (roots.error) throw Error("Unable to load series titles");
  for (const root of roots.data ?? []) groups.set(root.id, publicProjectMedia(root));
  const entries = new Map<string, Record<string, unknown>[]>();
  for (const root of roots.data ?? []) entries.set(root.id, [publicProjectMedia(root)]);
  for (let offset = 0; ; offset += 250) {
    const children = await db.from("projects").select(columns).in("series_parent_id", ids).order("id").range(offset, offset + 249);
    if (children.error) throw Error("Unable to load series years");
    for (const entry of children.data ?? []) entries.get(entry.series_parent_id)?.push(publicProjectMedia(entry));
    if ((children.data?.length ?? 0) < 250) break;
  }
  // If a parent was deleted between reads, omit it and let a fresh search expose
  // the safely detached productions; never pair a child ID with another title.
  return ids.filter(id => entries.has(id)).map(id => {
    const all = entries.get(id)!;
    return { ...groups.get(id), series_years: projectYears(all.map(entry => typeof entry.year === "number" ? entry.year : null)), series_entries: sortSeriesEntries(all as BrowseProject[]) };
  });
}

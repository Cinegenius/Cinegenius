import { readProjectPhase } from "./project-phase";
import { visibleLinkedProfileIds } from "@/lib/linked-profile-access";
import { countryCode } from "@/lib/places/core";
import { projectRecordWithDetails } from "@/lib/project-record";
import { db } from "@/lib/db";
import { publicProjectMedia } from "@/lib/project-media-rights";
import type { BrowseProject } from "@/lib/projects-browse";

// Bound fan-out even for large catalogues. Pagination within each batch stays ordered.
async function batches<T>(items: T[], visit: (batch: T[]) => Promise<void>) {
  let next = 0;
  let failed = false;
  await Promise.all(Array.from({ length: Math.min(3, Math.ceil(items.length / 100)) }, async () => {
    while (!failed && next < items.length) {
      const start = next;
      next += 100;
      try { await visit(items.slice(start, start + 100)); }
      catch (error) { failed = true; throw error; }
    }
  }));
}

/** One public projection for the overview and every category. Drafts stay separate. */
export async function getBrowseProjects(): Promise<BrowseProject[]> {
  const projects: BrowseProject[] = [];
  const pageSize = 250;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from("projects")
      .select("id, title, year, type, director, poster_url, metadata, created_by, created_at, updated_at, series_parent_id, season_number, episode_number, episode_title")
      .order("id").range(offset, offset + pageSize - 1);
    if (error) throw new Error("Unable to load the public project directory.");
    for (const raw of data ?? []) {
      const project = publicProjectMedia(raw);
      const details = projectRecordWithDetails(raw);
      const country = details.country;
      projects.push({ phase: readProjectPhase(details.status), place_country_code: countryCode(typeof country === "string" ? country : ""), id: project.id, title: project.title, year: project.year, type: project.type,
        director: project.director, poster_url: project.poster_url,
        image_credit: project.poster_url ? project.image_credit : null, created_at: project.created_at,
        updated_at: project.updated_at, crew_count: 0, series_parent_id: project.series_parent_id, season_number: project.season_number, episode_number: project.episode_number, episode_title: project.episode_title, alt_title: details.alt_title });
    }
    if (!data || data.length < pageSize) break;
  }

  const counts = new Map<string, Set<string>>();
  const groupCounts = new Map<string, Set<string>>();
  const parents = new Map(projects.map(project => [project.id, project.series_parent_id || project.id]));
  const memberships = new Map<string, Set<string>>();
  await batches(projects.map(project => project.id), async ids => {
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await db.from("project_credits").select("project_id, user_id")
        .in("project_id", ids).order("id").range(offset, offset + pageSize - 1);
      if (error) throw new Error("Unable to load public project credit counts.");
      for (const credit of data ?? []) {
        if (!credit.user_id) continue;
        const entries = memberships.get(credit.user_id) ?? new Set<string>();
        entries.add(credit.project_id);
        memberships.set(credit.user_id, entries);
      }
      if (!data || data.length < pageSize) break;
    }
  });
  // Deduplicate before permissions/name reads, but re-evaluate them on every request.
  // Never cache identities or include private external entries in public counters.
  await batches([...memberships.keys()], async ids => {
    const visible = await visibleLinkedProfileIds(ids);
    if (!visible.size) return;
    const { data, error } = await db.from("profiles").select("user_id, display_name").in("user_id", [...visible]);
    if (error) throw new Error("Unable to load public project participants.");
    for (const profile of data ?? []) {
      if (!visible.has(profile.user_id) || !profile.display_name?.trim()) continue;
      for (const id of memberships.get(profile.user_id) ?? []) {
        const people = counts.get(id) ?? new Set<string>();
        people.add(profile.user_id);
        counts.set(id, people);
        const root = parents.get(id) ?? id;
        const group = groupCounts.get(root) ?? new Set<string>();
        group.add(profile.user_id);
        groupCounts.set(root, group);
      }
    }
  });
  return projects.map(project => ({ ...project, crew_count: counts.get(project.id)?.size ?? 0, series_crew_count: groupCounts.get(parents.get(project.id)!)?.size ?? 0 }));
}

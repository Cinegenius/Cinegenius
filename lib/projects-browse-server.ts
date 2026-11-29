import { visibleLinkedProfileIds } from "@/lib/linked-profile-access";
import { countryCode } from "@/lib/places/core";
import { projectRecordWithDetails } from "@/lib/project-record";
import { db } from "@/lib/db";
import { publicProjectMedia } from "@/lib/project-media-rights";
import type { BrowseProject } from "@/lib/projects-browse";

/** One public projection for the overview and every category. Drafts stay separate. */
export async function getBrowseProjects(): Promise<BrowseProject[]> {
  const projects: BrowseProject[] = [];
  const pageSize = 250;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from("projects")
      .select("id, title, year, type, director, poster_url, metadata, created_by, created_at, updated_at, series_parent_id, season_number, episode_title")
      .order("id").range(offset, offset + pageSize - 1);
    if (error) throw new Error("Unable to load the public project directory.");
    for (const raw of data ?? []) {
      const project = publicProjectMedia(raw);
      const country = projectRecordWithDetails(raw).country;
      projects.push({ place_country_code: countryCode(typeof country === "string" ? country : ""), id: project.id, title: project.title, year: project.year, type: project.type,
        director: project.director, poster_url: project.poster_url, created_at: project.created_at,
        updated_at: project.updated_at, crew_count: 0, series_parent_id: project.series_parent_id, season_number: project.season_number, episode_title: project.episode_title, alt_title: projectRecordWithDetails(raw).alt_title });
    }
    if (!data || data.length < pageSize) break;
  }

  const counts = new Map<string, Set<string>>();
  const groupCounts = new Map<string, Set<string>>();
  const parents = new Map(projects.map(project => [project.id, project.series_parent_id || project.id]));
  for (let start = 0; start < projects.length; start += 100) {
    const ids = projects.slice(start, start + 100).map(project => project.id);
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await db.from("project_credits").select("project_id, user_id")
        .in("project_id", ids).order("id").range(offset, offset + pageSize - 1);
      if (error) throw new Error("Unable to load public project credit counts.");
      const visible = await visibleLinkedProfileIds((data ?? []).map(credit => credit.user_id));
      const visibleProfiles = visible.size ? await db.from("profiles").select("user_id, display_name").in("user_id", [...visible]) : { data: [], error: null };
      if (visibleProfiles.error) throw new Error("Unable to load public project participants.");
      const named = new Set((visibleProfiles.data ?? []).filter(profile => profile.display_name?.trim()).map(profile => profile.user_id));
      for (const credit of (data ?? []).filter(credit => named.has(credit.user_id))) {
        counts.set(credit.project_id, new Set([...(counts.get(credit.project_id) ?? []), credit.user_id]));
        const root = parents.get(credit.project_id) ?? credit.project_id;
        groupCounts.set(root, new Set([...(groupCounts.get(root) ?? []), credit.user_id]));
      }
      if (!data || data.length < pageSize) break;
    }
  }
  return projects.map(project => ({ ...project, crew_count: counts.get(project.id)?.size ?? 0, series_crew_count: groupCounts.get(parents.get(project.id)!)?.size ?? 0 }));
}

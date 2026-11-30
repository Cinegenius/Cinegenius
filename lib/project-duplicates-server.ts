import { db } from "@/lib/db";
import { projectDuplicateCandidate, type ProjectCandidate, type ProjectMatch } from "@/lib/project-duplicates";

export async function findProjectDuplicates(value: ProjectCandidate): Promise<ProjectMatch[]> {
  const candidate = projectDuplicateCandidate(value);
  if (!candidate) return [];
  const { data, error } = await db.rpc("find_project_duplicates", { p_candidate: candidate });
  if (error || !Array.isArray(data)) throw new Error("Project duplicate lookup unavailable");
  return data.map(row => ({ id: row.id, title: row.title, type: row.type, year: row.year,
    series_parent_id: row.series_parent_id, episode_title: row.episode_title, season_number: row.season_number }));
}

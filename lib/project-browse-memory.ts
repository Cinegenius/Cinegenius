import type { ProjectPage } from "./project-browse-page";
import type { ViewRecord } from "./navigation-context";

/** One current query / at most480 summary rows. Never browser storage or a global
 * cross-account singleton. Reusing rows always requires a fresh server ticket check. */
export type ProjectBrowseMemory = {
  scope: string;
  page: ProjectPage | null;
  aliases: string[];
  views: Map<string, ViewRecord>;
  restore: { path: string; session: string | null; y: number } | null;
};
export const createProjectBrowseMemory = (scope = ""): ProjectBrowseMemory => ({ scope, page: null, aliases: [], views: new Map(), restore: null });
export function retainProjectPage(memory: ProjectBrowseMemory, page: ProjectPage, alias: string) {
  if (page.items.length > 480 || JSON.stringify(page).length > 2_000_000) { memory.page = null; memory.aliases = []; return; }
  memory.page = page;
  memory.aliases = [...new Set([alias, page.queryKey])];
}

export function setProjectRestore(memory: ProjectBrowseMemory, target: ProjectBrowseMemory["restore"]) { memory.restore = target; }

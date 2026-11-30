import "server-only";
import { cookies } from "next/headers";
import { getBrowseProjects } from "./projects-browse-server";
import { projectPagingAvailable } from "./project-browse-page-server";

/** Presentation hint only; every data/API/media request still performs its own checks.
 * Missing gate/schema keeps the original working route. A stale website hint is
 * cleared by ProjectBrowseEntry, which refreshes the ordinary server-rendered view. */
export async function projectBrowseEntry() {
  const hint = (await cookies()).get("cg-project-app")?.value === "1";
  if (hint && await projectPagingAvailable()) return { paged: true, projects: [] };
  return { paged: false, projects: await getBrowseProjects() };
}

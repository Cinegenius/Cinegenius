import "server-only";
import { cookies, headers } from "next/headers";
import { getBrowseProjects } from "./projects-browse-server";
import { projectPagingEnabled } from "./project-browse-page-server";

/** Native21 uses the standard iOS WKWebView user agent, without an app identifier.
 * This is only a cheap presentation hint, including other iOS embedded browsers.
 * The client verifies the existing document-start appearance signal; a non-app
 * WebView opts out once and gets the original website. Never an auth decision. */
export function isIOSProjectWebView(userAgent: string) {
  return /\b(iPhone|iPad|iPod)\b/.test(userAgent) && /AppleWebKit\//.test(userAgent)
    && !/\b(?:Safari|CriOS|FxiOS|EdgiOS|OPiOS)\//.test(userAgent);
}
export async function projectBrowseEntry() {
  if (projectPagingEnabled()) {
    const hint = (await cookies()).get("cg-project-app")?.value;
    if (hint === "1" || hint !== "0" && isIOSProjectWebView((await headers()).get("user-agent") ?? "")) {
      // The API performs the fresh schema/revision read. Failure keeps a retryable
      // light shell, never an automatic expensive full-list request.
      return { paged: true, projects: [] };
    }
  }
  return { paged: false, projects: await getBrowseProjects() };
}

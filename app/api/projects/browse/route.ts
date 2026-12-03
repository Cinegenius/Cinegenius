import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { NextRequest, NextResponse } from "next/server";
import { parseProjectPageQuery, projectPageScope } from "@/lib/project-browse-page";
import { checkProjectPage, readProjectPage, ProjectPageError, projectPagingEnabled } from "@/lib/project-browse-page-server";

const headers = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie", "X-Content-Type-Options": "nosniff" };
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
async function readSmallBody(request: NextRequest) {
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError("missing_body");
  let bytes = 0, text = "";
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8000) { await reader.cancel(); throw new SyntaxError("body_limit"); }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally { reader.releaseLock(); }
}
export async function POST(request: NextRequest) {
  if (!projectPagingEnabled()) return reply({ code: "unavailable" }, 503);
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return reply({ code: "invalid_request" }, 403);
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply({ code: "invalid_request" }, 403);
  try {
    // Small read-only request, never trust a client-supplied identity as authority.
    const input = await readSmallBody(request);
    const query = parseProjectPageQuery(input?.query);
    if (!query || !["page", "check"].includes(input.mode) || (input.cursor != null && typeof input.cursor !== "string")) return reply({ code: "invalid_request" }, 400);
    const { userId, sessionId } = await auth();
    const scope = projectPageScope(userId, sessionId);
    if (input.scope !== scope) return reply({ code: "session_changed" }, 409);
    if (input.mode === "check") {
      if (typeof input.ticket !== "string") return reply({ code: "invalid_request" }, 400);
      return reply(await checkProjectPage(query, scope, input.ticket));
    }
    if (input.limit !== undefined && ![24, 48].includes(input.limit)) return reply({ code: "invalid_request" }, 400);
    const t = await getTranslations({ locale: query.locale });
    return reply(await readProjectPage(query, scope, t, input.cursor ?? null, input.limit ?? 24));
  } catch (error) {
    if (error instanceof SyntaxError) return reply({ code: "invalid_request" }, 400);
    if (error instanceof ProjectPageError) return reply({ code: error.code }, error.code === "invalid_cursor" ? 400 : error.code === "catalogue_changed" ? 409 : 503);
    return reply({ code: "unavailable" }, 503);
  }
}

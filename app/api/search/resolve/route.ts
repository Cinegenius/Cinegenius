import { NextRequest, NextResponse } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { unifiedSearchAccess } from "@/lib/unified-search-access";
import { rateLimit } from "@/lib/rateLimit";
import { readSearchBody, SearchRequestError } from "@/lib/search-request-body";
import { readClassicSearchRequest, resolveClassicSearch } from "@/lib/classic-search-resolver";

export const dynamic = "force-dynamic";
export const maxDuration = 15;
const headers = { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });

export async function POST(request: NextRequest) {
  if (!trustedMutationOrigin({ requestUrl: request.url, origin: request.headers.get("origin"), referer: request.headers.get("referer"), development: process.env.NODE_ENV !== "production", deploymentHost: process.env.VERCEL_URL })) return json({ error: "invalid_request" }, 403);
  try {
    const userId = (await getCurrentUser())?.userId;
    if (!userId) return json({ error: "unauthorized" }, 401);
    if (!unifiedSearchAccess(userId, process.env.ADMIN_USER_IDS, process.env.GENIE_BETA_USER_IDS).canReadResults) return json({ error: "in_development" }, 403);
    if (!(await rateLimit(`smart-resolve:${userId}`, 40, 60)).allowed) return json({ error: "rate_limited" }, 429);
    const input = readClassicSearchRequest(await readSearchBody(request, 16 * 1024));
    if (!input) return json({ error: "invalid_request" }, 400);
    const locale = await getLocale();
    const taxonomy = await getTranslations({ locale, namespace: "Taxonomy" });
    request.signal.throwIfAborted();
    return json({ version: 1, accountId: userId, locale, input, ...resolveClassicSearch(input, locale, taxonomy) });
  } catch (error) {
    return json({ error: error instanceof SearchRequestError ? error.code : "unavailable" }, error instanceof SearchRequestError ? error.status : 503);
  }
}

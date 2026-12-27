import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { validateGenieRequest } from "@/lib/genie";
import { GenieError, readRequestBody, publicSearchGuestRateKey } from "@/lib/bounded-request";
import { rateLimit } from "@/lib/rateLimit";
import { catalogueSearch } from "@/lib/unified-search-plan-server";
import { trustedMutationOrigin } from "@/lib/request-origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 35;
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers });

export async function POST(request: NextRequest) {
  if (!trustedMutationOrigin({
    requestUrl: request.url, origin: request.headers.get("origin"), referer: request.headers.get("referer"),
    development: process.env.NODE_ENV !== "production", deploymentHost: process.env.VERCEL_URL,
  })) return json({ error: "invalid_request" }, 403);
  try {
    const currentUser = await getCurrentUser();
    const userId = currentUser?.userId ?? null;
    const validated = validateGenieRequest(await readRequestBody(request));
    if (!validated.ok) return json({ error: validated.error }, 400);
    // Only public search interpretation is exposed here. General account help,
    // writing and transcription keep their existing authenticated endpoints.
    if (validated.value.area !== "general" || validated.value.writing) return json({ error: "invalid_request" }, 400);
    const key = userId ? `unified-search:${userId}` : publicSearchGuestRateKey(request);
    if (!(await rateLimit(`interpret:${key}`, 30, 60)).allowed) return json({ error: "rate_limited" }, 429);
    const { locale, messages, searchContext } = validated.value;
    return json(await catalogueSearch(messages.at(-1)!.content, locale, searchContext));
  } catch (error) {
    return error instanceof GenieError
      ? json({ error: error.code }, error.status)
      : json({ error: "unavailable" }, 503);
  }
}

import { NextResponse } from "next/server";
import { GenieError, readRequestBody } from "@/lib/bounded-request";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { readPublicListings } from "../public-read";

const allowed = new Set([
  "marketplace", "q", "cityText", "country", "region", "city", "currency", "sort", "provider",
  "nearby", "dept", "sub", "offer", "map", "facets", "sections", "limit", "page",
]);

function failed(status: number) {
  return NextResponse.json({ error: status === 503 ? "search_unavailable" : "invalid_request" }, {
    status, headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  if (!trustedMutationOrigin({
    requestUrl: request.url, origin: request.headers.get("origin"), referer: request.headers.get("referer"),
    development: process.env.NODE_ENV !== "production", deploymentHost: process.env.VERCEL_URL,
  })) return failed(403);
  try {
    const body = await readRequestBody(request);
    if (!body || typeof body !== "object" || Array.isArray(body)) return failed(400);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(body)) {
      if (!allowed.has(key) || typeof value !== "string") return failed(400);
      params.set(key, value);
    }
    if (params.get("marketplace") !== "1" || (!params.has("q") && !params.has("cityText"))) return failed(400);
    const response = await readPublicListings(params);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  } catch (error) {
    return failed(error instanceof GenieError ? error.status : 503);
  }
}

import { NextResponse } from "next/server";
import { trustedMutationOrigin } from "@/lib/request-origin";

const json = (code: string, status: number) => NextResponse.json({code}, {status, headers: {
  "Cache-Control": "private, no-store, max-age=0", "Vary": "Cookie, Accept-Language", "X-Content-Type-Options": "nosniff", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store",
}});

export function POST(request: Request) {
  if (!trustedMutationOrigin({requestUrl: request.url, origin: request.headers.get("origin"), referer: request.headers.get("referer"), development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL})) return json("invalid_origin", 403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return json("invalid_request", 400);

  // Older clients stop scheduling automatic requests on 503. Never read the
  // body, resolve a source, consult the cache or contact a translation service.
  return json("unavailable", 503);
}

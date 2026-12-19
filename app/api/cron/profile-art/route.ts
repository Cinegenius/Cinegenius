import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { authorizedListingFreshnessCron } from "@/lib/listing-freshness-cron-auth";
import { enqueueServerProfileArtRefill, runServerProfileArtRefill } from "@/lib/profile-art-refill-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const headers = {"Cache-Control": "private, no-store"};

/** Fixed curated artwork only. Neither prompts, accounts nor URLs are accepted. */
async function run(request: NextRequest, manual: boolean) {
  const secret = manual ? process.env.PROFILE_ART_WORKER_SECRET : process.env.CRON_SECRET;
  if (!authorizedListingFreshnessCron(request.headers.get("authorization"), secret)) return NextResponse.json({code: "unauthorized"}, {status: 401, headers});
  if (process.env.VERCEL_ENV !== "production" || (!manual && process.env.PROFILE_ART_WORKER_ENABLED !== "true")) return NextResponse.json({status: "disabled"}, {headers});
  if (!process.env.OPENAI_API_KEY?.trim()) return NextResponse.json({code: "provider_unavailable"}, {status: 503, headers});
  try {
    // A scheduled visit must process more than one step: submission, polling,
    // review and cleanup are separate durable operations. Leave enough time for
    // the last worker (110 seconds) and its failure journal before route expiry.
    const stopStartingAt = performance.now() + 175_000;
    const kinds = new Set(["avatar", "cover"] as const);
    for (let round = 0; round < (manual ? 1 : 6) && kinds.size; round++) {
      for (const kind of kinds) {
        if (request.signal.aborted) throw new Error("aborted");
        try {
          const result = await enqueueServerProfileArtRefill(kind, randomUUID());
          if (!result || typeof result !== "object" || !("state" in result) || result.state !== "queued") kinds.delete(kind);
        } catch {
          // A budget limit must not block processing of existing jobs.
          kinds.delete(kind);
        }
      }
    }
    if (manual) return NextResponse.json(await runServerProfileArtRefill(request.signal), {headers});
    const counts: Record<string, number> = {};
    for (let step = 0; step < 30 && performance.now() < stopStartingAt; step++) {
      if (request.signal.aborted) break;
      const {status} = await runServerProfileArtRefill(request.signal);
      counts[status] = (counts[status] ?? 0) + 1;
      if (status === "idle" || status === "disabled" || status === "unconfirmed") break;
    }
    return NextResponse.json({counts}, {headers});
  } catch {return NextResponse.json({code: "unavailable"}, {status: 503, headers});}
}
export const GET = (request: NextRequest) => run(request, false);
export const POST = (request: NextRequest) => run(request, true);
export function HEAD() {return new NextResponse(null, {status: 405, headers: {...headers, Allow: "GET, POST"}});}

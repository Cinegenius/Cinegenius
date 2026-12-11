import { NextRequest, NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { getHomeMapEntries } from "@/lib/home-map-server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const controller = new AbortController();
  const signal = AbortSignal.any([request.signal, controller.signal, AbortSignal.timeout(20000)]);
  try {
    const entries = await getHomeMapEntries(await getLocale(), signal);
    return NextResponse.json({ entries }, { headers });
  } catch {
    controller.abort();
    return NextResponse.json({ error: "home_map_unavailable" }, { status: 503, headers });
  }
}

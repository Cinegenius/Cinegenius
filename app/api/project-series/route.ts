import { NextResponse } from "next/server";
import { getSeriesEntries } from "@/lib/project-series-server";
import { getTranslations } from "next-intl/server";

export async function GET() {
  try { return NextResponse.json({ entries: await getSeriesEntries() }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch { return NextResponse.json({ error: (await getTranslations())("System.requestFailed") }, { status: 503 }); }
}

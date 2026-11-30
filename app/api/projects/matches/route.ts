import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getTranslations } from "next-intl/server";
import { projectDuplicateCandidate } from "@/lib/project-duplicates";
import { findProjectDuplicates } from "@/lib/project-duplicates-server";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const t = await getTranslations();
  const value = Object.fromEntries(req.nextUrl.searchParams);
  const candidate = projectDuplicateCandidate(value);
  const headers = { "Cache-Control": "private, no-store" };
  if (!candidate) return NextResponse.json({ projects: [] }, { headers });
  try { return NextResponse.json({ projects: await findProjectDuplicates(candidate) }, { headers }); }
  catch { return NextResponse.json({ error: t("System.requestFailed") }, { status: 503, headers }); }
}

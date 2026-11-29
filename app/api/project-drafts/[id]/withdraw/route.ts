import { trustedMutationOrigin } from "@/lib/request-origin";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { PROJECT_REVIEW_COLUMNS } from "@/lib/project-review";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const t = await getTranslations();
  if (!trustedMutationOrigin({ requestUrl: req.url, origin: req.headers.get("origin"), referer: req.headers.get("referer"), development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL })) return NextResponse.json({ error: t("System.requestFailed") }, { status: 403 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if ((typeof body?.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(body.expectedUpdatedAt)))) return NextResponse.json({ error: t("projects.publishConflict") }, { status: 409 });
  const { data, error } = await db.from("project_drafts")
    .update({ review_status: "draft", review_media_rights: null, submitted_at: null, updated_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", auth.userId).eq("updated_at", body.expectedUpdatedAt).eq("review_status", "pending")
    .is("source_project_id", null).is("published_project_id", null).select(PROJECT_REVIEW_COLUMNS).maybeSingle();
  if (error || !data) return NextResponse.json({ error: t(error ? "System.requestFailed" : "projects.publishConflict") }, { status: error ? 503 : 409 });
  return NextResponse.json({ draft: { ...data, can_edit: true } });
}

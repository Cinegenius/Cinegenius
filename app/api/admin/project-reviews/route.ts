import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/guards";
import { db } from "@/lib/db";
import { PROJECT_REVIEW_COLUMNS } from "@/lib/project-review";

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const t = await getTranslations();
  const params = req.nextUrl.searchParams;
  const page = Math.max(1, Math.min(100000, Math.floor(Number(params.get("page"))) || 1));
  const status = params.get("status") === "changes_requested" ? "changes_requested" : "pending";
  let query = db.from("project_drafts").select(PROJECT_REVIEW_COLUMNS, { count: "exact" })
    .is("source_project_id", null).is("published_project_id", null).eq("review_status", status)
    .order("submitted_at").order("id").range((page - 1) * 20, page * 20 - 1);
  const search = (params.get("search") ?? "").trim().slice(0, 80).replace(/[%,()]/g, " ");
  if (search) query = query.ilike("draft_data->>title", `%${search}%`);
  const { data, count, error } = await query;
  if (error) return NextResponse.json({ error: t("System.requestFailed") }, { status: 503 });
  return NextResponse.json({ drafts: data ?? [], total: count ?? 0 }, { headers: { "Cache-Control": "private, no-store" } });
}

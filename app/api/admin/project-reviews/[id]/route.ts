import { seriesFields } from "@/lib/project-series";
import { findProjectDuplicates } from "@/lib/project-duplicates-server";
import { isProjectDuplicateError } from "@/lib/project-duplicates";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/guards";
import { db } from "@/lib/db";
import { startAdminAudit, finishAdminAudit, validateAdminReason } from "@/lib/admin-audit";
import { PROJECT_REVIEW_COLUMNS, reviewProjectPatch } from "@/lib/project-review";
import { projectDraftMetadata } from "@/lib/project-drafts";
import { placeWriteFields } from "@/lib/places/catalog";
import { isProjectId } from "@/lib/project-record";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const t = await getTranslations();
  if (!trustedMutationOrigin({ requestUrl: req.url, origin: req.headers.get("origin"), referer: req.headers.get("referer"), development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL })) return NextResponse.json({ error: t("System.requestFailed") }, { status: 403 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const reason = validateAdminReason(body?.reason);
  if (!isProjectId(id) || !reason || !["edit", "changes_requested", "delete", "approve"].includes(body?.action) || (typeof body.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(body.expectedUpdatedAt)))) {
    return NextResponse.json({ error: t("ProjectCreditConsent.adminReason") }, { status: 400 });
  }
  const { data: draft, error: readError } = await db.from("project_drafts").select(PROJECT_REVIEW_COLUMNS)
    .eq("id", id).is("source_project_id", null).maybeSingle();
  if (readError) return NextResponse.json({ error: t("System.requestFailed") }, { status: 503 });
  if (!draft) return NextResponse.json({ error: t("System.m_36ae6da39735") }, { status: 404 });
  if (draft.updated_at !== body.expectedUpdatedAt || draft.published_project_id || !["pending", "changes_requested"].includes(draft.review_status)
    || (body.action === "approve" && draft.review_status !== "pending")) {
    return NextResponse.json({ error: t("projects.reviewChanged") }, { status: 409 });
  }
  const patch = body.action === "edit" ? reviewProjectPatch(body.draftData) : {};
  if (!patch) return NextResponse.json({ error: t("System.m_0e4698bf4051") }, { status: 400 });
  const series = seriesFields(draft.draft_data as Record<string, unknown>);
  if (body.action === "approve" && !series) return NextResponse.json({ error: t("ProjectSeries.invalid") }, { status: 400 });
  if (body.action === "approve") {
    try {
      const projects = await findProjectDuplicates(draft.draft_data);
      if (projects.length) return NextResponse.json({ error: t("ProjectDuplicate.notice"), code: "project_duplicate", projects }, { status: 409 });
    } catch { return NextResponse.json({ error: t("System.requestFailed") }, { status: 503 }); }
  }
  let parentRevision: string | null = null;
  if (body.action === "approve" && series?.series_parent_id) {
    const parent = await db.from("projects").select("updated_at").eq("id", series.series_parent_id).is("series_parent_id", null).maybeSingle();
    if (parent.error) return NextResponse.json({ error: t("System.requestFailed") }, { status: 503 });
    if (!parent.data) return NextResponse.json({ error: t("ProjectSeries.changed") }, { status: 409 });
    parentRevision = parent.data.updated_at;
  }
  const audit = await startAdminAudit({ actorUserId: admin.userId, action: body.action === "approve" ? "projects.approve" : `projects.review.${body.action}`,
    entityType: "project_draft", entityId: id, reason });
  if (!audit) return NextResponse.json({ error: t("System.requestFailed") }, { status: 503 });
  const data = draft.draft_data as Record<string, unknown>;
  const result = body.action === "approve" ? await db.rpc("publish_project_draft", {
    p_actor: admin.userId, p_draft_id: id, p_expected_updated_at: draft.updated_at, p_admin_audit: audit.id,
    p_fields: {
      ...placeWriteFields(typeof data.location === "string" && data.location.trim() ? data.location : typeof data.country === "string" ? data.country : "", data.selected_place_city_id),
      series_parent_revision: parentRevision,
      title: data.title, type: data.type, year: data.year === "" || data.year == null ? null : Number(data.year),
      description: data.description || null, director: data.director || null, poster_url: data.poster_url || null, images: Array.isArray(data.images) ? data.images : [],
    }, p_metadata: projectDraftMetadata(data, id),
  }) : await db.rpc("review_project_draft", {
    p_actor: admin.userId, p_draft: id, p_revision: draft.updated_at, p_action: body.action,
    p_patch: patch, p_feedback: reason, p_audit: audit.id,
  });
  if (result.error || !result.data) {
    if (result.error?.code) await finishAdminAudit(audit, "failed");
    if (isProjectDuplicateError(result.error)) return NextResponse.json({ error: t("ProjectDuplicate.notice"), code: "project_duplicate" }, { status: 409 });
    return NextResponse.json({ error: t(result.error?.code === "PT409" ? "projects.reviewChanged" : "System.requestFailed") },
      { status: result.error?.code === "PT409" ? 409 : result.error?.code === "PT400" ? 400 : 503 });
  }
  if (body.action === "approve") {
    revalidatePath("/projects"); revalidatePath(`/projects/${result.data}`); revalidateTag("projects", { expire: 0 });
    return NextResponse.json({ projectId: result.data });
  }
  return NextResponse.json({ draft: result.data });
}

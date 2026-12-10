import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/guards";
import { db } from "@/lib/db";
import { startAdminAudit, finishAdminAudit, validateAdminReason } from "@/lib/admin-audit";
import { isProjectId } from "@/lib/project-record";
import { isProjectDuplicateError } from "@/lib/project-duplicates";
import { seriesFields } from "@/lib/project-series";
import { trustedMutationOrigin } from "@/lib/request-origin";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const t = await getTranslations();
  if (!trustedMutationOrigin({ requestUrl: req.url, origin: req.headers.get("origin"), referer: req.headers.get("referer"), development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL })) return NextResponse.json({ error: t("System.requestFailed") }, { status: 403 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const reason = validateAdminReason(body?.reason);
  const fields = body ? seriesFields({ ...body, type: "Serie" }) : null;
  if (!isProjectId(id) || !reason || !fields || typeof body.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(body.expectedUpdatedAt))
    || (fields.series_parent_id && (typeof body.parentRevision !== "string" || !Number.isFinite(Date.parse(body.parentRevision))))) {
    return NextResponse.json({ error: t("ProjectSeries.invalid") }, { status: 400 });
  }
  const audit = await startAdminAudit({ actorUserId: admin.userId, action: "projects.series", entityType: "project", entityId: id, reason, metadata: { seriesParentId: fields.series_parent_id, seasonNumber: fields.season_number, episodeNumber: fields.episode_number } });
  if (!audit) return NextResponse.json({ error: t("System.requestFailed") }, { status: 503 });
  const hasEpisodeNumber = Object.hasOwn(body, "episode_number");
  const result = await db.rpc(hasEpisodeNumber ? "admin_group_project_series_v2" : "admin_group_project_series", {
    p_actor: admin.userId, p_project: id, p_revision: body.expectedUpdatedAt, p_parent: fields.series_parent_id,
    p_parent_revision: fields.series_parent_id ? body.parentRevision : null, p_season: fields.season_number, p_episode: fields.episode_title, ...(hasEpisodeNumber ? { p_episode_number: fields.episode_number } : {}), p_audit: audit.id,
  });
  if (result.error) {
    if (result.error.code) await finishAdminAudit(audit, "failed");
    if (isProjectDuplicateError(result.error)) return NextResponse.json({ error: t("ProjectDuplicate.notice") }, { status: 409 });
    return NextResponse.json({ error: t(result.error.code === "PT409" ? "ProjectSeries.changed" : result.error.code === "PT400" ? "ProjectSeries.invalid" : "System.requestFailed") }, { status: result.error.code === "PT409" ? 409 : result.error.code === "PT400" ? 400 : result.error.code === "PT404" ? 404 : 503 });
  }
  revalidatePath("/projects", "layout"); revalidatePath("/profile/[slug]", "page"); revalidatePath("/creators/[slug]", "page"); revalidateTag("projects", { expire: 0 });
  return NextResponse.json({ success: true });
}

import { auth } from "@clerk/nextjs/server";
import { visibleLinkedProfileIds } from "@/lib/linked-profile-access";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/guards";
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { startAdminAudit, finishAdminAudit, validateAdminReason } from "@/lib/admin-audit";
import { saveProjectDraft } from "@/lib/project-drafts-server";
import { getProjectRecord } from "@/lib/project-records-server";
import { toPublicProjectRecord } from "@/lib/project-record";
import { getTranslations as getResponseTranslations } from "next-intl/server";

// GET /api/projects/[id] — public project detail (no auth required)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const tResponse = await getResponseTranslations();
  const { id } = await params;
  const projectResult = await getProjectRecord(id);
  if (projectResult.kind === "not_found") return NextResponse.json({ error: tResponse('System.m_67d6f019a7f1') }, { status: 404 });
  if (projectResult.kind === "error") return NextResponse.json({ error: tResponse('System.m_f688eb6d8477') }, { status: 500 });

  const { data: credits, error: creditsError } = await db
    .from("project_credits")
    .select("id, user_id, role, created_at")
    .eq("project_id", id)
    .order("created_at", { ascending: true });
  if (creditsError) return NextResponse.json({ error: tResponse('System.m_2bc8b4d8fb3b') }, { status: 500 });

  const { userId: viewerId } = await auth();
  const visibleIds = await visibleLinkedProfileIds((credits ?? []).map((c) => c.user_id), viewerId);
  const userIds = [...visibleIds];
  let profiles: Record<string, { display_name: string; avatar_url: string | null; role: string | null }> = {};

  if (userIds.length > 0) {
    const { data: profileData, error: profilesError } = await db
      .from("profiles")
      .select("user_id, display_name, avatar_url, role")
      .in("user_id", userIds);
    if (profilesError) return NextResponse.json({ error: tResponse('System.m_bcb2dabf3798') }, { status: 500 });

    profiles = Object.fromEntries(
      (profileData ?? []).filter(p => p.display_name?.trim()).map((p) => [p.user_id, p])
    );
  }

  const creditsWithProfiles = (credits ?? []).filter(c => c.user_id && profiles[c.user_id]).map((c) => ({
    id: c.id,
    role: c.role,
    created_at: c.created_at,
    profile: profiles[c.user_id] ? {
      display_name: profiles[c.user_id].display_name,
      avatar_url: profiles[c.user_id].avatar_url,
      role: profiles[c.user_id].role,
    } : null,
  }));

  return NextResponse.json({ project: toPublicProjectRecord(projectResult.project), credits: creditsWithProfiles }, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" } });
}

// PATCH /api/projects/[id] — save an admin-only working copy; public data changes on publish.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAdmin();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length === 0) {
    return NextResponse.json({ error: tResponse('System.m_aadbd52861ab') }, { status: 400 });
  }
  const result = await saveProjectDraft(userId, { sourceProjectId: id, draftData: body });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ success: true, draftId: result.draft.id });
}

// Published projects belong to the shared catalogue, not to their submitter.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const t = await getResponseTranslations();
  const actor = await requireAdmin();
  if (actor instanceof NextResponse) return actor;
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const reason = validateAdminReason(body?.reason);
  if (!reason || !(body?.expectedUpdatedAt === null || (typeof body?.expectedUpdatedAt === "string" && Number.isFinite(Date.parse(body.expectedUpdatedAt))))) return NextResponse.json({ error: t("ProjectCreditConsent.adminReason") }, { status: 400 });
  const audit = await startAdminAudit({ actorUserId: actor.userId, action: "projects.delete", entityType: "project", entityId: id, reason });
  if (!audit) return NextResponse.json({ error: t("System.requestFailed") }, { status: 503 });
  const { error } = await db.rpc("admin_delete_project", { p_actor: actor.userId, p_project: id, p_revision: body.expectedUpdatedAt, p_audit: audit.id });
  if (error) {
    if (error.code) await finishAdminAudit(audit, "failed");
    return NextResponse.json({ error: t(error.code === "PT409" ? "projects.publishConflict" : "System.requestFailed") }, { status: error.code === "PT409" ? 409 : error.code === "PT404" ? 404 : 503 });
  }
  revalidateTag("profiles", { expire: 0 });
  revalidateTag("projects", { expire: 0 });
  return NextResponse.json({ success: true });
}

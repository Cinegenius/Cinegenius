import {isAdminSession} from '@/lib/auth';
import { seriesFields } from "@/lib/project-series";
import { findProjectDuplicates } from "@/lib/project-duplicates-server";
import { validateAdminReason } from "@/lib/admin-policy";
import { startAdminAudit, finishAdminAudit } from "@/lib/admin-audit";
import { placeWriteFields } from "@/lib/places/catalog";
import { PROJECT_REVISION_COLUMNS, projectRevisionPlace } from "@/lib/places/project-revision";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { projectDraftMetadata } from "@/lib/project-drafts";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { projectMediaGrant, projectMediaUrls } from "@/lib/project-media-rights";
import { getTranslations as getResponseTranslations } from "next-intl/server";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;
  const { id } = await params;

  const { data: draft, error: draftError } = await db.from("project_drafts")
    .select("id, user_id, source_project_id, published_project_id, draft_data, updated_at, review_status")
    .eq("id", id).eq("user_id", userId).maybeSingle();
  if (draftError) return NextResponse.json({ error: tResponse('System.m_4bb7a67aea1b') }, { status: 500 });
  if (!draft) return NextResponse.json({ error: tResponse('System.m_36ae6da39735') }, { status: 404 });
  if (draft.source_project_id && !(await isAdminSession())) return NextResponse.json({ error: tResponse("System.m_cd2f7b0a21cd") }, { status: 403 });
  if (draft.published_project_id) return NextResponse.json({ projectId: draft.published_project_id, alreadyPublished: true });

  const data = (draft.draft_data ?? {}) as Record<string, unknown>;
  const body = await req.json().catch(() => null);
  const rights = projectMediaGrant(data, body?.mediaRights ?? data.mediaRights, userId);
  if (!draft.source_project_id && projectMediaUrls(data).length && !rights) {
    return NextResponse.json({ error: (await getTranslations("ProjectMediaRights"))("required") }, { status: 400 });
  }
  const title = typeof data.title === "string" ? data.title.trim() : "";
  if (!title) return NextResponse.json({ error: tResponse('System.m_c2018abde6e3') }, { status: 400 });
  if (typeof data.type !== "string" || !data.type.trim()) {
    return NextResponse.json({ error: tResponse('System.m_af547b8a0b13') }, { status: 400 });
  }
  if (!draft.source_project_id && !seriesFields(data)) return NextResponse.json({ error: tResponse("ProjectSeries.invalid") }, { status: 400 });
  const parsedYear = data.year == null || data.year === "" ? null : Number(data.year);
  if (title.length > 500 || data.type.length > 500 || (parsedYear !== null && (!Number.isInteger(parsedYear) || parsedYear < 1800 || parsedYear > new Date().getFullYear() + 10))) {
    return NextResponse.json({ error: tResponse("System.m_0e4698bf4051") }, { status: 400 });
  }
  const baseProjectFields = {
    title,
    year: parsedYear !== null && Number.isFinite(parsedYear) ? parsedYear : null,
    type: typeof data.type === "string" && data.type.trim() ? data.type.trim() : null,
    description: typeof data.description === "string" && data.description.trim() ? data.description : null,
    director: typeof data.director === "string" && data.director.trim() ? data.director : null,
    poster_url: typeof data.poster_url === "string" && data.poster_url.trim() ? data.poster_url : null,
    images: Array.isArray(data.images) ? data.images.filter((image): image is string => typeof image === "string") : [],
  };

  if (typeof body?.expectedUpdatedAt !== "string" || body.expectedUpdatedAt !== draft.updated_at) {
    return NextResponse.json({ error: tResponse("projects.publishConflict") }, { status: 409 });
  }
  if (!draft.source_project_id) {
    // Older open tabs expect a public project ID. Never send them to /projects/undefined
    // or silently treat submission as publication; saved input is safe to reload.
    if (body?.reviewFlow !== 1) return NextResponse.json({ error: `${tResponse("ProjectReview.notice")} ${tResponse("FormDraft.reload")}` }, { status: 409 });
    try {
      const projects = await findProjectDuplicates(data);
      if (projects.length) return NextResponse.json({ error: tResponse("ProjectDuplicate.notice"), code: "project_duplicate", projects }, { status: 409 });
    } catch { return NextResponse.json({ error: tResponse("System.requestFailed") }, { status: 503 }); }
    const place = placeWriteFields(typeof data.location === "string" && data.location.trim() ? data.location : typeof data.country === "string" ? data.country : "", data.selected_place_city_id);
    const { data: submitted, error } = await db.rpc("country_admin_submit_project", {
      p_actor: userId, p_draft: id, p_revision: draft.updated_at, p_rights: rights, p_country: place.place_country_code,
    });
    if (error || !submitted) return NextResponse.json({ error: tResponse(error?.code === "PT409" ? "projects.publishConflict" : "System.requestFailed") }, { status: error?.code === "PT409" ? 409 : 503 });
    return NextResponse.json({ status: "pending", draft: { ...submitted, can_edit: false } }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const reason = validateAdminReason(body?.adminReason);
  if (!reason) return NextResponse.json({ error: tResponse("ProjectCreditConsent.adminReason") }, { status: 400 });
  const audit = await startAdminAudit({ actorUserId: userId, action: "projects.update", entityType: "project", entityId: draft.source_project_id, reason });
  if (!audit) return NextResponse.json({ error: tResponse("System.requestFailed") }, { status: 503 });
  // A place review can finish after the admin began editing. Read it immediately
  // before publication, never from the browser or the earlier working copy.
  const source = await db.from("projects").select(PROJECT_REVISION_COLUMNS).eq("id", draft.source_project_id).maybeSingle();
  const revision = source.data && !source.error ? projectRevisionPlace(source.data, data) : null;
  if (!revision) {
    await finishAdminAudit(audit, "failed");
    const status = source.error ? 503 : source.data ? 409 : 404;
    return NextResponse.json({ error: tResponse(status === 409 ? "projects.publishConflict" : "System.requestFailed") }, { status });
  }
  const { data: projectId, error } = await db.rpc("publish_project_draft", {
    p_actor: userId, p_draft_id: id, p_expected_updated_at: draft.updated_at,
    p_fields: { ...baseProjectFields, ...revision.fields },
    p_metadata: { ...projectDraftMetadata(revision.data, id), media_rights: rights }, p_admin_audit: audit.id,
  });
  if (error || typeof projectId !== "string") {
    // A transport failure may arrive after a committed transaction. Do not
    // overwrite its atomic success receipt with a guessed failure.
    if (error?.code) await finishAdminAudit(audit, "failed");
    const conflict = error?.code === "PT409";
    return NextResponse.json({ error: tResponse(conflict ? "projects.publishConflict" : error?.code === "PT400" ? "ProjectMediaRights.required" : "System.requestFailed") },
      { status: conflict ? 409 : error?.code === "PT404" ? 404 : error?.code === "PT403" ? 403 : error?.code === "PT400" ? 400 : 503 });
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidateTag("projects", { expire: 0 });
  return NextResponse.json({ projectId });
}

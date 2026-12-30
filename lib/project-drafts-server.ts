import { validProjectPhasePatch } from "./project-phase-labels";
import {isAdminSession} from '@/lib/auth';
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { sanitizeProjectDraftData } from "@/lib/project-drafts";
import { PROJECT_RECORD_COLUMNS, projectRecordWithDetails } from "@/lib/project-record";
import { findProjectDuplicates } from "@/lib/project-duplicates-server";

export async function saveProjectDraft(userId: string, input: {
  sourceProjectId?: string | null;
  requestKey?: string;
  draftData: unknown;
}) {
  const translate = await getTranslations();
  if (input.requestKey && !input.sourceProjectId) {
    const prior = await db.from("project_drafts").select("id, draft_data, source_project_id, created_at, updated_at").eq("id", input.requestKey).eq("user_id", userId).maybeSingle();
    if (prior.error) return { error: translate("System.requestFailed"), status: 503 as const };
    if (prior.data) return { draft: prior.data };
  }
  const patch = sanitizeProjectDraftData(input.draftData);
  const serialized = JSON.stringify(patch);
  if (serialized.length > 250_000) return { error: translate("System.draftTooLarge"), status: 413 as const };

  let sourceProject: Record<string, unknown> | null = null;
  if (input.sourceProjectId) {
    if (!(await isAdminSession())) return { error: translate("System.m_cd2f7b0a21cd"), status: 403 as const };
    const { data, error } = await db.from("projects")
      .select(PROJECT_RECORD_COLUMNS)
      .eq("id", input.sourceProjectId).maybeSingle();
    if (error) return { error: translate("System.m_f688eb6d8477"), status: 500 as const };
    if (!data) return { error: translate("System.m_248ba736f0b3"), status: 404 as const };
    sourceProject = projectRecordWithDetails(data as Record<string, unknown>);
  }

  let existingDraft: { id: string; draft_data: Record<string, unknown> | null; updated_at: string } | null = null;
  if (input.sourceProjectId) {
    const { data, error } = await db.from("project_drafts")
      .select("id, draft_data, updated_at")
      .eq("user_id", userId)
      .eq("source_project_id", input.sourceProjectId)
      .is("published_project_id", null)
      .maybeSingle();
    if (error) return { error: translate("System.m_4bb7a67aea1b"), status: 500 as const };
    existingDraft = data;
  }

  const base = existingDraft?.draft_data ?? sourceProject ?? {};
  if (!validProjectPhasePatch(patch, base)) return { error: translate("ProjectPhase.invalid"), status: 400 as const };
  const draftData = { ...base, ...patch };
  if (sourceProject && patch.poster_url != null && patch.poster_url !== base.poster_url) {
    // A hidden legacy poster must not be overwritten through a blank public preview.
    if (sourceProject.poster_url || (Array.isArray(sourceProject.images) && sourceProject.images.length)) {
      return { error: translate("projects.publishConflict"), status: 409 as const };
    }
    const { isOwnedProtectedMedia } = await import("./protected-media");
    if (typeof patch.poster_url !== "string" || !isOwnedProtectedMedia(patch.poster_url, userId) || patch.poster_url.includes("?")) {
      return { error: translate("mediaSecurity.invalid"), status: 400 as const };
    }
    // A grant is specific to the previous selection, including after a retry.
    delete draftData.mediaRights;
  }
  if ("genre" in patch) {
    const metadata = typeof draftData.metadata === "object" && draftData.metadata !== null && !Array.isArray(draftData.metadata)
      ? { ...(draftData.metadata as Record<string, unknown>) }
      : {};
    metadata.genre = patch.genre;
    draftData.metadata = metadata;
  }
  if (typeof draftData.title !== "string" || !draftData.title.trim()) {
    return { error: translate("System.draftTitleRequired"), status: 400 as const };
  }
  if (JSON.stringify(draftData).length > 250_000) return { error: translate("System.draftTooLarge"), status: 413 as const };
  if (!input.sourceProjectId) {
    try {
      const projects = await findProjectDuplicates(draftData);
      if (projects.length) return { error: translate("ProjectDuplicate.notice"), projects, status: 409 as const };
    } catch { return { error: translate("System.requestFailed"), status: 503 as const }; }
  }

  const values = {
    user_id: userId,
    source_project_id: input.sourceProjectId ?? null,
    draft_data: draftData,
    updated_at: new Date().toISOString(),
  };
  const result = existingDraft
    ? await db.from("project_drafts").update(values).eq("id", existingDraft.id).eq("user_id", userId).eq("updated_at", existingDraft.updated_at).is("published_project_id", null).select("id, draft_data, source_project_id, created_at, updated_at").single()
    : await db.from("project_drafts").insert({ ...values, ...(input.requestKey && !input.sourceProjectId ? { id: input.requestKey } : {}) }).select("id, draft_data, source_project_id, created_at, updated_at").single();

  if (existingDraft && result.error?.code === "PGRST116") return { error: translate("projects.publishConflict"), status: 409 as const };
  if (result.error || !result.data) return { error: translate("System.m_6a45e8145d0e"), status: 500 as const };
  return { draft: result.data };
}

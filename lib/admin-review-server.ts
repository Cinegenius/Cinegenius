import {servicePublicRoutes} from '@/lib/managed-services-server';
import {serviceName} from '@/lib/managed-services';
import "server-only";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { isConfiguredAdmin } from '@/lib/admin-policy';
import { db } from "@/lib/db";
import { REVIEW_SOURCES, reviewFields, reviewImages, reviewKind, reviewObject, reviewPath, type AdminReview, type ReviewRecord } from "@/lib/admin-review";
import { listingDetailPath } from "@/lib/listing-routes";
import { responsiblePersonDraft, responsiblePersonErrors } from "@/lib/responsible-person";

export const REVIEW_HEADERS = { "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Content-Type-Options": "nosniff" };
export class ReviewError extends Error {
  constructor(public code: "loadError" | "notFound" | "forbidden" | "stale" | "mediaError" | "sourceMismatch", public status: number) { super(code); }
}
const text = (value: unknown) => typeof value === "string" && value.trim() ? value : null;
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]));
  return value;
}
export function reviewRevision(value: unknown) { return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex"); }
async function recordFrom(table: string, key: string, id: string): Promise<ReviewRecord | null> {
  const result = await db.from(table).select("*").eq(key, id).maybeSingle();
  if (result.error) throw new ReviewError("loadError", 503);
  return result.data;
}

/** Internal data stays server-side; every caller, including media, is checked again. */
export async function loadReviewSource(rawKind: string, id: string, countryReview = false) {
  const admin = await (countryReview ? requireStaff() : requireAdmin());
  if (admin instanceof NextResponse) throw new ReviewError("forbidden", admin.status);
  const kind = reviewKind(rawKind);
  if (!kind || !id || id.length > 160 || (kind !== "profile" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) throw new ReviewError("notFound", 404);
  const source = REVIEW_SOURCES[kind];
  let record: ReviewRecord | null;
  let countryRequest: ReviewRecord | null = null;
  let canDecide = !countryReview;
  if (countryReview) {
    const result = await db.rpc('service_review_source', {p_actor:admin.userId,p_admin:isConfiguredAdmin(admin.userId,process.env.ADMIN_USER_IDS),p_kind:kind,p_id:id,p_decide:false});
    if (result.error) throw new ReviewError(result.error.code==='42501'?'forbidden':'loadError',result.error.code==='42501'?403:503);
    record=result.data?.record??null;countryRequest=result.data?.request??null;canDecide=result.data?.canDecide===true;
  } else record = await recordFrom(source.table, source.key, id);
  if (!record) throw new ReviewError("notFound", 404);
  return { admin, kind, id: String(record[source.key]), record, images: reviewImages(kind, record), countryReview, countryRequest, canDecide };
}
export function reviewProviderId(kind: AdminReview["kind"], record: ReviewRecord, providerCompany: ReviewRecord | null) {
  const companyId = text(record.company_id);
  return providerCompany ? text(providerCompany.owner_user_id)
    : companyId ? null : text(kind === "profile" ? record.user_id : kind === "company" ? record.owner_user_id : kind === "project" ? record.created_by : kind === "community_post" ? record.author_id : record.user_id);
}
export async function loadAdminReview(rawKind: string, rawId: string, countryReview = false) {
  const { admin, kind, id, record, images, countryRequest, canDecide } = await loadReviewSource(rawKind, rawId, countryReview);
  const serviceRoute=kind==='listing'?(await servicePublicRoutes([id]))[0]:undefined;
  const companyId = text(record.company_id);
  const providerCompany = companyId ? await recordFrom("companies", "id", companyId) : kind === "company" ? record : null;
  const userId = reviewProviderId(kind, record, providerCompany);
  const providerProfile = userId ? await recordFrom("profiles", "user_id", userId) : null;
  const offer = kind === "listing" || kind === "company_equipment";
  const history = offer ? await db.from("offer_moderation_events").select("event,actor_user_id,to_status,content_revision,reason,created_at").eq("offer_kind", kind).eq("offer_id", id).order("created_at", { ascending: false }).limit(30) : { data: [] };
  if ("error" in history && history.error) throw new ReviewError("loadError", 503);
  const dto = presentAdminReview({
    kind, id, rawId, record, images, providerCompany, providerProfile, serviceRoute, countryReview, countryRequest,
    events: (history.data ?? []).map(row => ({ event: String(row.event), actor: row.actor_user_id as string | null, status: String(row.to_status), revision: Number(row.content_revision), reason: row.reason as string | null, at: String(row.created_at) })),
  });
  return { admin, kind, id, record, providerCompany, providerProfile, dto, images, countryReview, countryRequest, canDecide };
}

/** The detail and queue must use the same provider, approval checks, protected media and revision. */
export function presentAdminReview({
  kind, id, rawId = id, record, images, providerCompany, providerProfile, serviceRoute, countryReview = false, countryRequest = null, events = [],
}: {
  kind: AdminReview["kind"]; id: string; rawId?: string; record: ReviewRecord; images: string[];
  providerCompany: ReviewRecord | null; providerProfile: ReviewRecord | null;
  serviceRoute?: Awaited<ReturnType<typeof servicePublicRoutes>>[number];
  countryReview?: boolean; countryRequest?: ReviewRecord | null;
  events?: NonNullable<AdminReview["moderation"]>["events"];
}) {
  const companyId = text(record.company_id);
  const userId = reviewProviderId(kind, record, providerCompany);
  const item = kind === "project_draft" ? reviewObject(record.draft_data) : record;
  const snapshot = responsiblePersonDraft(record.responsible_person);
  const storedResponsible = reviewObject(record.responsible_person);
  const responsibleUser = text(storedResponsible.userId);
  const providerPersonName = text(providerProfile?.display_name);
  const linkedProviderName = responsibleUser && responsibleUser === userId && providerPersonName && !providerPersonName.includes("@") ? providerPersonName : null;
  const responsibilityErrors = responsiblePersonErrors(snapshot);
  if (linkedProviderName) { delete responsibilityErrors.firstName; delete responsibilityErrors.lastName; }
  const title = text(item.title) || text(item.name) || text(item.display_name) || "";
  const companySlug = text(providerCompany?.slug);
  const publicHref = kind === "listing" ? listingDetailPath(String(record.type ?? ""), id, companySlug)
    : kind === "company" && text(record.slug) ? `/companies/${encodeURIComponent(String(record.slug))}`
    : kind === "profile" ? `/profile/${encodeURIComponent(String(record.slug || id))}`
    : kind === "project" ? `/projects/${encodeURIComponent(id)}` : null;
  // Projects in the projects table are published records; drafts have their own table.
  const published = kind === "project" ? true : kind === "project_draft" ? false
    : kind === "community_post" ? Date.parse(String(record.expires_at)) > Date.now()
    : typeof record.published === "boolean" ? record.published : null;
  const issues: string[] = [];
  const blockingIssues: string[] = [];
  if (!title.trim()) issues.push("title");
  if (kind === "listing") {
    if (!text(record.city)) issues.push("city");
    if (["location", "vehicle", "prop"].includes(String(record.type))) {
      if (!text(record.category)) issues.push("category");
    }
    if (!publicHref) blockingIssues.push("route");
    if (!userId || (companyId && (!providerCompany || providerCompany.published !== true || !companySlug))) blockingIssues.push("provider");
    if (!serviceRoute && (Object.keys(responsibilityErrors).length || !responsibleUser)) issues.push("responsible");
    if (!serviceRoute && !companyId && responsibleUser && responsibleUser !== userId) blockingIssues.push("responsibleOwnership");
  }
  if (kind === "company_equipment") {
    if (!text(record.category)) issues.push("category");
    if (!providerCompany || providerCompany.published !== true || !companySlug || !userId) blockingIssues.push("provider");
  }
  if (kind === "company") {
    if (!publicHref) blockingIssues.push("route");
    if (!userId) blockingIssues.push("provider");
  }
  const offer = kind === "listing" || kind === "company_equipment";
  const revision = reviewRevision({ record, providerCompany, providerProfile, ...(serviceRoute?{serviceRoute}:{}), ...(countryReview?{countryRequest}:{}) });
  const base = countryReview ? `/api/managed-services/reviews/${kind}/${encodeURIComponent(rawId)}/media` : `/api/admin/reviews/${kind}/${encodeURIComponent(id)}/media`;
  const dto: AdminReview = {
    kind, id:countryReview?rawId:id, title, revision, published,
    createdAt: text(record.created_at), updatedAt: text(record.updated_at),
    fields: reviewFields(kind, record),
    images: images.map((reference, index) => ({ src: `${base}?index=${index}&ref=${reviewRevision(reference)}`, number: index + 1 })),
    responsible: responsibleUser ? { name: snapshot.profileName || [snapshot.firstName, snapshot.lastName].filter(Boolean).join(" ") || linkedProviderName || "", function: snapshot.function === "other" ? snapshot.customFunction : snapshot.function, userId: responsibleUser, public: snapshot.public } : null,
    provider: { name: (serviceRoute?serviceName(serviceRoute.service):null) || text(providerCompany?.name) || text(providerProfile?.display_name) || (responsibleUser === userId ? text([snapshot.firstName, snapshot.lastName].filter(Boolean).join(" ")) : null), userId,
      href: !countryReview && userId && providerProfile ? reviewPath("profile", userId) : null,
      companyHref: !countryReview && providerCompany ? reviewPath("company", String(providerCompany.id)) : null },
    technicalCreator: text(record.user_id) || text(record.created_by) || text(record.author_id) || text(record.owner_user_id),
    publicHref: kind === "company_equipment" && companySlug ? `/companies/${encodeURIComponent(companySlug)}/catalog/${encodeURIComponent(id)}` : publicHref,
    ...(offer ? { moderation: { status: String(record.moderation_status || (published ? "legacy_review_required" : "draft")), reason: text(record.moderation_reason), submittedAt: text(record.submitted_at), reviewedAt: text(record.reviewed_at), contentRevision: Number(record.content_revision || 1), events } } : {}),
    issues, blockingIssues, canPublish: (offer || kind === "company") && blockingIssues.length === 0,
    support: !countryReview && (kind === "listing" || kind === "company" || kind === "profile") ? { type: kind, id } : null,
  };
  return dto;
}

import { jobExpiryError } from "@/lib/job-expiry";
import { localizedNotification } from "@/lib/i18n/notification-copy";
import "server-only";
import { getTranslations } from "next-intl/server";
import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { readReviewImage } from "@/lib/admin-review-media";
import { db } from "@/lib/db";
import { loadAdminReview, REVIEW_HEADERS, ReviewError } from "@/lib/admin-review-server";
import { adminReviewReason } from "@/lib/admin-review";
import { responsibleForCompany } from "@/lib/responsible-person-server";
import { isConfiguredAdmin } from '@/lib/admin-policy';

export async function releaseReviewedListing(id: string, body: Record<string, unknown>, kind: "listing" | "company_equipment" = "listing", countryReview = false) {
  const t = await getTranslations("AdminReview");
  const m = await getTranslations("OfferModeration");
  const fail = (key: string, status: number) => NextResponse.json({ error: t(key) }, { status, headers: REVIEW_HEADERS });
  try {
    // Guard runs before validation/database reads, including calls through the older endpoint.
    const review = await loadAdminReview(kind, id, countryReview);
    if (countryReview && !review.canDecide) return fail('forbidden',403);
    const action = body.action ?? (body.published === true ? "approve" : body.published === false ? "hide" : null);
    const reason = adminReviewReason(String(action), body.reason, t("approvalReasonDefault"));
    if (typeof body.revision !== "string" || !/^[a-f0-9]{64}$/.test(body.revision) || !["approve", "hide", "changes_requested", "reject"].includes(String(action)) || !reason) return fail("reviewRequired", 400);
    if (review.dto.revision !== body.revision) return fail("stale", 409);
    const listing = review.record;
    const isFundus = kind === "listing" && listing.type === "prop" && !listing.company_id
      && (listing.metadata as Record<string, unknown> | null)?.fundus_item === true;
    const notificationHref = kind === "company_equipment" ? "/company-dashboard"
      : isFundus ? `/dashboard/fundus?item=${encodeURIComponent(id)}` : "/dashboard?tab=listings";
    const warnings = [...review.dto.issues];
    if (action === "approve") {
      if (kind === "listing" && listing.type === "job") {
        const issue = jobExpiryError((listing.metadata as Record<string, unknown> | null)?.job_expiry);
        if (issue) return NextResponse.json({ error: (await getTranslations("JobExpiry"))(issue) }, { status: 422, headers: REVIEW_HEADERS });
      }
      if (!review.dto.canPublish) return fail("incomplete", 422);
      const responsibleId = (listing.responsible_person as { userId?: string } | null)?.userId;
      // Missing business details are advisory; a foreign or former contact is not.
      if (kind === "listing" && listing.company_id && responsibleId && !await responsibleForCompany(listing.responsible_person, String(listing.company_id), String(review.providerCompany?.owner_user_id ?? ""))) return fail("responsibleMismatch", 422);
      // Keep media-origin checks. A missing/corrupt original is an advisory quality issue,
      // but a foreign parent or an unavailable authorization check must still fail closed.
      for (let index = 0; index < review.images.length; index += 3) {
        await Promise.all(review.images.slice(index, index + 3).map(async (_, offset) => {
          try { await readReviewImage(review, index + offset, 480); }
          catch (error) { if (error instanceof ReviewError && error.code === "mediaError") warnings.push("mediaUnavailable"); else throw error; }
        }));
      }
    }
    const result = await db.rpc(countryReview ? 'service_review_decision' : "offer_review_transition", {
      ...(countryReview ? {p_admin:isConfiguredAdmin(review.admin.userId,process.env.ADMIN_USER_IDS)} : {}),
      p_kind: kind, p_id: id, p_expected: listing, p_provider_company: review.providerCompany, p_provider_profile: review.providerProfile,
      p_action: action, p_actor: review.admin.userId, p_reason: reason,
      p_notification: { ...localizedNotification({ title: { key: "offerTitle" }, body: { key: "offerBody_" + ({ approve: "approved", hide: "hidden", changes_requested: "changes_requested", reject: "rejected" }[String(action)]), values: { title: review.dto.title } } }), href: notificationHref },
    });
    if (result.error?.message?.startsWith("job_expiry_")) return NextResponse.json({ error: (await getTranslations("JobExpiry"))(result.error.message.slice(11)) }, { status: 422, headers: REVIEW_HEADERS });
    if(result.error?.message==="catalog_publish_limit")return NextResponse.json({error:(await getTranslations("CompanyCatalog"))("catalog_publish_limit")},{status:409,headers:REVIEW_HEADERS});
    if(result.error?.message==="catalog_busy")return fail("stale",409);
    if (result.error) return fail(countryReview && result.error.code === "42501" ? "forbidden" : "saveError", countryReview && result.error.code === "42501" ? 403 : 503);
    if (result.data === "stale") return fail("stale", 409);
    if (result.data === "not_submitted") return NextResponse.json({ error: m("notSubmitted") }, { status: 409, headers: REVIEW_HEADERS });
    if (result.data === "missing") return fail("notFound", 404);
    if (result.data !== "saved" && result.data !== "unchanged") return fail("saveError", 503);
    // Publication succeeded independently of cache invalidation. Never report a failed write after commit.
    let cacheRefreshed = true;
    try {
      for (const path of ["/", "/admin", "/locations", "/props", "/vehicles", "/jobs", review.dto.publicHref]) if (path) revalidatePath(path);
      revalidatePath("/", "layout");
      revalidateTag("listings", { expire: 0 });
    } catch { cacheRefreshed = false; console.error("[admin-review] cache revalidation failed after saved transition"); }
    return NextResponse.json({ success: true, published: action === "approve", moderation_status: ({ approve: "approved", hide: "hidden", changes_requested: "changes_requested", reject: "rejected" }[String(action)]), warnings: action === "approve" ? [...new Set(warnings)] : [], cacheRefreshed }, { headers: REVIEW_HEADERS });
  } catch (error) { return fail(error instanceof ReviewError ? error.code : "saveError", error instanceof ReviewError ? error.status : 503); }
}

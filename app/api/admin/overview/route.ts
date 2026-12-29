import { PLACE_REVIEW_TABLES } from "@/lib/admin-attention";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/requireAdmin";
import { NextResponse } from "next/server";
import { getTranslations as getResponseTranslations } from "next-intl/server";

type CountFilter = { op: "eq" | "in" | "gt"; column: string; value: string | boolean | string[] };

async function countRows(table: string, filter?: CountFilter) {
  let query = db.from(table).select("*", { count: "exact", head: true });
  if (table === "listings") query = query.or("metadata->>fundus_item.is.null,moderation_status.neq.draft,published.eq.true");
  const result = !filter
    ? await query
    : filter.op === "eq"
      ? await query.eq(filter.column, filter.value as string | boolean)
      : filter.op === "in"
        ? await query.in(filter.column, filter.value as string[])
        : await query.gt(filter.column, filter.value as string);
  const { count, error } = result;
  if (error) throw new Error(`Admin overview ${table}: ${error.message}`);
  return count ?? 0;
}

async function attentionCounts(editorId?: string) {
  const [pendingReports, pendingVerifications, companyClarifications, pendingOffers, legacyOffers] = await Promise.all([
    countRows("reports", { op: "eq", column: "status", value: "pending" }),
    countRows("verification_requests", { op: "eq", column: "status", value: "pending" }),
    countRows("admin_company_membership_clarifications"),
    editorId ? countRows("listings", { op: "eq", column: "moderation_status", value: "pending" }) : Promise.resolve(0),
    editorId ? countRows("listings", { op: "eq", column: "moderation_status", value: "legacy_review_required" }) : Promise.resolve(0),
  ]);
  if (!editorId) return { pendingReports, pendingVerifications, companyClarifications };
  const pendingProjects = db.from("project_drafts").select("*", { count: "exact", head: true })
    .is("source_project_id", null).is("published_project_id", null).eq("review_status", "pending");
  const [projects, pendingEquipment, legacyEquipment, pendingOrganizations, pendingArticles, pendingApps, spotlight, places] = await Promise.all([
    pendingProjects,
    countRows("company_equipment", { op: "eq", column: "moderation_status", value: "pending" }),
    countRows("company_equipment", { op: "eq", column: "moderation_status", value: "legacy_review_required" }),
    countRows("organizations", { op: "eq", column: "moderation_status", value: "submitted" }),
    countRows("organization_entries", { op: "eq", column: "moderation_status", value: "submitted" }),
    countRows("app_catalog_entries", {op:"eq",column:"status",value:"pending"}),
    // Count only submitted work through the same authorized queue as the review desk.
    db.rpc("focus_queue", { p_actor: editorId, p_editor: true }, { count: "exact", head: true }).eq("status", "new"),
    Promise.all(PLACE_REVIEW_TABLES.map(async table => [`places_${table}`, await countRows(table, { op: "eq", column: "place_status", value: "pending" })] as const)),
  ]);
  if (projects.error) throw new Error("Admin overview project reviews unavailable");
  return { pendingReports, pendingVerifications, companyClarifications, pendingOffers, legacyOffers,
    pendingSpotlight: spotlight.error ? undefined : spotlight.count ?? undefined,
    pendingProjects: projects.count ?? 0, pendingEquipment, legacyEquipment, pendingOrganizations, pendingArticles, pendingApps, ...Object.fromEntries(places) };
}

export async function GET(request: Request) {
  const tResponse = await getResponseTranslations();
  const startedAt = performance.now();
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  const authorizedAt = performance.now();
  try {
    if (new URL(request.url).searchParams.get("summary") === "attention") {
      const counts = await attentionCounts();
      return NextResponse.json({ counts }, { headers: { "Cache-Control": "private, no-store", "Server-Timing": `auth;dur=${(authorizedAt - startedAt).toFixed(1)}, database;dur=${(performance.now() - authorizedAt).toFixed(1)}` } });
    }
    const recentListingsPromise = db.from("listings")
      .select("id, company_id, type, title, city, price, published, moderation_status, created_at")
      .or("metadata->>fundus_item.is.null,moderation_status.neq.draft,published.eq.true")
      .order("created_at", { ascending: false }).limit(6)
      .then(({ data, error }) => {
        if (error) throw new Error(`Admin overview recent listings: ${error.message}`);
        return data ?? [];
      });
    const [
      profiles, companies, listings, activeListings, draftListings, locations, jobs, animals,
      crew, marketplace, services, projects, attention,
      bookings, reviews, communityPosts, applications, recentListings,
    ] = await Promise.all([
      countRows("profiles"),
      countRows("companies"),
      countRows("listings"),
      countRows("listings", { op: "eq", column: "published", value: true }),
      countRows("listings", { op: "eq", column: "published", value: false }),
      countRows("listings", { op: "eq", column: "type", value: "location" }),
      countRows("listings", { op: "eq", column: "type", value: "job" }),
      countRows("listings", { op: "eq", column: "type", value: "animal" }),
      countRows("listings", { op: "eq", column: "type", value: "creator" }),
      countRows("listings", { op: "in", column: "type", value: ["prop", "vehicle"] }),
      countRows("listings", { op: "eq", column: "type", value: "service" }),
      countRows("projects"),
      attentionCounts(admin.userId),
      countRows("bookings"),
      countRows("reviews"),
      countRows("community_posts", { op: "gt", column: "expires_at", value: new Date().toISOString() }),
      countRows("applications"),
      recentListingsPromise,
    ]);

    return NextResponse.json({
      counts: {
        profiles, companies, listings, activeListings, draftListings, locations, jobs, animals,
        crew, marketplace, services, projects, ...attention,
        bookings, reviews, communityPosts, applications,
      },
      recentListings: recentListings ?? [],
    }, { headers: { "Cache-Control": "private, no-store", "Server-Timing": `auth;dur=${(authorizedAt - startedAt).toFixed(1)}, database;dur=${(performance.now() - authorizedAt).toFixed(1)}` } });
  } catch (error) {
    console.error("[admin] overview failed", error);
    return NextResponse.json({ error: tResponse('System.m_10b8cf9a5b3f') }, { status: 503 });
  }
}

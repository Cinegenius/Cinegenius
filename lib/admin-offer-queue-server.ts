import type { AdminQueueOffer } from "./admin-queue-decision";
import "server-only";
import { db } from "@/lib/db";
import { REVIEW_SOURCES, reviewImages, reviewObject, reviewPath, type ReviewRecord } from "@/lib/admin-review";
import { presentAdminReview, ReviewError, reviewProviderId } from "@/lib/admin-review-server";
import { servicePublicRoutes } from "@/lib/managed-services-server";

type OfferKind = "listing" | "company_equipment";
const pageSize = 30;
const text = (value: unknown) => typeof value === "string" && value.trim() ? value : null;
function amount(value: unknown) {
  if (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value)) value = Number(value);
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function providers(table: "companies" | "profiles", keys: (string | null)[]) {
  const result = new Map<string, ReviewRecord>();
  const ids = [...new Set(keys.filter((id): id is string => id !== null))];
  if (!ids.length) return result;
  const key = table === "companies" ? "id" : "user_id";
  // Full records are needed for the very same stale-decision check as the single review.
  const { data, error } = await db.from(table).select("*").in(key, ids);
  if (error) throw new ReviewError("loadError", 503);
  for (const row of data ?? []) result.set(row[key], row);
  return result;
}

/** Called only after requireAdmin (including the admin password) in the reviews route. */
export async function loadPendingOffers(kind: OfferKind, page: number, company: string | null, input: string) {
  const { table } = REVIEW_SOURCES[kind];
  const search = input.trim().slice(0, 80).replaceAll("*", " ").replaceAll("\0", " ").trim();
  // Empty embed filters the parent before counting and paging, without changing its revision.
  const columns = search ? `*,company_match:companies!${table}_company_id_fkey()` : "*";
  function pending(head = false) {
    let query = db.from(table).select(columns, { count: "exact", head }).eq("moderation_status", "pending");
    if (company) query = query.eq("company_id", company);
    if (search) {
      // Escape LIKE metacharacters, then quote the value inside PostgREST's raw OR grammar.
      const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
      const quoted = `"${pattern.replace(/["\\]/g, "\\$&")}"`;
      const fields = kind === "company_equipment" ? ["name", "catalog_reference"] : ["title"];
      const filters = fields.map(field => `${field}.ilike.${quoted}`);
      query = query.ilike("company_match.name", pattern).or([...filters, "company_match.not.is.null"].join(","));
    }
    return query;
  }
  const offset = (page - 1) * pageSize;
  const result = await pending().order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(offset, offset + pageSize - 1);
  let total = result.count;
  if (result.error) {
    // Reviewing the last item on a page can move the requested offset past the end.
    if (page === 1 || result.error.code !== "PGRST103") throw new ReviewError("loadError", 503);
    const count = await pending(true);
    if (count.error) throw new ReviewError("loadError", 503);
    total = count.count;
  }
  if (total === null) throw new ReviewError("loadError", 503);
  const records = (result.data ?? []) as unknown as ReviewRecord[];
  const [companies, routes] = await Promise.all([
    providers("companies", [company, ...records.map(record => text(record.company_id))]),
    kind === "listing" && records.length ? servicePublicRoutes(records.map(record => String(record.id))) : [],
  ]);
  const byListing = new Map(routes.map(route => [route.listing_id, route]));
  const sources = records.map(record => {
    const companyId = text(record.company_id);
    const providerCompany = companyId ? companies.get(companyId) ?? null : null;
    return { record, companyId, providerCompany, userId: reviewProviderId(kind, record, providerCompany) };
  });
  const profiles = await providers("profiles", sources.map(source => source.userId));
  const rows = sources.map(({ record, companyId, providerCompany, userId }) => {
    const id = String(record.id);
    const dto = presentAdminReview({
      kind, id, record, images: reviewImages(kind, record), providerCompany,
      providerProfile: userId ? profiles.get(userId) ?? null : null, serviceRoute: byListing.get(id),
    });
    const metadata = kind === "listing" ? reviewObject(record.metadata) : {};
    const marketplace = reviewObject(metadata.marketplace);
    const offer: AdminQueueOffer = {
      revision: dto.revision, companyId, provider: dto.provider.name,
      reference: text(record.catalog_reference), description: text(record.description), category: text(record.category),
      quantity: amount(record.quantity ?? marketplace.quantity),
      priceDay: amount(record.price_day ?? marketplace.rent_price), salePrice: amount(record.catalog_sale_price ?? marketplace.sale_price),
      currency: text(record.currency ?? metadata.price_currency), unit: text(record.catalog_rent_unit ?? marketplace.unit),
      images: dto.images.map(image => image.src), issues: dto.issues, blockingIssues: dto.blockingIssues,
      canPublish: dto.canPublish, available: typeof record.available === "boolean" ? record.available : null,
    };
    return { id, title: dto.title, href: reviewPath(kind, id), moderation_status: "pending", draftState: null, published: dto.published, offer };
  });
  const companyName = company ? text(companies.get(company)?.name) : null;
  return { rows, total, pageSize, ...(companyName ? { companyName } : {}) };
}

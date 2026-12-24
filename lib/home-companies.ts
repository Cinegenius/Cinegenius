import "server-only";
import { db } from "@/lib/db";
import { collectFacetRows } from "@/lib/browse-facets";
import { homeCompanyLogo, selectHomeCompanies } from "@/lib/home-company-selection";
import type { BrowsePlace } from "@/lib/browse-geography";

export async function homeCompanies(now: number, preferred: BrowsePlace | null = null) {
  const signal = AbortSignal.timeout(8000);
  // Check the logo before regional rotation. One reserve per visible slot can
  // replace a withdrawn card or a failed image without requesting more pages.
  const pool = await collectFacetRows<{ id: string; place_country_code: string | null; logo_url: string | null }>((from, to) =>
    db.from("companies").select("id,place_country_code,logo_url").eq("published", true)
      .order("id").range(from, to).abortSignal(signal),
  );
  const chosen = selectHomeCompanies(pool, now, preferred, 12);
  if (!chosen.length) return { data: [], error: null };
  // Recheck publication rather than reusing a cached visibility decision.
  const result = await db.from("companies").select("id,slug,name,logo_url,logo_background,city,categories")
    .in("id", chosen.map(row => row.id)).eq("published", true).abortSignal(signal);
  const byId = new Map((result.data ?? []).map(row => [row.id, row]));
  return { ...result, data: result.error ? [] : chosen.flatMap(row => {
    const card = byId.get(row.id);
    const logo = homeCompanyLogo(card?.logo_url);
    return card && logo ? [{ ...card, logo_url: logo }] : [];
  }) };
}

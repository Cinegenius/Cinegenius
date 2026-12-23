import "server-only";
import { db } from "@/lib/db";
import { companyVideoPosters, parseCompanyVideos, type CompanyVideo } from "@/lib/company-video";

/** A single ledger lookup for all clips. The write trigger locks the same rows
 * before binding and checks the private Storage catalogue in the transaction. */
async function canPersist(next: CompanyVideo[], previous: CompanyVideo[], userId: string, scope: "company" | "profile", parent?: string): Promise<boolean> {
  if (!userId || !parseCompanyVideos(next)) return false;
  if (!next.length) return true;
  const posters = companyVideoPosters(next);
  const retained = new Set(companyVideoPosters(previous));
  const { data, error } = await db.from("media_assets")
    .select("reference_url,owner_user_id,source_type,source_id,portfolio_clip_scope,portfolio_clip_sha256")
    .in("reference_url", posters);
  if (error || !data || data.length !== posters.length) return false;
  const hashes = new Map<string, string>();
  for (const asset of data) {
    if (!asset.portfolio_clip_sha256 || asset.portfolio_clip_scope !== scope ||
        (scope === "profile" && asset.owner_user_id !== userId)) return false;
    if (asset.source_type === null && asset.source_id === null) {
      if (asset.owner_user_id !== userId) return false;
    } else if (!parent || asset.source_type !== scope || asset.source_id !== parent ||
        !retained.has(asset.reference_url)) return false;
    hashes.set(asset.reference_url, asset.portfolio_clip_sha256);
  }
  return posters.every(p => hashes.has(p)) &&
    next.every(item => !item.before || hashes.get(item.before) !== hashes.get(item.after));
}

export function canPersistCompanyVideos(next: CompanyVideo[], previous: CompanyVideo[], userId: string, companyId?: string): Promise<boolean> {
  return canPersist(next, previous, userId, "company", companyId);
}

export function canPersistProfileVideos(next: CompanyVideo[], previous: CompanyVideo[], userId: string): Promise<boolean> {
  return canPersist(next, previous, userId, "profile", userId);
}

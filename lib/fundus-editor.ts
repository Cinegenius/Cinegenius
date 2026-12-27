import { FUNDUS_ACCESS, FUNDUS_CATEGORIES, FUNDUS_MODES, FUNDUS_UUID, MAX_FUNDUS_BATCH, itemSpecs, type FundusDraft } from "./fundus";
import { isOwnedProtectedMedia } from "./protected-media";
import { isCurrencyCode } from "./currency";

type PhotoRow = { id: string; title: string; image: string; requestId: string };
export type FundusWork = { item: FundusDraft; requestId: string; separate: boolean; rows: PhotoRow[] };

export function pendingItems(work: FundusWork): {item: FundusDraft; requestId: string}[] {
  if (!work.separate) return [{ item: work.item, requestId: work.requestId }];
  return work.rows.map(({id, title, image, requestId}) => ({
    requestId,
    item: { ...work.item, id, title, revision: 0, visibility: "private", mode: "display", images: [image],
      city: "", selectedCityId: undefined, sale: "", rent: "" },
  }));
}

// Recovery copies can be incomplete. Never restore another account's images,
// the wrong section, an older revision or rows already committed in a batch.
export function restoreFundusWork(base: FundusWork, saved: Record<string, unknown>, owner: string, completed: Set<string>) {
  const {item, requestId, separate, rows} = saved as FundusWork;
  const validId = (id: unknown) => typeof id === "string" && FUNDUS_UUID.test(id);
  const validImage = (url: unknown) => typeof url === "string" && isOwnedProtectedMedia(url,owner)
    && url.startsWith("/api/media/" + owner + "/") && !url.includes("?");
  if (!item || !validId(item.id) || !validId(requestId) || item.revision !== base.item.revision ||
      (item.revision ? item.id !== base.item.id || separate : completed.has(item.id)) ||
      item.kind !== base.item.kind || typeof separate !== "boolean" ||
      (item.category !== "" && FUNDUS_CATEGORIES.get(item.category) !== item.kind) ||
      !FUNDUS_MODES.includes(item.mode) || !FUNDUS_ACCESS.includes(item.visibility) || !isCurrencyCode(item.currency) ||
      ![item.title,item.description,item.collection,item.storage,item.city,item.sale,item.rent].every(v => typeof v === "string") ||
      (item.selectedCityId !== undefined && typeof item.selectedCityId !== "string") ||
      !item.specs || typeof item.specs !== "object" || !Array.isArray(item.images) ||
      item.images.length > (separate ? 0 : 10) || !item.images.every(validImage) ||
      !Array.isArray(rows) || rows.length > (separate ? MAX_FUNDUS_BATCH : 0) ||
      rows.some(r => !r || !validId(r.id) || !validId(r.requestId) || typeof r.title !== "string" || !validImage(r.image))) return base;
  const pending = rows.filter(r => !completed.has(r.id));
  if (rows.length && !pending.length) return base;
  return { item: {...item, specs:itemSpecs(item.kind,item.specs)}, requestId, separate, rows:pending };
}

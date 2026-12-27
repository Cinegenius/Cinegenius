import { DEPARTMENTS, marketplaceCategory } from "./marketplaceCategories";
import { isCurrencyCode } from "./currency";
import { isOwnedProtectedMedia, protectedMediaKey } from "./protected-media";
import { marketplaceDraft, marketplaceMetadataPatch, marketplaceSpecFields, validateMarketplaceOffer } from "./marketplace-offer";

export const FUNDUS_FIELDS = {
  costume: ["size", "color", "era", "material", "dimensions"],
  props: ["dimensions", "material", "era", "quantity", "color"],
  equipment: ["manufacturer", "model", "power", "mount", "quantity"],
} as const;
export type FundusKind = keyof typeof FUNDUS_FIELDS;
export type FundusSpec = typeof FUNDUS_FIELDS[FundusKind][number];
export const FUNDUS_KINDS = Object.keys(FUNDUS_FIELDS) as FundusKind[];
export const FUNDUS_MODES = ["display", "crew", "rent", "sale", "both"] as const;
export const FUNDUS_ACCESS = ["private", "profile", "marketplace"] as const;
export type PublicFundusItem = {
  id: string; title: string; description: string; category: string; collection: string; images: string[];
  kind: FundusKind; mode: typeof FUNDUS_MODES[number]; listingId: string | null; priceLabel?: string;
  specs: Partial<Record<FundusSpec, string>>;
};
export type FundusDraft = Omit<PublicFundusItem, "listingId" | "priceLabel"> & {
  revision: number; visibility: typeof FUNDUS_ACCESS[number]; storage: string; city: string;
  selectedCityId?: string; currency: string; rent: string; sale: string;
};
export type ManagedFundusItem = FundusDraft & { published: boolean };
export const FUNDUS_UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const MAX_FUNDUS_BATCH = 30;
export function fundusKind(category: string): FundusKind | null {
  const department = marketplaceCategory(category, "prop")?.department;
  if (!department || department === "dienstleistungen" || department === "fahrzeuge") return null;
  return department === "kostuem" ? "costume" : department === "requisiten" ? "props" : "equipment";
}
export const FUNDUS_CATEGORIES = new Map(DEPARTMENTS.flatMap(d => d.groups.map(g => [g.id, fundusKind(g.id)] as const)));
export function newFundusDraft(kind: FundusKind, id: string): FundusDraft {
  return {
    kind, id, title: "", description: "", images: [], collection: "", storage: "", mode: "display",
    category: kind === "costume" ? "kostuem-kleidung" : kind === "props" ? "requisiten-hand" : "",
    specs: {}, visibility: "private", city: "", rent: "", sale: "", currency: "EUR", revision: 0,
  };
}
function text(value: unknown, max: number) {
  return typeof value === "string" && value.length <= max && !value.includes(String.fromCharCode(0));
}
function amount(value: string) {
  return !value || (/^\d{1,7}([.,]\d{1,2})?$/.test(value) && Number(value.replace(",", ".")) > 0 && Number(value.replace(",", ".")) <= 1_000_000);
}
export function itemSpecs(kind: FundusKind, input: Record<string, unknown>) {
  return Object.fromEntries(FUNDUS_FIELDS[kind].flatMap(key => {
    const raw = input[key];
    return typeof raw === "string" && raw.trim() ? [[key, raw.trim().slice(0, 120)]] : [];
  }));
}
export function parseFundusDraft(value: unknown, owner: string): FundusDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const d = value as FundusDraft;
  if (!text(d.id, 36) || !FUNDUS_UUID.test(d.id) || !Number.isSafeInteger(d.revision) || d.revision < 0 ||
      !FUNDUS_KINDS.includes(d.kind) || FUNDUS_CATEGORIES.get(d.category) !== d.kind ||
      !FUNDUS_ACCESS.includes(d.visibility) || !FUNDUS_MODES.includes(d.mode) ||
      !text(d.title, 120) || !d.title.trim() || !text(d.description, 1500) || !text(d.collection, 80) ||
      !text(d.storage, 180) || !text(d.city, 210) || !isCurrencyCode(d.currency) ||
      (d.selectedCityId !== undefined && !text(d.selectedCityId, 100)) ||
      !text(d.sale, 12) || !text(d.rent, 12) || !amount(d.sale) || !amount(d.rent) ||
      !Array.isArray(d.images) || !d.images.length || d.images.length > 10 || new Set(d.images).size !== d.images.length ||
      !d.images.every(url => typeof url === "string" && isOwnedProtectedMedia(url, owner) &&
        !url.includes("?") && protectedMediaKey(url)?.startsWith(owner + "/")) ||
      !d.specs || typeof d.specs !== "object" || Array.isArray(d.specs) ||
      Object.entries(d.specs).some(([key, v]) => !(FUNDUS_FIELDS[d.kind] as readonly string[]).includes(key) || !text(v, 120)) ||
      (d.specs.quantity && !/^[1-9]\d{0,5}$/.test(d.specs.quantity))) return null;
  if (d.visibility === "marketplace" && (!d.city.trim() || d.mode === "display" || d.mode === "crew")) return null;
  return {
    id: d.id, revision: d.revision, title: d.title.trim(), description: d.description.trim(), kind: d.kind,
    category: d.category, collection: d.collection.trim(), storage: d.storage.trim(), visibility: d.visibility,
    images: d.images, mode: d.mode, specs: itemSpecs(d.kind, d.specs), currency: d.currency,
    city: d.visibility === "marketplace" ? d.city.trim() : "",
    ...(d.visibility === "marketplace" && d.selectedCityId ? {selectedCityId:d.selectedCityId} : {}),
    rent: ["rent","both"].includes(d.mode) ? d.rent.replace(",", ".") : "",
    sale: ["sale","both"].includes(d.mode) ? d.sale.replace(",", ".") : "",
  };
}

// Only the commerce fields enter the existing listing envelope. Shelf, collection
// and access settings never come from untrusted generic listing metadata.
export function fundusOffer(d: FundusDraft) {
  const draft = marketplaceDraft(d.category);
  const values = draft.values;
  values.mode = d.mode === "display" || d.mode === "crew" ? "rent" : d.mode;
  values.currency = d.currency;
  for (const key of ["manufacturer", "model", "quantity"] as const) values[key] = d.specs[key] ?? "";
  for (const key of ["rent", "sale"] as const) {
    values[key + "_mode"] = d[key] ? "fixed" : "request";
    values[key + "_price"] = d[key];
  }
  const fields = marketplaceSpecFields(d.category);
  draft.specsByCategory[d.category] = Object.fromEntries(Object.entries(d.specs).filter(([k]) => fields.includes(k)));
  const metadata = { ...marketplaceMetadataPatch(draft), fundus_item: true };
  if (validateMarketplaceOffer(d.category, "prop", metadata.marketplace)) return null;
  return metadata;
}

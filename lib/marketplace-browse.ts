import { catalogItemHref } from "./company-catalog";
import { matchesBrowsePlace, type BrowseRadius } from "./browse-radius";
import { placeSearchMatches } from "./places/core";
import { DEPARTMENTS, groupValues, marketplaceCategory, marketplaceBrowseSection, marketplaceDepartmentIds } from "./marketplaceCategories";

export const MARKETPLACE_PAGE_SIZE = 24;

/** Only catalogue filters may be part of the request URL. Never retry private text over GET. */
export function requestMarketplacePage(params: URLSearchParams, signal: AbortSignal, request: typeof fetch) {
  const options = { signal, referrerPolicy: "origin" as const };
  if (!params.has("q") && !params.has("cityText")) return request(`/api/listings?${params}`, options);
  return request("/api/listings/search", {
    ...options, method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.fromEntries(params)),
  });
}
export type MarketplaceSort = "featured" | "price-asc" | "price-desc";
export type MarketplaceOfferFilter = "alle" | "miete" | "kauf" | "dienstleistung";

/** Keep a child filter visible by resolving its parent, and reject mismatched paths. */
export function marketplaceCategorySelection(department: string | null, subcategory: string | null) {
  const parent = marketplaceDepartmentIds(department)?.join(",");
  const child = marketplaceCategory(subcategory);
  const childId = child?.subcategory ?? "";
  const departmentId = parent || (childId ? child?.department : null);
  return {
    department: departmentId ?? null,
    subcategory: childId && child?.department === departmentId ? childId : "",
  };
}

export function readMarketplaceBrowseState(params: Pick<URLSearchParams, "get">) {
  const category = marketplaceCategorySelection(params.get("dept"), params.get("sub"));
  const offer = params.get("offer");
  const sort = params.get("sort");
  return {
    ...category,
    query: params.get("q") ?? "",
    provider: params.get("provider") === "company" ? "company" : params.get("provider") === "private" ? "private" : "all",
    offer: (offer === "miete" || offer === "kauf" || offer === "dienstleistung" ? offer : "alle") as MarketplaceOfferFilter,
    sort: (sort === "price-asc" || sort === "price-desc" ? sort : "featured") as MarketplaceSort,
    view: params.get("view") === "map" ? "map" as const : params.get("view") === "list" ? "list" as const : "grid" as const,
  };
}

/** Public API rows and the initial page must project the same offer metadata. */
export function marketplaceCardData(row: Record<string, unknown>) {
  const metadata = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
    ? row.metadata as Record<string, unknown> : {};
  const meta: Record<string, unknown> = { ...metadata };
  for (const key of ["marketplace", "price_currency", "rental_type", "price_on_request", "price_negotiable", "condition", "delivery", "focal_point"] as const) {
    if (row[key] !== undefined) meta[key] = row[key];
  }
  const offer = meta.marketplace && typeof meta.marketplace === "object" && !Array.isArray(meta.marketplace)
    ? meta.marketplace as Record<string, unknown> : null;
  const mode = offer?.mode;
  // A company service lives in its public profile. Ordinary service advertisements
  // keep their own listing page, even when the advertiser is a company.
  const fromCatalog = row.catalog_source === "company_catalog";
  const companyService = fromCatalog && mode === "service";
  const slug = typeof row.company_slug === "string" ? row.company_slug.trim() : "";
  let href: string | undefined;
  if (fromCatalog) {
    href = !slug || slug === "." || slug === ".." ? "/companies" : companyService
      ? `/companies/${encodeURIComponent(slug)}#service-${encodeURIComponent(String(row.id))}`
      : catalogItemHref(slug, String(row.id));
  }
  const rentalType = mode === "service" ? "dienstleistung" : mode === "both" ? "beides" : mode === "sale" ? "kauf" : mode === "rent" ? "miete" : meta.rental_type;
  const focal = meta.focal_point;
  return {
    ...row,
    lat: typeof row.lat === "number" ? row.lat : null, lng: typeof row.lng === "number" ? row.lng : null,
    id: String(row.id), title: String(row.title ?? ""), type: String(row.type ?? "prop"),
    category: String(row.category ?? ""), location: String(row.city ?? ""),
    dailyRate: Number(row.price) || 0, image: String(row.image_url ?? ""),
    href, companyService,
    vendor: typeof row.vendor_name === "string" ? row.vendor_name : "", condition: mode !== "service" && typeof meta.condition === "string" ? meta.condition : "",
    era: null, delivery: mode !== "service" && (meta.delivery === true || (Array.isArray(offer?.fulfilment) && offer.fulfilment.includes("delivery"))),
    rentalType: (rentalType === "kauf" || rentalType === "beides" || rentalType === "dienstleistung" ? rentalType : "miete") as "miete" | "kauf" | "beides" | "dienstleistung",
    focalPoint: focal && typeof focal === "object" && typeof (focal as { x?: unknown }).x === "number" && typeof (focal as { y?: unknown }).y === "number" ? focal as { x: number; y: number } : null,
    meta, ownerId: typeof row.user_id === "string" ? row.user_id : undefined,
  };
}

/** Vehicle type takes precedence over inconsistent old category labels. */
export function marketplaceSectionKey(row: {type?: string; category: string}): string {
  return marketplaceBrowseSection(row.category, row.type);
}


export type MarketplaceFacet = {
  category: string; type: string; rentalType: string; provider_kind?: string; price_currency?: string;
};
type FacetFilters = {
  departments: string[]; subcategory: string; offer: MarketplaceOfferFilter; provider: string; currency: string;
  place: { country: string; region: string; city: string }; cityText: string; radius: BrowseRadius | null;
};

/** The caller supplies the full search pool, including results beyond the
 * current page. Each control is evaluated against all other controls. */
export function marketplaceFacetChoices<T extends MarketplaceFacet>(rows: T[], filters: FacetFilters) {
  const { departments, subcategory, offer, provider, currency, place, cityText, radius } = filters;
  const group = subcategory && DEPARTMENTS.flatMap(dept => dept.groups).find(item => item.id === subcategory);
  const groupCategories = group ? new Set(groupValues(group)) : null;
  const categories: T[] = [], places: T[] = [];
  const providers = new Set<string>(), currencies = new Set<string>(), offers = new Set<string>();
  if (provider !== "all") providers.add(provider);
  if (currency) currencies.add(currency);
  if (offer !== "alle") offers.add(offer);
  for (const row of rows) {
    const kind = row.provider_kind ?? "private", code = row.price_currency ?? "EUR";
    const section = marketplaceBrowseSection(row.category);
    const categoryMatch = groupCategories ? groupCategories.has(row.category) : !departments.length
      || (row.type === "vehicle" && departments.includes("fahrzeuge"))
      || ((section !== "__other" || row.type === "prop") && departments.includes(section));
    const offerMatch = offer === "alle" || row.rentalType === offer || (row.rentalType === "beides" && offer !== "dienstleistung");
    const providerMatch = provider === "all" || provider === kind;
    const currencyMatch = !currency || code === currency;
    if (categoryMatch && offerMatch && providerMatch && currencyMatch) places.push(row);
    if (!matchesBrowsePlace(row, place, radius) || (cityText && !radius && !placeSearchMatches(row, cityText))) continue;
    if (offerMatch && providerMatch && currencyMatch) categories.push(row);
    if (!categoryMatch) continue;
    if (offerMatch && currencyMatch) providers.add(kind);
    if (offerMatch && providerMatch) currencies.add(code);
    if (providerMatch && currencyMatch) {
      if (row.rentalType === "beides") { offers.add("miete"); offers.add("kauf"); }
      else offers.add(row.rentalType);
    }
  }
  return { categories, places, providers, currencies, offers };
}

/** Commit a search's dimensions only after every page succeeds. A stale or
 * partial response must never remove valid options from the directory. */
export async function readMarketplaceSearchFacets(
  query: string, signal: AbortSignal, request: typeof fetch,
): Promise<MarketplaceFacet[]> {
  const unique = new Map<string, MarketplaceFacet>();
  const limit = 100;
  let total: number | undefined;
  for (let page = 1; ; page++) {
    signal.throwIfAborted();
    const params = new URLSearchParams({ marketplace: "1", facets: "1", q: query, limit: String(limit), page: String(page) });
    const response = await requestMarketplacePage(params, signal, request);
    if (!response.ok) throw new Error("marketplace_facets_unavailable");
    const result = await response.json();
    signal.throwIfAborted();
    if (result.facets !== true || result.page !== page || result.limit !== limit || !Number.isSafeInteger(result.count)
      || result.count < 0 || (total !== undefined && result.count !== total) || !Array.isArray(result.data)
      || result.data.length !== Math.min(limit, result.count - (page - 1) * limit)) {
      throw new Error("incomplete_marketplace_facets");
    }
    total = result.count;
    for (const row of result.data) {
      if (!row || typeof row.category !== "string" || !["prop","vehicle"].includes(row.type)
        || typeof row.rentalType !== "string" || typeof row.price_currency !== "string" || !["company","private"].includes(row.provider_kind)) {
        throw new Error("invalid_marketplace_facet");
      }
      unique.set(JSON.stringify(row), row);
    }
    if (page * limit >= result.count) return [...unique.values()];
  }
}

/** Use catalogue IDs, including legacy aliases. Never guess a category from the item title. */
export function marketplaceSubsections<T extends {category:string}>(rows: T[], department:string) {
  const order=DEPARTMENTS.find(d=>d.id===department)?.groups.map(group=>group.id) ?? [];
  const buckets=new Map<string,T[]>();
  for (const row of rows) {
    const category=marketplaceCategory(row.category);
    const id=category?.department===department && category.subcategory ? category.subcategory : "__other";
    const bucket=buckets.get(id);
    if (bucket) bucket.push(row);
    else buckets.set(id,[row]);
  }
  return [...order,"__other"].flatMap(id=>{
    const entries=buckets.get(id);
    return entries ? [{id,rows:entries}] : [];
  });
}

/** Save the parent before useViewState writes the child selection into the current entry. */
export function pushMarketplaceSection(browser:Window, path:string, filters:URLSearchParams, department:string, subcategory="") {
  if (browser.location.pathname!==path) return;
  const params=new URLSearchParams(filters);
  params.delete("q"); params.delete("cityText");
  params.set("dept",department);
  if (subcategory) params.set("sub",subcategory);
  else params.delete("sub");
  const next=path+"?"+params;
  if (next===path+browser.location.search) return;
  try {
    const parent = new URLSearchParams(browser.location.search);
    parent.delete("q"); parent.delete("cityText");
    browser.history.pushState({...browser.history.state,marketplaceParent:parent.size ? path+"?"+parent : path},"",next);
  } catch { /* If history storage is unavailable the filter itself remains usable. */ }
}

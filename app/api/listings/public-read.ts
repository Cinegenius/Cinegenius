import { directorySections, readDirectorySections, OFFER_DIRECTORY_PREVIEW_SIZE } from "@/lib/directory-sections";
import { isCurrencyCode } from "@/lib/currency";
import { publicCompanyOfferPoints } from "@/lib/marketplace-company-locations";
import { PLACE_COLUMNS, legacyPlaceQuery } from "@/lib/places/core";
import { geographicPage, geographicTop, prioritizeGeographically } from "@/lib/browse-geography";
import { preferredBrowsePlace } from "@/lib/browse-preference-server";
import { publicMapPoint } from "@/lib/places/public-map-point";
import { placeReadFields, placeSearchFilter } from "@/lib/places/catalog";
import { placeCitySearchAliases } from "@/lib/places/core";
import { DEPARTMENTS, ALL_VALUES, MARKETPLACE_SECTION_ORDER, marketplaceBrowseSection, marketplaceFilterValues, deptValues, groupValues, marketplaceDepartmentIds, marketplaceSearchCategories } from "@/lib/marketplaceCategories";
import { getTranslations, getLocale } from "next-intl/server";
import { listingPriceLabel } from "@/lib/listing-price";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";

// Public callers only need fields used by listings and search cards. Keep
// internal ownership IDs, arbitrary metadata and private availability data on
// authenticated owner endpoints.
const LISTING_COLS_PUBLIC =
  "place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,id, type, category, title, description, price, city, image_url, published, extra_images, created_at, price_currency:metadata->>price_currency, price_negotiable:metadata->price_negotiable, price_on_request:metadata->price_on_request, rental_type:metadata->>rental_type, marketplace:metadata->marketplace, condition:metadata->>condition, delivery:metadata->delivery, focal_point:metadata->focal_point";

function privateNoStoreJson(body: unknown, status = 200) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

type PublicRow = Record<string, unknown>;
type WindowRange = { from: number; to: number } | null;
const knownCategories = new Set(ALL_VALUES);

/**
 * Sending every catalogue value in one PostgREST query can exceed the request
 * line limit. Keep all publication, place, text and sort predicates in the DB.
 * On large unions, finish the exact category check in order, before counting
 * and slicing. Retain at most the requested page and stop early for previews.
 */
async function categoryPage(
  readBatch: (start: number, end: number) => PromiseLike<{data: PublicRow[] | null; error: {message?: string} | null}>,
  matches: (row: PublicRow) => boolean,
  range: WindowRange,
  exact: boolean,
) {
  const data: PublicRow[] = [];
  const size = 250;
  let count = 0;
  for (let start = 0; ; start += size) {
    const result = await readBatch(start, start + size - 1);
    if (result.error || !result.data) return { data: null, count: null, error: result.error ?? { message: "directory_unavailable" } };
    for (const row of result.data) {
      if (!matches(row)) continue;
      if (range && count >= range.from && count <= range.to) data.push(row);
      count++;
      if (!exact && range && count > range.to) return { data, count, error: null };
    }
    if (result.data.length < size) return { data, count, error: null };
  }
}

/** Shared public read. There is deliberately no owner/editor branch in this function. */
export async function readPublicListings(params: URLSearchParams) {
  const currencyInput = params.get("currency");
  if (currencyInput && !isCurrencyCode(currencyInput)) return privateNoStoreJson({error:(await getTranslations())("Regional.invalidCurrency")},400);
  const currency = currencyInput || (["price-asc", "price-desc"].includes(params.get("sort") ?? "") ? "EUR" : "");
  const type  = params.get("type");
  const page  = Math.max(1, (parseInt(params.get("page")  ?? "1",  10)||1));
  const limit = Math.min(100, Math.max(1, (parseInt(params.get("limit") ?? "50", 10)||50)));
  const from  = (page - 1) * limit;
  const to    = from + limit - 1;

  const marketplaceOnly=params.get("marketplace")==="1";
  const department=params.get("dept");const subcategory=params.get("sub");
  const departmentIds = department ? marketplaceDepartmentIds(department) : [];
  const selected = DEPARTMENTS.find(row => row.id === departmentIds?.[0]);
  const group=subcategory?DEPARTMENTS.flatMap(d=>d.groups).find(g=>g.id===subcategory):null;
  const text=(params.get("q")??"").trim().slice(0,100).replace(/[(),%*\\]/g," ");
  if (marketplaceOnly && (!departmentIds || (subcategory && (!group || (department && (departmentIds.length !== 1 || !selected?.groups.includes(group))))))) {
    return NextResponse.json({error:(await getTranslations("MarketplaceOffer"))("invalidCategory")},{status:400});
  }
  const combined = departmentIds && departmentIds.length > 1 ? departmentIds : null;
  const catalog = await getTranslations("MarketplaceCatalog");
  const sort=params.get("sort");
  let preferred = null;
  if (params.get("nearby") === "1" && !["country","region","city","cityText"].some(key => params.get(key)) && sort !== "price-asc" && sort !== "price-desc") {
    try { preferred = (await preferredBrowsePlace()).place; } catch { /* The ordinary directory remains available. */ }
  }
  // The search term can match descriptions. Return only filter dimensions for
  // those hits, with the same public predicates and page bounds as the cards.
  const facets = marketplaceOnly && text && params.get("facets") === "1"
    ? await import("@/lib/marketplace-facets") : null;
  const overview = !facets && marketplaceOnly && params.get("sections") === "1" && !department && !subcategory;
  const read = async (clause: string | null, range: WindowRange, section?: string, exact = true) => {
  const selectedDepartment = section ? DEPARTMENTS.find(row => row.id === section) : selected;
  const other = (section ?? departmentIds?.[0]) === "__other";
  const union = combined || (other ? ["__other"] : null);
  const includeOther = union?.includes("__other") ?? false;
  const vehicles = union?.includes("fahrzeuge") ?? false;
  const values = union ? DEPARTMENTS.filter(row => union.includes(row.id)).flatMap(deptValues) : [];
  const needsLocalFilter = marketplaceOnly && (includeOther || encodeURIComponent(marketplaceFilterValues(values)).length > 4000);
  const included = new Set(values);
  const columns = facets?.marketplaceFacetColumns ?? LISTING_COLS_PUBLIC + (marketplaceOnly ? ",catalog_source,company_slug,vendor_name,provider_kind,catalog_map_visible" : "");
  let query = db.from(marketplaceOnly ? "marketplace_catalog_offers" : "privacy_visible_listings")
    .select(needsLocalFilter ? "id,type,category" : columns, {
      ...(exact && !needsLocalFilter ? { count: "exact" as const } : {}), head: !range && !needsLocalFilter,
    }).eq("published",true);
  if(currency)query=currency==="EUR"?query.or("metadata->>price_currency.eq.EUR,metadata->>price_currency.is.null"):query.eq("metadata->>price_currency",currency);
  if(marketplaceOnly)query=query.in("type",["prop","vehicle"]);
  else if(type)query=query.eq("type",type);
  if(marketplaceOnly){
    const provider=params.get("provider");
    if(provider==="company"||provider==="private")query=query.eq("provider_kind",provider);
    if (needsLocalFilter) {
      // Exclude a bounded subset up front so common categories need not be
      // transferred just to find unclassified rows. Never exclude a vehicle
      // or an explicitly selected category through this optimization.
      const excluded = ALL_VALUES.filter(value => !included.has(value)).slice(0, 100);
      if (excluded.length) {
        const allowed = `category.is.null,category.not.in.(${marketplaceFilterValues(excluded)})`;
        query = query.or(vehicles ? `type.eq.vehicle,${allowed}` : allowed);
      }
      if (!combined) query = query.eq("type", "prop");
    } else if (combined) {
      if (vehicles) query = query.or(`type.eq.vehicle,category.in.(${marketplaceFilterValues(values)})`);
      else query = query.in("category", values);
    } else if(group)query=query.in("category",groupValues(group));
    else if(selectedDepartment?.id==='fahrzeuge')query=query.or(`type.eq.vehicle,category.in.(${deptValues(selectedDepartment).map(value=>JSON.stringify(value)).join(',')})`);
    else if(selectedDepartment)query=query.in("category",deptValues(selectedDepartment));
    if(section && section!=="fahrzeuge")query=query.eq("type","prop");
    const offer=params.get("offer");
    if(offer==="miete"||offer==="kauf")query=query.or(`metadata->>rental_type.eq.${offer},metadata->>rental_type.eq.beides${offer==='miete'?',metadata->>rental_type.is.null':''}`);
    if(offer==="dienstleistung")query=query.eq("metadata->>rental_type","dienstleistung");
    if(text){const placeFilter=placeSearchFilter(text);const values=marketplaceSearchCategories(text,catalog);const cats=values.map(v=>`"${v.replace(/["\\]/g,'')}"`).join(',');query=query.or(`title.ilike.%${text}%,description.ilike.%${text}%,city.ilike.%${text}%,category.ilike.%${text}%${cats?`,category.in.(${cats})`:''}${placeFilter?`,${placeFilter}`:''}`);}
  }
  // A homepage place query remains text; canonical filters below stay authoritative.
  // Apply it to the database before the exact count and page range are calculated.
  const cityText = (params.get("cityText") ?? "").trim().slice(0, 120);
  if (cityText) {
    const aliases = placeSearchFilter(cityText);
    // Quote PostgREST values so commas, parentheses and quotes stay literal.
    const pattern = JSON.stringify(`%${cityText.replace(/[%*\\]/g, " ")}%`);
    // Equivalent legacy labels are read-only matches, never inferred IDs/countries.
    const legacyAliases = placeCitySearchAliases(cityText).flatMap(alias =>
      ["place_city_name", "city"].map(column => `and(place_city_id.is.null,${column}.ilike.${JSON.stringify(alias)})`)
    ).join(",");
    query = query.or(`city.ilike.${pattern},place_city_name.ilike.${pattern},place_region_name.ilike.${pattern}${aliases ? `,${aliases}` : ""}${legacyAliases ? `,${legacyAliases}` : ""}`);
  }
  for(const [param,column] of [['country','place_country_code'],['region','place_region_id'],['city','place_city_id']] as const){const value=params.get(param);if(value){const expression=legacyPlaceQuery(param,value);query=expression?query.or(expression):query.eq(column,value.slice(0,100));}}
  query=facets ? query.order('id') : sort==='price-asc'||sort==='price-desc'?query.order(marketplaceOnly && params.get("offer")==="kauf" ? "sale_sort_price" : "price",{ascending:sort==='price-asc',nullsFirst:false}).order("id"):(marketplaceOnly ? query.order("provider_rank") : query).order("created_at",{ascending:false}).order("id");
  if (clause) query = query.or(clause);
  if (needsLocalFilter) {
    const page = await categoryPage(
      (start, end) => query.range(start, end).returns<PublicRow[]>(),
      row => (vehicles && row.type === "vehicle") || included.has(String(row.category ?? "")) ||
        (includeOther && row.type === "prop" && !knownCategories.has(String(row.category ?? ""))),
      range, exact,
    );
    if (page.error || !page.data?.length) return page;
    // The scan above reads only the three classification fields. Re-read just
    // this page from the public view, preserving current visibility and order.
    const ids = page.data.map(row => String(row.id));
    const details = await db.from("marketplace_catalog_offers")
      .select(facets ? "id," + columns : columns).eq("published", true)
      .in("type", ["prop", "vehicle"]).in("id", ids).returns<PublicRow[]>();
    if (details.error || !details.data) return {data: null, count: null, error: details.error ?? {message: "directory_unavailable"}};
    const byId = new Map<string, PublicRow>(details.data.map(row => [String(row.id), row]));
    return {data: ids.flatMap(id => { const row = byId.get(id); return row ? [row] : []; }), count: page.count, error: null};
  }
  return (range ? query.range(range.from, range.to) : query).returns<Record<string, unknown>[]>();
  };
  if (facets) {
    const result = await read(null, {from, to});
    if (result.error || !result.data || result.count == null) {
      return privateNoStoreJson({error:(await getTranslations("OfferModeration"))("saveError")}, 503);
    }
    const locale = await getLocale();
    return privateNoStoreJson({
      facets: true, page, limit, count: result.count,
      data: result.data.map(row => facets.publicListingFacet(row, locale)),
    });
  }
  if (overview) {
    try {
      // Most filtered catalogues fit in one page. Avoid per-category queries for these.
      const total = await read(null, {from:0,to:23});
      if (total.error) throw new Error("directory_sections_unavailable");
      const sections = (total.count ?? 0) <= 24
        ? directorySections(prioritizeGeographically((total.data ?? []) as Record<string, unknown>[], preferred), row => marketplaceBrowseSection(row.category, String(row.type)), MARKETPLACE_SECTION_ORDER, OFFER_DIRECTORY_PREVIEW_SIZE)
        : await readDirectorySections(MARKETPLACE_SECTION_ORDER, async (id, size) => {
          const result = await geographicTop<Record<string, unknown>>((clause, amount) => read(clause, {from:0,to:amount-1}, id, false), size, preferred);
          if (result.error) throw new Error("directory_sections_unavailable");
          return result.data;
        }, OFFER_DIRECTORY_PREVIEW_SIZE);
      const priceText=await getTranslations("MarketplaceOffer"),locale=await getLocale();
      const data = sections.flatMap(section => section.rows.map(listing => ({...listing, browseSection:section.id, ...placeReadFields(String(listing.city??""),listing,locale),...publicMapPoint(listing),priceLabel:listingPriceLabel(Number(listing.price),listing,'/Tag',locale,priceText)})));
      return privateNoStoreJson({data, count:total.count??0, sections:true});
    } catch {
      return privateNoStoreJson({error:(await getTranslations("OfferModeration"))("saveError")},503);
    }
  }
  const {data,error,count} = await geographicPage<Record<string, unknown>>((clause, range) => read(clause, range), from, to, preferred);
  if(error){return NextResponse.json({error:(await getTranslations("OfferModeration"))("saveError")},{status:503});}
  const priceText=await getTranslations("MarketplaceOffer"),locale=await getLocale();
  const listings = (data??[]).map((listing:Record<string,unknown>)=>({...listing,...placeReadFields(String(listing.city??""),listing,locale),...publicMapPoint(listing),priceLabel:listingPriceLabel(Number(listing.price),listing,'/Tag',locale,priceText)}));
  if (marketplaceOnly && params.get("map") === "1") {
    try {
      const points = await publicCompanyOfferPoints(listings, async slugs => {
        const result = await db.from("companies").select(`${PLACE_COLUMNS},slug,city,location_settings`)
          .eq("published", true).in("slug", slugs);
        if (result.error) throw new Error("company_locations_unavailable");
        return result.data ?? [];
      });
      return privateNoStoreJson({data:points, page, limit, count:count??0});
    } catch {
      return privateNoStoreJson({error:(await getTranslations("OfferModeration"))("saveError")},503);
    }
  }
  return privateNoStoreJson({data:listings, page, limit, count:count??0});
}

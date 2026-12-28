import {validateProfileLinks} from '@/lib/profile-links';
import {privatePhotoSelection} from "@/lib/location-photos";
import {LISTING_EDITOR_COLUMNS} from '@/lib/listing-editor-fields';
import { directorySections, readDirectorySections, OFFER_DIRECTORY_PREVIEW_SIZE } from "@/lib/directory-sections";
import { productionContext, productionDetailsError, mergeProductionDetails } from '@/lib/listing-production-details';
import { isCurrencyCode } from "@/lib/currency";
import { publicCompanyOfferPoints } from "@/lib/marketplace-company-locations";
import { PLACE_COLUMNS, legacyPlaceQuery } from "@/lib/places/core";
import { jobExpiryError } from "@/lib/job-expiry";
import { jobSchedule } from "@/lib/job-metadata";
import { geographicPage, geographicTop, prioritizeGeographically } from "@/lib/browse-geography";
import { preferredBrowsePlace } from "@/lib/browse-preference-server";
import { publicMapPoint } from "@/lib/places/public-map-point";
import { cityWriteFields, placeReadFields, placeSearchFilter } from "@/lib/places/catalog";
import { validMarketplaceLocation } from "@/lib/places/marketplace";
import { placeCitySearchAliases } from "@/lib/places/core";
import { DEPARTMENTS, ALL_VALUES, MARKETPLACE_SECTION_ORDER, marketplaceBrowseSection, marketplaceFilterValues, deptValues, groupValues, marketplaceDepartmentIds, marketplaceSearchCategories } from "@/lib/marketplaceCategories";
import { validateMarketplaceOffer } from "@/lib/marketplace-offer";
import { attemptedApproval } from "@/lib/offer-moderation";
import { getTranslations, getLocale } from "next-intl/server";
import { bindResponsiblePerson } from "@/lib/responsible-person";
import { accountResponsiblePerson, validateResponsiblePerson } from "@/lib/responsible-person-server";
import { listingPriceMetadataError, listingPriceLabel } from "@/lib/listing-price";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { NextRequest } from "next/server";
import { maxImagesForListingType, normalizeListingImageGallery } from "@/lib/listing-image-gallery";
import { canEditListing, editableCompanyIdsForUser } from "@/lib/listing-access";
import { getTranslations as getResponseTranslations } from "next-intl/server";

// Explicit column list — avoids SELECT * sending unused data over the wire.
// Update this list if new listing columns are added.
const LISTING_COLS = LISTING_EDITOR_COLUMNS;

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

export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const currencyInput = req.nextUrl.searchParams.get("currency");
  if (currencyInput && !isCurrencyCode(currencyInput)) return NextResponse.json({error:tResponse("Regional.invalidCurrency")},{status:400});
  const currency = currencyInput || (["price-asc", "price-desc"].includes(req.nextUrl.searchParams.get("sort") ?? "") ? "EUR" : "");
  const type  = req.nextUrl.searchParams.get("type");
  const mine  = req.nextUrl.searchParams.get("mine") === "true";
  const page  = Math.max(1, (parseInt(req.nextUrl.searchParams.get("page")  ?? "1",  10)||1));
  const limit = Math.min(100, Math.max(1, (parseInt(req.nextUrl.searchParams.get("limit") ?? "50", 10)||50)));
  const from  = (page - 1) * limit;
  const to    = from + limit - 1;

  if (mine) {
    const authResult = await requireAuth();
    if (authResult instanceof NextResponse) {
      authResult.headers.set("Cache-Control", "private, no-store, max-age=0");
      return authResult;
    }
    const { userId } = authResult;

    try {
      const companyIds = await editableCompanyIdsForUser(userId);
      const [ownResult, companyResult] = await Promise.all([
        db.from("listings").select(LISTING_COLS).eq("user_id", userId).is("metadata->>fundus_item",null).order("created_at", { ascending: false }).limit(200),
        companyIds.length
          ? db.from("listings").select(LISTING_COLS).in("company_id", companyIds).order("created_at", { ascending: false }).limit(200)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (ownResult.error || companyResult.error) throw new Error("Inserate konnten nicht geladen werden.");
      // The generated Supabase schema types lag the live listing table here;
      // normalize the selected row shape before merging the two result sets.
      const rows = [...(ownResult.data ?? []), ...(companyResult.data ?? [])] as unknown as Array<Record<string, unknown> & { id: string; created_at: string }>;
      const byId = new Map(rows.filter((listing) => !listing.company_id || companyIds.includes(String(listing.company_id))).map((listing) => [listing.id, listing]));
      const data = [...byId.values()].sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at)).slice(0, 200);
      const freshnessResult = data.length
        ? await db.from("listing_freshness_state")
          .select("listing_id,status,due_at,response_deadline_at,confirmed_at")
          .in("listing_id", data.map(row => row.id))
        : { data: [], error: null };
      if (freshnessResult.error && !["42P01", "PGRST205"].includes(freshnessResult.error.code)) {
        throw new Error("listing_freshness_unavailable");
      }
      const freshnessById = new Map((freshnessResult.data ?? []).map(row => [row.listing_id, row]));
      const account = data.some(row => !row.responsible_person && !row.company_id && row.user_id === userId) ? await accountResponsiblePerson(userId) : null;
      return privateNoStoreJson({ data: data.map(row => ({ ...row, freshness: freshnessById.get(row.id) ?? null, responsible_person: row.responsible_person || (!row.company_id && row.user_id === userId ? bindResponsiblePerson(account, userId) : null) })) });
    } catch (error) {
      console.error("[listings GET mine]", error);
      return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 500);
    }
  }

  const marketplaceOnly=req.nextUrl.searchParams.get("marketplace")==="1";
  const department=req.nextUrl.searchParams.get("dept");const subcategory=req.nextUrl.searchParams.get("sub");
  const departmentIds = department ? marketplaceDepartmentIds(department) : [];
  const selected = DEPARTMENTS.find(row => row.id === departmentIds?.[0]);
  const group=subcategory?DEPARTMENTS.flatMap(d=>d.groups).find(g=>g.id===subcategory):null;
  const text=(req.nextUrl.searchParams.get("q")??"").trim().slice(0,100).replace(/[(),%*\\]/g," ");
  if (marketplaceOnly && (!departmentIds || (subcategory && (!group || (department && (departmentIds.length !== 1 || !selected?.groups.includes(group))))))) {
    return NextResponse.json({error:(await getTranslations("MarketplaceOffer"))("invalidCategory")},{status:400});
  }
  const combined = departmentIds && departmentIds.length > 1 ? departmentIds : null;
  const catalog = await getTranslations("MarketplaceCatalog");
  const sort=req.nextUrl.searchParams.get("sort");
  let preferred = null;
  if (req.nextUrl.searchParams.get("nearby") === "1" && !["country","region","city","cityText"].some(key => req.nextUrl.searchParams.get(key)) && sort !== "price-asc" && sort !== "price-desc") {
    try { preferred = (await preferredBrowsePlace()).place; } catch { /* The ordinary directory remains available. */ }
  }
  // The search term can match descriptions. Return only filter dimensions for
  // those hits, with the same public predicates and page bounds as the cards.
  const facets = marketplaceOnly && text && req.nextUrl.searchParams.get("facets") === "1"
    ? await import("@/lib/marketplace-facets") : null;
  const overview = !facets && marketplaceOnly && req.nextUrl.searchParams.get("sections") === "1" && !department && !subcategory;
  const read = (clause: string | null, range: {from:number;to:number} | null, section?: string, exact = true) => {
  let query = db.from(marketplaceOnly ? "marketplace_catalog_offers" : "privacy_visible_listings").select(facets?.marketplaceFacetColumns ?? LISTING_COLS_PUBLIC + (marketplaceOnly ? ",catalog_source,company_slug,vendor_name,provider_kind,catalog_map_visible" : ""),{...(exact ? {count:"exact" as const} : {}), head: !range}).eq("published",true);
  const selectedDepartment = section ? DEPARTMENTS.find(row => row.id === section) : selected;
  const other = (section ?? departmentIds?.[0]) === "__other";
  if(currency)query=currency==="EUR"?query.or("metadata->>price_currency.eq.EUR,metadata->>price_currency.is.null"):query.eq("metadata->>price_currency",currency);
  if(marketplaceOnly)query=query.in("type",["prop","vehicle"]);
  else if(type)query=query.eq("type",type);
  if(marketplaceOnly){
    const provider=req.nextUrl.searchParams.get("provider");
    if(provider==="company"||provider==="private")query=query.eq("provider_kind",provider);
    if (combined) {
      // Apply one union before counts, geographic ranking and pagination. Use
      // catalogue values exclusively, including legacy vehicle-only records.
      const values = DEPARTMENTS.filter(row => combined.includes(row.id)).flatMap(deptValues);
      const vehicles = combined.includes("fahrzeuge");
      if (combined.includes("__other")) {
        // Excluding the remaining categories keeps the query bounded even with many selections.
        const remaining = ALL_VALUES.filter(value => !values.includes(value));
        if (remaining.length) {
          const unclassifiedOrSelected = `category.is.null,category.not.in.(${marketplaceFilterValues(remaining)})`;
          query = query.or(vehicles ? `type.eq.vehicle,${unclassifiedOrSelected}`
            : `category.in.(${marketplaceFilterValues(values)}),and(type.eq.prop,or(${unclassifiedOrSelected}))`);
        }
      } else if (vehicles) query = query.or(`type.eq.vehicle,category.in.(${marketplaceFilterValues(values)})`);
      else query = query.in("category", values);
    } else if(other)query=query.eq("type","prop").or(`category.is.null,category.not.in.(${marketplaceFilterValues(ALL_VALUES)})`);
    else if(group)query=query.in("category",groupValues(group));
    else if(selectedDepartment?.id==='fahrzeuge')query=query.or(`type.eq.vehicle,category.in.(${deptValues(selectedDepartment).map(value=>JSON.stringify(value)).join(',')})`);
    else if(selectedDepartment)query=query.in("category",deptValues(selectedDepartment));
    if(section && section!=="fahrzeuge")query=query.eq("type","prop");
    const offer=req.nextUrl.searchParams.get("offer");
    if(offer==="miete"||offer==="kauf")query=query.or(`metadata->>rental_type.eq.${offer},metadata->>rental_type.eq.beides${offer==='miete'?',metadata->>rental_type.is.null':''}`);
    if(offer==="dienstleistung")query=query.eq("metadata->>rental_type","dienstleistung");
    if(text){const placeFilter=placeSearchFilter(text);const values=marketplaceSearchCategories(text,catalog);const cats=values.map(v=>`"${v.replace(/["\\]/g,'')}"`).join(',');query=query.or(`title.ilike.%${text}%,description.ilike.%${text}%,city.ilike.%${text}%,category.ilike.%${text}%${cats?`,category.in.(${cats})`:''}${placeFilter?`,${placeFilter}`:''}`);}
  }
  // A homepage place query remains text; canonical filters below stay authoritative.
  // Apply it to the database before the exact count and page range are calculated.
  const cityText = (req.nextUrl.searchParams.get("cityText") ?? "").trim().slice(0, 120);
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
  for(const [param,column] of [['country','place_country_code'],['region','place_region_id'],['city','place_city_id']] as const){const value=req.nextUrl.searchParams.get(param);if(value){const expression=legacyPlaceQuery(param,value);query=expression?query.or(expression):query.eq(column,value.slice(0,100));}}
  query=facets ? query.order('id') : sort==='price-asc'||sort==='price-desc'?query.order(marketplaceOnly && req.nextUrl.searchParams.get("offer")==="kauf" ? "sale_sort_price" : "price",{ascending:sort==='price-asc',nullsFirst:false}).order("id"):(marketplaceOnly ? query.order("provider_rank") : query).order("created_at",{ascending:false}).order("id");
  if (clause) query = query.or(clause);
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
  if(error){console.error("[listings GET]",error);return NextResponse.json({error:(await getTranslations("OfferModeration"))("saveError")},{status:503});}
  const priceText=await getTranslations("MarketplaceOffer"),locale=await getLocale();
  const listings = (data??[]).map((listing:Record<string,unknown>)=>({...listing,...placeReadFields(String(listing.city??""),listing,locale),...publicMapPoint(listing),priceLabel:listingPriceLabel(Number(listing.price),listing,'/Tag',locale,priceText)}));
  if (marketplaceOnly && req.nextUrl.searchParams.get("map") === "1") {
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

export async function POST(req: Request) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const { allowed } = await rateLimit(`listing:${userId}`, 10, 3600);
  if (!allowed) return NextResponse.json({ error: tResponse('System.m_44f8775b3151') }, { status: 429 });

  const body = await req.json();
  if (attemptedApproval(body)) return privateNoStoreJson({ error: (await getTranslations("OfferModeration"))("adminOnly") }, 403);
  const { type, title, description, price, city, category, image_url, company_id,
          metadata, blocked_dates, floor_plan_url, extra_images, rental_type, draft, onboarding_request_key } = body;
  // Only the inventory transaction can attach this marker and its ownership row.
  if (Object.hasOwn(metadata ?? {}, "fundus_item")) return privateNoStoreJson({error: tResponse("System.requestFailed")}, 400);

  let storedImageUrl = image_url ?? null;
  let storedExtraImages = extra_images;

  const VALID_LISTING_TYPES = new Set(["job", "location", "prop", "vehicle", "creator", "animal"]);

  if (typeof city === "string" && city.length > 320) return NextResponse.json({ error: (await getTranslations("Places"))("invalid") }, { status: 400 });
  const place = typeof city === "string" ? cityWriteFields(city, body.selected_place_city_id) : null;
  if ((type === "prop" || type === "vehicle") && draft !== true
    && (!place || !validMarketplaceLocation(city, place, body.selected_place_city_id))) {
    return privateNoStoreJson({ error: tResponse("Places.marketplaceRequired"), field: "city" }, 400);
  }
  if (!type || !title || !place?.city.trim()) {
    return NextResponse.json({ error: tResponse('System.m_d98b431b33dc') }, { status: 400 });
  }

  if (!VALID_LISTING_TYPES.has(type)) {
    return NextResponse.json({ error: tResponse('System.m_ff8208a3d0b7') }, { status: 400 });
  }
  if (type === "location" || type === "prop" || type === "vehicle" || type === "animal") {
    const gallery = normalizeListingImageGallery(image_url, extra_images, maxImagesForListingType(type));
    if (!gallery.ok) return NextResponse.json({ error: tResponse(`Gallery.${gallery.error}`, { count: maxImagesForListingType(type) }) }, { status: 400 });
    storedImageUrl = gallery.gallery.imageUrl;
    storedExtraImages = gallery.gallery.extraImages;
  }
  if (onboarding_request_key !== undefined && (draft !== true || typeof onboarding_request_key !== "string" || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(onboarding_request_key))) {
    return NextResponse.json({ error: tResponse('System.m_e4eb55646155') }, { status: 400 });
  }

  if (metadata !== undefined && metadata !== null) { const pricingError = listingPriceMetadataError(metadata,tResponse); if (pricingError) return NextResponse.json({ error: pricingError }, { status: 400 }); }

  // SECURITY: input length limits and price sanitization
  if (title.length > 200) return NextResponse.json({ error: tResponse('System.m_bee8a7bccee9') }, { status: 400 });
  if (description && description.length > 5000) return NextResponse.json({ error: tResponse('System.m_0749b2d405e8') }, { status: 400 });
  const safePrice = Math.max(0, Math.min(Number(price) || 0, 1_000_000));

  // Creation uses the same current, accepted company rights as editing.
  if (company_id) {
    try {
      if (typeof company_id !== "string" || !await canEditListing(userId, { user_id: null, company_id })) {
        return privateNoStoreJson({ error: tResponse('System.m_cc7aadd6c31b') }, 403);
      }
    } catch {
      return privateNoStoreJson({ error: tResponse('System.requestFailed') }, 503);
    }
  }

  if (type === "job") { const issue = jobExpiryError(metadata?.job_expiry, draft !== true || Object.hasOwn(metadata ?? {}, "job_expiry")); if (issue) return privateNoStoreJson({ error: tResponse(`JobExpiry.${issue}`), field: "job_expiry" }, 400); }
  if (type === "job" && metadata?.job !== undefined && !jobSchedule(metadata.job)) return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 400);
  // Match the later metadata merge: the top-level legacy value overrides the
  // stored legacy value; a canonical marketplace mode takes precedence over both.
  const effectiveRentalType = rental_type !== undefined ? rental_type : metadata?.rental_type;
  if (productionDetailsError(metadata?.production_details, productionContext(type, category, metadata?.marketplace?.mode ?? (effectiveRentalType === 'kauf' ? 'sale' : undefined)))) return privateNoStoreJson({error:(await getTranslations('ListingProduction'))('invalid'),field:'production_details'},400);
  const marketplace = type === "prop" || type === "vehicle";
  if(marketplace){const issue=validateMarketplaceOffer(category,type,metadata?.marketplace,draft!==true);if(issue)return privateNoStoreJson({error:(await getTranslations("MarketplaceOffer"))(issue),field:"marketplace"},400);}
  else if(metadata?.marketplace !== undefined)return privateNoStoreJson({error:(await getTranslations("MarketplaceOffer"))("invalidCategory")},400);
  const responsible = marketplace
    ? await (await import("@/lib/responsible-person-server")).validateMarketplaceResponsiblePerson(body.responsible_person, userId, draft !== true)
    : await validateResponsiblePerson(body.responsible_person, userId, false, draft !== true && type !== "job");
  if (responsible.response) return responsible.response;

  const animalData = type === "animal" ? (await import("@/lib/animal-taxonomy")).animalPortfolioMetadata(category, metadata, rental_type) : null;
  if (type === "animal" && !animalData) return privateNoStoreJson({ error: (await getTranslations("FilmAnimals"))("portfolioHelp") }, 400);
  // rental_type column doesn't exist — store it inside metadata
  if(type === 'location' && metadata?.private_photos !== undefined && !privatePhotoSelection(metadata.private_photos,[image_url??'',...(extra_images??[])]))return privateNoStoreJson({error:(await getTranslations('LocationPhotos'))('invalid')},400);
  const mergedMetadata = {
    ...(type === "animal" ? animalData : metadata ?? {}),
    ...(metadata?.production_details !== undefined && { production_details: mergeProductionDetails(undefined, metadata.production_details) }),
    ...(typeof onboarding_request_key === "string" && { onboarding_request_key }),
    ...(type !== "animal" && rental_type !== undefined && { rental_type }),
  };

  if (metadata?.profile_links !== undefined) Object.assign(mergedMetadata,{profile_links:validateProfileLinks(metadata.profile_links).links});
  if(marketplace && metadata?.marketplace){const offer=metadata.marketplace;const mode=offer.mode==='sale'?offer.sale_mode:offer.rent_mode;Object.assign(mergedMetadata,{rental_type:offer.mode==='service'?'dienstleistung':offer.mode==='sale'?'kauf':offer.mode==='both'?'beides':'miete',price_negotiable:mode==='negotiable',price_on_request:mode==='request'});}
  // A private setup draft can be retried after a lost browser response. Reuse
  // the first row for the persisted request key instead of creating a duplicate.
  if (typeof onboarding_request_key === "string") {
    const { data: existing, error: lookupError } = await db
      .from("listings")
      .select(LISTING_COLS)
      .eq("user_id", userId)
      .contains("metadata", { onboarding_request_key })
      .maybeSingle();
    if (lookupError) {
      console.error("[listings POST] onboarding retry lookup failed", lookupError);
      return NextResponse.json({ error: tResponse('System.m_347f3fe490a1') }, { status: 500 });
    }
    if (existing) {
      // The composed select includes these fields, but the generated DB types
      // cannot infer its dynamic column string (as in GET mine above).
      const savedProvider = existing as unknown as { company_id: string | null; type: string };
      if (savedProvider.company_id !== (company_id ?? null) || savedProvider.type !== type) return privateNoStoreJson({ error: (await getTranslations("OfferModeration"))("stale") }, 409);
      return privateNoStoreJson({ data: existing });
    }
  }

  const { data, error } = await db
    .from("listings")
    .insert({
      user_id: userId,
      responsible_person: responsible.person,
      type,
      category: category ?? null,
      title,
      description: description ?? "",
      price: type === "animal" ? 0 : marketplace && metadata?.marketplace ? (metadata.marketplace.mode === "sale" ? metadata.marketplace.sale_mode === "request" ? 0 : metadata.marketplace.sale_price : metadata.marketplace.rent_mode === "request" ? 0 : metadata.marketplace.rent_price) ?? 0 : safePrice,
      ...place,
      image_url: storedImageUrl,
      company_id: company_id ?? null,
      // Saving or completing an offer never grants public release.
      published: false,
      moderation_status: draft === true || type === "job" || marketplace ? "draft" : "pending",
      last_editor_id: userId,
      metadata: mergedMetadata,
      ...(blocked_dates !== undefined && { blocked_dates }),
      ...(floor_plan_url !== undefined && { floor_plan_url }),
      ...((type === "prop" || type === "vehicle" || type === "animal")
        ? { extra_images: storedExtraImages }
        : extra_images !== undefined && { extra_images }),
    })
    .select()
    .single();

  if (error) {
    console.error("[listings POST]", error);
    return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  }

  let result = data;
  let publicationError: string | undefined;
  if (marketplace && draft !== true) {
    const publication = await (await import("@/lib/marketplace-publication-server")).publishMarketplaceOffer(data, userId);
    result = publication.row;
    publicationError = publication.error;
    if (publication.outcome === "profile_required") {
      const submitted = await db.rpc("offer_review_transition", { p_kind: "listing", p_id: data.id, p_expected: data,
        p_provider_company: null, p_provider_profile: null, p_action: "submit", p_actor: userId, p_reason: null, p_notification: null });
      if (!submitted.error && ["saved", "unchanged"].includes(submitted.data)) result = { ...data, moderation_status: "pending", published: false };
      else publicationError = (await getTranslations("MarketplacePublishing"))("saveError");
    }
  }
  // Revalidate the relevant listing page so the new entry shows up immediately
  const pathMap: Record<string, string> = {
    job: "/jobs",
    location: "/locations",
    prop: "/props",
    vehicle: "/vehicles",
    creator: "/creators",
    animal: "/tiere",
  };
  if (pathMap[type]) revalidatePath(pathMap[type]);
  revalidatePath("/", "layout");
  revalidateTag("listings", { expire: 0 });

  return privateNoStoreJson({ data: result, publicationError, submitted: result.moderation_status === "pending", message: result.published ? (await getTranslations("MarketplacePublishing"))("published") : result.moderation_status === "pending" ? (await getTranslations("OfferModeration"))("submitted") : null });
}

export async function DELETE(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: tResponse('System.m_bf75e9a69ba7') }, { status: 400 });

  // A technical creator must lose company access when their membership ends.
  const current = await db.from("listings").select("id,user_id,company_id,metadata").eq("id", id).maybeSingle();
  if (current.error) return privateNoStoreJson({ error: tResponse('System.requestFailed') }, 503);
  try {
    if (!current.data || !await canEditListing(userId, current.data)) return privateNoStoreJson({ error: tResponse('System.m_6031a8e7b450') }, 404);
  } catch {
    return privateNoStoreJson({ error: tResponse('System.requestFailed') }, 503);
  }
  if ((current.data.metadata as Record<string, unknown> | null)?.fundus_item === true) {
    return privateNoStoreJson({error: tResponse("FundusEntry.open"), code: "fundus_editor_required"}, 409);
  }
  let removal = db
    .from("listings")
    .delete()
    .eq("id", id)
    .eq("user_id", current.data.user_id);
  removal = current.data.company_id ? removal.eq("company_id", current.data.company_id) : removal.is("company_id", null);
  const { error } = await removal;

  if (error) {
    console.error("[listings DELETE]", error);
    return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  }
  revalidatePath("/", "layout");
  revalidateTag("listings", { expire: 0 });
  return NextResponse.json({ success: true });
}

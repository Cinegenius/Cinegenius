import {validateProfileLinks} from '@/lib/profile-links';
import {privatePhotoSelection} from "@/lib/location-photos";
import {LISTING_EDITOR_COLUMNS,isListingEditorRow} from '@/lib/listing-editor-fields';
import {accountResponsiblePerson} from '@/lib/responsible-person-server';
import { productionContext, productionDetailsError, mergeProductionDetails } from '@/lib/listing-production-details';
import { jobExpiryError } from "@/lib/job-expiry";
import { jobSchedule } from "@/lib/job-metadata";
import { cityWriteFields } from "@/lib/places/catalog";
import { validMarketplaceLocation } from "@/lib/places/marketplace";
import { isMarketplaceService, validateMarketplaceOffer } from "@/lib/marketplace-offer";
import { attemptedApproval } from "@/lib/offer-moderation";
import { bindResponsiblePerson } from "@/lib/responsible-person";
import { getTranslations } from "next-intl/server";
import { validateResponsiblePerson } from "@/lib/responsible-person-server";
import { listingPriceMetadataError } from "@/lib/listing-price";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { maxImagesForListingType, normalizeListingImageGallery } from "@/lib/listing-image-gallery";
import { canEditListing } from "@/lib/listing-access";
import { getTranslations as getResponseTranslations } from "next-intl/server";

const editorHeaders={"Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store","Vercel-CDN-Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
/** Canonical private editor lookup, independent of directory pagination. */
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:editorHeaders});
  const t=await getResponseTranslations(),auth=await requireAuth();
  if(auth instanceof NextResponse){for(const [key,value]of Object.entries(editorHeaders))auth.headers.set(key,value);return auth;}
  if(req.headers.get('X-Listing-Account')!==auth.userId)return reply({error:t('System.requestFailed')},403);
  const {id}=await params;if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return reply({error:t('System.m_6031a8e7b450')},404);
  try{
    const permission=await db.from('listings').select('id,user_id,company_id').eq('id',id).maybeSingle();
    if(permission.error)throw new Error('listing_editor_unavailable');
    if(!permission.data||!await canEditListing(auth.userId,permission.data))return reply({error:t('System.m_6031a8e7b450')},404);
    const {data:row,error}=await db.from('listings').select(LISTING_EDITOR_COLUMNS).eq('id',id).maybeSingle();
    if(error)throw new Error('listing_editor_unavailable');
    if(row!==null&&!isListingEditorRow(row,id))throw new Error('listing_editor_invalid_record');
    const data:unknown=row;
    if(!isListingEditorRow(data,id)||!await canEditListing(auth.userId,data))return reply({error:t('System.m_6031a8e7b450')},404);
    if ((data.metadata as Record<string, unknown> | null)?.fundus_item === true) return reply({error:t("FundusEntry.open"),code:"fundus_editor_required"},409);
    const account=!data.responsible_person&&!data.company_id&&data.user_id===auth.userId?await accountResponsiblePerson(auth.userId):null;
    return reply({accountId:auth.userId,data:{...data,responsible_person:data.responsible_person||(!data.company_id&&data.user_id===auth.userId?bindResponsiblePerson(account,auth.userId):null)}});
  }catch{return reply({error:t('System.requestFailed')},503);}
}

// PATCH /api/listings/[id] — edit own listing
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const { id } = await params;
  const { data: current, error: currentError } = await db.from("listings")
    .select("id, user_id, company_id, type, category, city, place_country_code, place_region_id, place_status, image_url, extra_images, metadata, blocked_dates, responsible_person, published, content_revision")
    .eq("id", id).maybeSingle();
  if (currentError) return NextResponse.json({ error: tResponse('System.m_f219f6f443ff') }, { status: 500 });
  if (!current) return NextResponse.json({ error: tResponse('System.m_6031a8e7b450') }, { status: 404 });
  try {
    if (!(await canEditListing(userId, current))) return NextResponse.json({ error: tResponse('System.m_6031a8e7b450') }, { status: 404 });
  } catch {
    return NextResponse.json({ error: tResponse('System.m_1178621fba1b') }, { status: 500 });
  }
  if ((current.metadata as Record<string, unknown> | null)?.fundus_item === true) return NextResponse.json({error: tResponse("FundusEntry.open"), code: "fundus_editor_required"}, {status: 409});
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: tResponse('System.m_0e4698bf4051') }, { status: 400 });

  const { title, description, price, city, published, image_url, extra_images, metadata, blocked_dates } = body;
  if (Object.hasOwn(metadata ?? {}, "fundus_item")) return NextResponse.json({error: tResponse("System.requestFailed")}, {status: 400});

  if (current.type === "job" && metadata !== undefined && body.content_revision !== current.content_revision) return NextResponse.json({ error: (await getTranslations("OfferModeration"))("stale") }, { status: 409 });

  if (attemptedApproval(body)) return NextResponse.json({ error: (await getTranslations("OfferModeration"))("adminOnly") }, { status: 403 });

  if (title !== undefined && title.length > 200)
    return NextResponse.json({ error: tResponse('System.m_bee8a7bccee9') }, { status: 400 });
  if (city !== undefined && (typeof city!=="string" || city.length > 320))
    return NextResponse.json({ error: tResponse('System.m_c23c8d9dd2e5') }, { status: 400 });
  if (description !== undefined && description.length > 5000)
    return NextResponse.json({ error: tResponse('System.m_0749b2d405e8') }, { status: 400 });
  if (image_url !== undefined && image_url !== null && (typeof image_url !== "string" || image_url.length > 2048))
    return NextResponse.json({ error: tResponse('System.m_2a8b75a16d3f') }, { status: 400 });

  const companyOwner = current.company_id && !current.responsible_person
    ? await db.from("companies").select("owner_user_id").eq("id", current.company_id).maybeSingle()
    : { data: null };
  const responsibleAccountId = current.responsible_person?.userId || (current.company_id ? companyOwner.data?.owner_user_id : current.user_id);
  if (!responsibleAccountId) return NextResponse.json({ error: (await getTranslations("responsiblePerson"))("unauthorized"), field: "responsible_person" }, { status: 403 });
  const responsible = (current.type === "prop" || current.type === "vehicle")
    ? await (await import("@/lib/responsible-person-server")).validateMarketplaceResponsiblePerson(body.responsible_person ?? current.responsible_person, responsibleAccountId, current.published === true && published !== false)
    : await validateResponsiblePerson(body.responsible_person ?? current.responsible_person, responsibleAccountId, false, current.published === true && published !== false);
  if (responsible.response) return responsible.response;
  if (userId !== responsibleAccountId && body.responsible_person !== undefined && JSON.stringify(bindResponsiblePerson(responsible.person, responsibleAccountId)) !== JSON.stringify(bindResponsiblePerson(current.responsible_person, responsibleAccountId))) {
    return NextResponse.json({ error: (await getTranslations("responsiblePerson"))("unauthorized"), field: "responsible_person" }, { status: 403 });
  }
  const marketplace = current.type === "prop" || current.type === "vehicle";
  const nextCategory = body.category ?? current.category;
  if(body.category !== undefined && (!marketplace || metadata?.marketplace === undefined))return NextResponse.json({error:(await getTranslations("MarketplaceOffer"))("invalidCategory")},{status:400});
  const productionMode = metadata?.marketplace?.mode ?? (current.metadata as {marketplace?:{mode?:string};rental_type?:string}|null)?.marketplace?.mode ?? ((current.metadata as {rental_type?:string}|null)?.rental_type === 'kauf' ? 'sale' : undefined);
  if (productionDetailsError(metadata?.production_details, productionContext(current.type, nextCategory, productionMode))) return NextResponse.json({error:(await getTranslations('ListingProduction'))('invalid'),field:'production_details'},{status:400});
  if(marketplace){const issue=validateMarketplaceOffer(nextCategory,current.type,metadata?.marketplace !== undefined ? metadata.marketplace : isMarketplaceService(nextCategory) ? (current.metadata as Record<string,unknown> | null)?.marketplace : undefined,current.published===true&&published!==false);if(issue)return NextResponse.json({error:(await getTranslations("MarketplaceOffer"))(issue),field:"marketplace"},{status:400});}
  else if(metadata?.marketplace !== undefined)return NextResponse.json({error:(await getTranslations("MarketplaceOffer"))("invalidCategory")},{status:400});
  const updates: Record<string, unknown> = {};
  if(body.category !== undefined)updates.category=nextCategory;
  if (responsible.person && userId === responsibleAccountId) updates.responsible_person = responsible.person;
  if (title !== undefined)       updates.title       = title.trim();
  if (description !== undefined) updates.description = description;
  if (price !== undefined)       updates.price       = Math.max(0, Math.min(Number(price) || 0, 1_000_000));
  if (city !== undefined) {
    updates.city = city.trim();
    // Older editors and recovered drafts can resend legacy city text without
    // the catalogue ID. Preserve known country/region fields even when the
    // municipality is still pending. Explicitly clearing the place resolves anew.
    const unchanged = body.selected_place_city_id === undefined
      && city.trim() !== ""
      && String(current.city ?? "").trim() === city.trim();
    const preservePlace = unchanged && (marketplace || current.place_status === "verified"
        || (current.place_status === "pending" && Boolean(current.place_country_code || current.place_region_id)));
    // Keep the stored legacy text exact so the database does not interpret
    // whitespace normalization as a location change and invalidate its fields.
    if (preservePlace) updates.city = current.city;
    else {
      const place = cityWriteFields(city.trim(), body.selected_place_city_id);
      if (marketplace && current.published && published !== false
        && !validMarketplaceLocation(city, place, body.selected_place_city_id)) {
        return NextResponse.json({ error: tResponse("Places.marketplaceRequired"), field: "city" }, { status: 400 });
      }
      Object.assign(updates, place);
    }
  }
  if (published === false)       updates.published   = false;
  if (image_url !== undefined || extra_images !== undefined || metadata !== undefined || blocked_dates !== undefined) {
    if (blocked_dates !== undefined) {
      const hasInvalidBlockedDate = Array.isArray(blocked_dates) && blocked_dates.some((date) => {
        if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return true;
        const parsed = new Date(`${date}T00:00:00.000Z`);
        return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date;
      });
      if (current.type !== "location" || !Array.isArray(blocked_dates) || blocked_dates.length > 500 || hasInvalidBlockedDate) {
        return NextResponse.json({ error: tResponse('System.m_41ba8d61fde5') }, { status: 400 });
      }
      updates.blocked_dates = [...new Set(blocked_dates)];
    }

    if ((image_url !== undefined || extra_images !== undefined) && (current.type === "prop" || current.type === "vehicle" || current.type === "animal" || current.type === "location")) {
      const gallery = normalizeListingImageGallery(
        image_url !== undefined ? image_url : current.image_url,
        extra_images !== undefined ? extra_images : current.extra_images,
        maxImagesForListingType(current.type),
      );
      if (!gallery.ok) return NextResponse.json({ error: tResponse(`Gallery.${gallery.error}`, { count: maxImagesForListingType(current.type) }) }, { status: 400 });
      updates.image_url = gallery.gallery.imageUrl;
      updates.extra_images = gallery.gallery.extraImages;
    } else if (image_url !== undefined || extra_images !== undefined) {
      if (extra_images !== undefined) {
        return NextResponse.json({ error: tResponse('System.m_79ff7faada49') }, { status: 400 });
      }
      if (image_url !== undefined) updates.image_url = image_url || null;
    }

    if (metadata !== undefined && current.type === "animal") {
      const currentCategory = await db.from("listings").select("category").eq("id",id).maybeSingle();
      if (currentCategory.error) return NextResponse.json({error:(await getTranslations("FilmAnimals"))("portfolioDetails")},{status:503});
      const animalData = (await import("@/lib/animal-taxonomy")).animalPortfolioMetadata(currentCategory.data?.category, { ...(current.metadata as Record<string,unknown> ?? {}), ...(metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : {}) });
      if (!animalData) return NextResponse.json({error:(await getTranslations("FilmAnimals"))("portfolioHelp")},{status:400});
      updates.metadata = {...(current.metadata as Record<string,unknown> ?? {}), ...animalData};
    } else if (current.type === "creator" && metadata !== undefined) {
      const pricingError = listingPriceMetadataError(metadata,tResponse);
      if (pricingError || Object.keys(metadata).some(key=>key!=="price_currency")) return NextResponse.json({error:pricingError ?? tResponse("System.requestFailed")},{status:400});
      updates.metadata = {...(current.metadata as Record<string,unknown> ?? {}),...metadata};
    } else if (current.type === "job" && metadata !== undefined) {
      if (!metadata || typeof metadata !== "object" || Array.isArray(metadata) || Object.keys(metadata).some(key => !["job", "job_expiry", "price_currency"].includes(key)) || !jobSchedule((metadata as Record<string, unknown>).job)) return NextResponse.json({ error: tResponse("System.requestFailed") }, { status: 400 });
      const pricingError = listingPriceMetadataError(metadata,tResponse);
      if (pricingError) return NextResponse.json({error: pricingError}, {status:400});
      const expiry = "job_expiry" in metadata ? metadata.job_expiry : (current.metadata as Record<string, unknown> | null)?.job_expiry;
      const expiryIssue = jobExpiryError(expiry);
      if (expiryIssue) return NextResponse.json({ error: tResponse(`JobExpiry.${expiryIssue}`), field: "job_expiry" }, { status: 400 });
      updates.metadata = { ...(current.metadata as Record<string, unknown> ?? {}), job_expiry: expiry, ...("price_currency" in metadata ? {price_currency: metadata.price_currency} : {}), job: jobSchedule((metadata as Record<string, unknown>).job) };
    } else if (metadata !== undefined) {
      if (!["location", "prop", "vehicle"].includes(current.type)) return NextResponse.json({ error: tResponse('System.m_16aada756674') }, { status: 400 });
      const pricingError = listingPriceMetadataError(metadata,tResponse);
      if (pricingError) return NextResponse.json({ error: pricingError }, { status: 400 });
      if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return NextResponse.json({ error: tResponse('System.m_a005785b227a') }, { status: 400 });
      const incoming = metadata as Record<string, unknown>;
      const merged = current.metadata && typeof current.metadata === "object" && !Array.isArray(current.metadata)
        ? { ...(current.metadata as Record<string, unknown>) }
        : {};
      if (current.type !== "location" && Object.keys(incoming).some(key => !["price_negotiable", "price_on_request", "price_currency", "marketplace", "rental_type", "production_details", "profile_links"].includes(key))) return NextResponse.json({ error: tResponse('System.m_edc5de5cf373') }, { status: 400 });
      if (current.type === "location" && "private_photos" in incoming) {
        const photos=privatePhotoSelection(incoming.private_photos,[String(updates.image_url??current.image_url??""),...((updates.extra_images??current.extra_images??[]) as string[])]);
        if(!photos)return NextResponse.json({error:(await getTranslations('LocationPhotos'))('invalid')},{status:400});
        merged.private_photos=photos;
      }
      if ("profile_links" in incoming) merged.profile_links = validateProfileLinks(incoming.profile_links).links;
      if ("production_details" in incoming) merged.production_details = mergeProductionDetails(merged.production_details, incoming.production_details);
      if ("price_currency" in incoming) merged.price_currency = incoming.price_currency;
      const numericFields: Record<string, number> = { sqm: 1000000, ceiling_height_m: 1000, max_crew: 100000, parking_spots: 100000 };
      for (const [key, maximum] of Object.entries(numericFields)) {
        if (!(key in incoming)) continue;
        const value = incoming[key];
        if (value === null || value === "") { merged[key] = null; continue; }
        const number = Number(value);
        if (!Number.isFinite(number) || number < 0 || number > maximum) return NextResponse.json({ error: tResponse('System.m_7cb61d66eae3', { value0: String(key) }) }, { status: 400 });
        merged[key] = number;
      }
      if ("indoor_outdoor" in incoming) {
        if (!["innen", "außen", "beides"].includes(String(incoming.indoor_outdoor))) return NextResponse.json({ error: tResponse('System.m_be63838a0b91') }, { status: 400 });
        merged.indoor_outdoor = incoming.indoor_outdoor;
      }
      for (const key of ["power_available", "natural_light", "blackout_possible", "loading_access", "price_on_request", "price_negotiable"]) {
        if (!(key in incoming)) continue;
        if (typeof incoming[key] !== "boolean") return NextResponse.json({ error: tResponse('System.m_4f4adda56822') }, { status: 400 });
        merged[key] = incoming[key];
      }
      for (const [key, maximum] of [["power_details", 160], ["access_notes", 240], ["shooting_hours", 160], ["availability_notes", 500]] as const) {
        if (!(key in incoming)) continue;
        if (typeof incoming[key] !== "string" || incoming[key].length > maximum) return NextResponse.json({ error: tResponse('System.m_04b4aa546e77', { value0: String(key) }) }, { status: 400 });
        merged[key] = incoming[key].trim();
      }
      for (const key of ["rooms", "amenities"] as const) {
        if (!(key in incoming)) continue;
        const value = incoming[key];
        if (!Array.isArray(value) || value.length > 80 || value.some((item) => typeof item !== "string" || item.length > 100)) return NextResponse.json({ error: tResponse('System.m_195c2c1caf4b') }, { status: 400 });
        merged[key] = [...new Set(value.map((item) => (item as string).trim()).filter(Boolean))];
      }
      if (incoming.price_negotiable === true) merged.price_on_request = false;
      if (incoming.price_on_request === true) merged.price_negotiable = false;
      if(marketplace && incoming.marketplace !== undefined){
        merged.marketplace=incoming.marketplace;
        const offer=incoming.marketplace as {mode:string;rent_price:number|null;sale_price:number|null;rent_mode:string;sale_mode:string};
        merged.rental_type=offer.mode==='service'?'dienstleistung':offer.mode==='sale'?'kauf':offer.mode==='both'?'beides':'miete';
        const mode=offer.mode==='sale'?offer.sale_mode:offer.rent_mode;
        merged.price_negotiable=mode==='negotiable';merged.price_on_request=mode==='request';
        updates.price=mode==='request'?0:(offer.mode==='sale'?offer.sale_price:offer.rent_price)??0;
      }
      updates.metadata = merged;
    }
  }

  if (Object.keys(updates).length === 0)
    return NextResponse.json({ error: tResponse('System.m_e6c5344cca41') }, { status: 400 });

  let mutation = db.from("listings").update({ ...updates, last_editor_id: userId }).eq("id", id);
  // The private-position writer increments this same revision atomically. A
  // concurrent editor must not overwrite its fresh public area with stale metadata.
  if (current.type === "location" || current.type === "job") mutation = mutation.eq("content_revision", current.content_revision);
  const { data, error } = await mutation.select("*").single();
  if ((current.type === "location" || current.type === "job") && (error?.code === "PGRST116" || (!error && !data))) {
    return NextResponse.json({ error: tResponse(current.type === "job" ? "OfferModeration.stale" : "locationPrivacy.conflict") }, { status: 409, headers: { "Cache-Control": "private, no-store" } });
  }

  if (error?.message?.startsWith("job_expiry_")) return NextResponse.json({ error: tResponse(`JobExpiry.${error.message.slice(11)}`), field: "job_expiry" }, { status: 400 });
  if (error) {
    console.error("[listings PATCH]", error);
    return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: tResponse('System.m_6031a8e7b450') }, { status: 404 });

  let result = data;
  let publicationError: string | undefined;
  if (current.published && published !== false && (current.type === "prop" || current.type === "vehicle")) {
    const publication = await (await import("@/lib/marketplace-publication-server")).publishMarketplaceOffer(data, userId);
    result = publication.row; publicationError = publication.error;
  }
  const pathMap: Record<string, string> = {
    job: "/jobs", location: "/locations", prop: "/props",
    vehicle: "/vehicles", creator: "/creators", animal: "/tiere",
  };
  if (pathMap[data.type]) revalidatePath(pathMap[data.type]);
  revalidatePath("/", "layout");
  revalidateTag("listings", { expire: 0 });

  return NextResponse.json({ success: true, data: result, publicationError, message: result.moderation_status === "pending" ? (await getTranslations("OfferModeration"))("changed") : null }, { headers: { "Cache-Control": "private, no-store" } });
}

// DELETE /api/listings/[id] — delete own listing
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const { id } = await params;

  const { data: listing } = await db
    .from("listings")
    .select("id, type, user_id, company_id, metadata")
    .eq("id", id).maybeSingle();

  if (!listing) return NextResponse.json({ error: tResponse('System.m_6031a8e7b450') }, { status: 404 });
  try {
    if (!(await canEditListing(userId, listing))) return NextResponse.json({ error: tResponse('System.m_6031a8e7b450') }, { status: 404 });
  } catch {
    return NextResponse.json({ error: tResponse('System.m_1178621fba1b') }, { status: 500 });
  }

  if ((listing.metadata as Record<string, unknown> | null)?.fundus_item === true) return NextResponse.json({error: tResponse("FundusEntry.open"), code: "fundus_editor_required"}, {status: 409});
  const { error } = await db
    .from("listings")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[listings DELETE]", error);
    return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  }

  const pathMap: Record<string, string> = {
    job: "/jobs", location: "/locations", prop: "/props",
    vehicle: "/vehicles", creator: "/creators", animal: "/tiere",
  };
  if (listing?.type && pathMap[listing.type]) revalidatePath(pathMap[listing.type]);
  revalidatePath("/", "layout");
  revalidateTag("listings", { expire: 0 });

  return NextResponse.json({ success: true });
}

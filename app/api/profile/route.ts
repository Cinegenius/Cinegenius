import { invalidProfileImageField } from "@/lib/profile-image-sources";
import { parseCompanyVideos } from "@/lib/company-video";
import { canPersistProfileVideos } from "@/lib/company-video-server";
import { validateProfileLinks } from '@/lib/profile-links';
import { validateVideoReels, type VideoReelInput } from "@/lib/profile-reels";
import { normalizeLocationSettings } from "@/lib/profile-locations-server";
import {hasInvalidCareerStage, preserveCareerStage} from "@/lib/career-stage";
import { isStoredCurrency } from "@/lib/currency";
import { saveProfileWithArt } from "@/lib/profile-art-save-server";
import { profileArtDatabaseFailure } from "@/lib/profile-art-reservations";
import { hasInvalidProfilePresentation, preserveProfilePresentation } from "@/lib/profile-presentation";
import { hasInvalidOccupationForm, preserveOccupationForm } from "@/lib/occupation-form";
import { validPronouns } from "@/lib/profile-identity";
import { profilePlaceWriteFields } from "@/lib/places/catalog";
import { PLACE_COLUMNS } from "@/lib/places/core";
import { getTranslations } from "next-intl/server";
import { crewOccupationsError, profileOccupationFocusError, profileOccupationsUnchanged, type OccupationProfile } from "@/lib/crew-occupations";
import { primaryOccupationError } from "@/lib/primary-occupation";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { clerkClient } from "@clerk/nextjs/server";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { PROFILE_TYPE_LABELS } from "@/lib/profile-types";
import { normalizeProfileTypes } from "@/lib/profile-display";
import { validProfileFocalPoint } from "@/lib/profile-cover";
import {
  retryWithoutMissingOptionalProfileColumns,
  selectOptionalProfileColumns,
} from "@/lib/profile-db-compat";
import { getTranslations as getResponseTranslations } from "next-intl/server";

// Stable columns that always exist in the profiles table
const PROFILE_COLS = [
  "place_country_code", "place_region_id", "place_city_id", "place_city_name", "place_region_name", "place_status", "user_id", "display_name", "display_name_alias", "slug", "phone",
  "avatar_url", "cover_image_url", "role", "positions", "location", "bio",
  "tagline", "profile_type", "account_type",
  "verified", "available", "available_from", "day_rate", "languages",
  "travel_ready", "skills", "memberships", "filmography", "portfolio_url", "portfolio_images",
  "profile_images", "showreel_url", "reel_url", "awards", "availability_config",
  "modules", "instagram_url", "tiktok_url", "youtube_url", "vimeo_url",
  "linkedin_url", "website_url", "profile_links", "video_links",
  "crew", "creative", "vendor", "agency", "focal_point",
  "experience", "updated_at", "created_at",
].join(", ");

// Newly added profile fields are isolated from the stable projection so a
// not-yet-applied database migration cannot disable the entire profile editor.
const PROFILE_OPTIONAL_COLS = [
  "profile_types", "physical", "performance", "model_measurements", "casting",
  "contact_email", "imdb_url", "pronouns", "show_pronouns", "portfolio_videos", "video_reels",
] as const;
const PROFILE_OPTIONAL_COLUMN_SET = new Set<string>(PROFILE_OPTIONAL_COLS.filter(key => key !== "pronouns" && key !== "show_pronouns" && key !== "portfolio_videos" && key !== "video_reels"));

const PROFILE_TYPE_VALUES = new Set(Object.keys(PROFILE_TYPE_LABELS));
function privateNoStoreJson(body: unknown, status = 200) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

// A migration or explicit admin review may have corrected only the canonical
// fields. An older editor or recovered draft resubmitting the unchanged legacy
// text must not undo that correction when saving another profile detail.
async function profilePlaceFields(userId: string, raw: string, selectedCityId?: unknown) {
  const result = await db.from("profiles")
    .select(`location,${PLACE_COLUMNS},place_original`)
    .eq("user_id", userId).maybeSingle();
  if (result.error) return { fields: null, error: result.error };
  const current = result.data as Record<string, unknown> | null;
  return { fields: profilePlaceWriteFields(raw, selectedCityId, current), error: null };
}

function isValidProfileType(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && PROFILE_TYPE_VALUES.has(value));
}
function isValidProfileTypes(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string" && PROFILE_TYPE_VALUES.has(entry));
}

export const maxDuration = 150;

export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;
  const expectedAccount = req?.headers.get("X-Profile-Account");
  if (expectedAccount && expectedAccount !== userId) return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 409);

  const { data: base, error: dbError } = await db
    .from("profiles")
    .select(PROFILE_COLS)
    .eq("user_id", userId)
    .maybeSingle();

  if (dbError) return privateNoStoreJson({ error: tResponse('System.requestFailed') }, 500);

  let data = base;
  let unavailableFields: string[] = [];
  if (base) {
    const optionalResult = await selectOptionalProfileColumns<Record<string, unknown>>(
      PROFILE_OPTIONAL_COLS,
      async (projection) => {
        const result = await db.from("profiles").select(projection).eq("user_id", userId).maybeSingle();
        return { data: result.data as Record<string, unknown> | null, error: result.error };
      },
    );
    if (optionalResult.error) {
      console.error("[profile GET] optional profile fields could not be read");
      return privateNoStoreJson({ error: tResponse("System.requestFailed"), code: optionalResult.error.code }, 500);
    }
    data = Object.assign({}, base, optionalResult.data ?? {}) as typeof base;
    unavailableFields = optionalResult.unavailableFields;
  }

  // Reading a profile must not write Clerk metadata: session claims can lag,
  // and repeated GETs otherwise exhaust the per-user metadata write limit.
  if (data) {
    return privateNoStoreJson({ profile: data, exists: true, unavailableFields });
  }

  return privateNoStoreJson({ profile: null, exists: false, unavailableFields: [] });
}

// Both the full editor and the section editor accept only clips belonging to
// the signed-in profile. Never drop a submitted portfolio on a schema retry.
async function profileVideosForSave(value: unknown, userId: string) {
  const next = parseCompanyVideos(value);
  if (!next) return null;
  const current = await db.from("profiles").select("portfolio_videos").eq("user_id", userId).maybeSingle();
  if (current.error) return null;
  const previous = parseCompanyVideos(current.data?.portfolio_videos ?? []);
  return previous && await canPersistProfileVideos(next, previous, userId) ? next : null;
}

// Keep both generations of readers in sync, including explicit removal of the last link.
function profileReelFields(reels: VideoReelInput[]) {
  const urls = reels.map(reel => reel.url);
  return { video_reels: reels, video_links: urls, reel_url: urls[0] ?? null, showreel_url: urls[0] ?? null };
}

async function checkProfilePictures(data: Record<string, unknown>, userId: string) {
  // Fresh uploads, built-in artwork and removals require no extra profile read.
  if (!invalidProfileImageField(data, null, userId)) return null;
  const current = await db.from("profiles").select("avatar_url,cover_image_url,profile_images,portfolio_images").eq("user_id", userId).maybeSingle();
  const t = await getResponseTranslations();
  if (current.error) return privateNoStoreJson({ error: t("System.requestFailed") }, 503);
  const field = invalidProfileImageField(data, current.data, userId);
  return field ? privateNoStoreJson({ error: t("mediaSecurity.saveFailed"), field }, 400) : null;
}

export async function POST(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;
  const expectedAccount = req?.headers.get("X-Profile-Account");
  if (expectedAccount && expectedAccount !== userId) return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 409);

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: tResponse('System.m_9c5ea1715bd5') }, { status: 400 });
  const suppliedLinks = body.profile_links === undefined ? undefined : validateProfileLinks(body.profile_links);
  if (suppliedLinks && !suppliedLinks.valid) return privateNoStoreJson({error:tResponse("ProfileLinks.invalid")},400);
  const reels = body.video_reels === undefined ? undefined : validateVideoReels(body.video_reels);
  if (reels === null) return privateNoStoreJson({ error: tResponse("MoodboardStudio.invalidLink"), field: "video_reels" }, 400);
  const {
    display_name, pronouns, show_pronouns, bio, location, avatar_url, skills, memberships, portfolio_url, positions,
    portfolio_images, profile_images, experience, profile_types, profile_type, slug, phone, contact_email,
    available, available_from, travel_ready, availability_config, languages, reel_url, imdb_url, crew,
    cover_image_url, instagram_url, tiktok_url, youtube_url, vimeo_url, linkedin_url, website_url,
    day_rate, filmography, video_links, focal_point, physical, performance, model_measurements, casting,
  } = body;

  if (day_rate !== undefined && day_rate !== null && (!Number.isSafeInteger(day_rate) || day_rate < 0)) return privateNoStoreJson({error:tResponse("System.priceMetadataInvalid")},400);

  if ((pronouns !== undefined && !validPronouns(pronouns)) || (show_pronouns !== undefined && typeof show_pronouns !== "boolean")) {
    return privateNoStoreJson({ error: tResponse("ProfileIdentity.invalidPronouns") }, 400);
  }

  if (crew && typeof crew === "object" && "location_settings" in crew) {
    const locations = normalizeLocationSettings(crew.location_settings);
    if (!locations) return privateNoStoreJson({ error: tResponse("ProfileLocations.invalid"), field: "location_settings" }, 400);
    crew.location_settings = locations;
  }
  if (hasInvalidCareerStage(crew) || hasInvalidProfilePresentation(crew) || hasInvalidOccupationForm(crew) || (crew && typeof crew === "object" && "price_currency" in crew && !isStoredCurrency((crew as Record<string,unknown>).price_currency))) {
    return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 400);
  }

  if (focal_point !== undefined && !validProfileFocalPoint(focal_point)) {
    return NextResponse.json({ error: tResponse('System.m_a9e61c5f5c7e') }, { status: 400 });
  }

  const place = typeof location === "string" ? await profilePlaceFields(userId, location, body.selected_place_city_id) : null;
  if (place?.error) return privateNoStoreJson({ error: (await getTranslations("Places"))("unavailable") }, 503);
  const fieldErrors: Record<string, string> = {};
  if (typeof display_name !== "string" || !display_name.trim()) fieldErrors.display_name = "Bitte gib deinen Namen ein.";
  if (typeof location !== "string" || !String(place?.fields?.place_city_name ?? '').trim()) fieldErrors.location = tResponse("Places.personalCityOnly");
  if (profile_type !== undefined && !isValidProfileType(profile_type)) {
    return NextResponse.json({ error: tResponse('System.m_39a06a4868c7') }, { status: 400 });
  }
  if (profile_types !== undefined && !isValidProfileTypes(profile_types)) {
    return NextResponse.json({ error: tResponse('System.m_61d340f2b8c0') }, { status: 400 });
  }
  const normalizedProfileTypes = normalizeProfileTypes(profile_types ?? [], profile_type ?? null);
  const previous = await db.from("profiles").select("positions, crew, role").eq("user_id", userId).maybeSingle();
  if (previous.error) return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 503);
  const activity = { positions, crew, role: previous.data?.role };
  if (!profileOccupationsUnchanged(activity, previous.data)) {
    const primaryError = primaryOccupationError(crew, positions) ?? crewOccupationsError(crew, positions);
    if (primaryError) fieldErrors.activity = primaryError;
  }
  const focusError = profileOccupationFocusError(activity, previous.data);
  if (focusError) fieldErrors.activity = tResponse(`occupation.${focusError}`);
  const hasPositions = Array.isArray(positions) && positions.some((position: unknown) => typeof position === "string" && position.trim());
  if (!hasPositions && normalizedProfileTypes.length === 0) fieldErrors.activity = "Bitte wähle mindestens eine Tätigkeit aus.";
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ error: tResponse('System.m_09c9f4d72a9a'), fieldErrors }, { status: 400 });
  }
  const requestedPrimary = normalizedProfileTypes[0] ?? null;

  let normalizedSlug: string | null = null;
  if (slug && String(slug).trim()) {
    normalizedSlug = String(slug).trim().toLowerCase();
    if (!/^[a-z0-9_-]{3,64}$/.test(normalizedSlug)) {
      return NextResponse.json({ error: tResponse('System.m_d241d7b26773') }, { status: 400 });
    }
    const { data: conflict } = await db
      .from("profiles")
      .select("user_id")
      .eq("slug", normalizedSlug)
      .neq("user_id", userId)
      .maybeSingle();
    if (conflict) return NextResponse.json({ error: tResponse('System.m_edf88737f30c') }, { status: 409 });
  }

  const pictureError = await checkProfilePictures(body, userId);
  if (pictureError) return pictureError;
  const videos = body.portfolio_videos === undefined ? undefined : await profileVideosForSave(body.portfolio_videos, userId);
  if (videos === null) return privateNoStoreJson({ error: tResponse("CompanyVideos.saveError"), field: "portfolio_videos" }, 400);
  const payload: Record<string, unknown> = {
    user_id: userId,
    display_name: display_name.trim(),
    ...(pronouns !== undefined ? { pronouns: pronouns?.trim() || null } : {}),
    ...(show_pronouns !== undefined ? { show_pronouns } : {}),
    bio: bio?.trim() ?? "",
    location: location?.trim() ?? "",
    ...place?.fields,
    avatar_url: avatar_url ?? null,
    skills: skills ?? [],
    memberships: memberships ?? [],
    portfolio_url: portfolio_url?.trim() || null,
    positions: positions ?? [],
    languages: languages ?? [],
    portfolio_images: portfolio_images ?? [],
    ...(videos !== undefined && { portfolio_videos: videos }),
    profile_images: profile_images ?? [],
    experience: experience?.trim() ?? "",
    account_type: "person",
    profile_types: normalizedProfileTypes,
    profile_type: requestedPrimary,
    slug: normalizedSlug,
    phone: phone?.trim() || null,
    contact_email: contact_email?.trim() || null,
    available: available ?? true,
    available_from: available_from ?? null,
    travel_ready: travel_ready ?? false,
    availability_config: availability_config ?? null,
    imdb_url: imdb_url ?? null,
    physical: physical ?? null,
    performance: performance ?? null,
    model_measurements: model_measurements ?? null,
    casting: casting ?? null,
    crew: preserveProfilePresentation(previous.data?.crew, preserveOccupationForm(previous.data?.crew, preserveCareerStage(previous.data?.crew,
      previous.data?.crew?.location_settings && !(crew && typeof crew === "object" && "location_settings" in crew) ? { ...(crew ?? {}), location_settings: previous.data.crew.location_settings } : crew ?? null))),
    cover_image_url: cover_image_url ?? null,
    instagram_url: instagram_url ?? null,
    tiktok_url: tiktok_url ?? null,
    youtube_url: youtube_url ?? null,
    vimeo_url: vimeo_url ?? null,
    linkedin_url: linkedin_url ?? null,
    website_url: suppliedLinks ? suppliedLinks.links[0]?.url ?? null : website_url ?? null,
    ...(suppliedLinks && {profile_links:suppliedLinks.links}),
    day_rate: day_rate ?? null,
    filmography: filmography ?? [],
    ...(reels !== undefined ? profileReelFields(reels) : {
      ...(reel_url !== undefined && { reel_url: reel_url ?? null }),
      ...(video_links !== undefined && { video_links: video_links ?? [] }),
    }),
    focal_point: focal_point ?? null,
    updated_at: new Date().toISOString(),
  };
  const saveResult = await retryWithoutMissingOptionalProfileColumns(
    payload,
    PROFILE_OPTIONAL_COLUMN_SET,
    async (nextPayload) => {
      const result = body.profileArt !== undefined
        ? await saveProfileWithArt(userId, nextPayload, body.profileArt, true)
        : await db.from("profiles").upsert(nextPayload, { onConflict: "user_id" }).select().single();
      return { data: result.data as Record<string, unknown> | null, error: result.error };
    },
  );
  if (saveResult.error) {
      if (body.profileArt !== undefined || saveResult.error.message?.startsWith("ART_")) {
        const failure = profileArtDatabaseFailure(saveResult.error);
        return privateNoStoreJson({error: tResponse(failure.code === "ART_EXPIRED" ? "ExclusiveProfileArt.expired" : "ExclusiveProfileArt.error"), code: failure.code}, failure.status);
      }
    console.error("[profile POST] database save failed");
    return NextResponse.json({ error: tResponse("System.requestFailed"), code: saveResult.error.code }, { status: 500 });
  }
  const data = saveResult.data;
  const unavailableFields = saveResult.unavailableFields;

  if (!data) {
    return NextResponse.json({ error: tResponse('System.m_9ab61ef20592') }, { status: 500 });
  }

  // Mark profile as complete in Clerk metadata (best-effort — JWT refresh takes ~60s)
  try {
    const clerk = await clerkClient();
    await clerk.users.updateUserMetadata(userId, {
      publicMetadata: { profileComplete: true },
    });
  } catch {
    console.error("[profile POST] failed to set Clerk metadata");
  }
  // Welcome email is sent by the Clerk webhook (user.created) — no duplicate here

  revalidateTag("profiles", { expire: 0 });

  return NextResponse.json({ profile: data, unavailableFields });
}

// All known profile columns — any unknown key from the client is silently dropped
const ALLOWED_PATCH_KEYS = new Set([
  // SECURITY: "role", "verified", "account_type" excluded — set via admin routes only
  "display_name", "display_name_alias", "slug", "phone", "contact_email", "location", "bio", "pronouns", "show_pronouns",
  "available", "available_from", "travel_ready",
  "avatar_url", "cover_image_url", "portfolio_url", "website_url", "profile_links",
  "skills", "memberships", "positions", "languages", "portfolio_images", "portfolio_videos", "profile_images", "experience",
  "reel_url", "imdb_url",
  "instagram_url", "tiktok_url", "youtube_url", "vimeo_url", "linkedin_url",
  "day_rate", "filmography", "video_links", "video_reels",
  "availability_config",
  "profile_types",
  "profile_type", "modules", "physical", "performance", "model_measurements", "casting", "crew", "creative", "vendor",
  "focal_point", "tagline",
]);

export async function PATCH(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  try {
    const authResult = await requireAuth();
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;
    const expectedAccount = req.headers.get("X-Profile-Account");
    if (expectedAccount && expectedAccount !== userId) return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 409);

    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: tResponse('System.m_9c5ea1715bd5') }, { status: 400 });

    // Only pass known columns to Supabase to avoid "column does not exist" errors
    const safe = Object.fromEntries(
      Object.entries(body).filter(([k]) => ALLOWED_PATCH_KEYS.has(k))
    );
    if (safe.video_reels !== undefined) {
      const reels = validateVideoReels(safe.video_reels);
      if (reels === null) return privateNoStoreJson({ error: tResponse("MoodboardStudio.invalidLink"), field: "video_reels" }, 400);
      Object.assign(safe, profileReelFields(reels));
    }
    const pictureError = await checkProfilePictures(safe, userId);
    if (pictureError) return pictureError;
    if (safe.portfolio_videos !== undefined) {
      const videos = await profileVideosForSave(safe.portfolio_videos, userId);
      if (!videos) return privateNoStoreJson({ error: tResponse("CompanyVideos.saveError"), field: "portfolio_videos" }, 400);
      safe.portfolio_videos = videos;
    }
    if (safe.profile_links !== undefined) {
      const parsed = validateProfileLinks(safe.profile_links);
      if (!parsed.valid) return privateNoStoreJson({error:tResponse("ProfileLinks.invalid")},400);
      safe.profile_links = parsed.links; safe.website_url = parsed.links[0]?.url ?? null;
    }
    if (Object.keys(safe).length === 0) {
      return NextResponse.json({ error: tResponse('System.m_f1389f5a0bd3') }, { status: 400 });
    }
    if (("pronouns" in safe && !validPronouns(safe.pronouns)) || ("show_pronouns" in safe && typeof safe.show_pronouns !== "boolean")) {
      return privateNoStoreJson({ error: tResponse("ProfileIdentity.invalidPronouns") }, 400);
    }
    if (safe.day_rate !== undefined && safe.day_rate !== null && (!Number.isSafeInteger(safe.day_rate) || Number(safe.day_rate) < 0)) return privateNoStoreJson({error:tResponse("System.priceMetadataInvalid")},400);
    if (hasInvalidCareerStage(safe.crew) || hasInvalidProfilePresentation(safe.crew) || hasInvalidOccupationForm(safe.crew) || (safe.crew && typeof safe.crew === "object" && "price_currency" in safe.crew && !isStoredCurrency((safe.crew as Record<string,unknown>).price_currency))) {
      return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 400);
    }
    if (typeof safe.pronouns === "string") safe.pronouns = safe.pronouns.trim() || null;
    if ("focal_point" in safe && !validProfileFocalPoint(safe.focal_point)) {
      return NextResponse.json({ error: tResponse('System.m_a9e61c5f5c7e') }, { status: 400 });
    }
    if ("profile_type" in safe && !isValidProfileType(safe.profile_type)) {
      return NextResponse.json({ error: tResponse('System.m_39a06a4868c7') }, { status: 400 });
    }
    if ("profile_types" in safe && !isValidProfileTypes(safe.profile_types)) {
      return NextResponse.json({ error: tResponse('System.m_61d340f2b8c0') }, { status: 400 });
    }
    if ("profile_types" in safe) {
      const normalizedTypes = normalizeProfileTypes(safe.profile_types as string[], safe.profile_type as string | null | undefined);
      safe.profile_types = normalizedTypes;
      safe.profile_type = normalizedTypes[0] ?? null;
    } else if ("profile_type" in safe) {
      safe.profile_types = typeof safe.profile_type === "string" ? [safe.profile_type] : [];
    }

    const place = typeof safe.location === "string" ? await profilePlaceFields(userId, safe.location, body.selected_place_city_id) : null;
    if (place?.error) return privateNoStoreJson({ error: (await getTranslations("Places"))("unavailable") }, 503);
    const fieldErrors: Record<string, string> = {};
    if ("display_name" in safe && (typeof safe.display_name !== "string" || !safe.display_name.trim())) {
      fieldErrors.display_name = "Bitte gib deinen Namen ein.";
    }
    if ("location" in safe && (typeof safe.location !== "string" || !String(place?.fields?.place_city_name ?? '').trim())) {
      fieldErrors.location = tResponse("Places.personalCityOnly");
    }
    if (safe.crew && typeof safe.crew === "object" && "location_settings" in safe.crew) {
      const locations = normalizeLocationSettings((safe.crew as Record<string, unknown>).location_settings);
      if (!locations) return privateNoStoreJson({ error: tResponse("ProfileLocations.invalid"), field: "location_settings" }, 400);
      safe.crew = { ...safe.crew, location_settings: locations };
    }
    let previousActivity: OccupationProfile | null = null;
    if ("positions" in safe || "crew" in safe || "profile_types" in safe || "profile_type" in safe) {
      // PATCH leaves omitted fields unchanged. Validate the resulting activity
      // selection rather than treating those saved fields as empty.
      const current = await db.from("profiles").select("positions, profile_type, crew, role").eq("user_id", userId).maybeSingle();
      if (current.error) return privateNoStoreJson({ error: tResponse("System.requestFailed"), code: current.error.code }, 500);
      previousActivity = current.data;
      // Omitted occupation fields survive older clients and partial crew edits.
      if (safe.crew && typeof safe.crew === "object" && !Array.isArray(safe.crew)) safe.crew = { ...current.data?.crew, ...safe.crew };
      else if (current.data?.crew?.location_settings) safe.crew = { location_settings: current.data.crew.location_settings };
      if (Object.hasOwn(safe, "crew")) safe.crew = preserveProfilePresentation(current.data?.crew, preserveOccupationForm(current.data?.crew, preserveCareerStage(current.data?.crew, safe.crew)));
      const optional = await selectOptionalProfileColumns<Record<string, unknown>>(
        ["profile_types"],
        async (projection) => {
          const result = await db.from("profiles").select(projection).eq("user_id", userId).maybeSingle();
          return { data: result.data as Record<string, unknown> | null, error: result.error };
        },
      );
      if (optional.error) return privateNoStoreJson({ error: tResponse("System.requestFailed"), code: optional.error.code }, 500);
      const activity: Record<string, unknown> = { ...current.data, ...optional.data, ...safe };
      const hasPositions = Array.isArray(activity.positions) && activity.positions.some((position) => typeof position === "string" && position.trim());
      const types = normalizeProfileTypes(
        activity.profile_types as string[] | null | undefined,
        activity.profile_type as string | null | undefined,
      );
      if (!hasPositions && types.length === 0) fieldErrors.activity = "Bitte wähle mindestens eine Tätigkeit aus.";
    }
    if ("positions" in safe || "crew" in safe) {
      const activity = { ...previousActivity, ...safe } as OccupationProfile;
      if (!profileOccupationsUnchanged(activity, previousActivity)) {
        const primaryError = primaryOccupationError(activity.crew, activity.positions) ?? crewOccupationsError(activity.crew, activity.positions);
        if (primaryError) fieldErrors.activity = primaryError;
      }
      const focusError = profileOccupationFocusError(activity, previousActivity);
      if (focusError) fieldErrors.activity = tResponse(`occupation.${focusError}`);
    }
    if (Object.keys(fieldErrors).length > 0) {
      return NextResponse.json({ error: tResponse('System.m_09c9f4d72a9a'), fieldErrors }, { status: 400 });
    }

    if (place?.fields) Object.assign(safe, place.fields);

    // Slug: validate format and check uniqueness to prevent profile hijacking
    if ("slug" in safe) {
      const rawSlug = safe.slug;
      // Guard: null/empty/whitespace → clear slug, no uniqueness check needed.
      // (Prevents String(null)==="null" being stored as a real slug and blocking all subsequent signups.)
      if (!rawSlug || (typeof rawSlug === "string" && !rawSlug.trim())) {
        safe.slug = null;
      } else {
        const slug = String(rawSlug).trim().toLowerCase();
        if (!/^[a-z0-9_-]{3,64}$/.test(slug)) {
          return NextResponse.json({ error: tResponse('System.m_c17fa5e7a5fb') }, { status: 400 });
        }
        const { data: conflict } = await db
          .from("profiles")
          .select("user_id")
          .eq("slug", slug)
          .neq("user_id", userId)
          .maybeSingle();
        if (conflict) {
          return NextResponse.json({ error: tResponse('System.m_cfcff78f63f5') }, { status: 409 });
        }
        safe.slug = slug;
      }
    }

    const updated_at = new Date().toISOString();
    const payload: Record<string, unknown> = { ...safe, updated_at };
    const saveResult = await retryWithoutMissingOptionalProfileColumns(
      payload,
      PROFILE_OPTIONAL_COLUMN_SET,
      async (nextPayload) => {
        const result = body.profileArt !== undefined
          ? await saveProfileWithArt(userId, nextPayload, body.profileArt, false)
          : await db.from("profiles").update(nextPayload).eq("user_id", userId).select("user_id, updated_at").maybeSingle();
        return { data: result.data as { user_id: string; updated_at?: string } | null, error: result.error };
      },
    );

    if (saveResult.error) {
      if (body.profileArt !== undefined || saveResult.error.message?.startsWith("ART_")) {
        const failure = profileArtDatabaseFailure(saveResult.error);
        return privateNoStoreJson({error: tResponse(failure.code === "ART_EXPIRED" ? "ExclusiveProfileArt.expired" : "ExclusiveProfileArt.error"), code: failure.code}, failure.status);
      }
      console.error("[profile PATCH] database save failed");
      return NextResponse.json({ error: tResponse("System.requestFailed"), code: saveResult.error.code }, { status: 500 });
    }
    if (!saveResult.data) return NextResponse.json({ error: tResponse('System.m_80b5e901d33c') }, { status: 404 });

    revalidateTag("profiles", { expire: 0 });
    if (saveResult.unavailableFields.length > 0) {
      return NextResponse.json({ success: true, updated_at: saveResult.data.updated_at, unavailableFields: saveResult.unavailableFields });
    }
    return NextResponse.json({ success: true, updated_at: saveResult.data.updated_at, unavailableFields: [] });
  } catch {
    console.error("[profile PATCH] unexpected failure");
    return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  }
}

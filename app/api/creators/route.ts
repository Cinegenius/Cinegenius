import { publicLocationFields } from "@/lib/profile-locations-server";
import {careerDepartmentIds, careerStageFromCrew} from "@/lib/career-stage";
import { listingCurrency, formatOfferAmount } from "@/lib/currency";
import { occupationFormFromCrew } from "@/lib/occupation-form";
import { auth } from "@clerk/nextjs/server";
import { profileAccessFor } from "@/lib/profile-privacy-server";
import { projectProfilePrivacy } from "@/lib/profile-privacy";
import { getTranslations as getResponseTranslations } from "next-intl/server";
import { getLocale } from "next-intl/server";
import { placeReadFields } from "@/lib/places/catalog";
import { isPeopleDirectoryProfile } from "@/lib/profile-provider-filters";
import { crewOccupationIds } from "@/lib/crew-occupations";
import { primaryOccupationForPositions, occupationReference } from "@/lib/primary-occupation";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { PROFILE_CATEGORY_MAP, PROFILE_TYPE_LABELS, type ProfileType } from "@/lib/profile-types";
import { getProfileDisplayPositions, normalizeProfileTypes } from "@/lib/profile-display";
import { getPrivateProfileIds } from "@/lib/trust";

const PAGE_SIZE = 48;

// GET /api/creators?page=1  → next page of profiles (page 0 = first 96 served by SSR)
export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const locale = await getLocale();
  const page = Math.max(1, Math.min(100000, parseInt(req.nextUrl.searchParams.get("page") ?? "1", 10) || 1));
  const from = 96 + (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const { data: profiles, error } = await db
    .from("profiles")
    .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,user_id, display_name, location, bio, skills, role, positions, crew, available, avatar_url, portfolio_images, languages, profile_types, profile_type, physical, availability_config, day_rate, travel_ready, verified, tagline, focal_point")
    .not("display_name", "is", null)
    .neq("display_name", "")
    .order("display_name", { ascending: true })
    .order("user_id", { ascending: true })
    .range(from, to);

  if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });

  const { userId } = await auth();
  const privacy = await profileAccessFor((profiles ?? []).map(profile => profile.user_id), userId);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const creators = (profiles ?? []).filter((profile) => privacy.get(profile.user_id)?.profile && isPeopleDirectoryProfile(profile)).map((raw: any) => {
    const p = projectProfilePrivacy(raw, privacy.get(raw.user_id));
    const phys = p.physical ?? {};
    const avail = p.availability_config ?? {};
    const types = normalizeProfileTypes(p.profile_types, p.profile_type);
    const primaryType = (types[0] ?? "") as ProfileType;
    const typeLabel = primaryType ? (PROFILE_TYPE_LABELS[primaryType] ?? "") : "";
    const displayPositions = getProfileDisplayPositions({
      positions: p.positions, crew: p.crew,
      role: p.role,
      profileTypes: types,
      primaryType,
      labels: PROFILE_TYPE_LABELS,
    });
    return {
      id: p.user_id,
      name: p.display_name ?? "Unbekannt",
      role: primaryOccupationForPositions(p.crew?.primaryOccupation, p.positions ?? [], p.role)?.label ?? p.role ?? displayPositions[0] ?? typeLabel ?? "Filmschaffende/r",
      occupationForm: occupationFormFromCrew(p.crew),
        careerStage: careerStageFromCrew(p.crew), careerDepartments: careerDepartmentIds(p.crew),
      positions: displayPositions,
        displayPositions: getProfileDisplayPositions({positions: p.positions, role: p.role, crew: p.crew, profileTypes: types, primaryType, labels: PROFILE_TYPE_LABELS, mode: "summary"}),
      primaryOccupation: occupationReference(primaryOccupationForPositions(p.crew?.primaryOccupation, p.positions ?? [], p.role)),
      occupationIds: crewOccupationIds(p),
      location: p.location ?? "",
        ...placeReadFields(p.location ?? "", p, locale),
        ...publicLocationFields(p, locale),
      image: (Array.isArray(p.portfolio_images) && p.portfolio_images.length > 0) ? p.portfolio_images[0] : (p.avatar_url ?? ""),
      avatar: p.avatar_url ?? "",
      rating: 0, reviews: 0,
      dayRate: p.day_rate ? `${formatOfferAmount(p.day_rate,listingCurrency(p.crew),locale)}${tResponse("common.perDay")}` : tResponse("common.byArrangement"),
      available: p.available ?? true,
      credits: [], skills: p.skills ?? [],
      bio: p.bio ?? p.tagline ?? "",
      languages: p.languages ?? [],
      verified: p.verified ?? false,
      isReal: true as const,
      profile_type: primaryType,
      profile_types: types,
      isVendor: types.some((type) => PROFILE_CATEGORY_MAP[type] === "vendor"),
      hair_color: phys.hair_color ?? "", eye_color: phys.eye_color ?? "",
      body_type: phys.body_type ?? "",
      playing_age_min: phys.playing_age_min ?? null, playing_age_max: phys.playing_age_max ?? null,
      height_cm: phys.height_cm ?? null,
      travel: avail.travel ?? (p.travel_ready ? "national" : ""),
      focal_point: p.focal_point ?? undefined,
    };
  }).filter(Boolean);

  return NextResponse.json({ creators, hasMore: (profiles ?? []).length === PAGE_SIZE }, {headers:{"Cache-Control":"private, no-store"}});
}

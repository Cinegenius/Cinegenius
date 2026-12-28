import { canPersistCompanyVideos } from "@/lib/company-video-server";
import { parseCompanyVideos } from "@/lib/company-video";
import { COMPANY_CATEGORY_BY_ID, companyCategoryMatchesQuery } from "@/lib/companyCategories";
import { taxonomyLabel } from "@/lib/departments";
import { validateProfileLinks } from '@/lib/profile-links';
import { validateVideoReels, type VideoReelInput } from "@/lib/profile-reels";
import { getLocale } from "next-intl/server";
import { getDirectoryCompanies } from "@/lib/company-directory";
import { matchesBrowsePlace } from "@/lib/browse-radius";
import { placeSearchMatches } from "@/lib/places/core";
import { animalCompanySearchText } from "@/lib/animal-taxonomy";
import { normalizeLocationSettings } from "@/lib/profile-locations-server";
import { isCompanyLogoBackground } from "@/lib/company-logo-background";
import { cityWriteFields } from "@/lib/places/catalog";
import { normalizeAnimalCompanyDetails } from "@/lib/animal-taxonomy";
import { bindResponsiblePerson } from "@/lib/responsible-person";
import { getTranslations } from "next-intl/server";
import { accountResponsiblePerson, validateResponsiblePerson, responsibleForCompany } from "@/lib/responsible-person-server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { CATERING_COMPANY_CATEGORY, isCateringSearchQuery, normalizeCateringCompanyDetails } from "@/lib/catering-taxonomy";
import { getCompanyAccess } from "@/lib/company-access";
import { canCompanyRole, normalizeCompanyPublicTitles } from "@/lib/company-roles";
import { canPersistCompanyImages, isCompanyImageUrlOwnedByUser } from "@/lib/company-media";
import { getTranslations as getResponseTranslations } from "next-intl/server";

function revalidateCompanyViews(slug: string) {
  revalidateTag("companies", { expire: 0 });
  revalidateTag("profiles", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/companies");
  revalidatePath(`/companies/${slug}`);
}

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .substring(0, 60);
}

// Full company data — needed for the company editor/dashboard.
const COMPANY_COLS_FULL =
  "place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,location_settings,id, slug, owner_user_id, responsible_person, name, logo_url, logo_background, cover_url, description, city, website, profile_links, email, phone, " +
  "categories, services, portfolio_images, portfolio_videos, video_reels, tagline, bio_short, usp, founded_year, " +
  "legal_form, hq_address, countries, industry_focus, social_links, catering_details, animal_details, published, " +
  "email_public, phone_public, hq_address_public, created_at, updated_at";

// Lighter set for public directory listings.


// GET — list published companies (with optional filters)
export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const mine     = req.nextUrl.searchParams.get("mine") === "true";
  const companyId = req.nextUrl.searchParams.get("company_id");
  const category = req.nextUrl.searchParams.get("category");
  const city     = req.nextUrl.searchParams.get("city");
  const q        = req.nextUrl.searchParams.get("q");
  const page     = Math.max(1, parseInt(req.nextUrl.searchParams.get("page")  ?? "1",  10));
  const limit    = Math.min(100, Math.max(1, parseInt(req.nextUrl.searchParams.get("limit") ?? "24", 10)));
  const from     = (page - 1) * limit;
  const to       = from + limit - 1;

  if (companyId) {
    const authResult = await requireAuth();
    if (authResult instanceof NextResponse) return authResult;
    const access = await getCompanyAccess(companyId, authResult.userId);
    if (!access || !canCompanyRole(access.role, "edit_company")) return NextResponse.json({ error: tResponse('System.m_d12094e3c848') }, { status: 403 });
    const { data, error } = await db.from("companies").select(COMPANY_COLS_FULL).eq("id", companyId).single();
    if (error || !data) return NextResponse.json({ error: tResponse('System.m_c59ef4b12e52') }, { status: 404 });
    const editable = data as unknown as Record<string, unknown>;
    const activeContact = await responsibleForCompany(editable.responsible_person, companyId, String(editable.owner_user_id));
    editable.responsible_person = activeContact || (editable.owner_user_id === authResult.userId ? bindResponsiblePerson(await accountResponsiblePerson(authResult.userId), authResult.userId) : null);
    return NextResponse.json({ data: [data], permissionRole: access.role }, { headers: { "Cache-Control": "private, no-store" } });
  }

  if (mine) {
    const authResult = await requireAuth();
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { data, error } = await db
      .from("companies")
      .select(COMPANY_COLS_FULL)
      .eq("owner_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);           // a user realistically owns < 50 companies

    if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500, headers: { "Cache-Control": "private, no-store" } });
    const rows = data as unknown as Array<Record<string, unknown> & { id: string; owner_user_id: string; responsible_person?: { userId?: string } }> ?? [];
    const fallback = rows.some(row => !row.responsible_person || row.responsible_person.userId !== row.owner_user_id) ? await accountResponsiblePerson(userId) : null;
    const editableRows = await Promise.all(rows.map(async row => ({ ...row, responsible_person: await responsibleForCompany(row.responsible_person, row.id, row.owner_user_id) || bindResponsiblePerson(fallback, userId) })));
    return NextResponse.json({ data: editableRows }, { headers: { "Cache-Control": "private, no-store" } });
  }

  try {
    const locale = await getLocale();
    const search = (q ?? "").trim().slice(0, 80).toLocaleLowerCase(locale);
    const places = { country: req.nextUrl.searchParams.get("country") ?? "", region: req.nextUrl.searchParams.get("region") ?? "", city: city ?? "" };
    const rows = (await getDirectoryCompanies(locale)).filter(company =>
      (!category || company.categories.includes(category)) && matchesBrowsePlace(company, places)
      && (!search || [company.name, company.description, company.city, ...company.services, animalCompanySearchText(company.animal_details, company.categories)].join(" ").toLocaleLowerCase(locale).includes(search)
        || company.categories.some(id => companyCategoryMatchesQuery(id, search, taxonomyLabel(COMPANY_CATEGORY_BY_ID[id]?.label ?? id, tResponse)))
        || placeSearchMatches(company, search) || (!category && isCateringSearchQuery(search) && company.categories.includes(CATERING_COMPANY_CATEGORY.id))));
    return NextResponse.json({ data: rows.slice(from, to + 1), page, limit });
  } catch {
    return NextResponse.json({ error: tResponse("System.requestFailed") }, { status: 503 });
  }
}

// DELETE — delete own company
export async function DELETE(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: tResponse('System.m_4b8591045313') }, { status: 400 });

  // Verify ownership
  const { data: company } = await db
    .from("companies")
    .select("id")
    .eq("id", id)
    .eq("owner_user_id", userId)
    .single();

  if (!company) return NextResponse.json({ error: tResponse('System.m_cc7aadd6c31b') }, { status: 403 });

  // Delete related data first
  await db.from("company_members").delete().eq("company_id", id);
  await db.from("company_equipment").delete().eq("company_id", id);
  await db.from("company_services").delete().eq("company_id", id);

  const { error } = await db.from("companies").delete().eq("id", id);
  if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });

  return NextResponse.json({ success: true });
}

// The social channel and other contact links are independent of playable work.
function companyReelFields(reels: VideoReelInput[], socialLinks: Record<string, unknown> | null) {
  const links = { ...socialLinks };
  const firstVimeo = reels.find(reel => reel.url.startsWith("https://vimeo.com/"));
  if (firstVimeo) links.vimeo_showreel = firstVimeo.url;
  else delete links.vimeo_showreel;
  return { video_reels: reels, social_links: links };
}

// POST — create or update company
export async function POST(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const body = await req.json();
  const reels = body.video_reels === undefined ? undefined : validateVideoReels(body.video_reels);
  if (reels === null) return NextResponse.json({ error: tResponse("MoodboardStudio.invalidLink"), field: "video_reels" }, { status: 400 });
  const videos = body.portfolio_videos === undefined ? undefined : parseCompanyVideos(body.portfolio_videos);
  const invalidVideos = () => NextResponse.json({ error: tResponse("CompanyVideos.saveError"), field: "portfolio_videos" }, { status: 400 });
  if (videos === null) return invalidVideos();
  const suppliedLinks = body.profile_links === undefined ? undefined : validateProfileLinks(body.profile_links);
  if (suppliedLinks && !suppliedLinks.valid) return NextResponse.json({ error: tResponse("ProfileLinks.invalid"), field: "profile_links" }, { status: 400 });
  const {
    id, name, logo_url, logo_background, cover_url, description, city, website, email, phone,
    categories, services, portfolio_images, owner_title, owner_titles,
    tagline, bio_short, usp, founded_year, legal_form, hq_address, countries, industry_focus,
    email_public, phone_public, hq_address_public,
    social_links,
    catering_details, animal_details,
    onboarding_request_key,
  } = body;

  if (logo_background !== undefined && !isCompanyLogoBackground(logo_background)) {
    return NextResponse.json({ error: tResponse("CompanyLogoBackground.invalid"), field: "logo_background" }, { status: 400 });
  }

  const invalidName = typeof name !== "string" || !name.trim();
  if (invalidName || typeof city !== "string" || !cityWriteFields(city, body.selected_place_city_id).city.trim()) {
    return NextResponse.json({ error: tResponse('System.m_ad57e76d7073'), field: invalidName ? "name" : "city" }, { status: 400 });
  }
  if (onboarding_request_key !== undefined && (typeof onboarding_request_key !== "string" || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(onboarding_request_key))) {
    return NextResponse.json({ error: tResponse('System.m_e4eb55646155') }, { status: 400 });
  }
  for (const [field, value] of [["email_public", email_public], ["phone_public", phone_public], ["hq_address_public", hq_address_public]] as const) {
    if (value !== undefined && typeof value !== "boolean") {
      return NextResponse.json({ error: tResponse('System.m_e675b8de5085', { value0: String(field) }) }, { status: 400 });
    }
  }

  if (!id) {
    const storageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const allowedSingleImage = (candidate: unknown) => candidate == null || candidate === "" || (typeof candidate === "string" && candidate.length <= 2048 && isCompanyImageUrlOwnedByUser(candidate, userId, storageUrl));
    const invalidImage = !allowedSingleImage(logo_url) ? "logo_url"
      : !allowedSingleImage(cover_url) ? "cover_url"
      : !canPersistCompanyImages(portfolio_images ?? [], [], userId, storageUrl) ? "portfolio_images" : null;
    if (invalidImage) return NextResponse.json({ error: tResponse('System.m_10cf186e7bfb'), field: invalidImage }, { status: 400 });
  }

  const locations = body.location_settings === undefined ? undefined : normalizeLocationSettings(body.location_settings, true);
  if (locations === null) return NextResponse.json({ error: tResponse("ProfileLocations.invalid"), field: "location_settings" }, { status: 400 });

  // Update existing
  if (id) {
    const { data: existing } = await db
      .from("companies")
      .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,location_settings,id, slug, owner_user_id, responsible_person, logo_url, cover_url, portfolio_images, portfolio_videos, social_links, email_public, phone_public, hq_address_public")
      .eq("id", id)
      .single();

    if (!existing) return NextResponse.json({ error: tResponse('System.m_cc7aadd6c31b') }, { status: 403 });
    const access = await getCompanyAccess(id, userId);
    if (!access || !canCompanyRole(access.role, "edit_company")) return NextResponse.json({ error: tResponse('System.m_b994e1257717') }, { status: 403 });
    const activeResponsible = await responsibleForCompany(existing.responsible_person, id, existing.owner_user_id);
    const responsibleAccountId = activeResponsible?.userId || existing.owner_user_id;
    const responsible = await validateResponsiblePerson(body.responsible_person ?? activeResponsible ?? undefined, responsibleAccountId, true);
    if (responsible.response) return responsible.response;
    if (userId !== responsibleAccountId && activeResponsible?.public === false && responsible.person?.public === true) {
      return NextResponse.json({ error: (await getTranslations("responsiblePerson"))("unauthorized"), field: "responsible_person" }, { status: 403 });
    }
    // Editors preserve the existing contact; changing public function never grants rights.
    if (userId !== responsibleAccountId && userId !== existing.owner_user_id && body.responsible_person !== undefined && JSON.stringify(bindResponsiblePerson(responsible.person, responsibleAccountId)) !== JSON.stringify(bindResponsiblePerson(existing.responsible_person, responsibleAccountId))) {
      return NextResponse.json({ error: (await getTranslations("responsiblePerson"))("unauthorized"), field: "responsible_person" }, { status: 403 });
    }
    const storageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const nextLogo = logo_url === undefined ? existing.logo_url : logo_url;
    const nextCover = cover_url === undefined ? existing.cover_url : cover_url;
    if (videos !== undefined) {
      const previous = parseCompanyVideos(existing.portfolio_videos ?? []);
      if (!previous || !await canPersistCompanyVideos(videos, previous, userId, id)) return invalidVideos();
    }
    const nextPortfolio = portfolio_images === undefined ? existing.portfolio_images : portfolio_images;
    const allowedSingleImage = (candidate: unknown, previous: string | null) => candidate == null || candidate === "" || (typeof candidate === "string" && candidate.length <= 2048 && (candidate === previous || isCompanyImageUrlOwnedByUser(candidate, userId, storageUrl)));
    if (!allowedSingleImage(nextLogo, existing.logo_url) || !allowedSingleImage(nextCover, existing.cover_url)) {
      return NextResponse.json({ error: tResponse('System.m_9b2dc3e66d2a') }, { status: 400 });
    }
    if (!canPersistCompanyImages(nextPortfolio, existing.portfolio_images, userId, storageUrl)) {
      return NextResponse.json({ error: tResponse('System.m_2c127998a651') }, { status: 400 });
    }

    const { data, error } = await db
      .from("companies")
      .update({
        ...((userId === responsibleAccountId || userId === existing.owner_user_id) && { responsible_person: responsible.person }),
        name: name.trim(),
        logo_url: nextLogo ?? null,
        ...(logo_background !== undefined && { logo_background }),
        cover_url: nextCover ?? null,
        description: description?.trim() ?? "",
        ...cityWriteFields(city.trim(), body.selected_place_city_id),
        ...(locations !== undefined && { location_settings: locations }),
        website: suppliedLinks ? suppliedLinks.links[0]?.url ?? null : website?.trim() || null,
        ...(suppliedLinks && {profile_links:suppliedLinks.links}),
        email: email?.trim() || null,
        phone: phone?.trim() || null,
        email_public: typeof email_public === "boolean" ? email_public : existing.email_public === true,
        phone_public: typeof phone_public === "boolean" ? phone_public : existing.phone_public === true,
        hq_address_public: typeof hq_address_public === "boolean" ? hq_address_public : existing.hq_address_public === true,
        categories: categories ?? [],
        services: services ?? [],
        portfolio_images: nextPortfolio,
        ...(videos !== undefined && { portfolio_videos: videos }),
        tagline: tagline?.trim() || null,
        bio_short: bio_short?.trim() || null,
        usp: usp?.trim() || null,
        founded_year: founded_year ? Number(founded_year) : null,
        legal_form: legal_form?.trim() || null,
        hq_address: hq_address?.trim() || null,
        countries: countries ?? [],
        industry_focus: industry_focus ?? [],
        ...(reels !== undefined
          ? companyReelFields(reels, social_links ?? existing.social_links)
          : social_links !== undefined && { social_links: social_links ?? {} }),
        ...(animal_details !== undefined && { animal_details: normalizeAnimalCompanyDetails(animal_details) }),
        ...(catering_details !== undefined && { catering_details: normalizeCateringCompanyDetails(catering_details) }),
        // Saving a company profile makes it publicly discoverable. Keep this
        // policy server-side so older clients cannot accidentally create drafts.
        published: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });

    // Only the actual account owner can update the owner's public job title.
    if (existing.owner_user_id === userId) {
      const ownerTitles = normalizeCompanyPublicTitles(owner_titles ?? owner_title);
      await db.from("company_members").upsert(
        { company_id: id, user_id: userId, role: "owner", status: "accepted", title: ownerTitles[0] ?? null, public_titles: ownerTitles },
        { onConflict: "company_id,user_id" }
      );
    }

    revalidateCompanyViews(data.slug);

    return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  }

  const responsible = await validateResponsiblePerson(body.responsible_person, userId, true);
  if (responsible.response) return responsible.response;

  // Create new — generate unique slug
  const baseSlug = generateSlug(name.trim());
  let slug = baseSlug;
  if (typeof onboarding_request_key === "string") {
    // Keep setup retries idempotent without changing the company schema.
    slug = `${baseSlug}-start-${onboarding_request_key.replaceAll("-", "").slice(0, 16)}`;
    const { data: existingRequest, error: lookupError } = await db
      .from("companies")
      .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,location_settings,id, slug, owner_user_id")
      .eq("slug", slug)
      .maybeSingle();
    if (lookupError) return NextResponse.json({ error: tResponse('System.m_373a87c38471') }, { status: 500 });
    if (existingRequest && existingRequest.owner_user_id === userId) {
      const { data: company, error: companyError } = await db
        .from("companies")
        .update({ responsible_person: responsible.person, published: true, updated_at: new Date().toISOString() })
        .eq("id", existingRequest.id)
        .eq("owner_user_id", userId)
        .select(COMPANY_COLS_FULL)
        .single();
      if (companyError) return NextResponse.json({ error: tResponse('System.m_a6b8746906cf') }, { status: 500 });
      revalidateCompanyViews(existingRequest.slug);
      return NextResponse.json({ data: company });
    }
    if (existingRequest) return NextResponse.json({ error: tResponse('System.m_998905482869') }, { status: 409 });
  } else {
    const { data: existing } = await db
      .from("companies")
      .select("slug")
      .ilike("slug", `${baseSlug}%`);
    if (existing && existing.length > 0) {
      const taken = new Set(existing.map((r: { slug: string }) => r.slug));
      let n = 2;
      while (taken.has(slug)) { slug = `${baseSlug}-${n++}`; }
    }
  }

  if (videos !== undefined && !await canPersistCompanyVideos(videos, [], userId)) return invalidVideos();

  const { data, error } = await db
    .from("companies")
    .insert({
      owner_user_id: userId,
      responsible_person: responsible.person,
      slug,
      name: name.trim(),
      logo_url: logo_url ?? null,
      logo_background: logo_background ?? "auto",
      cover_url: cover_url ?? null,
      description: description?.trim() ?? "",
      ...cityWriteFields(city.trim(), body.selected_place_city_id),
        ...(locations !== undefined && { location_settings: locations }),
      website: suppliedLinks ? suppliedLinks.links[0]?.url ?? null : website?.trim() || null,
        ...(suppliedLinks && {profile_links:suppliedLinks.links}),
      email: email?.trim() || null,
      phone: phone?.trim() || null,
      email_public: email_public === true,
      phone_public: phone_public === true,
      hq_address_public: hq_address_public === true,
      categories: categories ?? [],
      services: services ?? [],
      portfolio_images: portfolio_images ?? [],
      portfolio_videos: videos ?? [],
      tagline: tagline?.trim() || null,
      bio_short: bio_short?.trim() || null,
      usp: usp?.trim() || null,
      founded_year: founded_year ? Number(founded_year) : null,
      legal_form: legal_form?.trim() || null,
      hq_address: hq_address?.trim() || null,
      countries: countries ?? [],
      industry_focus: industry_focus ?? [],
      ...(reels !== undefined ? companyReelFields(reels, social_links) : { social_links: social_links ?? {} }),
      animal_details: normalizeAnimalCompanyDetails(animal_details),
      catering_details: normalizeCateringCompanyDetails(catering_details),
      published: true,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });

  // Auto-add owner to company_members as owner/accepted
  await db
    .from("company_members")
    .upsert(
      { company_id: data.id, user_id: userId, role: "owner", status: "accepted", title: normalizeCompanyPublicTitles(owner_titles ?? owner_title)[0] ?? null, public_titles: normalizeCompanyPublicTitles(owner_titles ?? owner_title) },
      { onConflict: "company_id,user_id" }
    );

  // Also mark profile as company type
  await db
    .from("profiles")
    .update({ account_type: "company", updated_at: new Date().toISOString() })
    .eq("user_id", userId);

  revalidateCompanyViews(data.slug);

  return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

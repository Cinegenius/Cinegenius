import { profileSpotlight } from "@/components/focus/StoryLinks";
import { parseCompanyVideos } from "@/lib/company-video";
import PersonalCatalog from "@/components/fundus/PersonalCatalog";
import { fundusKind } from "@/lib/fundus";
import { publicFundus } from "@/lib/fundus-server";
import { publicLocationFields } from "@/lib/profile-locations-server";
import type { CompanyLogoBackground } from "@/lib/company-logo-background";
import { withProjectSeries } from "@/lib/project-series-server";
import { listingCurrency } from "@/lib/currency";
import { occupationFormFromCrew, type OccupationForm } from "@/lib/occupation-form";
import { profileAccessFor, filterPublicListings } from "@/lib/profile-privacy-server";
import { projectProfilePrivacy } from "@/lib/profile-privacy";
import { profileOccupationPreview } from "@/lib/crew-occupations";
import { taxonomyLabel } from "@/lib/departments";
import { getTranslations as getPageTranslations } from "next-intl/server";
import {getLocale} from "next-intl/server";
import {placeReadFields} from "@/lib/places/catalog";
import {placeDisplay} from "@/lib/places/core";
import PublicProfileApps from "@/components/apps/PublicProfileApps";
import PublicOrganizationLinks from "@/components/organizations/PublicOrganizationLinks";
import { publicProjectCredits } from "@/lib/project-media-rights";
import { visibleLinkedProfileIds } from "@/lib/linked-profile-access";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { listingPriceMetadata } from "@/lib/listing-price";
import JsonLd from "@/components/JsonLd";
import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import ProfileView from "./ProfileView";
import { canViewProfile, getBlockStatus, getProfileContactVisibility } from "@/lib/trust";
import { projectProfileContacts, visibleProfileContactFields } from "@/lib/contact-visibility";
import type { UserProfile, ProjectCredit } from "@/lib/profile-types";
import { getPresetForType, PROFILE_PRESETS, type ProfileModule } from "@/lib/profile-types";
import { normalizeProfileTypes } from "@/lib/profile-display";
import type { ExternalProfileRow } from "@/lib/external-platforms";
import { getTranslations as getMetadataTranslations } from "next-intl/server";

// Page is dynamic because of auth(), but data fetches are cached with tags
export const dynamicParams = true;

// Stable base columns that always exist
const BASE_FIELDS = "place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,user_id, display_name, avatar_url, cover_image_url, focal_point, role, positions, location, bio, tagline, slug, profile_type, profile_types, verified, available, available_from, day_rate, languages, travel_ready, skills, filmography, profile_images, showreel_url, reel_url, awards, availability_config, modules, instagram_url, tiktok_url, youtube_url, vimeo_url, linkedin_url, website_url, profile_links, video_links, video_reels";
// Newer columns — fetched separately so a missing column doesn't break the whole query
const EXTRA_FIELDS = "physical, performance, model_measurements, casting, crew, creative, vendor, agency";

async function _getProfile(slug: string): Promise<UserProfile | null> {
  // Validate slug to prevent PostgREST filter injection — allow only slug chars or UUID chars
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(slug)) return null;

  // Try slug first, then user_id (two separate queries avoids .or() injection surface)
  const { data: bySlug } = await db
    .from("profiles")
    .select(BASE_FIELDS)
    .eq("slug", slug)
    .maybeSingle();

  const { data: base, error: baseErr } = bySlug
    ? { data: bySlug, error: null }
    : await db.from("profiles").select(BASE_FIELDS).eq("user_id", slug).maybeSingle();

  if (baseErr || !base) return null;

  // 2. Try loading newer columns separately — silently ignore if they don't exist yet
  let extra: Record<string, unknown> = {};
  const { data: extraData, error: extraErr } = await db
    .from("profiles")
    .select(EXTRA_FIELDS)
    .eq("user_id", base.user_id)
    .maybeSingle();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (!extraErr && extraData) extra = extraData as any;

  // Merge base + extra
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = { ...base, ...extra } as any;

  const profileTypes = normalizeProfileTypes(data.profile_types, data.profile_type);
  const type = profileTypes[0] ?? null;

  // Use stored modules, merged with preset so new module types are never missing
  // Legacy profiles without a type use the generic layout, never an invented talent type.
  const preset: ProfileModule[] = type ? getPresetForType(type) : PROFILE_PRESETS.crew;
  const rawStored: ProfileModule[] = Array.isArray(data.modules) && data.modules.length > 0
    ? data.modules
    : preset;

  // If all non-hero modules are disabled, fall back to preset (fresh profile)
  const hasAnyEnabled = rawStored.some((m: ProfileModule) => m.enabled && m.type !== "hero");
  const stored: ProfileModule[] = (hasAnyEnabled ? rawStored : preset) ?? preset;

  const storedTypes = new Set(stored.map((m: ProfileModule) => m.type));
  const missing = preset.filter((m) => !storedTypes.has(m.type));
  const modules = missing.length > 0
    ? [...stored, ...missing.map((m, i) => ({ ...m, order: stored.length + i, enabled: false }))]
    : stored;

  return { ...data, profile_type: type, profile_types: profileTypes, modules } as UserProfile;
}

// Share the same existing cached read between metadata and page in one render.
// React cache is request-scoped; visibility/contact checks stay outside it.
const getProfile = cache(function getProfile(slug: string): Promise<UserProfile | null> {
  return unstable_cache(
    () => _getProfile(slug),
    ["profile-v2", slug],
    { revalidate: 300, tags: ["profiles"] }
  )();
});

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const pageCopy = await getPageTranslations("PageCopy");
  const tMetadata = await getMetadataTranslations("Metadata");
  const { slug } = await params;
  const profile = await getProfile(slug);
  const { userId } = await auth();
  if (!profile || !(await canViewProfile(profile.user_id, userId))) {
    return { title: tMetadata('m_4b7786bc0e50') };
  }
  const profileText = await getMetadataTranslations();
  const name = profile.display_name ?? profileText("profile.tabProfile");
  const role = profile.role ? taxonomyLabel(profile.role, profileText, occupationFormFromCrew(profile.crew)) : "";
  return {
    title: `${name}${role ? ` — ${role}` : ""} · CineGenius`,
    description: profile.tagline ?? profile.bio ?? pageCopy("p_630f545a7082", { value0: String(name) }),
    openGraph: {
      title: `${name} · CineGenius`,
      images: profile.avatar_url ? [profile.avatar_url] : [],
    },
  };
}

async function getProjectCredits(userId: string): Promise<ProjectCredit[]> {
  const { data, error } = await db
    .from("project_credits")
    .select("id, role, project_id, projects(id, title, year, type, director, poster_url, metadata, created_by, series_parent_id, season_number, episode_number, episode_title)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error || !data) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return await withProjectSeries(publicProjectCredits(data)) as any;
}

function getExternalProfiles(userId: string): Promise<ExternalProfileRow[]> {
  return unstable_cache(
    async () => {
      const { data } = await db
        .from("external_profiles")
        .select("id, platform_type, platform_name, url, custom_label, sort_order, is_public")
        .eq("user_id", userId)
        .eq("is_public", true)
        .order("sort_order", { ascending: true });
      return (data ?? []) as ExternalProfileRow[];
    },
    ["profile-external", userId],
    { revalidate: 300, tags: ["profiles"] }
  )();
}

function getPublicListings(userId: string): Promise<Array<{ pricing?: import("@/lib/listing-price").ListingPriceMetadata; id: string; type: string; title: string; category: string | null; price: number | null; city: string; image_url: string | null; focal_point: { x: number; y: number } | null }>> {
  return unstable_cache(
    async () => {
      const { data } = await db
        .from("listings")
        .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,id, type, title, category, price, city, image_url, metadata")
        .eq("user_id", userId)
        .is("company_id", null)
        .eq("published", true)
        .order("created_at", { ascending: false });
      return (data ?? []).map((l: { id: string; type: string; title: string; category: string | null; price: number | null; city: string; image_url: string | null; metadata?: Record<string, unknown> | null }) => ({
        id: l.id,
        type: l.type,
        title: l.title,
        category: l.category,
        price: l.price,
        pricing:listingPriceMetadata(l.metadata),
        city: l.city,
        ...placeReadFields(l.city,l),
        image_url: l.image_url,
        focal_point: (l.metadata?.focal_point as { x: number; y: number } | null) ?? null,
      }));
    },
    ["profile-listings", userId],
    { revalidate: 300, tags: ["profiles", "listings"] }
  )();
}

type PublicCollab = { label: string; display_name: string; avatar_url: string | null; slug: string; role: string | null; occupationForm?: OccupationForm };

function getPublicCollaborations(userId: string, viewerId: string | null = null): Promise<PublicCollab[]> {
  return (async () => {
      const [asSender, asReceiver] = await Promise.all([
        db
          .from("friendships")
          .select("receiver_id, sender_collab_label")
          .eq("sender_id", userId)
          .eq("status", "accepted")
          .eq("sender_collab_public", true),
        db
          .from("friendships")
          .select("sender_id, receiver_collab_label")
          .eq("receiver_id", userId)
          .eq("status", "accepted")
          .eq("receiver_collab_public", true),
      ]);

      const collabs: { friendId: string; label: string }[] = [
        ...(asSender.data ?? []).map((f) => ({ friendId: f.receiver_id, label: f.sender_collab_label?.trim() || "" })),
        ...(asReceiver.data ?? []).map((f) => ({ friendId: f.sender_id, label: f.receiver_collab_label?.trim() || "" })),
      ];

      if (collabs.length === 0) return [];

      const uniqueCollabs = [...new Map(collabs.map((c) => [c.friendId, c])).values()];
      const visibleIds = await visibleLinkedProfileIds(uniqueCollabs.map((c) => c.friendId), viewerId);
      const ids = [...visibleIds];
      if (!ids.length) return [];
      const { data: profiles } = await db
        .from("profiles")
        .select("user_id, display_name, avatar_url, slug, role, positions, crew")
        .in("user_id", ids);

      const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p]));
      return uniqueCollabs.flatMap((c) => {
        const p = profileMap[c.friendId];
        // Skip if profile not found or has no valid slug — avoids /profile/user_xxx 404s
        if (!p?.slug) return [];
        return [{
          label: c.label,
          display_name: p.display_name ?? "Unbekannt",
          avatar_url: p.avatar_url ?? null,
          slug: p.slug,
          role: profileOccupationPreview(p)[0] ?? null,
          occupationForm: occupationFormFromCrew(p.crew),
        }];
      });
    })();
}

function getCompanyMembership(userId: string): Promise<Array<{
  id: string;
  title: string | null;
  public_titles: string[];
  is_company_owner: boolean;
  companies: { id: string; slug: string; name: string; logo_url: string | null; logo_background?: CompanyLogoBackground; categories: string[] | null };
}>> {
  return unstable_cache(
    async () => {
      const { data } = await db
        .from("company_members")
        .select("id, title, public_titles, status, companies(id, slug, name, logo_url, logo_background, categories, published, owner_user_id)")
        .eq("user_id", userId)
        .eq("status", "accepted")
        .order("created_at", { ascending: true });
      return (data ?? []).flatMap((member) => {
        const company = member.companies as unknown as {
          id: string; slug: string; name: string; logo_url: string | null; logo_background?: CompanyLogoBackground;
          categories: string[] | null; published: boolean; owner_user_id: string;
        } | null;
        if (!company?.published) return [];
        return [{
          id: member.id,
          title: member.title,
          public_titles: Array.isArray(member.public_titles) && member.public_titles.length
            ? member.public_titles
            : member.title ? [member.title] : [],
          is_company_owner: company.owner_user_id === userId,
          companies: { id: company.id, slug: company.slug, name: company.name, logo_url: company.logo_url, logo_background: company.logo_background, categories: company.categories },
        }];
      });
    },
    ["profile-company", userId],
    { revalidate: 300, tags: ["profiles"] }
  )();
}

export default async function ProfilePage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const messages = await getMetadataTranslations();
  const { slug } = await params;
  const [rawProfile, { userId }] = await Promise.all([
    getProfile(slug),
    auth(),
  ]);

  if (!rawProfile) {
    // Company/provider accounts need not have a public personal profile. Keep
    // their own account-menu and saved links connected to account management.
    // A visitor must never learn anything about another missing profile.
    if (userId && slug === userId) redirect("/dashboard");
    notFound();
  }
  const privacy = (await profileAccessFor([rawProfile.user_id],userId)).get(rawProfile.user_id);
  if (!privacy?.profile) notFound();
  // Display consent is request-scoped: hiding pronouns must take effect even
  // while ordinary profile content still has a cached version.
  const identity = await db.from("profiles").select("pronouns, show_pronouns, portfolio_videos").eq("user_id", rawProfile.user_id).maybeSingle();
  const profile = projectProfilePrivacy({ ...rawProfile,
    portfolio_videos: identity.error ? [] : parseCompanyVideos(identity.data?.portfolio_videos) ?? [],
    pronouns: identity.error ? null : identity.data?.pronouns ?? null,
    show_pronouns: !identity.error && identity.data?.show_pronouns === true,
  },privacy);

  Object.assign(profile, publicLocationFields(profile, await getLocale()));
  const isOwner = userId === profile.user_id;
  if (!isOwner && !(await canViewProfile(profile.user_id, userId))) notFound();
  const contactVisibility = await getProfileContactVisibility(profile.user_id);
  const allowedContactVisibility = { phone: privacy.phone ? "public" : "hidden", contact_email: privacy.email ? "public" : "hidden" } as const;
  const contactColumns = visibleProfileContactFields(allowedContactVisibility, userId, isOwner);
  let contactData: { phone?: string | null; contact_email?: string | null } = {};
  if (contactColumns.length > 0) {
    const { data: visibleContacts, error } = await db
      .from("profiles")
      .select(contactColumns.join(", "))
      .eq("user_id", profile.user_id)
      .maybeSingle();
    if (error) {
      console.error("[profile contact visibility] permitted contact fields could not be loaded:", error.message);
    } else if (visibleContacts) {
      contactData = visibleContacts as typeof contactData;
    }
  }
  const contactFields = projectProfileContacts(contactData, allowedContactVisibility, userId, isOwner);
  const locale=await getLocale();
  // A duplicate public entry must never undo an explicit private photo choice.
  const privateImageUrls = new Set((profile.profile_images ?? []).filter(image => {
    const visibility = image as typeof image & { visibility?: string; public?: boolean };
    return visibility.visibility === "private" || visibility.public === false;
  }).map(image => image.url));
  const visibleProfile: UserProfile = {
    ...profile,
    location: placeDisplay(placeReadFields(profile.location??"",profile,locale),profile.location??"",locale),
    profile_images: isOwner ? profile.profile_images : (profile.profile_images ?? []).filter(image => !privateImageUrls.has(image.url)),
    ...contactFields,
    visibility: { ...profile.visibility, ...contactVisibility },
  };
  const [projectCredits, companyMembership, externalProfiles, listings, blockStatus, collaborations, imageLikesData, similarProfiles, organizationSection, appsSection, fundus, spotlightSection] = await Promise.all([
    getProjectCredits(profile.user_id),
    getCompanyMembership(profile.user_id),
    getExternalProfiles(profile.user_id),
    getPublicListings(profile.user_id).then(filterPublicListings),
    userId && !isOwner ? getBlockStatus(userId, profile.user_id) : Promise.resolve(null),
    getPublicCollaborations(profile.user_id, userId),
    // Fetch image likes (binary: liked vs not)
    (async () => {
      // These keys are serialized into client props too, not just shown in UI.
      const visibleUrls = new Set((visibleProfile.profile_images ?? []).map(image => image.url));
      if (!visibleUrls.size) return { likes: {}, myLikes: [] };
      const { data } = await db
        .from("profile_image_likes")
        .select("image_url, liker_id")
        .eq("profile_id", profile.user_id)
        .in("image_url", [...visibleUrls]);
      const likes: Record<string, number> = {};
      const myLikes: string[] = [];
      for (const row of data ?? []) {
        if (!visibleUrls.has(row.image_url)) continue;
        likes[row.image_url] = (likes[row.image_url] ?? 0) + 1;
        if (userId && row.liker_id === userId) myLikes.push(row.image_url);
      }
      return { likes, myLikes };
    })(),
    // Similar profiles: same type, prioritize same city, exclude self
    (async () => {
      if (!profile.profile_type) return [];
      const city = placeReadFields(profile.location??"",profile,locale).place_city_id;
      const { data } = await db
        .from("profiles")
        .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,user_id, display_name, avatar_url, slug, role, crew, profile_type, location, tagline, verified, day_rate")
        .eq("profile_type", profile.profile_type)
        .neq("user_id", profile.user_id)
        .not("display_name", "is", null)
        .not("slug", "is", null)
        .order("updated_at", { ascending: false })
        .limit(20);
      const rows = (data ?? []) as Array<{ user_id: string; display_name: string; avatar_url: string | null; slug: string; role: string | null; crew?: unknown; profile_type: string; location: string | null; tagline: string | null; verified: boolean; day_rate: number | null }>;
      const visibleIds = await visibleLinkedProfileIds(rows.map((row) => row.user_id), userId);
      const fieldPrivacy = await profileAccessFor(rows.map(row => row.user_id),userId);
      const visibleRows = rows.filter(row => visibleIds.has(row.user_id)).map(row => projectProfilePrivacy(row,fieldPrivacy.get(row.user_id)));
      // Prioritize same city, then fill with others, cap at 6
      const sameCity = city ? visibleRows.filter(r => placeReadFields(r.location??"",r,locale).place_city_id===city) : [];
      const others = visibleRows.filter(r => !city || placeReadFields(r.location??"",r,locale).place_city_id!==city);
      return [...sameCity, ...others].slice(0, 6).map(({ crew, ...row }) => ({ ...row, price_currency:listingCurrency(crew), occupationForm: occupationFormFromCrew(crew) }));
    })(),
    // Resolve the optional slot before the client decides whether details exist.
    // An element wrapping an async component is truthy even when it renders null.
    PublicOrganizationLinks({ userId: visibleProfile.user_id }),
    PublicProfileApps({ userId: visibleProfile.user_id, viewerId: userId }),
    // Never put viewer-specific inventory in the cached profile or listing lookup.
    publicFundus(profile.user_id, userId).catch(() => null),
    profileSpotlight(visibleProfile.user_id,userId),
  ]);

  const linkedOffers = new Set(fundus?.map(item => item.listingId).filter(Boolean));
  const visibleAreas = new Set(fundus?.map(item => item.kind).filter(Boolean));
  // A separate marketplace listing must not reintroduce an unselected area
  // below the public collection. Other types (jobs, locations, etc.) stay put.
  const profileListings = listings.filter(listing => {
    if (linkedOffers.has(listing.id)) return false;
    const area = listing.type === "prop" && listing.category ? fundusKind(listing.category) : null;
    return !area || !visibleAreas.size || visibleAreas.has(area);
  });
  const blocked = blockStatus?.youBlocked || blockStatus?.theyBlocked;
  const showFundus = !blocked && (isOwner || !!fundus?.length);
  let canInquire = !userId;
  if (showFundus && userId && !isOwner && fundus?.some(item => item.mode !== "display")) {
    try {
      const allowed = await db.rpc("messaging_available_recipients", { p_sender: userId, p_recipients: [profile.user_id] });
      canInquire = !allowed.error && Array.isArray(allowed.data) && allowed.data.some(row => row.user_id === profile.user_id);
    } catch {
      canInquire = false;
    }
  }

  const roleText = await getPageTranslations();
  const mainOccupation = profileOccupationPreview(profile)[0];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "name": profile.display_name ?? "",
    "description": profile.bio ?? "",
    "image": profile.avatar_url ?? "",
    "jobTitle": mainOccupation ? taxonomyLabel(mainOccupation, roleText, occupationFormFromCrew(profile.crew)) : "",
    "address": profile.location ? { "@type": "PostalAddress", "addressLocality": profile.location } : undefined,
    "url": `https://cinegenius.co/profile/${slug}`,
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <ProfileView privacyViewerId={userId} organizationSection={spotlightSection && !blocked ? <>{spotlightSection}{organizationSection}</> : organizationSection} appsSection={appsSection}
        profile={visibleProfile}
        fundusSection={showFundus ? <PersonalCatalog
          key={profile.user_id}
          items={fundus}
          ownerId={profile.user_id}
          slug={profile.slug || profile.user_id}
          viewerId={userId}
          canInquire={canInquire}
        /> : null}
        isOwner={isOwner}
        projectCredits={projectCredits}
        companyMembership={companyMembership}
        externalProfiles={externalProfiles}
        listings={profileListings.map(l=>({...l,city:placeDisplay(placeReadFields(l.city,l,locale),l.city,locale)}))}
        blockStatus={blockStatus}
        collaborations={collaborations.map(collaboration => ({ ...collaboration, label: collaboration.label || (messages("Ui.text_feff0dfb77ca7d")) }))}
        imageLikes={imageLikesData.likes}
        myImageLikes={imageLikesData.myLikes}
        similarProfiles={similarProfiles.map(p=>({...p,location:placeDisplay(placeReadFields(p.location??"",p,locale),p.location??"",locale)}))}
      />
    </>
  );
}

import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { anyBlockExists } from "@/lib/trust";
import { canAccessProfileComments as canAccessProfilePhoto } from "@/lib/profile-comment-access";
import { rateLimit } from "@/lib/rateLimit";
import { resolveReviewEligibility } from "@/lib/review-eligibility";
import { summarizePhotoRatings } from "@/lib/photo-rating-summary";
import { getTranslations as getResponseTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };
function privateJson(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(privateHeaders)) headers.set(name, value);
  return NextResponse.json(body, { ...init, headers });
}

type GalleryImage = { url?: unknown; media_type?: unknown };

function isUploadedImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co") && parsed.pathname.includes("/storage/v1/object/");
  } catch {
    return false;
  }
}

function hasPublicImage(profile: { profile_images?: unknown; portfolio_images?: unknown }, imageUrl: string): boolean {
  const profileImages = Array.isArray(profile.profile_images) ? profile.profile_images as GalleryImage[] : [];
  const hasProfileImage = profileImages.some((image) =>
    typeof image?.url === "string" && image.url === imageUrl && image.media_type !== "headshot",
  );
  const portfolioImages = Array.isArray(profile.portfolio_images) ? profile.portfolio_images : [];
  return hasProfileImage || portfolioImages.includes(imageUrl);
}

async function getVisibleProfile(profileId: string, imageUrl: string, viewerId: string | null) {
  if (!isUploadedImageUrl(imageUrl)) return null;
  const { data: profile, error } = await db
    .from("profiles")
    .select("user_id, profile_images, portfolio_images")
    .eq("user_id", profileId)
    .maybeSingle();
  if (error || !profile || !hasPublicImage(profile, imageUrl)) return null;
  // Reuse the exact photo/profile/origin boundary already enforced for comments.
  // Unknown permissions fail closed, including for otherwise public profiles.
  if (!(await canAccessProfilePhoto(profileId, imageUrl, viewerId).catch(() => false))) return null;
  return profile;
}

// GET /api/profile-image-ratings?profile_id=...&image_url=...
export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const profileId = req.nextUrl.searchParams.get("profile_id");
  const imageUrl = req.nextUrl.searchParams.get("image_url");
  if (!profileId || !imageUrl || profileId.length > 128 || imageUrl.length > 2048) {
    return privateJson({ error: tResponse('System.m_3fb300d84892') }, { status: 400 });
  }
  const { userId } = await auth();
  if (!(await getVisibleProfile(profileId, imageUrl, userId))) {
    return privateJson({ error: tResponse('System.m_3fbd338c1d14') }, { status: 404 });
  }

  const { data, error } = await db
    .from("profile_image_ratings")
    .select("reviewer_id, rating")
    .eq("profile_id", profileId)
    .eq("image_url", imageUrl);
  if (error) return privateJson({ error: tResponse('System.m_c394ebd96eb7') }, { status: 500 });
  const rows = data ?? [];
  const myRating = userId ? rows.find((row) => row.reviewer_id === userId)?.rating ?? null : null;
  const summary = summarizePhotoRatings(rows);
  const eligible = Boolean(userId && userId !== profileId && !(await anyBlockExists(userId, profileId)) && await resolveReviewEligibility(userId, "user", profileId, profileId));
  return privateJson({ ...summary, myRating, eligible });
}

// POST /api/profile-image-ratings { profile_id, image_url, rating }
export async function POST(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const { userId } = await auth();
  if (!userId) return privateJson({ error: tResponse('System.m_9fab7b4be1b1') }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const profileId = body.profile_id;
  const imageUrl = body.image_url;
  const rating = body.rating;
  if (typeof profileId !== "string" || profileId.length > 128 || typeof imageUrl !== "string" || imageUrl.length > 2048) {
    return privateJson({ error: tResponse('System.m_8d179f40a65b') }, { status: 400 });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return privateJson({ error: tResponse('System.m_431e254193df') }, { status: 400 });
  }
  const { allowed } = await rateLimit(`profile-image-rating:${userId}`, 20, 60);
  if (!allowed) return privateJson({ error: tResponse('System.m_d307d3802d2f') }, { status: 429 });
  if (profileId === userId) return privateJson({ error: tResponse('System.m_1ff265a6a908') }, { status: 403 });
  if (await anyBlockExists(userId, profileId)) return privateJson({ error: tResponse('System.m_2ac1b66c3d3f') }, { status: 403 });
  if (!(await getVisibleProfile(profileId, imageUrl, userId))) {
    return privateJson({ error: tResponse('System.m_1cc012f56f3d') }, { status: 404 });
  }
  const via = await resolveReviewEligibility(userId, "user", profileId, profileId);
  if (!via) return privateJson({ error: tResponse('System.m_e4b0ad87e4d4') }, { status: 403 });

  const { error } = await db
    .from("profile_image_ratings")
    .upsert({ profile_id: profileId, reviewer_id: userId, image_url: imageUrl, rating, updated_at: new Date().toISOString() }, { onConflict: "profile_id,image_url,reviewer_id" });
  if (error) return privateJson({ error: tResponse('System.m_2fb1144724f4') }, { status: 500 });
  revalidatePath("/");
  revalidatePath("/photo");

  const { data, error: readError } = await db
    .from("profile_image_ratings")
    .select("reviewer_id,rating")
    .eq("profile_id", profileId)
    .eq("image_url", imageUrl);
  if (readError) return privateJson({ error: tResponse('System.m_6d969e377194') }, { status: 200 });
  const rows = data ?? [];
  return privateJson({ ...summarizePhotoRatings(rows), myRating: rating });
}

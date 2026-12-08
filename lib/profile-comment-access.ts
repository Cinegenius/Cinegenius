import "server-only";
import { db } from "@/lib/db";
import { canViewProfile } from "@/lib/trust";
import { protectedMediaKey, protectedMediaUrl } from "@/lib/protected-media";
import { readableProtectedMedia } from "@/lib/protected-media-server";

type ProfileImage = { url?: unknown; visibility?: unknown; public?: unknown };

/** A known reference never substitutes for current profile, photo and origin rights. */
export async function canAccessProfileComments(profileId: string, imageUrl: string, viewerId: string | null) {
  if (!await canViewProfile(profileId, viewerId)) return false;
  const result = await db.from("profiles").select("profile_images,portfolio_images").eq("user_id", profileId).maybeSingle();
  if (result.error) throw new Error("Photo permission unavailable");
  if (!result.data) return false;

  const images = Array.isArray(result.data.profile_images) ? result.data.profile_images as ProfileImage[] : [];
  const matches = images.filter(image => image && image.url === imageUrl);
  const portfolio = Array.isArray(result.data.portfolio_images) ? result.data.portfolio_images : [];
  if (!matches.length && !portfolio.includes(imageUrl)) return false;
  // A duplicate legacy portfolio entry must not undo an explicit private flag.
  if (viewerId !== profileId && matches.some(image => image.visibility === "private" || image.public === false)) return false;

  const key = protectedMediaKey(imageUrl);
  if (key) {
    if (protectedMediaUrl(key) !== imageUrl) return false;
    return Boolean(await readableProtectedMedia(imageUrl, viewerId));
  }
  // Permission-aware images have one canonical relative reference. Reject
  // absolute/encoded API aliases rather than treating them as public originals.
  try {
    const url = new URL(imageUrl, "https://www.cinegenius.co");
    let path = url.pathname;
    for (let count = 0; count < 3; count++) {
      const decoded = decodeURIComponent(path);
      if (decoded === path) break;
      path = decoded;
    }
    if (path.replace(/\\/g, "/").replace(/\/{2,}/g, "/").toLowerCase().startsWith("/api/")) return false;
  } catch { return false; }
  return true;
}

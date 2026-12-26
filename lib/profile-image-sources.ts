import { isOwnedProtectedMedia } from "./protected-media";

const profileImageFields = ["avatar_url", "cover_image_url", "profile_images", "portfolio_images"] as const;
type ImageField = typeof profileImageFields[number];

function images(field: ImageField, value: unknown): unknown[] {
  if (value == null || value === "") return [];
  if (field === "avatar_url" || field === "cover_image_url") return [value];
  if (!Array.isArray(value)) return [null];
  return value.map(item => item && typeof item === "object" && "url" in item ? item.url : item);
}

/** Keep a saved legacy reference only in its existing field. Removing, editing
 * captions and reordering stay possible without extending public Storage use. */
export function invalidProfileImageField(next: Partial<Record<ImageField, unknown>>,
  saved: Partial<Record<ImageField, unknown>> | null, owner: string) {
  for (const field of profileImageFields) {
    if (next[field] === undefined) continue;
    const prior = new Set(images(field, saved?.[field]));
    for (const url of images(field, next[field])) {
      if (typeof url !== "string" || !url.trim()) return field;
      if (prior.has(url)) continue;
      if ((field === "avatar_url" || field === "cover_image_url")
          && /^\/profile-art\/v[12]\/[a-z0-9_-]+\.webp$/i.test(url)) continue;
      if (url.includes("?") || !isOwnedProtectedMedia(url, owner)) return field;
    }
  }
  return null;
}

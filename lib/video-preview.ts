import "server-only";
import { unstable_cache } from "next/cache";
import sharp from "sharp";
import { GenieError, readBoundedBytes, readBoundedJson } from "@/lib/bounded-request";
import type { ProfileReel } from "@/lib/profile-reels";

// Cache only the resized public image. Eligibility and oEmbed are checked on each visit.
const thumbnail = unstable_cache(async (url: string) => {
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3200) });
  if (!response.ok || !/^image\/(jpeg|png|webp)\b/i.test(response.headers.get("content-type") ?? "")) return null;
  const bytes = await readBoundedBytes(response, 1_500_000, new GenieError("failed", 502));
  const input = sharp(bytes, { limitInputPixels: 4_000_000 });
  if (url.startsWith("https://i.ytimg.com/")) {
    // Missing YouTube sizes can return a small placeholder instead of an error.
    const { width, height } = await input.metadata();
    if (width < 320 || height < 180) return null;
  }
  const image = await input
    .resize(960, 720, { fit: "inside", withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
  return image.length <= 120_000 ? "data:image/webp;base64," + image.toString("base64") : null;
}, ["public-video-image-v2"], { revalidate: 3600 });

export function publicVimeoId(href: string) {
  return /^https:\/\/vimeo\.com\/([1-9]\d{0,14})$/.exec(href)?.[1];
}

// Both the home gallery and profiles use the same public-only source check.
// A hash-bearing Vimeo link remains click-to-play and never enters oEmbed.
export async function publicVimeoMetadata(reel: Pick<ProfileReel, "href" | "title">, signal: AbortSignal) {
  const id = publicVimeoId(reel.href);
  if (!id) return null;
  signal.throwIfAborted();
  const url = new URL("https://vimeo.com/api/oembed.json");
  url.searchParams.set("url", "https://vimeo.com/" + id);
  url.searchParams.set("width", "960");
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal });
  if (!response.ok) return null;
  const data = await readBoundedJson(response, 96_000, new GenieError("failed", 502)) as Record<string, unknown>;
  // Missing details can indicate restricted playback. Never render provider HTML.
  const duration = Number(data.duration);
  const player = typeof data.html === "string" ? /^<iframe src="([^"]+)"/.exec(data.html)?.[1] : null;
  if (data.type !== "video" || data.provider_name !== "Vimeo" || String(data.video_id) !== id ||
      typeof data.title !== "string" || !data.title.trim() || !data.author_name || !Number.isSafeInteger(duration) || duration <= 0 ||
      !player?.startsWith("https://player.vimeo.com/video/" + id + "?") ||
      new URL(player.replaceAll("&amp;", "&")).searchParams.has("h") ||
      typeof data.thumbnail_url !== "string" || data.thumbnail_url.length > 2048 || !/^https:\/\/i\.vimeocdn\.com\/video\/[a-zA-Z0-9_-]+(?:\?[^\s#]*)?$/.test(data.thumbnail_url)) return null;
  signal.throwIfAborted();
  const title = reel.title || data.title.trim().slice(0, 200);
  const urlForImage = data.thumbnail_url;
  // Rank links before downloading thumbnails. Only the checked CDN URL may be used.
  return {
    uploadDate: typeof data.upload_date === "string" ? data.upload_date : null,
    async preview(imageSignal = signal) {
      imageSignal.throwIfAborted();
      const image = await thumbnail(urlForImage);
      return image ? { href: reel.href, title, duration, image } : null;
    },
  };
}

export async function publicVimeoPreview(reel: Pick<ProfileReel, "href" | "title">, signal: AbortSignal) {
  const info = await publicVimeoMetadata(reel, signal);
  return info?.preview() ?? null;
}

// Read metadata only for a video already present on a visible profile.
// Neither the returned HTML nor a remote-supplied image URL is sent to the client.
export async function publicYouTubePreview(reel: Pick<ProfileReel, "href" | "title">, signal: AbortSignal) {
  const id = /^https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})$/.exec(reel.href)?.[1];
  if (!id) return null;
  signal.throwIfAborted();
  const url = new URL("https://www.youtube.com/oembed");
  url.searchParams.set("url", reel.href);
  url.searchParams.set("format", "json");
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal });
  if (!response.ok) return null;
  const data = await readBoundedJson(response, 96_000, new GenieError("failed", 502)) as Record<string, unknown>;
  const source = typeof data.html === "string" ? /^<iframe\s+[^>]*?\bsrc="([^"]+)"/i.exec(data.html)?.[1] : null;
  const embed = "https://www.youtube.com/embed/" + id;
  const base = "https://i.ytimg.com/vi/" + id + "/";
  if (data.provider_name !== "YouTube" || data.type !== "video" ||
      typeof data.title !== "string" || !data.title.trim() ||
      typeof data.author_name !== "string" || !data.author_name.trim() ||
      !(source === embed || source?.startsWith(embed + "?")) ||
      data.thumbnail_url !== base + "hqdefault.jpg") return null;

  // Older videos may have only the standard thumbnail.
  signal.throwIfAborted();
  let image = await thumbnail(base + "maxresdefault.jpg").catch(() => null);
  if (!image) {
    signal.throwIfAborted();
    image = await thumbnail(base + "hqdefault.jpg");
  }
  if (!image) return null;
  const custom = reel.title?.trim();
  const title = custom && !/^showreel$/i.test(custom) ? custom : data.title.trim().slice(0, 200);
  return { href: reel.href, title, image };
}

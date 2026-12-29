import "server-only";
import { unstable_cache } from "next/cache";
import sharp from "sharp";
import { GenieError, readBoundedBytes, readBoundedJson } from "@/lib/bounded-request";
import { db } from "@/lib/db";
import { homeCompanyLogo } from "@/lib/home-company-selection";
import type { HomeReel } from "@/lib/home-showreels";
import { blockedMediaOwnerIds } from "@/lib/linked-profile-access";
import { profileAccess } from "@/lib/profile-privacy";
import { profileReels, vimeoShowreel, type ProfileReel } from "@/lib/profile-reels";

// Cache only the resized public image. Eligibility and oEmbed are checked on each visit.
const thumbnail = unstable_cache(async (url: string) => {
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3200) });
  if (!response.ok || !/^image\/(jpeg|png|webp)\b/i.test(response.headers.get("content-type") ?? "")) return null;
  const bytes = await readBoundedBytes(response, 1_500_000, new GenieError("failed", 502));
  const image = await sharp(bytes, { limitInputPixels: 4_000_000 })
    .resize(960, 720, { fit: "inside", withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
  return image.length <= 120_000 ? "data:image/webp;base64," + image.toString("base64") : null;
}, ["fresh-frames-vimeo-image-v1"], { revalidate: 3600 });

// Both the home gallery and profiles use the same public-only source check.
// A hash-bearing Vimeo link remains click-to-play and never enters oEmbed.
export async function publicVimeoPreview(reel: Pick<ProfileReel, "href" | "title">, signal: AbortSignal) {
  const id = /^https:\/\/vimeo\.com\/([1-9]\d{0,14})$/.exec(reel.href)?.[1];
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
  const image = await thumbnail(data.thumbnail_url);
  if (!image) return null;
  return { href: reel.href, title: reel.title || data.title.trim().slice(0, 200), duration, image };
}

type Candidate = { id: string; author: string; href: string; title?: string };

async function preview({ id, author, href, title }: Candidate, signal: AbortSignal): Promise<HomeReel | null> {
  const info = await publicVimeoPreview({ href: "https://vimeo.com/" + id, title }, signal);
  return info && { poster: "vimeo:" + id, title: info.title, author, href, vimeo: { id, image: info.image } };
}

export async function homeVimeoReels(viewerId: string | null, signal: AbortSignal, gallery = false): Promise<HomeReel[]> {
  const [people, companies, blocked] = await Promise.all([
    db.from("profiles").select("user_id,slug,display_name,reel_url,showreel_url,video_links,video_reels")
      .or("reel_url.ilike.*vimeo.com/*,showreel_url.ilike.*vimeo.com/*,video_links.neq.{}")
      .order("user_id").limit(80).abortSignal(signal),
    db.from("companies").select("id,slug,name,owner_user_id,logo_url,video_reels,vimeo:social_links->>vimeo_showreel")
      .eq("published", true).not("social_links->>vimeo_showreel", "is", null).order("id").limit(80).abortSignal(signal),
    blockedMediaOwnerIds(viewerId, signal),
  ]);
  if (people.error || companies.error) throw new Error("Showreel sources unavailable");
  const ids = (people.data ?? []).map(row => row.user_id);
  const settings = ids.length ? await db.from("user_settings").select("user_id,ghost_mode,profile_visibility,show_in_home_crew")
    .in("user_id", ids).abortSignal(signal) : { data: [], error: null };
  if (settings.error) throw new Error("Showreel permissions unavailable");
  const authors = new Map((settings.data ?? []).map(row => [row.user_id, row]));
  const day = Math.floor(Date.now() / 86_400_000);
  const candidates = new Map<string, Candidate>();
  function add(links: ProfileReel[], author: string, href: string) {
    // Only canonical numeric links. Unlisted hashes and channel URLs stay out of discovery.
    const videos = links.flatMap(link => {
      const id = /^https:\/\/vimeo\.com\/([1-9]\d{0,14})$/.exec(link.href)?.[1];
      return id ? [{ id, title: link.title }] : [];
    });
    if (!author?.trim() || !videos.length) return;
    const { id, title } = videos[day % videos.length];
    if (!candidates.has(id)) candidates.set(id, { id, author, href, title });
  }
  for (const row of people.data ?? []) {
    const prefs = authors.get(row.user_id);
    if (!row.user_id || blocked.includes(row.user_id) || prefs?.show_in_home_crew === false ||
        !profileAccess(prefs ?? null, row.user_id, null).profile) continue;
    add(profileReels(row), row.display_name, "/profile/" + encodeURIComponent(row.slug || row.user_id));
  }
  for (const row of companies.data ?? []) {
    if (!row.owner_user_id || blocked.includes(row.owner_user_id) || !homeCompanyLogo(row.logo_url)) continue;
    add(profileReels({ video_reels: row.video_reels, reel_url: vimeoShowreel(row.vimeo)?.href }), row.name, "/companies/" + encodeURIComponent(row.slug || row.id));
  }
  const pool = [...candidates.values()];
  const start = day % (pool.length || 1);
  const selected = [...pool.slice(start), ...pool.slice(0, start)].slice(0, gallery ? 8 : 4);
  const results: HomeReel[] = [];
  for (let i = 0; i < selected.length && !signal.aborted; i += 4) {
    const checked = await Promise.all(selected.slice(i, i + 4).map(item => preview(item, signal).catch(() => null)));
    results.push(...checked.filter((item): item is HomeReel => item !== null));
  }
  return gallery ? results : results.slice(0, 2);
}

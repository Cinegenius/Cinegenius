import "server-only";
import { publicVimeoId, publicVimeoMetadata } from "@/lib/video-preview";
import { db } from "@/lib/db";
import { homeCompanyLogo } from "@/lib/home-company-selection";
import { parseCompanyVideos } from "@/lib/company-video";
import { checkedPortfolioReel, type HomeReel } from "@/lib/home-showreels";
import { blockedMediaOwnerIds } from "@/lib/linked-profile-access";
import { profileAccess } from "@/lib/profile-privacy";
import { profileReels, vimeoShowreel, type ProfileReel } from "@/lib/profile-reels";

type Candidate = { id: string; author: string; href: string; title?: string };

type DatedReel = { uploaded: number; load: () => Promise<HomeReel | null> };

async function vimeoSource({ id, author, href, title }: Candidate, signal: AbortSignal, lookupSignal = signal): Promise<DatedReel | null> {
  const info = await publicVimeoMetadata({ href: "https://vimeo.com/" + id, title }, lookupSignal);
  if (!info) return null;
  // Vimeo sends UTC without an offset. Missing dates sort after known uploads.
  const date = info.uploadDate?.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/, "$1T$2Z");
  const time = date ? Date.parse(date) : NaN;
  return {
    uploaded: Number.isFinite(time) && new Date(time).toISOString().replace(".000Z", "Z") === date ? time : 0,
    async load() {
      const preview = await info.preview(signal);
      return preview && { poster: "vimeo:" + id, title: preview.title, author, href, vimeo: { id, image: preview.image } };
    },
  };
}

async function preview(item: Candidate, signal: AbortSignal) {
  const source = await vimeoSource(item, signal);
  return source?.load() ?? null;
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
      const id = publicVimeoId(link.href);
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

// Each source block has its own range of numeric cursors. This lets a client
// resume within a prolific author's work without scanning every earlier row.
const SOURCE_ROWS = 16;
const PAGES_PER_BLOCK = 65_536;
const REELS_PER_PAGE = 8;

async function gallerySources(viewerId: string | null, signal: AbortSignal, block: number) {
  const offset = block * SOURCE_ROWS;
  const [people, companies] = await Promise.all([
    db.from("profiles").select("user_id,slug,display_name,reel_url,showreel_url,video_links,video_reels,portfolio_videos")
      .or("portfolio_videos.neq.[],video_reels.neq.[],reel_url.ilike.*vimeo.com/*,showreel_url.ilike.*vimeo.com/*,video_links.neq.{}")
      .order("user_id").range(offset, offset + SOURCE_ROWS).abortSignal(signal),
    db.from("companies").select("id,slug,name,owner_user_id,logo_url,portfolio_videos,video_reels,vimeo:social_links->>vimeo_showreel")
      .eq("published", true).or("portfolio_videos.neq.[],video_reels.neq.[],social_links->>vimeo_showreel.not.is.null")
      .order("id").range(offset, offset + SOURCE_ROWS).abortSignal(signal),
  ]);
  if (people.error || companies.error || !people.data || !companies.data) throw new Error("Gallery sources unavailable");

  // The extra row indicates continuation, even if not one source on this page is visible.
  const more = people.data.length > SOURCE_ROWS || companies.data.length > SOURCE_ROWS;
  const profiles = people.data.slice(0, SOURCE_ROWS);
  const offices = companies.data.slice(0, SOURCE_ROWS);
  const ids = profiles.map(row => row.user_id);
  const owners = [...new Set([...ids, ...offices.map(row => row.owner_user_id)].filter(Boolean))];
  const empty = { data: [], error: null };
  const [settings, outgoing, incoming] = await Promise.all([
    ids.length ? db.from("user_settings").select("user_id,ghost_mode,profile_visibility,show_in_home_crew")
      .in("user_id", ids).abortSignal(signal) : empty,
    viewerId && owners.length ? db.from("blocks").select("blocked_id").eq("blocker_id", viewerId)
      .in("blocked_id", owners).abortSignal(signal) : empty,
    viewerId && owners.length ? db.from("blocks").select("blocker_id").eq("blocked_id", viewerId)
      .in("blocker_id", owners).abortSignal(signal) : empty,
  ]);
  if (settings.error || outgoing.error || incoming.error || !settings.data || !outgoing.data || !incoming.data) {
    throw new Error("Gallery permissions unavailable");
  }
  const authors = new Map(settings.data.map(row => [row.user_id, row]));
  const blocked = new Set([...outgoing.data.map(row => row.blocked_id), ...incoming.data.map(row => row.blocker_id)]);
  const pool = new Map<string, HomeReel | Candidate>();
  function add(author: string, href: string, uploads: unknown, links: ProfileReel[]) {
    if (!author?.trim()) return;
    for (const { after, title, project, role } of parseCompanyVideos(uploads) ?? []) {
      if (!pool.has(after)) pool.set(after, { poster: after, title: title || project || author, author, href, role });
    }
    for (const link of links) {
      const id = publicVimeoId(link.href);
      if (id && !pool.has("vimeo:" + id)) pool.set("vimeo:" + id, { id, title: link.title, author, href });
    }
  }
  for (const row of profiles) {
    const prefs = authors.get(row.user_id);
    if (!row.user_id || blocked.has(row.user_id) || prefs?.show_in_home_crew === false ||
        !profileAccess(prefs ?? null, row.user_id, null).profile) continue;
    add(row.display_name, "/profile/" + encodeURIComponent(row.slug || row.user_id), row.portfolio_videos, profileReels(row));
  }
  for (const row of offices) {
    if (!row.owner_user_id || blocked.has(row.owner_user_id)) continue;
    const links = homeCompanyLogo(row.logo_url)
      ? profileReels({ video_reels: row.video_reels, reel_url: vimeoShowreel(row.vimeo)?.href }) : [];
    add(row.name, "/companies/" + encodeURIComponent(row.slug || row.id), row.portfolio_videos, links);
  }
  return { pool, more };
}

export async function galleryReelPage(viewerId: string | null, signal: AbortSignal, page: number) {
  const block = Math.floor(page / PAGES_PER_BLOCK);
  const first = (page % PAGES_PER_BLOCK) * REELS_PER_PAGE;
  const { pool, more } = await gallerySources(viewerId, signal, block);
  if (pool.size > PAGES_PER_BLOCK * REELS_PER_PAGE) throw new Error("Gallery block overflow");
  const batch = [...pool.values()].slice(first, first + REELS_PER_PAGE);
  const reels: HomeReel[] = [];
  for (let i = 0; i < batch.length; i += 4) {
    signal.throwIfAborted();
    const checked = await Promise.all(batch.slice(i, i + 4).map(item =>
      "poster" in item ? checkedPortfolioReel(item, signal) : preview(item, signal).catch(() => null)));
    reels.push(...checked.filter((item): item is HomeReel => item !== null));
  }
  signal.throwIfAborted();
  const next = first + REELS_PER_PAGE < pool.size ? page + 1 : more ? (block + 1) * PAGES_PER_BLOCK : null;
  return { reels, next };
}

const OVERVIEW_LIMIT = 8;

/** Source cursors follow owner IDs, so the first page alone cannot identify the newest videos. */
export async function latestGalleryReels(viewerId: string | null, signal: AbortSignal): Promise<HomeReel[]> {
  const seen = new Set<string>();
  const dated: DatedReel[] = [];
  // Leave time for local grants and thumbnails even if Vimeo stops responding.
  const metadataDeadline = AbortSignal.timeout(6000);
  for (let block = 0; ; block++) {
    signal.throwIfAborted();
    const { pool, more } = await gallerySources(viewerId, signal, block);
    const uploads: HomeReel[] = [];
    const links: Candidate[] = [];
    for (const [key, item] of pool) {
      if (seen.has(key)) continue;
      seen.add(key);
      if ("poster" in item) uploads.push(item);
      else links.push(item);
    }

    // Bound the filter URL. Timestamps stay on the server and never grant media access.
    for (let i = 0; i < uploads.length; i += 24) {
      const batch = uploads.slice(i, i + 24);
      const { data, error } = await db.from("media_assets").select("reference_url,created_at")
        .in("reference_url", batch.map(item => item.poster)).abortSignal(signal);
      if (error || !data) throw new Error("Gallery upload dates unavailable");
      const dates = new Map(data.map(row => [row.reference_url, Date.parse(row.created_at)]));
      for (const item of batch) {
        dated.push({ uploaded: dates.get(item.poster) || 0, load: () => checkedPortfolioReel(item, signal) });
      }
    }
    for (let i = 0; i < links.length && !metadataDeadline.aborted; i += 4) {
      signal.throwIfAborted();
      const lookup = AbortSignal.any([signal, metadataDeadline, AbortSignal.timeout(3200)]);
      const sources = await Promise.all(links.slice(i, i + 4).map(item => vimeoSource(item, signal, lookup).catch(() => null)));
      for (const source of sources) if (source) dated.push({ ...source, load: () => source.load().catch(() => null) });
    }
    if (!more) break;
  }

  // Stable source order breaks ties. Keep going past revoked clips and broken thumbnails.
  dated.sort((a, b) => b.uploaded - a.uploaded);
  const reels: HomeReel[] = [];
  for (let i = 0; i < dated.length && reels.length < OVERVIEW_LIMIT;) {
    signal.throwIfAborted();
    const batch = dated.slice(i, i + Math.min(4, OVERVIEW_LIMIT - reels.length));
    const checked = await Promise.all(batch.map(item => item.load()));
    for (const reel of checked) if (reel) reels.push(reel);
    i += batch.length;
  }
  signal.throwIfAborted();
  return reels;
}

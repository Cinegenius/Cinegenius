import { profileLinkUrl, publicProfileLinks } from "./profile-links";
import type { UserProfile } from "./profile-types";

export type ProfileReel = {
  provider: "YouTube" | "Vimeo";
  href: string;
  embed: string;
  title?: string;
};

type ReelFields = Partial<Pick<UserProfile, "reel_url" | "showreel_url" | "video_links" | "profile_links" | "website_url">>;

// Build both destinations from validated identifiers. Never embed a submitted URL.
function parseReel(value: unknown): ProfileReel | null {
  const href = profileLinkUrl(value);
  if (!href) return null;
  const url = new URL(href);
  if (url.port) return null;
  const { hostname, pathname, searchParams } = url;
  let youtubeId: string | null | undefined;
  if (hostname === "youtu.be" || hostname === "www.youtu.be") {
    youtubeId = /^\/([^/]+)\/?$/.exec(pathname)?.[1];
  } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(hostname)) {
    youtubeId = /^\/watch\/?$/.test(pathname)
      ? searchParams.get("v")
      : /^\/(?:shorts|live|embed)\/([^/]+)\/?$/.exec(pathname)?.[1];
  } else if (hostname === "www.youtube-nocookie.com" || hostname === "youtube-nocookie.com") {
    youtubeId = /^\/embed\/([^/]+)\/?$/.exec(pathname)?.[1];
  }
  if (youtubeId && /^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) {
    return {
      provider: "YouTube",
      href: `https://www.youtube.com/watch?v=${youtubeId}`,
      embed: `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&playsinline=1&rel=0`,
    };
  }

  const vimeo = hostname === "player.vimeo.com"
    ? /^\/video\/([1-9]\d{0,14})\/?$/.exec(pathname)
    : hostname === "vimeo.com" || hostname === "www.vimeo.com"
      ? /^\/([1-9]\d{0,14})(?:\/([a-zA-Z0-9]+))?\/?$/.exec(pathname)
      : null;
  if (!vimeo) return null;
  // Unlisted Vimeo links use a path segment on the website and h= in the player.
  const hash = vimeo[2] ?? searchParams.get("h");
  if (hash != null && !/^[a-zA-Z0-9]{1,64}$/.test(hash)) return null;
  return {
    provider: "Vimeo",
    href: `https://vimeo.com/${vimeo[1]}${hash ? "/" + hash : ""}`,
    embed: `https://player.vimeo.com/video/${vimeo[1]}?${hash ? "h=" + hash + "&" : ""}autoplay=1&dnt=1`,
  };
}

/** Only an explicitly supplied video, never a company's social channel. */
export function vimeoShowreel(value: unknown): ProfileReel | null {
  const reel = parseReel(value);
  return reel?.provider === "Vimeo" ? reel : null;
}

export function matchesReel(url: string, reels: readonly ProfileReel[]): boolean {
  const candidate = parseReel(url);
  return !!candidate && reels.some(reel => reel.href === candidate.href);
}

export function profileReels(profile: ReelFields): ProfileReel[] {
  // Match the editor: preserve the ordered list and prepend a distinct legacy reel.
  const videos = Array.isArray(profile.video_links) ? profile.video_links : [];
  const reels = new Map<string, ProfileReel>();
  for (const url of videos) {
    const reel = parseReel(url);
    if (reel) reels.set(reel.href, reel);
  }
  const legacy = parseReel(profile.reel_url) ?? parseReel(profile.showreel_url);
  const result = [...reels.values()];
  if (legacy && !reels.has(legacy.href)) result.unshift(legacy);
  if (!result.length) return result;

  // Custom links can label an existing video. They never create one.
  for (const {url, label} of publicProfileLinks(profile.profile_links, profile.website_url)) {
    if (label === new URL(url).hostname.replace(/^www\./, "")) continue;
    const href = parseReel(url)?.href;
    const reel = result.find(item => item.href === href);
    if (reel && !reel.title) reel.title = label;
  }
  return result;
}

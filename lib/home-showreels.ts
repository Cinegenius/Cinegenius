import "server-only";
import { db } from "@/lib/db";
import { profileAccess } from "@/lib/profile-privacy";
import { blockedMediaOwnerIds } from "@/lib/linked-profile-access";
import { parseCompanyVideos } from "@/lib/company-video";

export type HomeReel = {
  poster: string;
  title: string;
  author: string;
  href: string;
  role?: string;
  vimeo?: { id: string; image: string };
};

/** Never use the owner's grant or a signed-in viewer's wider access for discovery. */
export async function checkedPortfolioReel(reel: HomeReel, signal: AbortSignal): Promise<HomeReel | null> {
  const { data, error } = await db.rpc("readable_portfolio_clip", { p_poster: reel.poster, p_viewer: null }).abortSignal(signal);
  if (error) throw new Error("Portfolio permissions unavailable");
  return Number.isSafeInteger(data) && Number(data) >= 128 ? reel : null;
}

/** Public work only. The poster and the player enforce the same media grant again when opened. */
export async function homeShowreels(viewerId: string | null, signal: AbortSignal): Promise<HomeReel[]> {
  const [people, companies] = await Promise.all([
    db.from("profiles").select("user_id,slug,display_name,portfolio_videos")
      .neq("portfolio_videos", "[]").order("user_id").limit(6).abortSignal(signal),
    db.from("companies").select("id,slug,name,owner_user_id,portfolio_videos")
      .eq("published", true).neq("portfolio_videos", "[]").order("id").limit(6).abortSignal(signal),
  ]);
  if (!people.data?.length && !companies.data?.length) return [];
  const ids = (people.data ?? []).map(row => row.user_id);
  const [blocked, settings] = await Promise.all([
    blockedMediaOwnerIds(viewerId, signal),
    ids.length ? db.from("user_settings").select("user_id,ghost_mode,profile_visibility,show_in_home_crew")
      .in("user_id", ids).abortSignal(signal) : { data: [], error: null },
  ]);
  const authors = new Map((settings.data ?? []).map(row => [row.user_id, row]));
  const candidates = [
    ...(people.data ?? []).filter(row => {
      const prefs = authors.get(row.user_id);
      return !settings.error && prefs?.show_in_home_crew !== false && profileAccess(prefs ?? null, row.user_id, null).profile;
    }).map(row => ({
      owner: row.user_id, author: row.display_name, href: "/profile/" + encodeURIComponent(row.slug || row.user_id), videos: row.portfolio_videos,
    })),
    ...(companies.data ?? []).map(row => ({
      owner: row.owner_user_id, author: row.name, href: "/companies/" + encodeURIComponent(row.slug || row.id), videos: row.portfolio_videos,
    })),
  ].filter(row => row.author?.trim() && !blocked.includes(row.owner));

  // Rotate the lead and the selected work without fetching any video bytes.
  const day = Math.floor(Date.now() / 86_400_000);
  const offset = day % (candidates.length || 1);
  const selected = [...candidates.slice(offset), ...candidates.slice(0, offset)].slice(0, 5);
  const checked = await Promise.all(selected.map(async (row): Promise<HomeReel | null> => {
    const videos = parseCompanyVideos(row.videos);
    if (!videos?.length) return null;
    const video = videos[day % videos.length];
    return checkedPortfolioReel({
      poster: video.after, title: video.title || video.project || row.author, author: row.author, href: row.href, role: video.role,
    }, signal).catch(() => null);
  }));
  return checked.filter((item): item is HomeReel => item !== null);
}

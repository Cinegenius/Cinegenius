import "server-only";
import { db } from "@/lib/db";
import { publicVimeoPreview, publicYouTubePreview } from "@/lib/video-preview";
import { profileAccessFor } from "@/lib/profile-privacy-server";
import { MAX_VIDEO_REELS, profileReels, vimeoShowreel, type ProfileReel } from "@/lib/profile-reels";

type Source = "profile" | "company";

// Resolve the current saved list server-side. Neither a supplied video ID nor a
// previously viewed (and possibly removed) link can be used to request a poster.
async function visibleReels(kind: Source, id: string, viewer: string | null, signal: AbortSignal): Promise<ProfileReel[]> {
  if (kind === "profile") {
    const [profile, access] = await Promise.all([
      db.from("profiles").select("user_id,reel_url,showreel_url,video_links,video_reels,profile_links,website_url")
        .eq("user_id", id).abortSignal(signal).maybeSingle(),
      profileAccessFor([id], viewer, { signal, throwOnError: true }),
    ]);
    if (profile.error) throw new Error("Profile unavailable");
    if (!profile.data || profile.data.user_id !== id || !access.get(id)?.profile) return [];
    return profileReels(profile.data);
  }

  const { data, error } = await db.from("companies")
    .select("id,owner_user_id,published,video_reels,vimeo:social_links->>vimeo_showreel")
    .eq("id", id).eq("published", true).abortSignal(signal).maybeSingle();
  if (error) throw new Error("Company unavailable");
  if (!data?.owner_user_id || data.published !== true || data.id !== id.toLowerCase()) return [];
  if (viewer && viewer !== data.owner_user_id) {
    // Check this pair only. A long block list must never be truncated by pagination.
    const blocked = (from: string, to: string) => db.from("blocks").select("blocker_id")
      .eq("blocker_id", from).eq("blocked_id", to).limit(1).abortSignal(signal);
    const results = await Promise.all([blocked(viewer, data.owner_user_id), blocked(data.owner_user_id, viewer)]);
    if (results.some(result => result.error || !result.data || result.data.length)) return [];
  }
  return profileReels({ video_reels: data.video_reels, reel_url: vimeoShowreel(data.vimeo)?.href });
}

export async function profileVideoPreviews(kind: Source, id: string, viewer: string | null, signal: AbortSignal) {
  const reels = (await visibleReels(kind, id, viewer, signal))
    .slice(0, MAX_VIDEO_REELS);
  const videos = [];
  // Bound external concurrency. A missing or restricted video cannot suppress
  // the remaining previews, which keep the member's original order.
  for (let start = 0; start < reels.length && !signal.aborted; start += 4) {
    const batch = await Promise.all(reels.slice(start, start + 4)
      .map(reel => {
        const preview = reel.provider === "YouTube" ? publicYouTubePreview : publicVimeoPreview;
        return preview(reel, signal).catch(() => null);
      }));
    for (const video of batch) if (video) videos.push(video);
  }
  return videos;
}

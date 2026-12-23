export const MAX_COMPANY_VIDEOS = 6;
export const PORTFOLIO_VIDEO_MAX_SIDE = 1920;
export type CompanyVideo = { title: string; after: string; before?: string };

// The browser never supplies a bucket, a download URL or a separate MP4 path.
export function companyClipKey(poster: string): string | null {
  const match = /^\/api\/media\/([A-Za-z0-9_-]{1,128}\/[a-f0-9]{32})\.webp$/.exec(poster);
  return match ? match[1] + ".mp4" : null;
}

export function companyClipUrl(poster: string): string {
  return companyClipKey(poster) ? "/api/media/company-video?poster=" + encodeURIComponent(poster) : "";
}

export function parseCompanyVideos(value: unknown): CompanyVideo[] | null {
  if (!Array.isArray(value) || value.length > MAX_COMPANY_VIDEOS) return null;
  const seen = new Set<string>();
  const videos: CompanyVideo[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
      Object.keys(item).some(key => !["title", "before", "after"].includes(key))) return null;
    const { title, after, before } = item;
    if (typeof title !== "string" || title.length > 100 || /[\u0000-\u001f\u007f]/.test(title)) return null;
    for (const poster of Object.hasOwn(item, "before") ? [after, before] : [after]) {
      if (typeof poster !== "string" || !companyClipKey(poster) || seen.has(poster)) return null;
      seen.add(poster);
    }
    videos.push({ title: title.trim(), after, ...(before && { before }) });
  }
  return videos;
}

export function companyVideoPosters(videos: CompanyVideo[]): string[] {
  return videos.flatMap(({ after, before }) => before ? [after, before] : [after]);
}

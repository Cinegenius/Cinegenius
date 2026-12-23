export const MAX_COMPANY_VIDEOS = 6;
export const PORTFOLIO_VIDEO_MAX_SIDE = 1920;
export const MAX_COMPANY_VIDEO_CREDITS = 8;
export const COMPANY_VIDEO_LIMITS = {
  title: 100, project: 120, description: 600, role: 100, year: 4, coverTime: 60, creditName: 100, creditHref: 200,
} as const;
export type CompanyVideoCredit = { name: string; href?: string };
export type CompanyVideo = {
  title: string;
  after: string;
  before?: string;
  description?: string;
  project?: string;
  year?: string;
  role?: string;
  credits?: CompanyVideoCredit[];
  coverTime?: number;
};

const videoFields = new Set<keyof CompanyVideo>([
  "title", "after", "before", "description", "project", "year", "role", "credits", "coverTime",
]);

// Check the literal input before any URL parsing can collapse dot segments or
// backslashes. Keep the case of fallback profile IDs, which are case-sensitive.
export function normalizeCreditHref(value: string): string | null {
  if (typeof value !== "string" || value.length > COMPANY_VIDEO_LIMITS.creditHref || /[\u0000-\u001f\u007f]/.test(value)) return null;
  const path = value.trim().replace(/^https:\/\/(?:www\.)?cinegenius\.co(?=\/)/i, "");
  return /^(\/(?:profile|companies)\/[A-Za-z0-9_-]{1,128})\/?$/.exec(path)?.[1] ?? null;
}

function optionalText(value: unknown, max: number, multiline = false): string | null {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > (multiline ? max * 2 : max)) return null;
  const text = multiline ? value.replace(/\r\n?/g, "\n") : value;
  if (text.length > max || /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(multiline ? text.replaceAll("\n", "") : text)) return null;
  return text.trim();
}

function parseCredits(value: unknown): CompanyVideoCredit[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_COMPANY_VIDEO_CREDITS) return null;
  const credits: CompanyVideoCredit[] = [];
  for (const credit of value) {
    if (!credit || typeof credit !== "object" || Array.isArray(credit) ||
      Object.keys(credit).some(key => key !== "name" && key !== "href") || typeof credit.name !== "string") return null;
    const name = optionalText(credit.name, COMPANY_VIDEO_LIMITS.creditName);
    const rawHref = optionalText(credit.href, COMPANY_VIDEO_LIMITS.creditHref);
    if (name === null || rawHref === null) return null;
    if (!name && !rawHref) continue;
    const href = rawHref && normalizeCreditHref(rawHref);
    if (!name || href === null) return null;
    credits.push({ name, ...(href && { href }) });
  }
  return credits;
}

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
      Object.keys(item).some(key => !videoFields.has(key as keyof CompanyVideo))) return null;
    const { title, after, before, coverTime } = item;
    if (typeof title !== "string" || title.length > COMPANY_VIDEO_LIMITS.title || /[\u0000-\u001f\u007f]/.test(title)) return null;
    const project = optionalText(item.project, COMPANY_VIDEO_LIMITS.project);
    const description = optionalText(item.description, COMPANY_VIDEO_LIMITS.description, true);
    const role = optionalText(item.role, COMPANY_VIDEO_LIMITS.role);
    const year = optionalText(item.year, COMPANY_VIDEO_LIMITS.year);
    const credits = parseCredits(item.credits);
    if (project === null || description === null || role === null || credits === null ||
      year === null || (year && !/^[0-9]{4}$/.test(year)) ||
      (coverTime !== undefined && (!Number.isFinite(coverTime) || coverTime < 0 || coverTime > COMPANY_VIDEO_LIMITS.coverTime))) return null;
    for (const poster of Object.hasOwn(item, "before") ? [after, before] : [after]) {
      if (typeof poster !== "string" || !companyClipKey(poster) || seen.has(poster)) return null;
      seen.add(poster);
    }
    videos.push({
      title: title.trim(), after, ...(before && { before }),
      ...(description && { description }), ...(project && { project }), ...(year && { year }),
      ...(role && { role }), ...(credits.length && { credits }), ...(coverTime !== undefined && { coverTime }),
    });
  }
  return videos;
}

export function companyVideoPosters(videos: CompanyVideo[]): string[] {
  return videos.flatMap(({ after, before }) => before ? [after, before] : [after]);
}

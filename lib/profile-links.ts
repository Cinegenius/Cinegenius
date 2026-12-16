/** Public destinations only. These URLs are never fetched or embedded. */
export type ProfileLink = { label: string; url: string };
export const PROFILE_LINK_LIMIT = 2;
/** Stable API error code; editors translate it in the current language. */
export const PROFILE_LINK_ERROR = "invalid_profile_links";

export function profileLinkUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000 || /[\s\u0000-\u001f\u007f\\]/u.test(value.trim())) return null;
  const text = value.trim();
  if (!text || text.startsWith('//')) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || !u.hostname.includes('.') ||
      /[\[\]:]/.test(u.hostname) || /^\d+(\.\d+){3}$/.test(u.hostname) ||
      /(?:^|\.)(?:localhost|local|internal|test|invalid)$/i.test(u.hostname)) return null;
    return u.href.length <= 2000 ? u.href : null;
  } catch { return null; }
}

export function validateProfileLinks(value: unknown, draft = false): { links: ProfileLink[]; valid: boolean } {
  if (!Array.isArray(value) || value.length > PROFILE_LINK_LIMIT) return {links: [], valid: false};
  const links: ProfileLink[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Object.keys(raw).some(k => !['url', 'label'].includes(k))) return {links: [], valid: false};
    if (typeof raw.label !== 'string' || raw.label.length > 60 || /[\u0000-\u001f\u007f]/u.test(raw.label) || typeof raw.url !== 'string') return {links: [], valid: false};
    const label = raw.label.trim();
    if (!raw.url.trim() && !label) continue;
    if (raw.url.length > 2000) return {links: [], valid: false};
    if (draft) {links.push({label,url:profileLinkUrl(raw.url)??raw.url.trim()});continue;}
    const url = profileLinkUrl(raw.url);
    if (!url) return {links: [], valid: false};
    if (links.some(link => link.url === url)) return {links: [], valid: false};
    links.push({label, url});
  }
  return {links, valid: true};
}

/** Null means a legacy record; [] is an explicit removal, not a fallback. */
export function profileLinksForEdit(value: unknown, legacyWebsite?: string | null): ProfileLink[] {
  if (Array.isArray(value)) return value.slice(0, PROFILE_LINK_LIMIT).map(row => ({label: typeof row?.label === 'string' ? row.label : '', url: typeof row?.url === 'string' ? row.url : ''}));
  return legacyWebsite ? [{label: '', url: legacyWebsite}] : [];
}

export function publicProfileLinks(value: unknown, legacyWebsite?: string | null): ProfileLink[] {
  const rows = profileLinksForEdit(value, legacyWebsite);
  const result: ProfileLink[] = [];
  for (const row of rows) {
    const url = profileLinkUrl(row.url);
    if (url && !result.some(link => link.url === url)) result.push({url, label: row.label.trim().slice(0,60) || new URL(url).hostname.replace(/^www\./, '')});
  }
  return result;
}

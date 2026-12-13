/** Shared closed path grammar for explicit native Work -> system-browser links.
 * No absolute URLs, credentials, redirect parameters, fragments or API routes. */
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const listing = new RegExp('^/(?:locations|props|vehicles)/' + uuid + '(?:\\?preview=true)?$');
const dashboard = new RegExp('^/dashboard(?:\\?tab=listings(?:&editListing=' + uuid + ')?)?$');
const teams = new RegExp('^/work/teams(?:\\?team=' + uuid + '(?:&view=(?:files|members))?)?$');
export function nativeWorkExternalPath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u0020\u007f\\#]/.test(value)) return null;
  if (listing.test(value) || dashboard.test(value) || teams.test(value) || /^\/inserat(?:\?group=(?:drehorte|marktplatz))?$/.test(value) || value === '/datenschutz') return value;
  if (!value.startsWith('/profile/')) return null;
  const segment = value.slice('/profile/'.length);
  try {
    const decoded = decodeURIComponent(segment);
    if (decoded.length < 1 || decoded.length > 200 || !/^[\p{L}\p{N}_-]+$/u.test(decoded) || encodeURIComponent(decoded) !== segment) return null;
    return value;
  } catch { return null; }
}
/** Only exact same-origin anchors enter the fixed-origin path protocol. */
export function nativeWorkExternalHref(href: string, origin: string): string | null {
  try {
    const url = new URL(href, origin);
    if (url.origin !== origin || url.username || url.password || url.hash) return null;
    return nativeWorkExternalPath(url.pathname + url.search);
  } catch { return null; }
}

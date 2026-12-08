/** A password unlock supplements permissions; it never grants a role. */
export const ADMIN_PASSWORD_SECONDS = 30 * 60;
export const ADMIN_PASSWORD_ENDPOINT = '/api/access/admin';
export const ADMIN_PASSWORD_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};
export function adminPasswordCookie(production = process.env.NODE_ENV === 'production') {
  return production ? '__Host-cg-admin-unlock' : 'cg-admin-unlock';
}
export function adminPasswordPage(path: string) {
  return /^\/(admin|services)(\/|$)/.test(path) || path === '/mitgestalten/koordination';
}
export function adminPasswordApi(path: string) {
  return /^\/api\/admin(\/|$)/.test(path)
    || (/^\/api\/managed-services(\/|$)/.test(path) && !['/api/managed-services/inquiries','/api/managed-services/drafts'].includes(path))
    || path === '/api/apps/review-media';
}

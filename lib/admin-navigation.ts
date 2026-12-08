import { viewRecord } from './navigation-context';

/** Internal navigation only. This never grants access to an admin resource. */
export function adminReturnPath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048 || /[\\\u0000-\u0020]/.test(value) || !value.startsWith('/') || value.startsWith('//')) return null;
  try {
    const url = new URL(value, 'https://internal.invalid');
    if (url.origin !== 'https://internal.invalid' || !(/^\/(admin|services)(\/|$)/.test(url.pathname) || url.pathname === '/mitgestalten/koordination')) return null;
    return url.pathname + url.search + url.hash;
  } catch { return null; }
}

export function adminReviewBack(state: unknown, path: string, account: string | null | undefined, country: boolean) {
  const fallback = country ? '/services/admin' : '/admin';
  if (!account) return { back: false, href: fallback };
  const from = adminReturnPath(viewRecord(state, path, account).from);
  // A country review must not accidentally return to a global-only admin route.
  const allowed = from && (!country || /^\/services(?:[/?#]|$)/.test(from));
  return { back: Boolean(allowed && from !== path), href: fallback };
}

export function countryReviewSignInPath(kind: string, id: string) {
  return '/sign-in?redirect_url=' + encodeURIComponent(`/services/review/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`);
}

export type AdminNavigationAccess = { admin: boolean; offers: boolean; countries: boolean; apps: boolean };
export function serviceNavigationAccess(value: unknown): AdminNavigationAccess {
  const data = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const rights = Array.isArray(data.reviewCountries) ? data.reviewCountries : [];
  const kinds = rights.flatMap(row => row && Array.isArray(row.rights) ? row.rights.map((right: { kind?: unknown }) => right?.kind) : []);
  return { admin: data.admin === true, offers: Array.isArray(data.scopes) && data.scopes.length > 0,
    countries: kinds.some(kind => typeof kind === 'string' && kind !== 'apps'), apps: kinds.includes('apps') };
}

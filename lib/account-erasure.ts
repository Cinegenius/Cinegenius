export type ErasureState = 'pending' | 'running' | 'needs_review' | 'waiting' | 'completed';
export type ErasureSummary = {id: string; state: ErasureState; requestedAt: string};
export const ERASURE_HEADERS = {'Cache-Control': 'private, no-store, max-age=0', 'CDN-Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store'};
export function erasureId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function erasureSummary(value: unknown): value is ErasureSummary {
  if (!value || typeof value !== 'object') return false;
  const v=value as Record<string, unknown>;
  return erasureId(v.id) && ['pending','running','needs_review','waiting','completed'].includes(String(v.state)) && typeof v.requestedAt==='string' && Number.isFinite(Date.parse(v.requestedAt));
}

export const ownedKinds = ['companies', 'listings', 'equipment', 'services', 'posts', 'files'] as const;
export type OwnedCounts = Record<typeof ownedKinds[number], number>;
export type OwnedPreview = OwnedCounts & {version: string; names: string[]; review: boolean};
export function ownedPreview(value: unknown): value is OwnedPreview {
  if (!value || typeof value !== 'object') return false;
  const v = value as OwnedPreview;
  return typeof v.version === 'string' && /^[0-9a-f]{64}$/.test(v.version)
    && typeof v.review === 'boolean' && ownedKinds.every(key => Number.isSafeInteger(v[key]) && v[key] >= 0)
    && Array.isArray(v.names) && v.names.length === v.companies && v.names.every(name => typeof name === 'string');
}

const ownedLabels = {
  companies:'UnifiedSearch.areas.companies',listings:'CompanyListings.title',
  equipment:'BrowseFilters.equipment',services:'CompanyListings.services',
  posts:'Organizations.entries',files:'WorkTeamFiles.files',
} as const;
export function ownedSummary(counts: OwnedCounts, label:(key:typeof ownedLabels[keyof OwnedCounts])=>string) {
  return ownedKinds.filter(key=>counts[key]>0).map(key=>label(ownedLabels[key])+' × '+counts[key]).join(' · ');
}

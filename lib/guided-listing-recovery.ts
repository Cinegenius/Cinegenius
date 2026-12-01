import { FORM_DRAFT_LIMIT, validFormDraftData } from './form-draft';

/** Versioned account-bound recovery; read old onboarding data only before first use. */
export function createGuidedListingRecovery(kind: 'location' | 'equipment', account: string, transport: typeof fetch) {
  const key = `guided:${kind}`;
  let revision: number | null = null;
  let active = true;
  let epoch = 0;
  async function request(url: string, init?: RequestInit) {
    if (!active || !account) throw new Error('draft_account');
    const attempt = epoch;
    const response = await transport(url, { ...init, cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!active || epoch !== attempt) throw new Error('draft_account');
    if (!response.ok) throw new Error(data.error || `draft_${data.code || 'unavailable'}`);
    return data;
  }
  async function write(data: Record<string, unknown> | null) {
    if (data !== null && new TextEncoder().encode(JSON.stringify(data)).length > FORM_DRAFT_LIMIT) throw new Error('draft_too_large');
    if (revision === null || data !== null && !validFormDraftData(data)) throw new Error('draft_invalid');
    const result = await request('/api/form-drafts', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, account, revision, data }) });
    if (result.saved !== true || !Number.isSafeInteger(result.revision) || result.revision < revision) throw new Error('draft_unavailable');
    revision = result.revision;
  }
  return {
    owner: `${kind}:${account}`,
    get active() { return active; },
    start() { active = true; revision = null; epoch++; },
    stop() { active = false; epoch++; },
    async load(): Promise<Record<string, unknown> | null> {
      const result = await request(`/api/form-drafts?key=${encodeURIComponent(key)}`, { headers: { 'X-Draft-Account': account } });
      if (!Object.hasOwn(result, 'data') || !Number.isSafeInteger(result.revision) || result.revision < 0 || result.data !== null && !validFormDraftData(result.data)) throw new Error('draft_unavailable');
      if (result.data !== null || result.revision > 0) { revision = result.revision; return result.data; }
      // A versioned empty value is a tombstone: never resurrect an old completed draft.
      const legacy = await request('/api/onboarding', { headers: { 'X-Profile-Account': account } });
      if (!Object.hasOwn(legacy, 'draft')) throw new Error('draft_unavailable');
      const saved = legacy.draft?.listingDrafts?.[kind] ?? (legacy.draft?.listingDraft?.type === kind ? legacy.draft.listingDraft : null);
      revision = result.revision;
      return saved ?? null;
    },
    save: write,
    clear: () => write(null),
  };
}

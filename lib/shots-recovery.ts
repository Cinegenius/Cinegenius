import { isShotId } from './shots';

const KEY = 'cinegenius.shots.pending.v2';
const MAX_AGE = 48 * 60 * 60 * 1000;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** A tab-local receipt only: never persist photos, tokens or automatically retry uploads. */
export function readShotReceipt(store: Store, account: string, session: string, now = Date.now()): string | null {
  try {
    const value = JSON.parse(store.getItem(KEY) ?? 'null');
    if (!value || value.account !== account || value.session !== session || !isShotId(value.requestId)
      || !Number.isSafeInteger(value.at) || value.at > now || now - value.at > MAX_AGE) return null;
    return value.requestId;
  } catch { return null; }
}

export function saveShotReceipt(store: Store, account: string, session: string, requestId: string, now = Date.now()) {
  if (!isShotId(requestId)) return;
  try { store.setItem(KEY, JSON.stringify({ account, session, requestId, at: now })); } catch { /* In-memory recovery still works. */ }
}

export function clearShotReceipt(store: Store, account: string, session: string) {
  try {
    const value = JSON.parse(store.getItem(KEY) ?? 'null');
    if (value?.account === account && value?.session === session) store.removeItem(KEY);
  } catch { /* Storage can be disabled by the browser. */ }
}

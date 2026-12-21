import {erasureSummary, ownedPreview, type OwnedPreview, type ErasureSummary} from './account-erasure';

export type ErasureClientSnapshot = {
  checked: boolean;
  unknown: boolean;
  request: ErasureSummary | null;
  owned?: OwnedPreview | null;
};
export class ErasureClientError extends Error {
  constructor(readonly code: 'unavailable' | 'scopeChanged' | 'statusFirst' | 'busy' | 'inconsistent' = 'unavailable', readonly status = 0) { super(code); }
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const summary = (value: ErasureSummary): ErasureSummary => ({id: value.id, state: value.state, requestedAt: value.requestedAt});

/** One volatile client for the existing account job. No new job, API or persistence. */
export function createAccountErasureClient(
  accountId: string,
  isCurrentSession: () => boolean,
  timeoutMs = 20_000,
) {
  let closed = true, epoch = 0;
  let state: ErasureClientSnapshot = {checked: false, unknown: false, request: null};
  let reading: Promise<ErasureClientSnapshot> | null = null;
  let writing: Promise<ErasureClientSnapshot> | null = null;
  const controllers = new Set<AbortController>();
  const current = (generation = epoch) => !closed && generation === epoch && isCurrentSession();
  const assertCurrent = (generation: number) => { if (!current(generation)) throw new ErasureClientError('scopeChanged'); };
  const snapshot = (): ErasureClientSnapshot => ({...state, owned:state.owned ? {...state.owned,names:[...state.owned.names]} : state.owned, request: state.request ? summary(state.request) : null});
  const busy = () => reading !== null || writing !== null;

  async function transport(method: 'GET' | 'DELETE', generation: number, version?: string) {
    assertCurrent(generation);
    const controller = new AbortController();
    controllers.add(controller);
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch('/api/account', {
        method, cache: 'no-store', credentials: 'same-origin', redirect: 'error',
        headers: {'X-Account-Id': accountId, ...(method === 'GET' ? {'X-Owned-Preview':'1'} : {}),
          ...(version ? {'X-Erase-Owned':version} : {})}, signal: controller.signal,
      });
      const value: unknown = await response.json();
      assertCurrent(generation);
      if (controller.signal.aborted) throw new ErasureClientError('unavailable');
      if (response.status !== (method === 'DELETE' ? 202 : 200)) throw new ErasureClientError('unavailable', response.status);
      if (!record(value) || value.accountId !== accountId ||
        (method === 'DELETE' && value.accepted !== true) ||
        (value.request !== null && !erasureSummary(value.request)) ||
        (method === 'DELETE' && !erasureSummary(value.request))) throw new ErasureClientError('inconsistent');
      if (value.owned != null && !ownedPreview(value.owned)) throw new ErasureClientError('inconsistent');
      return {request:value.request === null ? null : summary(value.request as ErasureSummary),
        owned:value.request === null ? value.owned : undefined};
    } finally {
      clearTimeout(timer);
      controllers.delete(controller);
    }
  }

  return {
    current, snapshot, busy,
    generation: () => epoch,
    canRequest: () => current() && !busy() && state.checked && !state.unknown && state.request === null,
    activate() {
      epoch++; closed = false;
      // A clean read from a former activation cannot authorize a new request.
      state = {...state, checked: false};
    },
    close() {
      epoch++; closed = true;
      for (const controller of controllers) controller.abort();
      controllers.clear(); reading = null; writing = null;
    },
    read(): Promise<ErasureClientSnapshot> {
      if (reading) return reading;
      if (writing) return Promise.reject(new ErasureClientError('busy'));
      const generation = epoch;
      state = {...state, checked: false};
      const job: Promise<ErasureClientSnapshot> = transport('GET', generation).then(({request,owned}) => {
        assertCurrent(generation);
        // A missing/different job cannot erase an already confirmed receipt.
        if (state.request && (!request || request.id !== state.request.id)) throw new ErasureClientError('inconsistent');
        state = {checked: true, unknown: false, request, owned};
        return snapshot();
      }).finally(() => { if (reading === job) reading = null; });
      reading = job;
      return job;
    },
    request(version?: string): Promise<ErasureClientSnapshot> {
      if (writing) return writing;
      if (!current()) return Promise.reject(new ErasureClientError('scopeChanged'));
      if (reading) return Promise.reject(new ErasureClientError('busy'));
      if (!state.checked || state.unknown || state.request) return Promise.reject(new ErasureClientError('statusFirst'));
      if (version !== undefined && (!state.owned || version !== state.owned.version ||
          !(state.owned.companies+state.owned.listings+state.owned.posts))) return Promise.reject(new ErasureClientError('inconsistent'));
      const generation = epoch;
      // Once sent, only a fresh own-status read can clear an uncertain outcome.
      state = {...state, unknown: true};
      const job: Promise<ErasureClientSnapshot> = transport('DELETE', generation, version).then(({request}) => {
        assertCurrent(generation);
        if (!request) throw new ErasureClientError('inconsistent');
        state = {checked: true, unknown: false, request};
        return snapshot();
      }).finally(() => { if (writing === job) writing = null; });
      writing = job;
      return job;
    },
  };
}

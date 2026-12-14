import {nativeWorkExternalPath} from './native-work-browser-path';
/** Presentation handshake for the dedicated native /work reader. It never grants
 * account, pilot, project or source access; those remain server-authorized. */
export type WorkBrowserBinding = {
  version: 1; accountId: string; nonce: string; documentEpoch: string;
  leaseId: string; sequence: number; requestId: string;
};
export type WorkBrowserAction = 'ready' | 'resumeFailed' | 'cover' | 'leaveGranted' | 'leaveStayed';
export const WORK_BROWSER_EVENTS = {
  available: 'cinegenius:work-browser-container-ready',
  cover: 'cinegenius:work-browser-cover',
  resume: 'cinegenius:work-browser-resume-request',
  leave: 'cinegenius:work-browser-leave-request',
} as const;
export type WorkNativeDestination = 'deviceFiles' | 'scan' | 'continuity';
export type WorkBrowserTools = {version: 1; destinations: WorkNativeDestination[]};
type NativeWindow = Window & {
  __cgNativeWorkTools?: WorkBrowserTools;
  __cgNativeWorkBrowserContainer?: WorkBrowserBinding;
  webkit?: {messageHandlers?: {cinegeniusWorkBrowserContainer?: {postMessage: (value: unknown) => void}}};
};
const keys = ['version', 'accountId', 'nonce', 'documentEpoch', 'leaseId', 'sequence', 'requestId'];
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export function readWorkBrowserBinding(value: unknown): WorkBrowserBinding | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).length !== keys.length || !keys.every(key => Object.hasOwn(v, key)) || v.version !== 1 ||
      typeof v.accountId !== 'string' || !/^user_[A-Za-z0-9]{1,195}$/.test(v.accountId) ||
      !['nonce', 'documentEpoch', 'leaseId', 'requestId'].every(key => typeof v[key] === 'string' && uuid.test(v[key])) ||
      typeof v.sequence !== 'number' || !Number.isSafeInteger(v.sequence) || v.sequence < 1) return null;
  return value as WorkBrowserBinding;
}
export function nativeWorkBrowserContainer(): WorkBrowserBinding | null {
  if (typeof window === 'undefined' || window.location.pathname !== '/work') return null;
  const host = window as NativeWindow;
  return typeof host.webkit?.messageHandlers?.cinegeniusWorkBrowserContainer?.postMessage === 'function'
    ? readWorkBrowserBinding(host.__cgNativeWorkBrowserContainer) : null;
}
/** A separate capability leaves the original seven-field v1 envelope intact. */
export function readWorkBrowserTools(value: unknown): WorkBrowserTools | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).length !== 2 || !Object.hasOwn(v, 'version') || !Object.hasOwn(v, 'destinations') || v.version !== 1 ||
      !Array.isArray(v.destinations) || v.destinations.length < 2 || v.destinations.length > 3 ||
      new Set(v.destinations).size !== v.destinations.length ||
      !v.destinations.every(d => d === 'deviceFiles' || d === 'scan' || d === 'continuity') ||
      !v.destinations.includes('deviceFiles') || !v.destinations.includes('continuity')) return null;
  return value as WorkBrowserTools;
}
export function nativeWorkBrowserTools(): WorkBrowserTools | null {
  return nativeWorkBrowserContainer() ? readWorkBrowserTools((window as NativeWindow).__cgNativeWorkTools) : null;
}
export const nativeWorkBrowserToolsServer = () => null;
export function postWorkBrowserNative(container: WorkBrowserBinding, binding: WorkBrowserBinding, destination: WorkNativeDestination) {
  if (nativeWorkBrowserContainer() !== container || !nativeWorkBrowserTools()?.destinations.includes(destination)) return false;
  (window as NativeWindow).webkit!.messageHandlers!.cinegeniusWorkBrowserContainer!.postMessage({...binding, action: 'openNative', destination});
  return true;
}
export const nativeWorkBrowserContainerAvailable = () => nativeWorkBrowserContainer() !== null;
export const nativeWorkBrowserContainerServer = () => false;
export function nativeWorkBrowserContainerSubscribe(changed: () => void) {
  window.addEventListener(WORK_BROWSER_EVENTS.available, changed);
  return () => window.removeEventListener(WORK_BROWSER_EVENTS.available, changed);
}
export function postWorkBrowser(container: WorkBrowserBinding, binding: WorkBrowserBinding, action: WorkBrowserAction) {
  if (nativeWorkBrowserContainer() !== container) return;
  (window as NativeWindow).webkit!.messageHandlers!.cinegeniusWorkBrowserContainer!.postMessage({...binding, action});
}
export function postWorkBrowserExternal(container: WorkBrowserBinding, binding: WorkBrowserBinding, path: string) {
  if (nativeWorkBrowserContainer() !== container || nativeWorkExternalPath(path) === null) return;
  (window as NativeWindow).webkit!.messageHandlers!.cinegeniusWorkBrowserContainer!.postMessage({...binding, action: 'openExternal', path});
}
const sameDocument = (a: WorkBrowserBinding, b: WorkBrowserBinding) =>
  a.accountId === b.accountId && a.nonce === b.nonce && a.documentEpoch === b.documentEpoch;
const sameLease = (a: WorkBrowserBinding, b: WorkBrowserBinding) => sameDocument(a, b) && a.leaseId === b.leaseId && a.sequence === b.sequence;
type SessionOptions = {
  current: () => boolean;
  canCheck: () => boolean;
  failed: () => boolean;
  check: (assertCurrent: () => void) => Promise<void>;
  cover: (value: boolean) => void;
  resume?: () => void;
  post: (binding: WorkBrowserBinding, action: WorkBrowserAction) => void;
  external?: (binding: WorkBrowserBinding, path: string) => void;
  native?: (binding: WorkBrowserBinding, destination: WorkNativeDestination) => boolean;
  leave: (action: () => void, options: {withinSurface: true; onStay: () => void}) => boolean;
};
/** Volatile per-document state. A newer lease invalidates every pending promise
 * and every draft-guard callback, without reloading or discarding the document. */
export function createWorkBrowserSession(initial: WorkBrowserBinding, options: SessionOptions) {
  let binding = {...initial}, phase: 'waiting' | 'checking' | 'ready' | 'covered' | 'failed' = 'waiting';
  let generation = 0, alive = true, pendingLeave: string | null = null;
  const leaveRequests = new Set<string>();
  const current = () => alive && options.current();
  const post = (value: WorkBrowserBinding, action: WorkBrowserAction) => { if (current()) options.post(value, action); };
  function notify() {
    if (!current() || phase !== 'waiting') return;
    if (options.failed()) { phase = 'failed'; options.cover(true); post(binding, 'resumeFailed'); return; }
    if (!options.canCheck()) return;
    phase = 'checking'; const captured = {...binding}, attempt = ++generation;
    const assert = () => { if (!current() || generation !== attempt || phase !== 'checking' || !sameLease(binding, captured)) throw new Error('Replaced native Work read'); };
    void Promise.resolve().then(() => { assert(); return options.check(assert); }).then(() => {
      assert(); phase = 'ready'; options.cover(false); post(captured, 'ready');
    }).catch(() => {
      if (!current() || generation !== attempt) return;
      phase = 'failed'; options.cover(true); post(captured, 'resumeFailed');
    });
  }
  function receive(kind: 'cover' | 'resume' | 'leave', detail: unknown) {
    const parsed = readWorkBrowserBinding(detail);
    if (!current() || !parsed || !sameDocument(initial, parsed)) return;
    const value = {...parsed};
    if (kind !== 'leave') {
      if (value.sequence <= binding.sequence || value.leaseId === binding.leaseId || value.requestId === binding.requestId) return;
      binding = {...value}; generation++; pendingLeave = null; leaveRequests.clear();
      phase = kind === 'resume' ? 'waiting' : 'covered'; options.cover(true);
      if (kind === 'resume') options.resume?.();
      notify(); return;
    }
    if (!sameLease(binding, value) || leaveRequests.has(value.requestId) || value.requestId === binding.requestId) return;
    leaveRequests.add(value.requestId);
    if (phase !== 'ready' || pendingLeave || !options.canCheck()) { post(value, 'leaveStayed'); return; }
    const attempt = generation; pendingLeave = value.requestId;
    const finish = (action: 'leaveGranted' | 'leaveStayed') => {
      if (!current() || attempt !== generation || !sameLease(binding, value) || pendingLeave !== value.requestId || phase !== 'ready') return;
      pendingLeave = null;
      post(value, action);
    };
    try { if (!options.leave(() => finish('leaveGranted'), {withinSurface: true, onStay: () => finish('leaveStayed')})) finish('leaveStayed'); }
    catch { finish('leaveStayed'); }
  }
  function openExternal(path: string) {
    if (!current() || phase !== 'ready' || pendingLeave || !options.canCheck() || !options.external || nativeWorkExternalPath(path) === null) return false;
    options.external({...binding, requestId: crypto.randomUUID()}, path);
    return true;
  }
  function openNative(destination: WorkNativeDestination) {
    if (!current() || phase !== 'ready' || pendingLeave || !options.canCheck() || !options.native ||
        !['deviceFiles', 'scan', 'continuity'].includes(destination)) return false;
    // Native owns the single guarded leave and rechecks the binding afterwards.
    // No project identifiers or file contents cross this presentation boundary.
    return options.native({...binding, requestId: crypto.randomUUID()}, destination);
  }
  function cover() {
    if (!current() || phase === 'covered') return;
    generation++; pendingLeave = null; phase = 'covered'; options.cover(true); post(binding, 'cover');
  }
  return {notify, receive, cover, openExternal, openNative, dispose() {alive = false; generation++; pendingLeave = null;}};
}

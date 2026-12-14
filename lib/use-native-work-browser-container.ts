'use client';
import {useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore} from 'react';
import {flushSync} from 'react-dom';
import {announceFormNavigation} from './form-navigation-events';
import {nativeWorkExternalHref} from './native-work-browser-path';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {createWorkBrowserSession, nativeWorkBrowserContainer, nativeWorkBrowserContainerAvailable, nativeWorkBrowserContainerServer, nativeWorkBrowserContainerSubscribe, postWorkBrowser, postWorkBrowserExternal, postWorkBrowserNative, nativeWorkBrowserTools, nativeWorkBrowserToolsServer, type WorkNativeDestination, WORK_BROWSER_EVENTS} from './native-work-browser-container';

type Props = {accountId: string; sessionId: string; canCheck: boolean; failed: boolean; retry: () => void; assertCurrent: () => void; check: (assertCurrent: () => void) => Promise<void>};
export function useNativeWorkBrowserContainer(props: Props) {
  const available = useSyncExternalStore(nativeWorkBrowserContainerSubscribe, nativeWorkBrowserContainerAvailable, nativeWorkBrowserContainerServer);
  const tools = useSyncExternalStore(nativeWorkBrowserContainerSubscribe, nativeWorkBrowserTools, nativeWorkBrowserToolsServer);
  const {leave} = useFormNavigation();
  const latest = useRef({...props, leave});
  const session = useRef<ReturnType<typeof createWorkBrowserSession> | null>(null);
  const [covered, setCovered] = useState(true);
  useLayoutEffect(() => { latest.current = {...props, leave}; });
  useEffect(() => {
    const container = nativeWorkBrowserContainer();
    if (!available || !container) return;
    const identity = {accountId: props.accountId, sessionId: props.sessionId};
    const current = () => {
      try {latest.current.assertCurrent();} catch {return false;}
      return nativeWorkBrowserContainer() === container && container.accountId === identity.accountId && latest.current.accountId === identity.accountId && latest.current.sessionId === identity.sessionId;
    };
    const bridge = createWorkBrowserSession(container, {
      current, canCheck: () => latest.current.canCheck && document.visibilityState !== 'hidden',
      failed: () => latest.current.failed,
      resume: () => flushSync(() => latest.current.retry()),
      check: assert => latest.current.check(assert),
      // Commit refreshed content before the native cover can be removed.
      cover: value => { if (value) setCovered(true); else flushSync(() => setCovered(false)); },
      post: (binding, action) => postWorkBrowser(container, binding, action),
      external: (binding, path) => postWorkBrowserExternal(container, binding, path),
      native: (binding, destination) => postWorkBrowserNative(container, binding, destination),
      leave: (action, options) => {
        const restore = announceFormNavigation();
        try {
          const accepted = latest.current.leave(() => {
            try { action(); } finally { restore?.(); }
          }, {...options, onStay: () => { restore?.(); options.onStay(); }});
          if (!accepted) restore?.();
          return accepted;
        } catch (cause) { restore?.(); throw cause; }
      },
    });
    session.current = bridge;
    const cover = (e: Event) => bridge.receive('cover', (e as CustomEvent).detail);
    const resume = (e: Event) => bridge.receive('resume', (e as CustomEvent).detail);
    const request = (e: Event) => bridge.receive('leave', (e as CustomEvent).detail);
    // Window capture precedes document-level draft protection and React/Next
    // handlers, including links inside portalled HTML dialogs. Native then asks
    // for exactly one guarded leave; WEB never starts a second guard here.
    const openExternal = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!current() || !anchor || anchor.hasAttribute('download')) return;
      let url: URL;
      try { url = new URL(anchor.href); } catch { return; }
      if (url.origin !== window.location.origin || url.pathname === '/work') return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (!event.isTrusted || event.button > 1) return;
      const path = nativeWorkExternalHref(anchor.href, window.location.origin);
      if (path) bridge.openExternal(path);
    };
    const hidden = () => { if (document.visibilityState === 'hidden') bridge.cover(); };
    window.addEventListener(WORK_BROWSER_EVENTS.cover, cover);
    window.addEventListener(WORK_BROWSER_EVENTS.resume, resume);
    window.addEventListener(WORK_BROWSER_EVENTS.leave, request);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('click', openExternal, true);
    window.addEventListener('auxclick', openExternal, true);
    bridge.notify();
    return () => {
      bridge.dispose(); session.current = null;
      window.removeEventListener(WORK_BROWSER_EVENTS.cover, cover);
      window.removeEventListener(WORK_BROWSER_EVENTS.resume, resume);
      window.removeEventListener(WORK_BROWSER_EVENTS.leave, request);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('click', openExternal, true);
      window.removeEventListener('auxclick', openExternal, true);
    };
  }, [available, props.accountId, props.sessionId]);
  useEffect(() => { session.current?.notify(); });
  const openNative = useCallback((destination: WorkNativeDestination) => session.current?.openNative(destination) ?? false, []);
  return {active: available, covered: available && covered, tools, openNative};
}

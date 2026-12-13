'use client';
import {useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore} from 'react';
import {flushSync} from 'react-dom';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {createWorkBrowserSession, nativeWorkBrowserContainer, nativeWorkBrowserContainerAvailable, nativeWorkBrowserContainerServer, nativeWorkBrowserContainerSubscribe, postWorkBrowser, WORK_BROWSER_EVENTS} from './native-work-browser-container';

type Props = {accountId: string; sessionId: string; canCheck: boolean; failed: boolean; retry: () => void; assertCurrent: () => void; check: (assertCurrent: () => void) => Promise<void>};
export function useNativeWorkBrowserContainer(props: Props) {
  const available = useSyncExternalStore(nativeWorkBrowserContainerSubscribe, nativeWorkBrowserContainerAvailable, nativeWorkBrowserContainerServer);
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
      leave: (action, options) => latest.current.leave(action, options),
    });
    session.current = bridge;
    const cover = (e: Event) => bridge.receive('cover', (e as CustomEvent).detail);
    const resume = (e: Event) => bridge.receive('resume', (e as CustomEvent).detail);
    const request = (e: Event) => bridge.receive('leave', (e as CustomEvent).detail);
    const hidden = () => { if (document.visibilityState === 'hidden') bridge.cover(); };
    window.addEventListener(WORK_BROWSER_EVENTS.cover, cover);
    window.addEventListener(WORK_BROWSER_EVENTS.resume, resume);
    window.addEventListener(WORK_BROWSER_EVENTS.leave, request);
    document.addEventListener('visibilitychange', hidden);
    bridge.notify();
    return () => {
      bridge.dispose(); session.current = null;
      window.removeEventListener(WORK_BROWSER_EVENTS.cover, cover);
      window.removeEventListener(WORK_BROWSER_EVENTS.resume, resume);
      window.removeEventListener(WORK_BROWSER_EVENTS.leave, request);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [available, props.accountId, props.sessionId]);
  useEffect(() => { session.current?.notify(); });
  return {active: available, covered: available && covered};
}

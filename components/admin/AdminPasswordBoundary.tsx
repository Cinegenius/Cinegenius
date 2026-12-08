'use client';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {useAuth} from '@clerk/nextjs';
import {usePathname} from 'next/navigation';
import {useTranslations} from 'next-intl';
import AdminPasswordForm from './AdminPasswordForm';
import {ADMIN_PASSWORD_ENDPOINT} from '@/lib/admin-password-policy';

/** Hide expired private screens without discarding their unsaved form state. */
export default function AdminPasswordBoundary({children, initialExpires}: {children: ReactNode; initialExpires: number}) {
  const {sessionId} = useAuth();
  const path = usePathname(), t = useTranslations('AdminAccess');
  const [expires, setExpires] = useState(initialExpires);
  const [locked, setLocked] = useState(() => Date.now() >= initialExpires);
  const generation = useRef(0);
  const manual = useRef(false);
  const [lockPending, setLockPending] = useState(false);
  const [lockError, setLockError] = useState(false);
  useEffect(() => {
    let live = true;
    const check = async () => {
      const id = ++generation.current;
      try {
        const response = await fetch(ADMIN_PASSWORD_ENDPOINT, {cache: 'no-store', signal: AbortSignal.timeout(10000)});
        const result = await response.json();
        if (!live || id !== generation.current) return;
        if (!response.ok || !Number.isFinite(result.expires) || result.expires <= Date.now()) setLocked(true);
        else if (!manual.current) {setExpires(result.expires); setLocked(false);}
      } catch {if (live && id === generation.current) setLocked(true);}
    };
    const focus = () => {void check();};
    void check(); window.addEventListener('focus', focus);
    return () => {live = false; window.removeEventListener('focus', focus);};
  }, [sessionId]);
  useEffect(() => {
    const timer = setTimeout(() => setLocked(true), Math.max(0, expires - Date.now()));
    return () => clearTimeout(timer);
  }, [expires]);
  async function lock() {
    manual.current = true; setLocked(true); generation.current++; setLockPending(true); setLockError(false);
    // The view stays locked even when the network is unavailable.
    try {const response = await fetch(ADMIN_PASSWORD_ENDPOINT, {method: 'DELETE', signal: AbortSignal.timeout(10000)}); if (!response.ok) setLockError(true);} catch {setLockError(true);} finally {setLockPending(false);}
  }
  return <>
    {locked && <div className="site-container pb-28 pt-24">{lockError && <p role="alert" className="mb-4 text-center text-red-400">{t("unavailable")}</p>}{!lockPending && <AdminPasswordForm returnTo={path} onUnlocked={value => {manual.current = false; setLockError(false); generation.current++; setExpires(value); setLocked(false); window.dispatchEvent(new Event('focus'));}}/>}</div>}
    <div hidden={locked} inert={locked} className="pt-16 [&_[data-admin-frame]]:pt-0">
      <div className="flex justify-end px-4 py-2 lg:ml-56"><button type="button" onClick={() => void lock()} className="min-h-11 rounded-xl border border-border px-4 text-sm text-text-secondary">{t('lock')}</button></div>
      {children}
    </div>
  </>;
}

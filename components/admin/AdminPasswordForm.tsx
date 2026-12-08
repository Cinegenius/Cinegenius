'use client';
import {useAuth, useClerk, useUser} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import {useRef, useState, type FormEvent} from 'react';
import Link from 'next/link';
import {LockKeyhole} from 'lucide-react';
import {adminReturnPath} from '@/lib/admin-navigation';
import {ADMIN_PASSWORD_ENDPOINT} from '@/lib/admin-password-policy';

export default function AdminPasswordForm({returnTo = '/services', onUnlocked}: {returnTo?: string; onUnlocked?: (expires: number) => void}) {
  const {userId, sessionId, isLoaded} = useAuth();
  return <PasswordForm key={sessionId ?? 'pending'} account={userId} sessionId={sessionId} ready={isLoaded} returnTo={adminReturnPath(returnTo) ?? '/services'} onUnlocked={onUnlocked}/>;
}
function PasswordForm({account, sessionId, ready, returnTo, onUnlocked}: {account?: string | null; sessionId?: string | null; ready: boolean; returnTo: string; onUnlocked?: (expires: number) => void}) {
  const t = useTranslations('AdminAccess'), authText = useTranslations('auth');
  const clerk = useClerk();
  const {user} = useUser();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setFailure] = useState('');
  const inFlight = useRef(false);
  const current = () => clerk.session?.id === sessionId && clerk.user?.id === account;
  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (!ready || !account || !sessionId || inFlight.current) return;
    inFlight.current = true; setBusy(true); setFailure('');
    const submitted = password; setPassword('');
    try {
      const response = await fetch(ADMIN_PASSWORD_ENDPOINT, {method: 'POST', cache: 'no-store', headers: {'Content-Type': 'application/json'}, signal: AbortSignal.timeout(20000), body: JSON.stringify({accountId: account, sessionId, password: submitted})});
      const result = await response.json();
      if (!current()) return;
      if (!response.ok || !Number.isFinite(result.expires) || result.expires <= Date.now()) {
        setFailure(['account','denied','invalid','limit','passwordRequired'].includes(result.code) ? result.code : 'unavailable'); return;
      }
      if (onUnlocked) onUnlocked(result.expires);
      else window.location.replace(returnTo);
    } catch { if (current()) setFailure('unavailable'); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function recover() {
    if (!sessionId || inFlight.current) return;
    inFlight.current = true; setBusy(true); setPassword(''); setFailure('');
    try {
      const response = await fetch(ADMIN_PASSWORD_ENDPOINT, {method: 'DELETE', signal: AbortSignal.timeout(15000)});
      if (!response.ok || !current()) throw new Error('unavailable');
      await clerk.signOut({sessionId, redirectUrl: '/sign-in?recovery=1&redirect_url=' + encodeURIComponent('/access/admin?returnTo=' + encodeURIComponent(returnTo))});
    } catch { if (current()) setFailure('unavailable'); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <section className="mx-auto w-full max-w-md rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7" data-ph-no-capture data-sentry-mask>
    <LockKeyhole className="mb-4 h-8 w-8 text-gold" aria-hidden="true"/>
    <h1 className="text-2xl font-semibold text-text-primary">{t('title')}</h1>
    <p className="mt-3 text-sm leading-relaxed text-text-secondary">{t('intro', {minutes: 30})}</p>
    {user?.passwordEnabled !== false && <form onSubmit={unlock} className="mt-5 space-y-4">
      <label className="block text-sm text-text-primary">{authText('password')}<input type="password" autoComplete="current-password" required maxLength={1024} value={password} onChange={e => setPassword(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-border bg-bg-primary px-3 text-base outline-none focus:border-gold" disabled={busy} aria-invalid={error === 'invalid'} aria-describedby={error ? 'admin-password-error' : undefined}/></label>
      <button type="submit" disabled={!ready || !account || busy} className="min-h-12 w-full rounded-xl bg-gold px-4 font-semibold text-bg-primary disabled:opacity-50">{busy ? authText('loadingService') : t('unlock')}</button>
    </form>}
    {error && <p id="admin-password-error" role="alert" className="mt-4 text-sm text-red-400">{t(error)}</p>}
    {user?.passwordEnabled === false && <p className="mt-4 text-sm text-text-secondary">{t('passwordRequired')}</p>}
    {(error === 'passwordRequired' || user?.passwordEnabled === false) && <button type="button" className="mt-2 min-h-11 text-gold" onClick={() => clerk.openUserProfile()}>{t('setPassword')}</button>}
    <div className="mt-5 border-t border-border pt-4">
      <p className="text-xs leading-relaxed text-text-muted">{t('recoveryNote')}</p>
      <button type="button" disabled={!ready || !sessionId || busy} onClick={() => void recover()} className="min-h-11 text-sm text-gold disabled:opacity-50">{authText('forgotPassword')}</button>
    </div>
    <Link href="/dashboard" className="mt-2 inline-flex min-h-11 items-center text-sm text-text-secondary">{t('back')}</Link>
  </section>;
}

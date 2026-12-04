'use client';
import {useCallback, useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {useAuth, useClerk} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import {createAccountErasureClient, type ErasureClientSnapshot} from '@/lib/account-erasure-client';

export default function AccountErasurePanel() {
  const {userId, sessionId, isLoaded, isSignedIn} = useAuth();
  const t = useTranslations('AccountErasure');
  if (!isLoaded || !isSignedIn || !userId || !sessionId) return <p role="status" className="py-3 text-sm text-text-muted">{t('loading')}</p>;
  return <AccountErasureContent key={userId + ':' + sessionId} accountId={userId} sessionId={sessionId}/>;
}

function AccountErasureContent({accountId, sessionId}: {accountId: string; sessionId: string}) {
  const t = useTranslations('AccountErasure'), nav = useTranslations('nav');
  const clerk = useClerk();
  const client = useMemo(() => createAccountErasureClient(accountId,
    () => { const session = clerk.session; return session?.id === sessionId && session.user.id === accountId; }), [accountId, sessionId, clerk]);
  useLayoutEffect(() => { client.activate(); return () => client.close(); }, [client]);
  const [result, setResult] = useState<{client: typeof client; value: ErasureClientSnapshot} | null>(null);
  const [activity, setActivity] = useState<{client: typeof client; kind: 'read' | 'write'} | null>(null);
  const [error, setError] = useState<{client: typeof client; key: 'unknown' | 'statusUnavailable'; status: number} | null>(null);
  const view = result?.client === client ? result.value : null;
  const working = activity?.client === client ? activity.kind : null;
  const failure = error?.client === client ? error : null;

  const run = useCallback(async (kind: 'read' | 'write') => {
    if (!client.current() || client.busy()) return;
    const generation = client.generation();
    setActivity({client, kind}); setError(null);
    try {
      const value = await (kind === 'read' ? client.read() : client.request());
      if (client.current(generation)) setResult({client, value});
    } catch (cause) {
      if (client.current(generation)) {
        setResult({client, value: client.snapshot()});
        setError({client, key: kind === 'write' ? 'unknown' : 'statusUnavailable', status: cause && typeof cause === 'object' && 'status' in cause ? Number(cause.status) : 0});
      }
    } finally {
      if (client.current(generation)) setActivity(previous => previous?.client === client ? null : previous);
    }
  }, [client]);

  useEffect(() => {
    const timer = setTimeout(() => void run('read'), 0);
    const resume = () => { if (document.visibilityState === 'visible') void run('read'); };
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      clearTimeout(timer); window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [run]);

  function requestDeletion() {
    if (!client.canRequest() || !window.confirm(t('confirm')) || !client.canRequest()) return;
    void run('write');
  }

  const request = view?.request;
  return <section className="min-w-0 rounded-xl border border-red-500/30 bg-red-500/5 p-5" aria-labelledby="erasure-title">
    <h3 id="erasure-title" className="mb-2 text-sm font-semibold text-red-400">{t('title')}</h3>
    <p className="mb-3 text-sm leading-relaxed text-text-muted">{t('intro')}</p>
    <p className="mb-4 text-sm leading-relaxed text-text-muted">{t('teamUploads')}</p>
    {request ? <div role="status" className="space-y-2 text-sm [overflow-wrap:anywhere]">
      <p>{t('accepted')}</p><p>{t(`states.${request.state}`)}</p><p>{t('receipt', {id: request.id})}</p>
    </div> : view?.unknown ? failure?.key === 'unknown' ? null : <p role="status" className="text-sm">{t('unknown')}</p> :
      <button type="button" onClick={requestDeletion} disabled={!view?.checked || !!working} aria-busy={working === 'write'} className="min-h-11 rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-400 disabled:opacity-50">{t(working === 'write' ? 'sending' : 'delete')}</button>}
    {failure && <p role="alert" className="mt-3 text-sm">{t(failure.key)}</p>}
    {(request || failure || view?.unknown) && <button type="button" onClick={() => void run('read')} disabled={!!working} aria-busy={working === 'read'} className="mt-3 min-h-11 rounded-lg border border-border px-4 py-2 text-sm">{t('refresh')}</button>}
    {(!view?.checked && !failure || working === 'read') && <p role="status" className="mt-2 text-sm text-text-muted">{t('loading')}</p>}
    {failure?.status === 401 && <>
      {/* Fetch a fresh authentication document after a rejected session. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/sign-in" className="mt-3 inline-flex min-h-11 items-center text-sm underline">{nav('signIn')}</a>
    </>}
    <a href="mailto:hello@cinegenius.co" className="mt-3 inline-flex min-h-11 items-center break-all text-sm underline">hello@cinegenius.co</a>
  </section>;
}

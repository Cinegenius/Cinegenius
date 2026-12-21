'use client';
import {useCallback, useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {useAuth, useClerk} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import {ownedSummary} from '@/lib/account-erasure';
import {createAccountErasureClient, type ErasureClientSnapshot} from '@/lib/account-erasure-client';

export default function AccountErasurePanel() {
  const {userId, sessionId, isLoaded, isSignedIn} = useAuth();
  const t = useTranslations('AccountErasure');
  if (!isLoaded) return <p role="status" className="py-3 text-sm text-text-muted">{t('loading')}</p>;
  if (!isSignedIn || !userId || !sessionId) return <p role="status" className="py-3 text-sm text-text-muted">{t('signedOut')}</p>;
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
  const [selected, setSelected] = useState<string | null>(null);
  const [pollingExpired, setPollingExpired] = useState<typeof client | null>(null);
  const view = result?.client === client ? result.value : null;
  const working = activity?.client === client ? activity.kind : null;
  const failure = error?.client === client ? error : null;

  const run = useCallback(async (kind: 'read' | 'write', version?: string) => {
    if (!client.current() || client.busy()) return;
    const generation = client.generation();
    setActivity({client, kind}); setError(null);
    try {
      const value = await (kind === 'read' ? client.read() : client.request(version));
      if (client.current(generation)) {
        setResult({client, value});
        setSelected(previous => previous === value.owned?.version ? previous : null);
      }
    } catch (cause) {
      if (client.current(generation)) {
        setSelected(null);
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

  const request = view?.request;
  const pollStatus = !!request && ['pending', 'running'].includes(request.state) && !failure && pollingExpired !== client;
  useEffect(() => {
    if (!pollStatus) return;
    let stopped = false, ticks = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stopped || !client.current()) return;
      if (document.visibilityState === 'visible') await run('read');
      // Read-only, bounded refresh. Hidden tabs never make polling requests;
      // focus/manual refresh remain available after this five-minute window.
      if (!stopped) {
        if (++ticks < 20) timer = setTimeout(tick, 15_000);
        else setPollingExpired(client);
      }
    };
    timer = setTimeout(tick, 15_000);
    return () => { stopped = true; clearTimeout(timer); };
  }, [client, run, pollStatus, request?.id]);

  const owned = view?.owned;
  const include = !!owned && selected === owned.version;
  const label = useTranslations();
  const totals = owned ? ownedSummary(owned,label) : '';
  function requestDeletion() {
    const message = include ? [t('include'),totals,owned.names.join(', '),t('confirm')].filter(Boolean).join('\n') : t('confirm');
    if (!client.canRequest() || !window.confirm(message) || !client.canRequest()) return;
    void run('write', include ? owned.version : undefined);
  }

  const sessionEnded = !!request && failure?.status === 401;
  return <section className="min-w-0 rounded-xl border border-red-500/30 bg-red-500/5 p-5" aria-labelledby="erasure-title">
    <h3 id="erasure-title" className="mb-2 text-sm font-semibold text-red-400">{t('title')}</h3>
    <p className="mb-3 text-sm leading-relaxed text-text-muted">{t('intro')}</p>
    <p className="mb-4 text-sm leading-relaxed text-text-muted">{t('teamUploads')}</p>
    {!request && view?.checked && !view.unknown && <div className="mb-4 space-y-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
      {owned && owned.companies+owned.listings+owned.posts > 0 && <div className="rounded-xl border border-border bg-bg-secondary p-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-red-500" disabled={!!working} checked={include}
            aria-describedby="owned-scope" onChange={event=>setSelected(event.target.checked ? owned.version : null)}/>
          {t('include')}
        </label>
        <div id="owned-scope" className="space-y-2 pt-1">
          {owned.names.length>0 && <p className="font-medium">{owned.names.map((name,index)=><bdi className="block" key={index}>{name}</bdi>)}</p>}
          <p>{totals}</p>
          {!include && <p className="text-text-muted">{t('unchecked')}</p>}
        </div>
      </div>}
      {owned?.review && <p>{t('shared')}</p>}
      {owned===null && <p role="status">{t('previewUnavailable')}</p>}
    </div>}
    {request ? <div role="status" className="space-y-2 text-sm [overflow-wrap:anywhere]">
      {sessionEnded ? <p>{t('sessionEnded')}</p> : <><p>{t('accepted')}</p><p>{t(`states.${request.state}`)}</p></>}
      {pollStatus && <p className="text-text-muted">{t('automaticStatus')}</p>}
      <p>{t('receipt', {id: request.id})}</p>
    </div> : view?.unknown ? failure?.key === 'unknown' ? null : <p role="status" className="text-sm">{t('unknown')}</p> :
      <button type="button" onClick={requestDeletion} disabled={!view?.checked || !!working} aria-busy={working === 'write'} className="min-h-11 rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-400 disabled:opacity-50">{t(working === 'write' ? 'sending' : 'delete')}</button>}
    {failure && !sessionEnded && <p role="alert" className="mt-3 text-sm">{t(failure.status===409?'changed':failure.key)}</p>}
    {(!view?.checked && !failure || working === 'read') && <p role="status" className="mt-2 text-sm text-text-muted">{t('loading')}</p>}
    {failure?.status === 401 && !request && <>
      {/* Fetch a fresh authentication document after a rejected session. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/sign-in" className="mt-3 inline-flex min-h-11 items-center text-sm underline">{nav('signIn')}</a>
    </>}
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {(request || failure || view?.unknown || owned===null) && !sessionEnded && <button type="button" onClick={() => void run('read')} disabled={!!working} aria-busy={working === 'read'} className="min-h-11 rounded-lg border border-border px-4 py-2 text-sm">{t('refresh')}</button>}
      <a href="mailto:hello@cinegenius.co" className="inline-flex min-h-11 items-center break-all text-sm underline">hello@cinegenius.co</a>
    </div>
  </section>;
}

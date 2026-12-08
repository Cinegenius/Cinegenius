'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { useLocale, useTranslations } from 'next-intl';
import { ShieldCheck, Users } from 'lucide-react';
import { CountryMembers } from '@/components/services/CountryWork';
import { Members, OpenScope, type Call } from '@/components/services/ServiceWorkspace';
import { COUNTRY_CODES } from '@/lib/places/countries';
import { countryName } from '@/lib/places/core';
import type { AdminTeamData } from '@/lib/admin-team';
import AdminBackLink from './AdminBackLink';
import { useFormNavigation } from '@/contexts/FormDraftContext';

const control = 'min-h-11 min-w-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-gold';
export default function AdminTeam() {
  const { user, isLoaded } = useUser(), m = useTranslations('ManagedServices');
  if (!isLoaded) return <p role="status">{m('loading')}</p>;
  if (!user) return <p role="alert">{m('denied')}</p>;
  return <Team key={user.id} account={user.id}/>;
}
function Team({ account }: { account: string }) {
  const t = useTranslations('AdminTeam'), m = useTranslations('ManagedServices'), c = useTranslations('CountryAdmin'), locale = useLocale(), { leave } = useFormNavigation();
  const [data, setData] = useState<AdminTeamData | null>(null), [error, setError] = useState(''), [query, setQuery] = useState(''), [country, setCountry] = useState(''), [scope, setScope] = useState('');
  const alive = useRef(true), request = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const refresh = useCallback(async () => {
    const version = ++request.current;
    const response = await fetch('/api/admin/team', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const result = await response.json();
    if (!alive.current || version !== request.current) return;
    if (!response.ok) { setData(null); throw new Error(result.error || m('unavailable')); }
    setData(result); setError('');
  }, [m]);
  useEffect(() => { const load = () => { if (document.visibilityState === 'visible') void refresh().catch(e => { if (alive.current) { setData(null); setError(e.message); } }); }; load(); window.addEventListener('focus', load); return () => window.removeEventListener('focus', load); }, [refresh]);
  const post = useCallback(async (url: string, body: Record<string, unknown>) => {
    const response = await fetch(url, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accountId: account, ...body }) });
    const result = await response.json();
    if (!alive.current) throw new Error(m('accountChanged'));
    if (!response.ok) { if ([401, 403].includes(response.status)) setData(null); throw new Error(result.error || m('unavailable')); }
    return result.data;
  }, [account, m]);
  const countryCall = useCallback((action: string, payload: Record<string, unknown>) => post('/api/managed-services/country', { action, ...payload }), [post]);
  const serviceCall = useCallback<Call>(async (action, payload = {}, selected = null) => {
    const result = await post('/api/managed-services', { action, payload, scope: selected });
    if (action === 'member') await refresh().catch(() => { if (alive.current) { setData(null); setError(m('rightsRefreshFailed')); } });
    return result;
  }, [post, refresh, m]);
  const filtered = data?.people.filter(p => [p.name, p.email, p.userId, ...p.grants.map(g => countryName(g.country, locale)), ...p.services.map(s => countryName(s.country, locale))].some(v => v?.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)))) ?? [];
  return <div className="space-y-6" data-ph-no-capture data-sentry-mask>
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="font-display text-3xl">{t('title')}</h1><p className="mt-2 max-w-2xl text-sm text-text-secondary">{t('intro')}</p></div><AdminBackLink href="/admin" className={control}>{m('back')}</AdminBackLink></header>
    {error && <p role="alert">{error}</p>}<button type="button" className={control} onClick={() => void refresh().catch(e => { if (alive.current) { setData(null); setError(e.message); } })}>{m('refresh')}</button>
    {!data ? <p role="status">{m(error ? 'unavailable' : 'loading')}</p> : <>
      {data.identitiesUnavailable && <p role="alert" className="text-sm text-text-secondary">{t('namesUnavailable')}</p>}
      <label className="block text-sm">{t('search')}<input type="search" className={control + ' mt-1 block w-full'} value={query} onChange={e => setQuery(e.target.value)}/></label>
      {[true, false].map(main => <section key={String(main)} className="min-w-0 rounded-2xl border border-border bg-bg-secondary p-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">{main ? <ShieldCheck size={20}/> : <Users size={20}/>} {t(main ? 'mainAdmins' : 'staff')} <span className="text-sm text-text-muted">{data.people.filter(p => p.mainAdmin === main).length}</span></h2>
        {main && <p className="mt-2 text-sm text-text-secondary">{t('mainAdminHelp')}</p>}
        <ul className="mt-3 divide-y divide-border">{filtered.filter(p => p.mainAdmin === main).map(p => <li key={p.userId} className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:gap-4">
          <div className="min-w-0 sm:basis-56"><strong className="block break-words">{p.name || p.email || m('colleague')}</strong>{p.email && p.email !== p.name && <p className="break-all text-sm text-text-secondary">{p.email}</p>}<p className="break-all text-xs text-text-muted">{p.userId}</p>{p.unavailable && <p className="text-sm text-error">{t('accountUnavailable')}</p>}</div>
          <div className="min-w-0 flex-1 space-y-2 break-words text-sm">{p.mainAdmin ? <span className="inline-flex max-w-full rounded-full bg-gold/10 px-3 py-1 text-gold">{t('fullAccess')}</span> : <>{p.grants.map(g => <p key={g.country + g.kind}><strong>{countryName(g.country, locale)}</strong> · {c('areas.' + g.kind)} · {m(g.can_decide ? 'reviewDecide' : 'reviewOnly')}</p>)}{p.services.map(s => <p key={s.id}><strong>{countryName(s.country, locale)}</strong> · {m(s.service)} · {t('serviceAccess')}</p>)}</>}</div>
        </li>)}</ul>{!filtered.some(p => p.mainAdmin === main) && <p className="mt-3 text-sm text-text-muted">{m('empty')}</p>}
      </section>)}
      <section className="space-y-4 rounded-2xl border border-border bg-bg-secondary p-4"><h2 className="text-lg font-semibold">{t('assign')}</h2><p className="text-sm text-text-secondary">{t('assignHelp')}</p>
        <label className="block text-sm">{m('country')}<select aria-label={m('country')} className={control + ' mt-1 block w-full'} value={country} onChange={e => { const value = e.target.value; leave(() => setCountry(value)); }}><option value="">{m('choose')}</option>{COUNTRY_CODES.map(code => <option key={code} value={code}>{countryName(code, locale)}</option>).sort((a, b) => String(a.props.children).localeCompare(String(b.props.children), locale))}</select></label>
        {country && <CountryMembers key={country} country={country} call={countryCall} kindLabel={kind => c('areas.' + kind)} onChanged={refresh}/>}
        <details className="rounded-xl border border-border p-3"><summary className="min-h-11 cursor-pointer py-2 text-gold">{t('services')}</summary><label className="block text-sm">{m('area')}<select aria-label={m('area')} className={control + ' mt-1 block w-full'} value={scope} onChange={e => { const value = e.target.value; leave(() => setScope(value)); }}><option value="">{m('choose')}</option>{data.scopes.map(s => <option key={s.id} value={s.id}>{countryName(s.country, locale)} · {m(s.service)}</option>)}</select></label>{scope && <Members key={scope} call={serviceCall} scope={scope}/>}<OpenScope call={serviceCall} onSaved={refresh}/></details>
      </section>
    </>}
  </div>;
}

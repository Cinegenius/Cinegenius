'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { MapPin, ShoppingBag } from 'lucide-react';
import { useFormNavigation } from '@/contexts/FormDraftContext';
import { useUnsavedForm } from '@/lib/use-form-draft';
import { COUNTRY_CODES } from '@/lib/places/countries';
import { countryName } from '@/lib/places/core';
import { SERVICE_KEYS, serviceUuid, type ServiceKey } from '@/lib/managed-services';
import type { AdminTeamData, AdminTeamPerson } from '@/lib/admin-team';
import type { Call } from '@/components/services/ServiceWorkspace';

const control = 'min-h-11 min-w-11 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-gold';
type Props = { data: AdminTeamData; call: Call; refresh: () => Promise<AdminTeamData> };
type Choices = Partial<Record<ServiceKey, boolean>>;
const hasService = (person: AdminTeamPerson | undefined, country: string, service: ServiceKey) =>
  !!person?.services.some(scope => scope.country === country && scope.service === service);
const emailKey = (value: string) => value.trim().toLowerCase();

export default function ServiceAccessEditor({ data, call, refresh }: Props) {
  const t = useTranslations('AdminTeam'), m = useTranslations('ManagedServices'), locale = useLocale();
  const { leave } = useFormNavigation();
  const [person, setPerson] = useState(''), [country, setCountry] = useState('');
  return <section className="space-y-4 rounded-2xl border border-border bg-bg-secondary p-4" aria-labelledby="service-access-title" data-service-access>
    <div><h2 id="service-access-title" className="text-lg font-semibold">{t('serviceTitle')}</h2><p className="mt-1 text-sm text-text-secondary">{t('serviceHelp')}</p></div>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="min-w-0 text-sm">{t('servicePerson')}<select aria-label={t('servicePerson')} className={control + ' mt-1 block w-full'} value={person} onChange={e => { const value = e.target.value; leave(() => setPerson(value)); }}>
        <option value="">{m('choose')}</option><option value="new">{t('serviceNewPerson')}</option>
        {person && person !== 'new' && !data.people.some(p => p.userId === person) && <option value={person}>{t('accountUnavailable')}</option>}
        {data.people.map(p => <option key={p.userId} value={p.userId}>{p.name || p.email || p.userId}{p.email && p.email !== p.name ? ` · ${p.email}` : ''}</option>)}
      </select></label>
      <label className="min-w-0 text-sm">{m('country')}<select aria-label={m('country')} className={control + ' mt-1 block w-full'} value={country} onChange={e => { const value = e.target.value; leave(() => setCountry(value)); }}>
        <option value="">{m('choose')}</option>{[...COUNTRY_CODES].sort((a, b) => countryName(a, locale).localeCompare(countryName(b, locale), locale)).map(code => <option key={code} value={code}>{countryName(code, locale)}</option>)}
      </select></label>
    </div>
    {person && country && <ServiceSelection key={person + ':' + country} {...{ data, call, refresh, personId: person, country }}/>}
  </section>;
}

function ServiceSelection({ data, call, refresh, personId, country }: Props & { personId: string; country: string }) {
  const t = useTranslations('AdminTeam'), m = useTranslations('ManagedServices');
  const [email, setEmail] = useState(''), [edits, setEdits] = useState<Choices>({}), [confirmed, setConfirmed] = useState<Choices>({});
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [status, setStatus] = useState(''), [emailLocked, setEmailLocked] = useState(false);
  const pending = useRef(false), generation = useRef(0);
  useEffect(() => { const lifetime = generation; lifetime.current++; return () => { lifetime.current++; }; }, []);
  const person = personId === 'new' ? data.people.find(p => p.email && emailKey(p.email) === emailKey(email)) : data.people.find(p => p.userId === personId);
  const targetEmail = person?.email || email.trim();
  const missing = personId !== 'new' && !person;
  const unavailable = !!person?.unavailable || missing;
  const baseline = (key: ServiceKey) => confirmed[key] ?? hasService(person, country, key);
  const dirty = SERVICE_KEYS.some(key => edits[key] !== undefined && edits[key] !== baseline(key));
  useUnsavedForm(busy || dirty);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !dirty || person?.mainAdmin || missing) return;
    pending.current = true; setBusy(true); setError(''); setStatus('');
    const version = generation.current, current = () => generation.current === version;
    const intended = { ...edits };
    let count = 0;
    try {
      // Refresh the named person before writing; untouched choices never become writes.
      const fresh = await refresh();
      if (!current()) return;
      const target = personId === 'new' ? fresh.people.find(p => p.email && emailKey(p.email) === emailKey(targetEmail)) : fresh.people.find(p => p.userId === personId);
      const granting = SERVICE_KEYS.some(key => intended[key] === true && !hasService(target, country, key));
      if (target?.mainAdmin || personId !== 'new' && !target || granting && (target?.unavailable || personId !== 'new' && target?.email !== person?.email)) throw new Error(m('stale'));
      for (const service of SERVICE_KEYS) {
        if (!current()) return;
        const active = intended[service];
        if (active === undefined) continue;
        if (active !== hasService(target, country, service)) {
          if (active && !targetEmail) throw new Error(m('accountMissing'));
          let scope = fresh.scopes.find(s => s.country === country && s.service === service)?.id;
          if (!scope && active) {
            const opened = await call<{ id: string }>('openScope', { country, service });
            if (!current()) return;
            if (!serviceUuid(opened?.id)) throw new Error(m('unavailable'));
            scope = opened.id;
          }
          if (!scope || !active && !target) throw new Error(m('stale'));
          await call('member', active ? { email: targetEmail, active, ...(target ? { targetUserId: target.userId } : {}) } : { targetUserId: target!.userId, active }, scope);
          if (!current()) return;
          count++;
          setEmailLocked(true);
        }
        setConfirmed(previous => ({ ...previous, [service]: active }));
        setEdits(previous => { const next = { ...previous }; delete next[service]; return next; });
      }
      setStatus(m('saved'));
    } catch (cause) {
      if (current()) { setError(cause instanceof Error ? cause.message : m('unavailable')); if (count) setStatus(t('servicePartial')); }
    } finally {
      if (current()) {
        // A failed readback must not erase acknowledged writes or remaining choices.
        if (count) {
          try { await refresh(); if (current()) setConfirmed({}); }
          catch { if (current()) setError(m('rightsRefreshFailed')); }
        }
        if (current()) { pending.current = false; setBusy(false); }
      }
    }
  }

  return <form onSubmit={save} className="space-y-3">
    {personId === 'new' && <label className="block text-sm">{m('accountEmail')}<input type="email" autoComplete="off" required maxLength={254} className={control + ' mt-1 block w-full'} value={email} disabled={busy || emailLocked} onChange={e => { setEmail(e.target.value); setError(''); setStatus(''); }}/></label>}
    {person?.mainAdmin ? <p className="rounded-xl bg-gold/10 p-3 text-sm text-gold">{t('fullAccess')}</p> : <>
      {unavailable && <p role="alert" className="text-sm text-error">{t('accountUnavailable')}</p>}
      <fieldset disabled={busy || missing} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <legend className="sr-only">{t('serviceTitle')}</legend>
        {SERVICE_KEYS.map(service => { const selected = edits[service] ?? baseline(service); const Icon = service === 'location' ? MapPin : ShoppingBag;
          return <label key={service} className={'flex min-h-16 min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-3 ' + (selected ? 'border-gold/50 bg-gold/10' : 'border-border')}>
            <input type="checkbox" aria-label={t(service === 'location' ? 'serviceLocations' : 'serviceMarket')} className="mt-1 size-5 shrink-0 accent-gold" disabled={!!person?.unavailable && !baseline(service)} checked={selected} onChange={e => {
              const active = e.target.checked;
              setEdits(previous => { const next = { ...previous }; if (active === baseline(service)) delete next[service]; else next[service] = active; return next; });
              setStatus(''); setError('');
            }}/>
            <span className="min-w-0"><span className="flex items-center gap-2 font-medium"><Icon size={18} className="shrink-0" aria-hidden/>{t(service === 'location' ? 'serviceLocations' : 'serviceMarket')}</span><span className="mt-1 block text-sm text-text-secondary">{t(service === 'location' ? 'serviceLocationsHelp' : 'serviceMarketHelp')}</span></span>
          </label>;
        })}
      </fieldset>
      <p className="text-sm text-text-secondary">{t('serviceSelectionHelp')}</p>
      <button type="submit" className={control + ' bg-gold/10 font-medium text-gold disabled:opacity-50'} disabled={busy || !dirty || missing}>{m(busy ? 'saving' : 'save')}</button>
    </>}
    {status && <p role="status" className="text-sm text-gold">{status}</p>}{error && <p role="alert" className="text-sm text-error">{error}</p>}
  </form>;
}

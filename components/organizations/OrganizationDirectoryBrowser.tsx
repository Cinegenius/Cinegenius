'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight, Building2, Search, SlidersHorizontal, X } from 'lucide-react';
import BrowseSelect from '@/components/BrowseSelect';
import MediaImage from '@/components/MediaImage';
import { countryName, UNASSIGNED_COUNTRY } from '@/lib/places/core';
import { organizationDirectoryHref, type OrganizationDirectoryFilters } from '@/lib/organization-directory-filters';
import type { OrganizationDirectoryData } from '@/lib/organization-directory';
import { isOrganizationTopic } from '@/lib/organization-taxonomy';

/** Public filters are URL state, so refresh, sharing and real Back retain them. */
export default function OrganizationDirectoryBrowser({ data }: { data: OrganizationDirectoryData }) {
  const ui = useTranslations(), locale = useLocale(), router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState({ saved: data.filters.q, text: data.filters.q });
  if (search.saved !== data.filters.q) setSearch({ saved: data.filters.q, text: data.filters.q });
  const text = search.saved === data.filters.q ? search.text : data.filters.q;
  const change = (changes: Partial<OrganizationDirectoryFilters>) => startTransition(() => router.push(organizationDirectoryHref({ ...data.filters, q: text.trim().slice(0, 120), page: 1, ...changes }), { scroll: false }));
  const placeName = (value: string) => value === UNASSIGNED_COUNTRY ? ui('Places.countryUnassigned') : countryName(value, locale);
  const topicName = (value: string) => ui(`Organizations.topic.${value}`);
  const count = (value: number) => new Intl.NumberFormat(locale).format(value);
  const choices = (items: { value: string; count?: number; label?: string }[], selected: string, label: (value: string) => string, all: string) => [
    { value: '', label: all },
    ...items.map(item => ({ value: item.value, label: `${item.label || label(item.value)}${item.count === undefined ? '' : ` (${count(item.count)})`}` })).sort((a, b) => a.label.localeCompare(b.label, locale)),
    ...(selected && !items.some(item => item.value === selected) ? [{ value: selected, label: label(selected), disabled: true }] : []),
  ];
  const reset = () => { setSearch({ saved: data.filters.q, text: '' }); change({ country: '', city: '', q: '', topic: '', sort: 'name', automatic: false }); };
  const newsQuery = new URLSearchParams();
  if (data.filters.country) newsQuery.set('country', data.filters.country);
  if (data.filters.topic) newsQuery.set('topic', data.filters.topic);
  const active = [
    ...(data.filters.sort === 'newest' ? [{ id: 'sort', label: ui('OrganizationBrowser.newest'), remove: () => change({ sort: 'name' }) }] : []),
    ...(data.filters.topic ? [{ id: 'topic', label: topicName(data.filters.topic), remove: () => change({ topic: '', city: '' }) }] : []),
    ...(data.filters.country ? [{ id: 'country', label: placeName(data.filters.country), remove: () => change({ country: '', city: '', automatic: false }) }] : []),
    ...(data.filters.city ? [{ id: 'city', label: data.cities.find(item => item.value === data.filters.city)?.label || ui('Places.city'), remove: () => change({ city: '' }) }] : []),
    ...(data.filters.q ? [{ id: 'q', label: data.filters.q, remove: () => { setSearch({ saved: data.filters.q, text: '' }); change({ q: '' }); } }] : []),
  ];
  return <section className="site-container py-6 pb-28" aria-busy={pending} data-organization-directory>
    <div className="browse-toolbar grid min-w-0 items-end gap-3">
      <form className="flex min-w-0 items-center gap-2" onSubmit={event => { event.preventDefault(); change({ q: text.trim().slice(0, 120) }); }}>
        <label className="mobile-browse-search flex-1"><span className="sr-only">{ui('NativeOrganizations.searchLabel')}</span>
          <input type="search" maxLength={120} placeholder={ui('Organizations.search')} value={text} onChange={event => setSearch({ saved: data.filters.q, text: event.target.value })} />
        </label>
        <button className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border px-3 text-gold" type="submit" aria-label={ui('Organizations.search')}><Search size={18} aria-hidden="true" /></button>
      </form>
      <button type="button" className="organization-filter-toggle hidden" aria-controls="organization-filters"
        aria-expanded={filtersOpen} aria-label={ui('creators.filterAllFilters')} onClick={() => setFiltersOpen(open => !open)}>
        <SlidersHorizontal size={19} aria-hidden="true" />
      </button>
      <div id="organization-filters" className="organization-filters grid min-w-0 grid-cols-2 items-end gap-3 sm:grid-cols-4">
        <div className="min-w-0"><p className="mb-1 text-xs text-text-muted">{ui('BrowseFilters.marketplace')}</p><BrowseSelect label={ui('BrowseFilters.marketplace')} value={data.filters.topic || ''}
          options={choices(data.topics, data.filters.topic || '', topicName, ui('common.all'))} onChange={topic => change({ topic: isOrganizationTopic(topic) ? topic : '', city: '' })} /></div>
        <div className="min-w-0"><p className="mb-1 text-xs text-text-muted">{ui('Places.country')}</p><BrowseSelect label={ui('Places.country')} value={data.filters.country}
          options={choices(data.countries, data.filters.country, placeName, ui('Places.allCountries'))} onChange={country => change({ country, city: '', automatic: false })} /></div>
        <div className="min-w-0"><p className="mb-1 text-xs text-text-muted">{ui('Places.city')}</p><BrowseSelect label={ui('Places.city')} value={data.filters.city}
          options={choices(data.cities, data.filters.city, () => ui('Places.city'), ui('Places.allCities'))} onChange={city => change({ city })} /></div>
        <div className="min-w-0"><p className="mb-1 text-xs text-text-muted">{ui('creators.sort')}</p><BrowseSelect label={ui('creators.sort')} value={data.filters.sort || 'name'}
          options={[{ value: 'name', label: ui('creators.sortAlphabetical') }, { value: 'newest', label: ui('OrganizationBrowser.newest') }]} onChange={sort => change({ sort: sort === 'newest' ? 'newest' : 'name' })} /></div>
      </div>
      {active.length > 0 && <div className="col-span-full flex min-w-0 flex-wrap items-center gap-2">{active.map(chip => <button key={chip.id} type="button" onClick={chip.remove} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-gold/25 px-3 text-sm text-text-secondary" aria-label={ui('OrganizationBrowser.remove', { value: chip.label })}><span className="min-w-0 break-words">{chip.label}</span><X size={14} className="shrink-0" /></button>)}<button type="button" onClick={reset} className="min-h-11 px-2 text-sm text-gold underline">{ui('common.resetFilters')}</button></div>}
    </div>
    <div className="my-1 flex flex-wrap items-center justify-between gap-x-2"><p role="status" aria-live="polite" className="text-sm text-text-muted">{pending ? ui('common.loading') : ui('BrowseFilters.results', { count: data.count })}</p><Link className="inline-flex min-h-11 items-center py-2 text-sm text-gold" href={`/news${newsQuery.size ? `?${newsQuery}` : ''}`}>{ui('OrganizationDiscovery.allEntries')} →</Link></div>
    {data.organizations.length ? <>
      <div className="browse-directory__head" aria-hidden="true">
        <span>{ui('Organizations.organization')}</span>
        <span>{ui('Places.location')}</span>
        <span>{ui('Organizations.topics')}</span>
      </div>
      <ul className="browse-directory__items" data-organization-results>
        {data.organizations.map(org => {
          const place = [org.city, org.country && placeName(org.country)].filter(Boolean).join(' · ');
          return <li key={org.id}>
            <Link href={`/organizations/${encodeURIComponent(org.slug)}`} className="browse-card browse-directory__row" data-organization-id={org.id}>
              <span className="organization-logo">
                {org.logo_url ? <MediaImage src={org.logo_url} alt="" width={96} height={52} /> : <Building2 size={24} aria-hidden="true" />}
              </span>
              <span className="organization-copy">
                <bdi className="browse-directory__title">{org.name}</bdi>
                <span className="organization-place">{place}</span>
                <span className="organization-topics">{org.topics.map(topicName).join(' · ')}</span>
              </span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </li>;
        })}
      </ul>
    </> : <div className="browse-card space-y-3 p-6"><p>{ui('NativeOrganizations.empty')}</p>{active.length > 0 && <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-border px-4 text-gold">{ui('common.resetFilters')}</button>}</div>}
    {(data.count > 24 || data.filters.page > 1) && <div className="mt-5"><p className="text-sm text-text-muted">{ui('NativeOrganizations.pageScope', { page: data.filters.page, loaded: data.organizations.length, total: data.count })}</p><nav className="mt-2 flex justify-between gap-4" aria-label={ui('OrganizationDiscovery.pages')}>
      {data.filters.page > 1 ? <Link className="inline-flex min-h-11 items-center text-gold" href={organizationDirectoryHref({ ...data.filters, page: data.filters.page - 1 })}>{ui('OrganizationDiscovery.previous')}</Link> : <span />}
      {data.hasMore && <Link className="inline-flex min-h-11 items-center text-gold" href={organizationDirectoryHref({ ...data.filters, page: data.filters.page + 1 })}>{ui('OrganizationDiscovery.next')}</Link>}
    </nav></div>}
  </section>;
}

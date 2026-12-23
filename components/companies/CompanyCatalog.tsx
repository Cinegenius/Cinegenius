'use client';

import {useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {useLocale, useTranslations} from 'next-intl';
import {ArrowRight, ChevronUp, Package, Search} from 'lucide-react';
import ListingImage from '@/components/ListingImage';
import CurrencySelect from '@/components/CurrencySelect';
import {marketplaceCategoryLabel} from '@/lib/marketplace-offer';
import {listingPriceLabel} from '@/lib/listing-price';
import {useViewState} from '@/lib/use-view-state';
import {catalogItemHref, catalogPriceMetadata, type CatalogEquipment} from '@/lib/company-catalog';

export type CatalogPreview = {data: CatalogEquipment[]; count: number; categories: string[]; total: number};

// Give different product categories a place in the first row without changing the full catalog sort.
function previewOrder(items: CatalogEquipment[]) {
  const groups = new Map<string, {item: CatalogEquipment; size: number}>();
  for (const item of items) {
    if (item.available === false || !item.images?.[0]) continue;
    const group = groups.get(item.category);
    if (group) group.size++;
    else groups.set(item.category, {item, size: 1});
  }
  const featured = new Set([...groups.values()].sort((a, b) => b.size - a.size).map(group => group.item));
  return [...featured, ...items.filter(item => !featured.has(item))];
}

const defaults = {q: '', category: '', mode: '', sort: 'name', currency: 'EUR', page: 0};
const control = 'min-h-11 w-full min-w-0 max-w-full rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary';
const label = 'grid min-w-0 gap-1.5 text-xs font-medium text-text-secondary';

export default function CompanyCatalog({slug, initial}: {slug: string; initial: CatalogPreview | null}) {
  const t = useTranslations('CompanyCatalog'), ui = useTranslations(), market = useTranslations('MarketplaceOffer');
  const categories = useTranslations('MarketplaceCatalog'), locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const section = useRef<HTMLElement>(null);
  const [filters, setFilters] = useViewState('companyCatalog.filters', defaults);
  const {q, category, mode, sort, currency, page} = filters;
  const [retry, setRetry] = useState(0);
  const key = new URLSearchParams({slug, q, category, mode, sort, page: String(page), currency}).toString();
  const [result, setResult] = useState<(CatalogPreview & {key: string}) | null>(() => initial ? {...initial, key} : null);
  const [error, setError] = useState('');

  useEffect(() => {
    function followLink() {
      setExpanded(window.location.hash === '#catalog');
    }
    followLink();
    window.addEventListener('hashchange', followLink);
    window.addEventListener('popstate', followLink);
    return () => {
      window.removeEventListener('hashchange', followLink);
      window.removeEventListener('popstate', followLink);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/company-catalog?${key}`, {signal: controller.signal, cache: 'no-store'});
        if (!response.ok) throw new Error();
        const body = await response.json();
        if (controller.signal.aborted) return;
        // A previous history entry may refer to a category whose last public item was withdrawn.
        if (category && !body.summary.categories.includes(category)) {
          setFilters(previous => ({...previous, category: '', page: 0}));
        }
        setResult({key, data: body.data, count: body.count, categories: body.summary.categories, total: body.summary.total});
        setError('');
      } catch {
        if (!controller.signal.aborted) setError(key);
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, retry, category, setFilters]);

  const busy = result?.key !== key, errorHere = error === key;
  const items = busy ? [] : result.data;
  function updateFilters(change: Partial<typeof defaults>) {
    setFilters(previous => ({...previous, page: 0, ...change}));
  }
  const moveToPage = (value: number) => {
    updateFilters({page: value});
    section.current?.focus({preventScroll: true});
    section.current?.scrollIntoView({block: 'start'});
  };
  function toggle() {
    const url = new URL(window.location.href);
    url.hash = expanded ? '' : 'catalog';
    window.history.replaceState(window.history.state, '', url);
    setExpanded(!expanded);
    if (expanded) setFilters(defaults);
    section.current?.scrollIntoView({block: 'start'});
  }

  if (result?.total === 0 && !q && !category && !mode && !errorHere) return null;
  return <section id="catalog" ref={section} tabIndex={-1} className="site-container min-w-0 scroll-mt-24 outline-none" aria-label={t('title')}>
    <div className="space-y-4 border-b border-border py-5 sm:py-7">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="flex min-w-0 items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
          <Package aria-hidden="true" size={22} className="shrink-0 text-gold"/>
          <span>{t('title')}</span>
          {result && <span className="text-sm font-medium tabular-nums text-text-muted">{result.total.toLocaleString(locale)}</span>}
        </h2>
        <button type="button" aria-expanded={expanded} aria-controls="catalog-items" onClick={toggle}
          className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-gold transition-colors hover:border-gold/60 hover:bg-bg-secondary max-sm:w-full">
          {expanded ? t('showLess') : t('showAll')}
          {expanded ? <ChevronUp size={17} aria-hidden="true"/> : <ArrowRight size={17} aria-hidden="true" className="shrink-0 rtl:rotate-180"/>}
        </button>
      </div>
      {expanded && <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <label className={label}>{t('searchLabel')}
          <span className="relative min-w-0">
            <Search aria-hidden="true" size={17} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-text-muted"/>
            <input className={`${control} ps-10 max-sm:text-base`} type="search" value={q} onChange={e => updateFilters({q: e.target.value})}/>
          </span>
        </label>
        <label className={label}>{ui('MarketplaceNavigation.category')}
          <select className={control} value={category} onChange={e => updateFilters({category: e.target.value})}>
            <option value="">{ui('common.all')}</option>
            {result?.categories.map(id => <option key={id} value={id}>{marketplaceCategoryLabel(id, categories)}</option>)}
          </select>
        </label>
        <label className={label}>{market('mode')}
          <select className={control} value={mode} onChange={e => updateFilters({mode: e.target.value})}>
            <option value="">{ui('common.all')}</option><option value="rent">{market('rent')}</option><option value="sale">{market('sale')}</option>
          </select>
        </label>
        <label className={label}>{t('sort')}
          <select className={control} value={sort} onChange={e => updateFilters({sort: e.target.value})}>
            <option value="name">{t('nameSort')}</option><option value="price-asc">{ui('props.sortPriceAsc')}</option><option value="price-desc">{ui('props.sortPriceDesc')}</option>
          </select>
        </label>
        {sort !== 'name' && <div className="min-w-0 sm:col-span-2">
          <CurrencySelect value={currency} onChange={value => updateFilters({currency: value})}/>
          <p className="mt-1 text-xs text-text-muted">{market(mode === 'sale' ? 'salePrice' : 'rentPrice')} · {currency}</p>
        </div>}
      </div>}
      <div id="catalog-items" aria-busy={busy && !errorHere} className="space-y-3">
        {errorHere ? <div role="alert" className="text-sm text-red-400">{t('unavailable')} <button className="min-h-11 px-3 underline" onClick={() => setRetry(v => v + 1)}>{t('retry')}</button></div>
        : busy ? <p role="status" className="text-sm text-text-muted">{ui('MarketplaceNavigation.loading')}</p> : <>
          {expanded && <p className="text-sm text-text-muted" role="status">{ui('props.results', {count: result.count})}</p>}
          <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 ${expanded ? '' : 'max-sm:[&>:nth-child(n+3)]:hidden sm:max-md:[&>:nth-child(n+4)]:hidden md:max-lg:[&>:nth-child(n+5)]:hidden lg:max-xl:[&>:nth-child(n+6)]:hidden xl:[&>:nth-child(n+7)]:hidden'}`}>
            {(expanded ? items : previewOrder(items)).map(item => <Link key={item.id} href={catalogItemHref(slug,item.id)}
              className="browse-card flex min-w-0 flex-col transition-colors hover:border-gold/60">
              <div className={`relative overflow-hidden bg-bg-elevated ${item.category === 'kostuem-kleidung' ? 'aspect-[4/5]' : 'aspect-[4/3]'}`}>
                {item.images?.[0]
                  ? <ListingImage src={item.images[0]} alt="" fill className="bg-white object-contain p-2" loading="lazy" mediaSize="thumbnail" sizes="(max-width:640px) 45vw,220px"/>
                  : <Package aria-hidden="true" size={30} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-text-muted"/>}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-3">
                <span className="text-xs font-medium text-gold">{market(item.catalog_mode === 'sale' ? 'sale' : item.catalog_mode === 'both' ? 'both' : 'rent')}</span>
                <h3 className="line-clamp-2 text-sm font-semibold leading-5">{item.name}</h3>
                <p className="mt-auto pt-1 text-sm text-text-primary">{listingPriceLabel(item.price_day ?? 0, catalogPriceMetadata(item), '', locale, market)}</p>
                {typeof item.available === 'boolean' && (expanded || !item.available) && <p className={item.available ? 'text-xs text-emerald-400' : 'text-xs text-text-muted'}>{ui(item.available ? 'common.available' : 'common.unavailable')}</p>}
              </div>
            </Link>)}
          </div>
          {expanded && (page > 0 || result.count > (page + 1) * 24) && <div className="flex flex-wrap items-center justify-between gap-3">
            <button className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" disabled={page === 0} onClick={() => moveToPage(page - 1)}>{t('previous')}</button>
            <span className="text-sm text-text-muted">{page + 1} / {Math.ceil(result.count / 24)}</span>
            <button className="min-h-11 rounded-xl border border-border px-4 disabled:opacity-40" disabled={(page + 1) * 24 >= result.count} onClick={() => moveToPage(page + 1)}>{t('next')}</button>
          </div>}
        </>}
      </div>
    </div>
  </section>;
}

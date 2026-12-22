"use client";

import { useRef, useState, type ComponentType, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown, CircleAlert, ClipboardCheck, PackageCheck, Search, X, type LucideProps } from 'lucide-react';

export const ADMIN_NAV_GROUPS = [
  { id: 'start', tabs: ['overview'] },
  { id: 'review', tabs: ['reviews', 'verifications', 'reports'] },
  { id: 'people', tabs: ['accounts', 'users', 'companies'] },
  { id: 'content', tabs: ['listings', 'projects', 'organizations', 'media', 'newsletter'] },
  { id: 'support', tabs: ['support', 'started-offers'] },
  { id: 'system', tabs: ['bookings', 'audit'] },
] as const;
export type AdminNavGroup = typeof ADMIN_NAV_GROUPS[number]['id'];

export type AdminNavItem = { id: string; label: string; icon: ComponentType<LucideProps>; href?: string; badge?: number; badgeLabel?: string; errorLabel?: string; keywords?: string[] };
export type AdminNavLink = { href: string; label: string; group: AdminNavGroup; keywords?: string[] };
type Destination = Omit<AdminNavItem, 'icon'> & { icon?: AdminNavItem['icon']; queue?: 'company_equipment' | 'listing' };

function normalized(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss').replace(/[^\p{L}\p{N}]/gu, '');
}

/** Both layouts search only the destinations present in this session's menu. */
export function AdminNavigation({ items, links, activeTab, onSelect, activeHref, mobile = false }: { items: AdminNavItem[]; links: AdminNavLink[]; activeTab: string; onSelect: (id: string) => void; mobile?: boolean; activeHref?: string }) {
  const t = useTranslations();
  const details = useRef<HTMLDetailsElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const terms = search.split(/\s+/).map(normalized).filter(Boolean);
  const filtering = terms.length > 0;
  const review = items.find(item => item.id === 'reviews');
  const quick: Destination[] = review ? [
    { id: 'queue:company_equipment', queue: 'company_equipment', icon: PackageCheck, label: t('AdminWorkspace.equipment'),
      keywords: [t('AdminWorkspace.queueTitle'), t('CompanyCatalog.title'), t('AdminReview.types.company_equipment')],
      href: review.href ? '/admin?tab=reviews&queue=company_equipment' : undefined },
    { id: 'queue:listing', queue: 'listing', icon: ClipboardCheck, label: t('AdminWorkspace.listings'),
      keywords: [t('AdminWorkspace.queueTitle'), t('profile.tabListings')],
      href: review.href ? '/admin?tab=reviews&queue=listing' : undefined },
  ] : [];
  const activeQueue = quick.find(item => item.id === activeHref);
  const selectedId = activeQueue?.id ?? (activeTab || activeHref);
  const activeLabel = activeQueue?.label ?? items.find(item => item.id === selectedId)?.label ?? links.find(link => link.href === selectedId)?.label;
  const groups = ADMIN_NAV_GROUPS.map(group => {
    const label = group.id === 'people' ? t('AdminWorkspace.people') : t('AdminClarity.groups.' + group.id);
    const entries: Destination[] = [
      ...(group.id === 'review' ? quick : []),
      ...group.tabs.flatMap(id => items.filter(item => item.id === id)),
      ...links.filter(link => link.group === group.id).map(link => ({ ...link, id: link.href })),
    ];
    const matches = filtering ? entries.filter(entry => {
      const words = [label, entry.label, ...entry.keywords ?? []].map(normalized);
      return terms.every(term => words.some(word => word.includes(term)));
    }) : entries;
    return { id: group.id, label, entries: matches };
  }).filter(group => group.entries.length);

  function clear() {
    setSearch('');
    input.current?.focus();
  }
  function close() {
    setSearch('');
    if (details.current) {
      details.current.open = false;
      details.current.querySelector('summary')?.focus({ preventScroll: true });
    } else if (filtering) input.current?.focus({ preventScroll: true });
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.key === 'Escape' && (search || mobile)) {
      event.preventDefault();
      if (search) clear();
      else close();
      return;
    }
    if (!filtering || !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
    const targets = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-admin-nav-target]'));
    if (!targets.length) return;
    const index = targets.findIndex(target => target === event.target);
    if (event.target !== input.current && index < 0) return;
    if (event.key === 'Enter' && index >= 0) return;
    event.preventDefault();
    if (event.key === 'Enter' && targets.length === 1) targets[0].click();
    else if (event.key === 'ArrowUp') (index < 0 ? targets.at(-1) : targets[index - 1] ?? input.current)?.focus();
    else (targets[index + 1] ?? input.current)?.focus();
  }

  function entry(item: Destination) {
    const Icon = item.icon;
    const selected = item.id === selectedId;
    const attrs = {
      'data-admin-nav-target': item.id,
      'data-admin-nav-queue': item.queue,
      'aria-current': selected ? 'page' as const : undefined,
      className: `flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-3 py-2.5 text-start text-sm ${Icon ? 'font-medium' : ''} ${selected ? 'bg-gold/10 text-gold' : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary'}`,
    };
    const contents = <>
      {Icon && <Icon size={16} className="shrink-0" aria-hidden />}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.label}</span>
      {!!item.badge && <span aria-label={item.badgeLabel} className="min-w-5 shrink-0 rounded-full bg-gold px-1.5 py-0.5 text-center text-[10px] font-bold text-bg-primary">{item.badge}</span>}
      {item.errorLabel && <CircleAlert size={15} className="shrink-0" aria-label={item.errorLabel} />}
    </>;
    return item.href
      ? <Link key={item.id} {...attrs} href={item.href} prefetch={false} onClick={close}>{contents}</Link>
      : <button key={item.id} {...attrs} type="button" onClick={() => { onSelect(item.id); close(); }}>{contents}</button>;
  }

  const content = <nav aria-label={t('AdminClarity.navigation')} className="min-w-0 space-y-2 p-3" onKeyDown={onKeyDown}>
    <div className="relative flex min-w-0 items-center">
      <Search size={15} aria-hidden className="pointer-events-none absolute start-3 text-text-muted" />
      <input ref={input} data-admin-nav-search data-no-draft type="search" maxLength={100}
        aria-label={t('AdminWorkspace.search')} placeholder={t('AdminWorkspace.search')} value={search}
        autoComplete="off" spellCheck={false} onChange={event => setSearch(event.target.value)}
        className={`min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-primary ps-9 text-base focus:border-gold lg:text-sm [&::-webkit-search-cancel-button]:hidden ${search ? 'pe-11' : 'pe-2'}`} />
      {search && <button type="button" aria-label={t('search.clearSearch')} className="absolute end-0 flex min-h-11 min-w-11 items-center justify-center text-text-secondary hover:text-gold" onClick={clear}><X size={16} aria-hidden /></button>}
    </div>
    {!groups.length && <p role="status" className="px-2 py-3 text-sm text-text-secondary [overflow-wrap:anywhere]">{t('AdminWorkspace.noResults')}</p>}
    {groups.map(group => {
      const body = <div className="space-y-1">
        {group.entries.some(item => item.queue) && <p className="px-3 pt-1 text-xs font-medium text-gold [overflow-wrap:anywhere]">{t('AdminWorkspace.queueTitle')}</p>}
        {group.entries.map(entry)}
      </div>;
      if (filtering || group.id === 'start') return <section key={group.id} aria-label={group.label}>
        {filtering && group.id !== 'start' && <h2 className="px-3 pt-2 text-xs font-semibold text-text-muted [overflow-wrap:anywhere]">{group.label}</h2>}
        {body}
      </section>;
      const active = group.entries.some(item => item.id === selectedId);
      const initialOpen = active || group.id === 'review' && (!activeTab || activeTab === 'overview') && !activeHref;
      return <details key={`${group.id}:${activeTab}:${activeHref ?? ''}`} data-admin-nav-group={group.id} open={initialOpen} className="group/admin-section rounded-xl border border-border/60 bg-bg-primary/30">
        <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden ${active ? 'text-gold' : 'text-text-secondary'}`}>
          <span className="min-w-0 [overflow-wrap:anywhere]">{group.label}</span><ChevronDown size={16} aria-hidden="true" className="shrink-0 transition-transform group-open/admin-section:rotate-180"/>
        </summary>
        <div className="px-1 pb-2">{body}</div>
      </details>;
    })}
  </nav>;
  if (!mobile) return <div data-admin-nav-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">{content}</div>;
  return <details ref={details} onToggle={event => { if (!event.currentTarget.open) setSearch(''); }} className="min-w-0 border-b border-border bg-bg-primary lg:hidden">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm text-text-secondary [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 [overflow-wrap:anywhere]">{t('nav.adminArea')}{activeLabel && <> · {activeLabel}</>}</span>
      <ChevronDown size={16} aria-hidden="true" className="shrink-0" />
    </summary>
    {content}
  </details>;
}

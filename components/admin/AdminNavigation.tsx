"use client";

import { useRef, type ComponentType } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown, CircleAlert, type LucideProps } from 'lucide-react';

export const ADMIN_NAV_GROUPS = [
  { id: 'start', tabs: ['overview'] },
  { id: 'review', tabs: ['reviews', 'verifications', 'reports'] },
  { id: 'people', tabs: ['accounts', 'users', 'companies'] },
  { id: 'content', tabs: ['listings', 'projects', 'organizations', 'media', 'newsletter'] },
  { id: 'support', tabs: ['support', 'started-offers'] },
  { id: 'system', tabs: ['bookings', 'audit'] },
] as const;
export type AdminNavGroup = typeof ADMIN_NAV_GROUPS[number]['id'];

export type AdminNavItem = { id: string; label: string; icon: ComponentType<LucideProps>; href?: string; badge?: number; badgeLabel?: string; errorLabel?: string };
export type AdminNavLink = { href: string; label: string; group: AdminNavGroup };

/** Both layouts use the same destinations; mobile is grouped instead of an endless tab strip. */
export function AdminNavigation({ items, links, activeTab, onSelect, activeHref, mobile = false }: { items: AdminNavItem[]; links: AdminNavLink[]; activeTab: string; onSelect: (id: string) => void; mobile?: boolean; activeHref?: string }) {
  const t = useTranslations('AdminClarity');
  const navText = useTranslations('nav');
  const details = useRef<HTMLDetailsElement>(null);
  const activeLabel = items.find(item => item.id === activeTab)?.label ?? links.find(link => link.href === activeHref)?.label;
  const content = <nav aria-label={t('navigation')} className="space-y-2 p-3">
    {ADMIN_NAV_GROUPS.filter(group => group.tabs.some(id => items.some(item => item.id === id)) || links.some(link => link.group === group.id)).map(group => {
      const body = <div className="space-y-1">{group.tabs.map(id => {
        const item = items.find(candidate => candidate.id === id);
        if (!item) return null;
        const Icon = item.icon;
        const className = `flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activeTab === id ? 'bg-gold/10 text-gold' : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary'}`;
        const contents = <>
          <Icon size={16} className="shrink-0" /><span className="min-w-0 flex-1 break-words text-left">{item.label}</span>
          {!!item.badge && <span aria-label={item.badgeLabel} className="min-w-5 shrink-0 rounded-full bg-gold px-1.5 py-0.5 text-center text-[10px] font-bold text-bg-primary">{item.badge}</span>}
          {item.errorLabel && <CircleAlert size={15} className="shrink-0" aria-label={item.errorLabel} />}</>;
        return item.href ? <Link key={id} href={item.href} prefetch={false} aria-current={activeTab === id ? 'page' : undefined} onClick={() => { if (details.current) details.current.open = false; }} className={className}>{contents}</Link>
          : <button key={id} type="button" aria-current={activeTab === id ? 'page' : undefined} onClick={() => { onSelect(id); if (details.current) details.current.open = false; }} className={className}>{contents}</button>;
      })}{links.filter(link => link.group === group.id).map(link => <Link key={link.href} href={link.href} prefetch={false} aria-current={activeHref === link.href ? "page" : undefined} onClick={() => { if (details.current) details.current.open = false; }} className={`flex min-h-11 items-center rounded-lg px-3 py-2.5 text-sm ${activeHref === link.href ? "bg-gold/10 text-gold" : "text-text-secondary hover:bg-bg-elevated hover:text-text-primary"}`}>{link.label}</Link>)}</div>
      ;
      if (group.id === 'start') return <section key={group.id} aria-label={t('groups.' + group.id)}>{body}</section>;
      const active = (group.tabs as readonly string[]).includes(activeTab) || links.some(link => link.group === group.id && link.href === activeHref);
      const initialOpen = active || group.id === 'review' && (!activeTab || activeTab === 'overview') && !activeHref;
      return <details key={`${group.id}:${activeTab}:${activeHref ?? ''}`} data-admin-nav-group={group.id} open={initialOpen} className="group/admin-section rounded-xl border border-border/60 bg-bg-primary/30">
        <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden ${active ? 'text-gold' : 'text-text-secondary'}`}>
          <span>{t('groups.' + group.id)}</span><ChevronDown size={16} aria-hidden="true" className="shrink-0 transition-transform group-open/admin-section:rotate-180"/>
        </summary>
        <div className="px-1 pb-2">{body}</div>
      </details>;
    })}
  </nav>;
  if (!mobile) return <div data-admin-nav-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">{content}</div>;
  return <details ref={details} className="border-b border-border bg-bg-primary lg:hidden">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm text-text-secondary [&::-webkit-details-marker]:hidden"><span>{navText('adminArea')}{activeLabel && <> · {activeLabel}</>}</span><ChevronDown size={16} className="shrink-0" /></summary>
    {content}
  </details>;
}

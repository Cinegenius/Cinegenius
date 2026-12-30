'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Shield } from 'lucide-react';
import { AdminNavigation, type AdminNavItem, type AdminNavLink } from './AdminNavigation';

function focusOverviewSearch() {
  const menu = document.getElementById('admin-menu');
  menu?.querySelector<HTMLInputElement>('[data-admin-nav-search]')?.focus({ preventScroll: true });
  menu?.scrollIntoView({ block: 'start', behavior: 'instant' });
}

/** One frame for the overview, individual reviews and country/service workplaces. */
export default function AdminFrame({ children, items, links, activeTab = '', activeHref, onSelect = () => {}, title }: {
  children: ReactNode; items: AdminNavItem[]; links: AdminNavLink[]; activeTab?: string;
  activeHref?: string; onSelect?: (id: string) => void; title?: string;
}) {
  const t = useTranslations();
  return <div data-admin-frame data-ph-no-capture data-sentry-mask className="min-h-screen min-w-0 pt-16 lg:flex">
    <aside data-admin-sidebar className="fixed bottom-0 start-0 top-16 z-40 hidden w-56 flex-col border-e border-border bg-bg-secondary lg:flex">
      <div className="shrink-0 border-b border-border px-3 py-2"><div className="flex items-center gap-2"><Shield size={20} className="shrink-0 text-gold"/><div><p className="text-sm font-semibold text-text-primary">{t('nav.adminArea')}</p><p className="text-xs text-text-muted">{t('AdminNewsletter.brandName')}</p></div></div></div>
      <AdminNavigation items={items} links={links} activeTab={activeTab} activeHref={activeHref} onSelect={onSelect}/>
      <div className="shrink-0 border-t border-border p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]"><p className="px-3 text-xs text-text-muted">{t('Ui.text_ecbb4568b854da')}</p></div>
    </aside>
    <div data-admin-content className="min-w-0 flex-1 lg:ms-56">
      {title && <header className="flex min-h-11 items-center justify-between gap-2 border-b border-border bg-bg-primary px-4 sm:px-5">
        <h1 className="min-w-0 font-display text-lg font-bold text-text-primary [overflow-wrap:anywhere]">{title}</h1>
        {activeTab === 'overview' && <button type="button" data-admin-menu-focus aria-controls="admin-menu" onClick={focusOverviewSearch}
          className="flex min-h-11 min-w-0 items-center text-end text-sm font-medium text-gold [overflow-wrap:anywhere] lg:hidden">{t('AdminWorkspace.search')}</button>}
      </header>}
      {activeTab !== 'overview' && <AdminNavigation mobile items={items} links={links} activeTab={activeTab} activeHref={activeHref} onSelect={onSelect}/>}
      {children}
    </div>
  </div>;
}

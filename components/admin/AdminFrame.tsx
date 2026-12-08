'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Shield } from 'lucide-react';
import { AdminNavigation, type AdminNavItem, type AdminNavLink } from './AdminNavigation';

/** One frame for the overview, individual reviews and country/service workplaces. */
export default function AdminFrame({ children, items, links, activeTab = '', activeHref, onSelect = () => {}, title }: {
  children: ReactNode; items: AdminNavItem[]; links: AdminNavLink[]; activeTab?: string;
  activeHref?: string; onSelect?: (id: string) => void; title?: string;
}) {
  const t = useTranslations();
  return <div data-admin-frame data-ph-no-capture data-sentry-mask className="min-h-screen min-w-0 pt-16 lg:flex">
    <aside data-admin-sidebar className="fixed bottom-0 left-0 top-16 z-40 hidden w-56 flex-col border-r border-border bg-bg-secondary lg:flex">
      <div className="shrink-0 border-b border-border p-4"><div className="flex items-center gap-2"><Shield size={20} className="shrink-0 text-gold"/><div><p className="text-sm font-semibold text-text-primary">{t('nav.adminArea')}</p><p className="text-xs text-text-muted">{t('AdminNewsletter.brandName')}</p></div></div></div>
      <AdminNavigation items={items} links={links} activeTab={activeTab} activeHref={activeHref} onSelect={onSelect}/>
      <div className="shrink-0 border-t border-border p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]"><p className="px-3 text-xs text-text-muted">{t('Ui.text_ecbb4568b854da')}</p></div>
    </aside>
    <div data-admin-content className="min-w-0 flex-1 lg:ml-56">
      {title && <header className="sticky top-16 z-30 border-b border-border bg-bg-primary/90 px-4 py-3 backdrop-blur-nav sm:px-6"><h1 className="font-display text-lg font-bold text-text-primary">{title}</h1></header>}
      <AdminNavigation mobile items={items} links={links} activeTab={activeTab} activeHref={activeHref} onSelect={onSelect}/>
      {children}
    </div>
  </div>;
}

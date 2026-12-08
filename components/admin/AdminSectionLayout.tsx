'use client';

import { useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@clerk/nextjs';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ServerAdminContext } from '@/lib/server-admin-context';
import { serviceNavigationAccess, type AdminNavigationAccess } from '@/lib/admin-navigation';
import AdminFrame from './AdminFrame';
import { getAdminNavLinks, getLocalizedNavItems } from './admin-navigation-model';
import type { AdminNavLink } from './AdminNavigation';

/** Menus reflect existing permissions; every page/API keeps its own access checks. */
export default function AdminSectionLayout({ children, global = false }: { children: ReactNode; global?: boolean }) {
  const path = usePathname();
  const { userId, isLoaded } = useAuth();
  const serverAdmin = useContext(ServerAdminContext);
  const account = isLoaded ? userId : global ? serverAdmin : null;
  // The overview supplies its live counters and tab handlers to this same frame.
  if (global && path === '/admin') return children;
  return <SectionSession key={account ?? 'pending'} account={account} global={global} path={path}>{children}</SectionSession>;
}

function SectionSession({ children, account, global, path }: { children: ReactNode; account: string | null | undefined; global: boolean; path: string }) {
  const t = useTranslations();
  const [access, setAccess] = useState<AdminNavigationAccess | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (global || !account) return;
    let current = 0, live = true;
    let controller: AbortController | undefined;
    const refresh = async () => {
      const generation = ++current;
      controller?.abort(); controller = new AbortController();
      try {
        const response = await fetch('/api/managed-services', { method: 'POST', cache: 'no-store',
          headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
          body: JSON.stringify({ accountId: account, action: 'overview', scope: null, payload: {} }) });
        if (!response.ok) throw new Error('unavailable');
        const result = await response.json();
        if (live && generation === current) { setAccess(serviceNavigationAccess(result.data)); setError(false); }
      } catch { if (live && generation === current) { setAccess(null); setError(true); } }
    };
    const focus = () => { void refresh(); };
    void refresh(); window.addEventListener('focus', focus);
    return () => { live = false; controller?.abort(); window.removeEventListener('focus', focus); };
  }, [account, global, path, retry]);

  const admin = Boolean(account && (global || access?.admin));
  const items = admin ? getLocalizedNavItems(t).map(item => ({ ...item, href: `/admin?tab=${item.id}` })) : [];
  const links: AdminNavLink[] = admin ? getAdminNavLinks(t) : [
    { href: '/services/tasks', label: t('AdminWork.tasksTitle'), group: 'review' as const },
    { href: '/services/history', label: t('AdminWork.historyTitle'), group: 'system' as const },
    ...(access?.countries ? [{ href: '/services/admin', label: t('CountryAdmin.countryTitle'), group: 'review' as const }] : []),
    ...(access?.apps ? [{ href: '/services/apps', label: t('Apps.reviewTitle'), group: 'review' as const }] : []),
    ...(access?.offers ? [{ href: '/services/offers', label: t('ManagedServices.offersWorkspace'), group: 'content' as const }] : []),
    { href: '/services', label: t('ManagedServices.title'), group: 'system' as const },
  ];
  const activeHref = path.startsWith('/services/review/') ? '/services/admin' : path.startsWith('/services/tasks/') ? '/services/tasks' : path;
  return <AdminFrame items={items} links={links} activeHref={activeHref} activeTab={path.startsWith('/admin/review/') ? 'reviews' : ''}>
    {error && <div role="alert" className="mx-4 mt-4 rounded-xl border border-border p-3 text-sm"><p>{t('ManagedServices.unavailable')}</p><button type="button" className="min-h-11 px-3 text-gold" onClick={() => setRetry(n => n + 1)}>{t('ManagedServices.retry')}</button></div>}
    {children}
  </AdminFrame>;
}

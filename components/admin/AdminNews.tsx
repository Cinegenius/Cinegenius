"use client";

import {useEffect, useState} from 'react';
import {useUser} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import OrganizationDashboardClient, {type OrganizationDashboardWorkspace} from '@/components/organizations/OrganizationDashboardClient';
import {EMPTY_RESPONSIBLE_PERSON} from '@/lib/responsible-person';

export default function AdminNews() {
  const {user, isLoaded} = useUser();
  return isLoaded && user ? <AdminNewsSession key={user.id} accountId={user.id}/> : null;
}

function AdminNewsSession({accountId}: {accountId: string}) {
  const t = useTranslations('PublisherNews');
  const browser = useTranslations('OrganizationBrowser');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{attempt: number; workspace?: OrganizationDashboardWorkspace; error?: boolean}>({attempt: -1});
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/admin/news?summary=1', {cache: 'no-store', signal: controller.signal}).then(async response => {
      if (!response.ok) throw new Error('load');
      const result = await response.json();
      if (result.workspace?.organizations?.length !== 1) throw new Error('publisher');
      if (!controller.signal.aborted) setState({attempt, workspace: result.workspace});
    }).catch(() => {if (!controller.signal.aborted) setState({attempt, error: true});});
    return () => controller.abort();
  }, [attempt]);
  if (state.attempt !== attempt || !state.workspace) return <main className="site-container min-w-0 pb-28 pt-6">
    <h1 className="font-display text-3xl text-text-primary">{t('adminTitle')}</h1>
    <p role="status" className="mt-4 text-text-secondary">{state.error && state.attempt === attempt ? t('unavailable') : browser('loading')}</p>
    {state.error && state.attempt === attempt && <button type="button" onClick={() => setAttempt(value => value + 1)} className="mt-3 min-h-11 rounded-xl border border-border px-4 text-gold">{t('retry')}</button>}
  </main>;
  return <OrganizationDashboardClient accountId={accountId} initialWorkspace={state.workspace} responsiblePerson={EMPTY_RESPONSIBLE_PERSON}
    publishingContext={{kind: 'admin', organizationId: state.workspace.organizations[0].id, title: t('adminTitle'), description: t('adminDescription'), backHref: '/admin', backLabel: t('backAdmin')}}/>;
}

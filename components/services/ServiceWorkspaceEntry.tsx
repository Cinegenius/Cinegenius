'use client';

import { useEffect, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

/** The link is only a convenience. Every service operation checks current access again. */
export default function ServiceWorkspaceEntry() {
  const { user } = useUser();
  const t = useTranslations('ManagedServices');
  const [visibleFor, setVisibleFor] = useState<string | null>(null);
  const id = user?.id;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void fetch('/api/access/admin', {
      cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      if (!response.ok) return;
      if (!controller.signal.aborted) setVisibleFor(id);
    }).catch(() => {});
    return () => controller.abort();
  }, [id]);
  return id && visibleFor === id ? <Link href="/services" className="flex min-h-14 items-center rounded-xl border border-border bg-bg-secondary px-4 py-3 text-sm font-medium text-gold">{t('title')} →</Link> : null;
}

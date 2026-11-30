"use client";
import { useLocale, useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';
import { ADMIN_ATTENTION_SHORTCUTS, type AdminAttentionShortcut } from '@/lib/admin-attention';

export default function AdminAttention({ counts, loading, failed, onSelect }: { counts?: Record<string, number>; loading: boolean; failed: boolean; onSelect: (shortcut: AdminAttentionShortcut) => void }) {
  const t = useTranslations(), locale = useLocale();
  const sorted = [...ADMIN_ATTENTION_SHORTCUTS].sort((a, b) => Number((counts?.[b.id] ?? 0) > 0) - Number((counts?.[a.id] ?? 0) > 0));
  return <section aria-labelledby="admin-attention-heading" className="space-y-3">
    <h2 id="admin-attention-heading" className="font-semibold text-text-primary">{t('AdminAttention.heading')}</h2>
    <p className="text-sm text-text-muted">{t('AdminAttention.notice')}</p>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{sorted.map(shortcut => {
      const count = failed ? undefined : counts?.[shortcut.id];
      const className = `flex min-h-11 min-w-0 items-center gap-3 rounded-xl border p-4 text-left hover:border-gold ${count ? 'border-gold/30 bg-gold/5' : 'border-border bg-bg-secondary'}`;
      const content = <><span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]"><span className="block text-sm font-medium text-text-primary">{t(shortcut.label)}</span>{shortcut.detail && <span className="mt-1 block text-xs text-text-muted">{t(shortcut.detail)}</span>}</span><strong className="shrink-0 text-xl text-gold">{loading ? '…' : count == null ? '—' : count.toLocaleString(locale)}</strong><ChevronRight size={16} aria-hidden="true" className="shrink-0 text-text-muted" /></>;
      return shortcut.href ? <a key={shortcut.id} data-attention={shortcut.id} href={shortcut.href} className={className}>{content}</a> : <button type="button" key={shortcut.id} data-attention={shortcut.id} onClick={() => onSelect(shortcut)} className={className}>{content}</button>;
    })}</div>
  </section>;
}

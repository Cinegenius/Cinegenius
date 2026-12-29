"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, ClipboardCheck, PackageCheck } from "lucide-react";
import { ADMIN_ATTENTION_SHORTCUTS, isQuickReview, type AdminAttentionShortcut } from "@/lib/admin-attention";

export default function AdminAttention({ counts, loading, failed, onSelect }: {
  counts?: Record<string, number>;
  loading: boolean;
  failed: boolean;
  onSelect: (shortcut: AdminAttentionShortcut) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const countFor = (shortcut: AdminAttentionShortcut) => failed || loading ? undefined : counts?.[shortcut.id];
  const quick = ADMIN_ATTENTION_SHORTCUTS.filter(isQuickReview);
  const others = ADMIN_ATTENTION_SHORTCUTS.filter(item => !isQuickReview(item));
  const visible = others.filter(item => countFor(item) !== 0);
  const empty = others.filter(item => countFor(item) === 0);

  function entry(shortcut: AdminAttentionShortcut) {
    const count = countFor(shortcut);
    const fast = isQuickReview(shortcut);
    const equipment = shortcut.id === "pendingEquipment";
    const Icon = equipment ? PackageCheck : ClipboardCheck;
    const label = fast ? t(equipment ? "AdminWorkspace.equipment" : "AdminWorkspace.listings") : t(shortcut.label);
    const className = "flex min-h-12 min-w-0 items-center gap-3 rounded-xl border px-3 text-start hover:border-gold focus-visible:outline-gold " +
      (fast ? "bg-bg-secondary py-4 " : "bg-bg-secondary/70 py-2.5 ") + (count ? "border-gold/30" : "border-border");
    const content = <>
      {fast && <Icon className="shrink-0 text-gold" aria-hidden size={21} />}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className={fast ? "font-semibold text-text-primary" : "text-sm font-medium text-text-primary"}>{label}</span>
        {!fast && shortcut.detail && <span className="mt-0.5 block text-xs text-text-muted">{t(shortcut.detail)}</span>}
      </span>
      <strong aria-label={shortcut.id === "pendingSpotlight" && count != null ? t("FocusPdf.queueCount", {count}) : undefined}
        className={count ? "text-lg text-gold" : "text-sm text-text-muted"}>{loading ? "…" : count == null ? "—" : count.toLocaleString(locale)}</strong>
      <ChevronRight className="shrink-0 text-text-muted rtl:rotate-180" aria-hidden size={16} />
    </>;
    return shortcut.href
      ? <a key={shortcut.id} data-attention={shortcut.id} href={shortcut.href} className={className}>{content}</a>
      : <button key={shortcut.id} data-attention={shortcut.id} type="button" onClick={() => onSelect(shortcut)} className={className}>{content}</button>;
  }

  return <section aria-labelledby="admin-attention-heading" className="space-y-4">
    <div>
      <h2 id="admin-attention-heading" className="mb-2 font-semibold text-text-primary">{t("AdminWorkspace.queueTitle")}</h2>
      <div className="grid gap-2 sm:grid-cols-2">{quick.map(entry)}</div>
    </div>
    <div>
      <h2 className="mb-2 font-semibold text-text-primary">{t("AdminWorkspace.open")}</h2>
      {loading ? <p className="text-sm text-text-muted" role="status">{t("Ui.text_437466ccf276d8")}</p> : visible.length > 0
        ? <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{visible.map(entry)}</div>
        : <p className="text-sm text-text-muted">{t("AdminWorkspace.clear")}</p>}
    </div>
    {empty.length > 0 && <details className="group/other">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm text-text-secondary hover:text-gold [&::-webkit-details-marker]:hidden">
        <ChevronDown size={16} className="shrink-0 group-open/other:rotate-180" aria-hidden />
        {t("AdminWorkspace.more")} ({empty.length.toLocaleString(locale)})
      </summary>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{empty.map(entry)}</div>
    </details>}
  </section>;
}

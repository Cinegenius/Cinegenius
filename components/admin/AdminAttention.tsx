"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { ADMIN_ATTENTION_SHORTCUTS, isQuickReview, type AdminAttentionShortcut } from "@/lib/admin-attention";

const places = ADMIN_ATTENTION_SHORTCUTS.filter(item => item.id.startsWith("places_"));
const legacy = ADMIN_ATTENTION_SHORTCUTS.filter(item => item.id.startsWith("legacy"));
const reviews = ADMIN_ATTENTION_SHORTCUTS.filter(item => !places.includes(item) && !legacy.includes(item));

export default function AdminAttention({ counts, loading, failed, onSelect }: {
  counts?: Record<string, number>;
  loading: boolean;
  failed: boolean;
  onSelect: (shortcut: AdminAttentionShortcut) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();

  function entry(shortcut: AdminAttentionShortcut) {
    const count = failed || loading ? undefined : counts?.[shortcut.id];
    const label = isQuickReview(shortcut)
      ? t(shortcut.id === "pendingEquipment" ? "AdminWorkspace.equipment" : "AdminWorkspace.listings")
      : t(shortcut.label);
    const className = "flex min-h-11 w-full min-w-0 items-center gap-2 border-b border-border/60 px-1 py-1 text-start text-sm leading-snug hover:bg-bg-secondary hover:text-gold focus-visible:outline-gold";
    const content = <>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {label}
        {shortcut.detail && <span className="sr-only"> · {t(shortcut.detail)}</span>}
      </span>
      <strong aria-label={shortcut.id === "pendingSpotlight" && count != null ? t("FocusPdf.queueCount", { count }) : undefined}
        className={`tabular-nums ${count ? "text-base text-gold" : "font-medium text-text-muted"}`}>{loading ? "…" : count == null ? "—" : count.toLocaleString(locale)}</strong>
      <ChevronRight className="shrink-0 text-text-muted rtl:rotate-180" aria-hidden size={15} />
    </>;
    return shortcut.href
      ? <a key={shortcut.id} data-attention={shortcut.id} href={shortcut.href} className={className}>{content}</a>
      : <button key={shortcut.id} data-attention={shortcut.id} type="button" onClick={() => onSelect(shortcut)} className={className}>{content}</button>;
  }

  function list(heading: string, shortcuts: AdminAttentionShortcut[]) {
    return <section className="min-w-0" aria-label={heading}>
      <h2 className="border-b border-border px-1 py-2 text-sm font-semibold text-text-primary [overflow-wrap:anywhere]">{heading}</h2>
      {shortcuts.map(entry)}
    </section>;
  }

  return <div className="grid min-w-0 gap-x-6 gap-y-3 text-text-secondary md:grid-cols-2 lg:gap-x-8">
    {loading && <p role="status" className="sr-only">{t("Ui.text_437466ccf276d8")}</p>}
    {list(t("AdminClarity.groups.review"), reviews)}
    <div className="min-w-0 space-y-2">
      {list(t("Places.reviewTitle"), places)}
      {list(t("OfferModeration.statuses.legacy_review_required"), legacy)}
    </div>
  </div>;
}

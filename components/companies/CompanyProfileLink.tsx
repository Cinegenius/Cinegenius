"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export default function CompanyProfileLink({ slug, name, menu = false }: { slug: string; name: string; menu?: boolean }) {
  const t = useTranslations();
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const url = `https://www.cinegenius.co/companies/${encodeURIComponent(slug)}`;
  const style = "inline-flex min-h-11 min-w-11 max-w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm text-gold hover:bg-bg-elevated";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: name, url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setStatus("manual");
    }
  }

  return <div className="flex min-w-0 max-w-full flex-wrap gap-2" data-company-profile-link>
    <button type="button" className={style} onClick={copy}>
      {status === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      <span aria-live="polite">{t(status === "copied" ? "Feedback.copied" : "Feedback.copy")}</span>
    </button>
    <button type="button" className={style} onClick={share} aria-label={t("Schools.share")} title={t("Schools.share")}>
      <Share2 size={16} aria-hidden />
      {menu && t("Schools.share")}
    </button>
    {status === "manual" && <input readOnly aria-label={t("Feedback.copy")} value={url}
      onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()}
      className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary" />}
  </div>;
}

"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clapperboard, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

export default function FocusInvitation({ collapsed = false }: { collapsed?: boolean }) {
  const t = useTranslations("FocusInvitation");
  const heading = useId();
  const [open, setOpen] = useState(!collapsed);
  const trigger = useRef<HTMLButtonElement>(null);
  const overview = useRef<HTMLAnchorElement>(null);

  function toggle() {
    setOpen(!open);
    requestAnimationFrame(() => (open ? trigger : overview).current?.focus());
  }

  if (!open) return (
    <button ref={trigger} type="button" onClick={toggle} aria-expanded={false}
      className="flex min-h-11 w-full items-center gap-2 text-start text-sm font-semibold hover:text-gold">
      <Clapperboard size={18} className="shrink-0 text-gold" aria-hidden />
      <span className="min-w-0 [overflow-wrap:anywhere]">{t("name")} · {t("title")}</span>
      <Plus size={16} className="ms-auto shrink-0 text-gold" aria-hidden />
    </button>
  );

  return (
    <section aria-labelledby={heading} className="text-sm [overflow-wrap:anywhere]">
      <h2 id={heading} className="font-bold">
        <Link ref={overview} href="/spotlight" prefetch={false}
          className="inline-flex min-h-11 max-w-full items-center gap-2 text-start hover:underline">
          <Clapperboard size={18} className="shrink-0 text-gold" aria-hidden />
          <span className="flex min-w-0 flex-wrap gap-x-2">
            <span className="text-gold">{t("name")}</span>
            <span className="text-balance">{t("title")}</span>
          </span>
          <ArrowUpRight size={16} className="shrink-0 text-gold rtl:-scale-x-100" aria-hidden />
        </Link>
      </h2>
      <p className="mt-1 text-pretty text-text-secondary">{t("intro")}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] sm:text-sm">
        <Link href="/spotlight/einreichen" prefetch={false}
          className="inline-flex min-h-11 min-w-0 items-center gap-1 font-bold text-gold hover:underline">
          <span>{t("submit")}</span><ArrowRight size={16} className="shrink-0 rtl:rotate-180" aria-hidden />
        </Link>
        <button type="button" onClick={toggle} className="min-h-11 text-text-secondary hover:underline">
          {t("later")}
        </button>
      </div>
    </section>
  );
}

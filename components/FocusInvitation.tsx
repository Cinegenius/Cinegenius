"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clapperboard, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

export default function FocusInvitation({ collapsed = false, setup = false }: { collapsed?: boolean; setup?: boolean }) {
  const t = useTranslations("FocusInvitation");
  const focus = useTranslations("Focus");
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
    <section aria-labelledby={heading} className={setup ? "flex h-full min-w-0 flex-col gap-3 text-sm [overflow-wrap:anywhere]" : "text-sm [overflow-wrap:anywhere]"}>
      <h2 id={heading} className={setup ? "text-xl font-bold leading-tight sm:text-2xl" : "font-bold"}>
        <Link ref={overview} href="/spotlight" prefetch={false}
          className={setup ? "flex items-start gap-3 text-start hover:underline" : "inline-flex min-h-11 max-w-full items-center gap-2 text-start hover:underline"}>
          <Clapperboard size={setup ? 25 : 18} className="mt-0.5 shrink-0 text-gold" aria-hidden />
          <span className="flex min-w-0 flex-wrap gap-x-2">
            <span className={setup ? undefined : "text-gold"}>{t("name")}</span>
            {!setup && <span className="text-balance">{t("title")}</span>}
          </span>
          <ArrowUpRight size={16} className="shrink-0 self-center text-gold rtl:-scale-x-100" aria-hidden />
        </Link>
      </h2>
      <p className={setup ? "text-sm leading-5 text-text-secondary" : "mt-1 text-pretty text-text-secondary"}>{focus("tagline")}</p>
      <div className={setup ? "mt-auto grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-stretch gap-2" : "mt-1 flex flex-wrap items-center gap-x-3 text-[13px] sm:text-sm"}>
        <Link href="/spotlight/einreichen" prefetch={false}
          className={setup ? "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded bg-gold px-2 py-2 text-center text-sm font-bold text-bg-primary" : "inline-flex min-h-11 min-w-0 items-center gap-1 font-bold text-gold hover:underline"}>
          <span>{t("submit")}</span><ArrowRight size={16} className={setup ? "hidden shrink-0 rtl:rotate-180 sm:inline" : "shrink-0 rtl:rotate-180"} aria-hidden />
        </Link>
        <button type="button" onClick={toggle} className="min-h-11 text-text-secondary hover:underline">
          {t("later")}
        </button>
      </div>
    </section>
  );
}

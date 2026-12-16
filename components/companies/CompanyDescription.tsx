"use client";

import {useEffect, useId, useRef, useState, type ReactNode} from "react";
import {useTranslations} from "next-intl";

/** Keep the original/translated text intact while leaving room for the catalogue. */
export default function CompanyDescription({children}: {children: ReactNode}) {
  const t = useTranslations();
  const id = useId();
  const text = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = text.current;
    if (!element || expanded) return;
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    // Translations can arrive later without changing the clamped element's size.
    const content = new MutationObserver(measure);
    content.observe(element, {subtree: true, childList: true, characterData: true});
    return () => { resize.disconnect(); content.disconnect(); };
  }, [expanded]);

  return <div className="min-w-0">
    <p ref={text} id={id} className={`text-sm text-text-secondary leading-relaxed whitespace-pre-wrap break-words ${expanded ? "" : "line-clamp-4"}`}>
      {children}
    </p>
    {(overflows || expanded) && <button type="button" aria-expanded={expanded} aria-controls={id}
      className="mt-2 min-h-11 min-w-11 max-w-full rounded-lg py-2 text-left text-sm font-semibold text-gold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      onClick={() => setExpanded(value => !value)}>
      {expanded ? t("Ui.text_2f11e0e6d3c3c5") : t("Ui.text_2971cf6bdd5f19")}
    </button>}
  </div>;
}

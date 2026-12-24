"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import type { DirectorySection } from "@/lib/directory-sections";
import { useViewState } from "@/lib/use-view-state";

/** Store coordinates on the existing account-bound history entry, never new entries. */
function CompanyCategoryRow({ id, label, stateKey, children }: { id: string; label: string; stateKey: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = useViewState(`companies.categoryScroll.${id}`, { filter: "", x: 0 });
  const save = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (track.current) setPosition({ filter: stateKey, x: track.current.scrollLeft });
  }, [setPosition, stateKey]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, [save]);
  useLayoutEffect(() => {
    if (track.current) track.current.scrollLeft = position.filter === stateKey && Number.isFinite(position.x) ? Math.max(0, position.x) : 0;
  }, [position.filter, position.x, stateKey]);
  return <div ref={track} className="directory-cards company-directory-grid" tabIndex={0} role="group" aria-label={label}
    onScroll={() => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(save, 150); }}
    onClickCapture={save}>{children}</div>;
}

export default function DirectoryCategorySections<T>({ sections, label, onSelect, renderCard, renderIcon, compactOffers = false, compactCompanies = false, companyStateKey = "" }: {
  sections: DirectorySection<T>[]; label: (id: string) => string;
  onSelect: (id: string) => void; renderCard: (row: T) => ReactNode;
  renderIcon?: (id: string) => ReactNode;
  compactOffers?: boolean;
  compactCompanies?: boolean;
  companyStateKey?: string;
}) {
  const t = useTranslations("DirectorySections");
  return <div className={`directory-category-sections${compactOffers ? " directory-offer-sections" : ""}${compactCompanies ? " directory-company-sections" : ""}`}>
    {sections.map(section => <section key={section.id} className="directory-category-section" aria-label={label(section.id)}>
      <div className="directory-category-heading">
        <h2>{renderIcon ? <>{renderIcon(section.id)}<span>{label(section.id)}</span></> : label(section.id)}</h2>
        <button type="button" onClick={() => onSelect(section.id)} aria-label={t("showCategory", { category: label(section.id) })}>
          {t("showAll")}<ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      {compactCompanies ? <CompanyCategoryRow id={section.id} label={label(section.id)} stateKey={companyStateKey}>
        {section.rows.map(renderCard)}
      </CompanyCategoryRow> : <div className={`directory-cards${compactOffers ? " directory-offer-cards" : ""}`}>{section.rows.map(renderCard)}</div>}
    </section>)}
  </div>;
}

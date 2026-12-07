"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { DirectorySection } from "@/lib/directory-sections";

export default function DirectoryCategorySections<T>({ sections, label, onSelect, renderCard, compactOffers = false, compactCompanies = false }: {
  sections: DirectorySection<T>[]; label: (id: string) => string;
  onSelect: (id: string) => void; renderCard: (row: T) => ReactNode;
  compactOffers?: boolean;
  compactCompanies?: boolean;
}) {
  const t = useTranslations("DirectorySections");
  return <div className={`directory-category-sections${compactOffers ? " directory-offer-sections" : ""}${compactCompanies ? " directory-company-sections" : ""}`}>
    {sections.map(section => <section key={section.id} className="directory-category-section" aria-label={label(section.id)}>
      <div className="directory-category-heading">
        <h2>{label(section.id)}</h2>
        <button type="button" onClick={() => onSelect(section.id)} aria-label={t("showCategory", { category: label(section.id) })}>
          {t("showAll")}<ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className={`directory-cards${compactOffers ? " directory-offer-cards" : ""}${compactCompanies ? " company-directory-grid" : ""}`}
        tabIndex={compactCompanies ? 0 : undefined} role={compactCompanies ? "group" : undefined}
        aria-label={compactCompanies ? label(section.id) : undefined}>{section.rows.map(renderCard)}</div>
    </section>)}
  </div>;
}

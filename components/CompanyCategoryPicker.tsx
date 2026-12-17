"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, Search } from "lucide-react";
import { COMPANY_CATEGORY_BY_ID, companyCategoryMatchesQuery } from "@/lib/companyCategories";
import { COMPANY_DIRECTION_GROUPS } from "@/lib/company-directions";

export default function CompanyCategoryPicker({ value, onToggle, label }: {
  value: readonly string[];
  onToggle: (id: string) => void;
  label: (id: string, fallback: string) => string;
}) {
  const t = useTranslations("CompanyDirections");
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<readonly string[]>([]);
  const groups = COMPANY_DIRECTION_GROUPS.map(group => ({
    ...group,
    matches: group.categories.filter(categoryId => {
      const category = COMPANY_CATEGORY_BY_ID[categoryId];
      return category && companyCategoryMatchesQuery(categoryId, query, `${label(categoryId, category.label)} ${t(`groups.${group.id}`)}`);
    }),
  })).filter(group => group.matches.length);
  return <div className="space-y-3 min-w-0">
    <label htmlFor={`${id}-search`} className="block text-sm font-medium">{t("search")}</label>
    <div className="flex items-center gap-2 rounded-xl border border-border bg-bg-secondary px-3 focus-within:border-gold">
      <Search size={18} className="shrink-0 text-text-muted" aria-hidden="true" />
      <input id={`${id}-search`} type="search" placeholder={t("searchPlaceholder")} value={query} onChange={event => setQuery(event.target.value)} className="min-h-11 min-w-0 w-full bg-transparent py-2 text-base outline-none" />
    </div>
    <p className="text-xs text-text-muted" aria-live="polite">{query.trim() ? `${t("results", { count: groups.reduce((count, group) => count + group.matches.length, 0) })} · ` : ""}{t("selected", { count: value.length })}</p>
    {value.length > 0 && <div className="flex flex-wrap gap-2">
      {value.map(categoryId => <button key={categoryId} type="button" aria-pressed="true" onClick={() => onToggle(categoryId)} className="flex min-h-11 max-w-full items-center gap-2 rounded-full border border-gold/50 bg-gold/10 px-3 py-2 text-start text-sm text-gold focus-visible:outline-2 focus-visible:outline-gold">
        <Check size={16} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 break-words">{label(categoryId, COMPANY_CATEGORY_BY_ID[categoryId]?.label ?? categoryId)}</span>
      </button>)}
    </div>}
    {groups.map(group => {
      const expanded = !!query.trim() || open.includes(group.id);
      const count = group.categories.filter(categoryId => value.includes(categoryId)).length;
      return <section key={group.id} className="overflow-hidden rounded-xl border border-border bg-bg-secondary">
        <button type="button" aria-expanded={expanded} aria-controls={`${id}-${group.id}`} onClick={() => setOpen(current => current.includes(group.id) ? current.filter(item => item !== group.id) : [...current, group.id])} className="flex min-h-11 w-full items-center gap-2 px-3 py-3 text-start text-sm font-semibold focus-visible:outline-2 focus-visible:outline-gold">
          <span className="min-w-0 flex-1 break-words"><span className="block">{t(`groups.${group.id}`)}</span>
            <span className="mt-1 block text-xs font-normal leading-5 text-text-muted">{group.categories.slice(0, 3).map(categoryId => label(categoryId, COMPANY_CATEGORY_BY_ID[categoryId].label)).join(" · ")}</span>
          </span>
          <span className="shrink-0 text-xs font-normal text-text-muted" aria-label={t("available", { count: group.categories.length })}>{group.categories.length}</span>
          {count > 0 && <span className="text-gold" aria-label={t("selected", { count })}>{count}</span>}
          <ChevronDown size={16} aria-hidden="true" className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
        <div id={`${id}-${group.id}`} hidden={!expanded}>
          <div className="grid grid-cols-1 gap-2 border-t border-border p-2 sm:grid-cols-2">
            {group.matches.map(categoryId => {
              const category = COMPANY_CATEGORY_BY_ID[categoryId], selected = value.includes(categoryId);
              return <button key={categoryId} type="button" aria-pressed={selected} onClick={() => onToggle(categoryId)} className={`flex min-h-11 min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-start text-sm focus-visible:outline-2 focus-visible:outline-gold ${selected ? "border-gold/50 bg-gold/10 text-gold" : "border-border text-text-secondary hover:border-gold/40"}`}>
                <span className="min-w-0 flex-1 break-words">{label(categoryId, category.label)}</span>
                {selected && <Check size={16} aria-hidden="true" className="shrink-0" />}
              </button>;
            })}
          </div>
        </div>
      </section>;
    })}
    {!groups.length && <p role="status" className="py-2 text-sm text-text-muted">{t("empty")}</p>}
  </div>;
}

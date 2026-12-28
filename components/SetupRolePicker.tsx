"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Search, X } from "lucide-react";
import { departments } from "@/lib/departments";
import { findQuickStartRoles, getQuickStartDepartments, type QuickStartRoleSelection } from "@/lib/quick-start-flow";

const crewDepartments = getQuickStartDepartments();
const allDepartments = departments.filter(item => item.roles.length > 0);
const pageSize = 12;

export default function SetupRolePicker({ includeCast = false, invalidDescription, intent, value, onToggle, roleLabel, departmentLabel, searchLabels, learningDepartmentIds, onLearningDepartmentToggle }: {
  includeCast?: boolean;
  invalidDescription?: string;
  intent: "crew" | "talent";
  value: readonly QuickStartRoleSelection[];
  onToggle: (role: QuickStartRoleSelection) => void;
  roleLabel: (departmentId: string, role: string) => string;
  departmentLabel: (departmentId: string) => string;
  searchLabels: (departmentId: string, role: string) => readonly string[];
  learningDepartmentIds?: readonly string[];
  onLearningDepartmentToggle?: (id: string) => void;
}) {
  const t = useTranslations("CrewRolePicker"), ui = useTranslations();
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const options = includeCast ? allDepartments : crewDepartments;
  const allowed = intent === "talent" ? ["cast"] : departmentId ? [departmentId] : options.map(item => item.id);
  const browsing = intent === "talent" || !!departmentId;
  const matches = query.trim()
    ? findQuickStartRoles(query, Number.MAX_SAFE_INTEGER, allowed, searchLabels, departmentLabel)
    : browsing ? departments.filter(item => allowed.includes(item.id)).flatMap(item => [...new Set(item.roles)].map(role => ({ departmentId: item.id, role }))) : [];
  const searching = !!query.trim() || browsing;
  return <div className="min-w-0 space-y-4" data-setup-role-picker={intent}>
    {value.length > 0 && <section className="rounded-xl border border-gold/30 bg-gold/5 p-3" aria-label={t("selected", { count: value.length })}>
      <p className="mb-2 text-sm font-semibold text-text-primary">{t("selected", { count: value.length })}</p>
      <div className="flex flex-wrap gap-2">{value.map(item => <button key={`${item.departmentId}:${item.role}`} type="button" onClick={() => onToggle(item)} aria-label={ui("Ui.text_f10fe7a27ce274", { value1: roleLabel(item.departmentId, item.role) })} className="flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-gold/35 px-3 py-2 text-start text-sm text-gold focus-visible:outline-2 focus-visible:outline-gold">
        <span className="min-w-0 break-words">{roleLabel(item.departmentId, item.role)}</span><X size={16} aria-hidden="true" className="shrink-0" />
      </button>)}</div>
    </section>}
    <div>
      <label htmlFor={`quick-start-${intent}-role-search`} className="mb-2 block text-sm font-semibold">{t("search")}</label>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-bg-primary px-3 focus-within:border-gold">
        <Search size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
        <input type="search" aria-invalid={invalidDescription ? true : undefined} aria-describedby={invalidDescription} id={`quick-start-${intent}-role-search`} autoComplete="off" value={query} onChange={event => { setQuery(event.target.value); setVisibleCount(pageSize); }} placeholder={intent === "talent" ? ui("Ui.text_9d08ff6f542a8c") : t("placeholder")} className="min-h-11 w-full min-w-0 bg-transparent py-2 text-base outline-none" />
      </div>
    </div>
    {intent === "crew" && <div>
      <label htmlFor="quick-start-crew-departments" className="mb-2 block text-xs text-text-muted">{learningDepartmentIds ? ui("Ui.text_00ecd863c9281f") : t("department")}</label>
      <select id="quick-start-crew-departments" value={departmentId} onChange={event => { const id = event.target.value; setDepartmentId(id); setVisibleCount(pageSize); if (id && learningDepartmentIds && !learningDepartmentIds.includes(id)) onLearningDepartmentToggle?.(id); }} className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-primary px-3 py-2 text-base text-text-primary focus-visible:outline-2 focus-visible:outline-gold">
        <option value="">{t("all")}</option>{options.map(item => <option key={item.id} value={item.id}>{departmentLabel(item.id)}</option>)}
      </select>
      {learningDepartmentIds && <div className="mt-2 flex flex-wrap gap-2">{learningDepartmentIds.map(id => {
        const hasRole = value.some(role => role.departmentId === id);
        return <button key={id} type="button" disabled={hasRole} aria-pressed="true" onClick={() => onLearningDepartmentToggle?.(id)} className="flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-gold/35 px-3 py-2 text-start text-sm text-gold focus-visible:outline-2 focus-visible:outline-gold"><span className="min-w-0 break-words">{departmentLabel(id)}</span>{!hasRole && <X size={16} className="shrink-0" aria-hidden="true" />}</button>;
      })}</div>}
    </div>}
    <p role="status" className="text-xs leading-5 text-text-muted">{searching ? matches.length ? t("results", { count: matches.length }) : t("empty") : t("hint")}</p>
    {matches.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{matches.slice(0, visibleCount).map(item => {
      const selected = value.some(role => role.departmentId === item.departmentId && role.role === item.role);
      return <button key={`${item.departmentId}:${item.role}`} type="button" aria-pressed={selected} onClick={() => onToggle(item)} className={`flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-gold ${selected ? "border-gold/50 bg-gold/10 text-gold" : "border-border text-text-primary hover:border-gold/40"}`}>
        <span className="min-w-0 flex-1"><span className="block break-words text-sm">{roleLabel(item.departmentId, item.role)}</span><span className="block break-words text-xs text-text-muted">{departmentLabel(item.departmentId)}</span></span>
        {selected ? <Check size={16} className="shrink-0" aria-hidden="true" /> : <span className="shrink-0" aria-hidden="true">+</span>}
      </button>;
    })}</div>}
    {matches.length > visibleCount && <button type="button" onClick={() => setVisibleCount(count => count + pageSize)} className="min-h-11 rounded-lg border border-border px-4 py-2 text-sm text-gold focus-visible:outline-2 focus-visible:outline-gold">{t("more")}</button>}
  </div>;
}

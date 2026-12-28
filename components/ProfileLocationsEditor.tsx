"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import PlaceField from "./PlaceField";
import { MAX_EXTRA_LOCATIONS, swapPrimaryLocation, type LocationSettings } from "@/lib/profile-locations";

/** Part of the parent's protected draft; never saves or publishes independently. */
export default function ProfileLocationsEditor({ id, issue, primaryMapId, compactPrimaryLabel = false, value, onChange, primary, onPrimaryChange, company = false, mapManagedBySetup = false }: {
  value: LocationSettings; onChange: (value: LocationSettings) => void;
  primary: { location: string; selectedCityId: string };
  onPrimaryChange: (value: { location: string; selectedCityId: string }) => void;
  company?: boolean; id?: string; primaryMapId?: string; compactPrimaryLabel?: boolean;
  mapManagedBySetup?: boolean;
  issue?: { index: number; country: boolean; message: string };
}) {
  const t = useTranslations("ProfileLocations"), base = useId(), addButton = useRef<HTMLButtonElement>(null);
  const update = (index: number, patch: Partial<LocationSettings["additional"][number]>) => onChange({ ...value, additional: value.additional.map((item, i) => i === index ? { ...item, ...patch } : item) });
  const [showPrimaryLabel, setShowPrimaryLabel] = useState(() => !!value.primary.label);
  const primaryLabel = <label className="block text-sm text-text-secondary"><span className={compactPrimaryLabel ? "sr-only" : undefined}>{t("primaryLabel")}</span>
      <input value={value.primary.label} maxLength={100} onChange={event => onChange({ ...value, primary: { ...value.primary, label: event.target.value } })} className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-secondary px-3 text-text-primary" />
    </label>;
  return <section className="min-w-0 space-y-4" aria-label={t("title")}>
    {!mapManagedBySetup && <p className="text-sm text-text-muted">{t(company ? "companyHint" : "personHint")}</p>}
    {company && (compactPrimaryLabel ? <details open={showPrimaryLabel} onToggle={event => setShowPrimaryLabel(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm text-text-secondary">{t("primaryLabel")}</summary>
      {primaryLabel}
    </details> : primaryLabel)}
    {!mapManagedBySetup && <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-text-primary">
      <input id={primaryMapId} type="checkbox" checked={value.primary.mapVisible} onChange={event => onChange({ ...value, primary: { ...value.primary, mapVisible: event.target.checked } })} className="size-5 shrink-0 accent-gold focus:outline-2 focus:outline-offset-4 focus:outline-gold" />{t("primaryMap")}
    </label>}
    {value.additional.map((item, index) => <fieldset key={item.id} className="min-w-0 space-y-3 rounded-xl border border-border bg-bg-secondary p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold text-text-primary">{t("number", { number: index + 1 })}</legend>
      <label className="block text-sm text-text-secondary" htmlFor={`${base}-${item.id}-kind`}>{t("kind")}</label>
      <select id={`${base}-${item.id}-kind`} value={item.kind} onChange={event => update(index, { kind: event.target.value as typeof item.kind, mapVisible: false })} className="min-h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary">
        <option value={company ? "branch" : "base"}>{t(company ? "branch" : "base")}</option>
        <option value="work_area">{t("work_area")}</option>
      </select>
      {company && <label className="block text-sm text-text-secondary">{t("label")}
        <input value={item.label} maxLength={100} onChange={event => update(index, { label: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-text-primary" />
      </label>}
      <PlaceField issue={issue?.index === index ? issue : undefined} id={id ? `${id}-${index}` : `${base}-${item.id}-place`} personal value={item.location} selectedCityId={item.selectedCityId} onChange={(location, selectedCityId) => update(index, { location, selectedCityId: selectedCityId ?? "" })} required />
      {item.kind === "work_area" ? !mapManagedBySetup && <p className="text-sm text-text-muted">{t("areaHint")}</p> : company && <>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-text-primary"><input type="checkbox" checked={item.mapVisible} onChange={event => update(index, { mapVisible: event.target.checked })} className="size-5 shrink-0 accent-gold" />{t("showMap")}</label>
        {item.mapVisible && !item.selectedCityId && <p role="status" className="text-sm text-text-muted">{t("confirmPlace")}</p>}
      </>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {item.kind !== "work_area" && <button type="button" disabled={!item.location.trim() || !primary.location.trim()} onClick={() => {
          const swapped = swapPrimaryLocation(value, index, primary, company);
          if (swapped) { onPrimaryChange(swapped.primary); onChange(swapped.settings); }
        }} className="min-h-11 rounded-lg border border-border px-3 text-sm text-gold disabled:opacity-50">{t("makePrimary")}</button>}
        <button type="button" aria-label={t("remove", { number: index + 1 })} onClick={() => { onChange({ ...value, additional: value.additional.filter((_, i) => i !== index) }); addButton.current?.focus(); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-text-muted hover:text-crimson-light"><Trash2 size={16} aria-hidden="true" />{t("removeShort")}</button>
      </div>
    </fieldset>)}
    <button type="button" ref={addButton} disabled={value.additional.length >= MAX_EXTRA_LOCATIONS} onClick={() => {
      const id = crypto.randomUUID();
      onChange({ ...value, additional: [...value.additional, { id, label: "", kind: company ? "branch" : "base", location: "", selectedCityId: "", mapVisible: false }] });
      requestAnimationFrame(() => document.getElementById(`${base}-${id}-kind`)?.focus());
    }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm text-gold disabled:opacity-50"><Plus size={16} aria-hidden="true" />{t("add")}</button>
    {!mapManagedBySetup && <p className="text-xs text-text-muted">{t("mapHint")}</p>}
  </section>;
}

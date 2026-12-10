"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { isSeriesProject, projectYears, type SeriesEntry } from "@/lib/project-series";

export type SeriesForm = { series_parent_id?: unknown; season_number?: unknown; episode_number?: unknown; episode_title?: unknown };
const input = "mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-elevated p-3 text-sm text-text-primary";
export default function ProjectSeriesFields({ type, value, onChange, excludeId, disabled = false }: {
  type: string; value: SeriesForm; onChange: (patch: Record<string, string>) => void; excludeId?: string; disabled?: boolean;
}) {
  const t = useTranslations("ProjectSeries"), ui = useTranslations();
  const [entries, setEntries] = useState<SeriesEntry[] | null>(null);
  const [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0);
  const enabled = isSeriesProject(type);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch("/api/project-series", { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw Error(); const json = await response.json();
      if (!controller.signal.aborted) { setEntries(json.entries); setFailed(false); }
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [enabled, attempt]);
  if (!enabled) return null;
  const parent = typeof value.series_parent_id === "string" ? value.series_parent_id : "";
  const roots = entries?.filter(entry => !entry.series_parent_id && entry.id !== excludeId) ?? [];
  const current = entries?.find(entry => entry.id === parent);
  const hasChildren = entries?.some(entry => entry.series_parent_id === excludeId) ?? false;
  return <fieldset disabled={disabled} className="space-y-3 rounded-xl border border-border p-3">
    <legend className="px-1 text-sm font-semibold">{t("heading")}</legend>
    <p className="text-sm text-text-muted">{t("explanation")}</p>
    <label className="block text-sm">{t("parent")}<span className="relative block"><select className={`${input} appearance-none pr-10`} value={parent} disabled={!entries || hasChildren} onChange={event => onChange({ series_parent_id: event.target.value, series_parent_revision: roots.find(entry => entry.id === event.target.value)?.updated_at ?? "" })}>
      <option value="">{t("standalone")}</option>
      {parent && !roots.some(entry => entry.id === parent) && <option value={parent}>{current?.title ?? t("unavailable")}</option>}
      {roots.map(entry => <option key={entry.id} value={entry.id}>{entry.title} · {projectYears((entries ?? []).filter(item => item.id === entry.id || item.series_parent_id === entry.id).map(item => item.year)) || "—"}</option>)}
    </select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" /></span></label>
    {hasChildren && <p className="text-sm text-text-muted">{t("hasChildren")}</p>}
    {current && <Link className="inline-flex min-h-11 items-center text-sm text-gold" target="_blank" href={`/projects/${current.id}`}>{t("viewSeries", { title: current.title })}</Link>}
    {failed && <p role="alert" className="text-sm">{ui("System.requestFailed")} <button type="button" className="min-h-11 text-gold" onClick={() => setAttempt(value => value + 1)}>{ui("setup.copy49")}</button></p>}
    {!entries && !failed && <p role="status" className="text-sm">{ui("common.loading")}</p>}
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="block min-w-0 text-sm">{t("seasonOptional")}<input type="number" min={1} max={9999} step={1} inputMode="numeric" className={input} value={String(value.season_number ?? "")} onChange={event => onChange({ season_number: event.target.value })} /></label>
      <label className="block min-w-0 text-sm">{t("episodeNumberOptional")}<input type="number" min={1} max={9999} step={1} inputMode="numeric" className={input} value={String(value.episode_number ?? "")} onChange={event => onChange({ episode_number: event.target.value })} /></label>
    </div>
    <label className="block text-sm">{t("episodeTitle")}<input maxLength={300} className={input} value={String(value.episode_title ?? "")} onChange={event => onChange({ episode_title: event.target.value })} /></label>
  </fieldset>;
}

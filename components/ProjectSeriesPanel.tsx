"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import ProjectSeriesFields from "@/components/ProjectSeriesFields";
import { projectYears, seriesEntryName, type ProjectSeries, type SeriesEntry } from "@/lib/project-series";
import { uiErrorMessage } from "@/lib/ui-error-message";

export default function ProjectSeriesPanel({ series, projectId, admin }: { series: ProjectSeries; projectId: string; admin: boolean }) {
  const t = useTranslations("ProjectSeries");
  const years = [...new Set(series.entries.map(entry => entry.year))];
  const current = series.entries.find(entry => entry.id === projectId)!;
  return <section className="mb-8 space-y-3 rounded-xl border border-border bg-bg-secondary p-4" aria-label={t("heading")}>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold"><Link className="text-gold" href={`/projects/${series.root.id}`}>{series.root.title}</Link></h2>
      <span className="text-sm text-text-muted">{projectYears(series.entries.map(entry => entry.year))}</span>
    </div>
    <p className="text-sm text-text-muted">{t("chooseEntry")}</p>
    {years.map(year => <div key={year ?? "unknown"} className="space-y-1">
      <h3 className="text-sm font-semibold">{year ?? t("unknownYear")}</h3>
      <ul>{series.entries.filter(entry => entry.year === year).map(entry => <li key={entry.id}>
        <Link aria-current={entry.id === projectId ? "page" : undefined} href={`/projects/${entry.id}`} className={`flex min-h-11 flex-wrap items-center gap-x-3 rounded-lg px-3 py-2 text-sm ${entry.id === projectId ? "bg-gold/10 text-gold" : "hover:bg-bg-elevated"}`}>
          <span className="min-w-0 break-words">{seriesEntryName(entry, series.root.title) || t("production")}</span>
          {entry.season_number != null && <span>{t("season", { number: entry.season_number })}</span>}
          {entry.id === projectId && <span className="text-xs">{t("current")}</span>}
        </Link>
      </li>)}</ul>
    </div>)}
    <Link className="inline-flex min-h-11 items-center text-sm text-gold" href={`/projects/neu?series=${series.root.id}`}>{t("addEntry")}</Link>
    {admin && <AdminSeriesEditor key={`${current.id}:${current.updated_at}:${series.root.updated_at}`} entry={current} parentRevision={series.root.updated_at ?? ""} />}
  </section>;
}

function AdminSeriesEditor({ entry, parentRevision }: { entry: SeriesEntry; parentRevision: string }) {
  const t = useTranslations("ProjectSeries"), ui = useTranslations(), router = useRouter();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({ series_parent_revision: parentRevision, series_parent_id: entry.series_parent_id ?? "", season_number: String(entry.season_number ?? ""), episode_title: entry.episode_title ?? "" });
  async function save() {
    if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/project-series/${entry.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, reason, expectedUpdatedAt: entry.updated_at, parentRevision: fields.series_parent_revision }) });
      const data = await response.json(); if (!response.ok) throw Error(data.error);
      setOpen(false); router.refresh();
    } catch (cause) { setError(uiErrorMessage(cause, ui("System.requestFailed"))); } finally { setBusy(false); }
  }
  return <div className="border-t border-border pt-3">
    <button className="min-h-11 text-sm text-gold" onClick={() => setOpen(value => !value)} aria-expanded={open}>{t("manage")}</button>
    {open && <div className="space-y-3">
      <ProjectSeriesFields type={entry.type ?? ""} value={fields} excludeId={entry.id} disabled={busy} onChange={patch => setFields(value => ({ ...value, ...patch }))} />
      <p className="text-sm text-text-muted">{t("preserve")}</p>
      <label className="block text-sm">{ui("ProjectReview.reason")}<textarea className="mt-1 min-h-20 w-full rounded-xl border border-border bg-bg-elevated p-3" maxLength={500} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} /></label>
      {error && <p role="alert">{error} <button className="min-h-11 text-gold" onClick={() => router.refresh()}>{ui("FormDraft.reload")}</button></p>}
      <button disabled={busy || reason.trim().length < 5} className="min-h-11 rounded-xl bg-gold px-4 text-sm text-bg-primary disabled:opacity-50" onClick={save}>{ui("profile.save")}</button>
    </div>}
  </div>;
}

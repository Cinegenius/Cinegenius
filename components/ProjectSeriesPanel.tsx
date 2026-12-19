"use client";
import ProjectPhaseBadge from "@/components/ProjectPhaseBadge";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import ProjectSeriesFields from "@/components/ProjectSeriesFields";
import { projectYears, seriesEntryName, seriesEntryNumbers, type ProjectSeries, type SeriesEntry } from "@/lib/project-series";
import { uiErrorMessage } from "@/lib/ui-error-message";

export default function ProjectSeriesPanel({ series, projectId, admin }: { series: ProjectSeries; projectId: string; admin: boolean }) {
  const t = useTranslations("ProjectSeries");
  const years = [...new Set(series.entries.map(entry => entry.year))];
  const current = series.entries.find(entry => entry.id === projectId)!;
  return <section className="min-w-0" aria-label={t("heading")}>
    {series.entries.length > 1 && <details>
      <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-text-secondary hover:text-gold">
        {t("heading")} <span className="ms-2 font-normal text-text-muted">{projectYears(series.entries.map(entry => entry.year))}</span>
      </summary>
      <div className="mb-2 space-y-2 rounded-lg border border-border bg-bg-secondary p-3">
      {projectId !== series.root.id && <Link className="inline-flex min-h-11 items-center text-sm text-gold [overflow-wrap:anywhere]" href={`/projects/${series.root.id}`}>{series.root.title}</Link>}
    {years.map(year => <div key={year ?? "unknown"} className="space-y-1">
      <h3 className="text-xs font-semibold text-text-muted">{year ?? t("unknownYear")}</h3>
      <ul>{series.entries.filter(entry => entry.year === year).map(entry => <li key={entry.id}>
        <Link aria-current={entry.id === projectId ? "page" : undefined} href={`/projects/${entry.id}`} className={`flex min-h-11 flex-wrap items-center gap-x-3 rounded-lg px-3 py-2 text-sm ${entry.id === projectId ? "bg-gold/10 text-gold" : "hover:bg-bg-elevated"}`}>
          {seriesEntryNumbers(entry, t) && <span className="text-xs">{seriesEntryNumbers(entry, t)}</span>}
          <span className="min-w-0 [overflow-wrap:anywhere]">{seriesEntryName(entry, series.root.title) || entry.title}</span>
          <ProjectPhaseBadge project={entry} />
          {entry.id === projectId && <span className="text-xs">{t("current")}</span>}
        </Link>
      </li>)}</ul>
    </div>)}
      </div>
    </details>}
    <div className="flex flex-wrap items-start gap-x-5">
    <Link className="inline-flex min-h-11 items-center text-xs text-gold" href={`/projects/neu?series=${series.root.id}`}>{t("addEntry")}</Link>
    {admin && <AdminSeriesEditor key={`${current.id}:${current.updated_at}:${series.root.updated_at}`} entry={current} parentRevision={series.root.updated_at ?? ""} />}
    </div>
  </section>;
}

function AdminSeriesEditor({ entry, parentRevision }: { entry: SeriesEntry; parentRevision: string }) {
  const t = useTranslations("ProjectSeries"), ui = useTranslations(), router = useRouter();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({ series_parent_revision: parentRevision, series_parent_id: entry.series_parent_id ?? "", season_number: String(entry.season_number ?? ""), episode_number: String(entry.episode_number ?? ""), episode_title: entry.episode_title ?? "" });
  async function save() {
    if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/project-series/${entry.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, reason, expectedUpdatedAt: entry.updated_at, parentRevision: fields.series_parent_revision }) });
      const data = await response.json(); if (!response.ok) throw Error(data.error);
      setOpen(false); router.refresh();
    } catch (cause) { setError(uiErrorMessage(cause, ui("System.requestFailed"))); } finally { setBusy(false); }
  }
  return <>
    <button className="min-h-11 text-xs text-text-muted hover:text-gold" onClick={() => setOpen(value => !value)} aria-expanded={open}>{t("manage")}</button>
    {open && <div className="w-full space-y-3 rounded-lg border border-border bg-bg-secondary p-3">
      <ProjectSeriesFields type={entry.type ?? ""} value={fields} excludeId={entry.id} disabled={busy} onChange={patch => setFields(value => ({ ...value, ...patch }))} />
      <p className="text-sm text-text-muted">{t("preserve")}</p>
      <label className="block text-sm">{ui("ProjectReview.reason")}<textarea className="mt-1 min-h-20 w-full rounded-xl border border-border bg-bg-elevated p-3" maxLength={500} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} /></label>
      {error && <p role="alert">{error} <button className="min-h-11 text-gold" onClick={() => router.refresh()}>{ui("FormDraft.reload")}</button></p>}
      <button disabled={busy || reason.trim().length < 5} className="min-h-11 rounded-xl bg-gold px-4 text-sm text-bg-primary disabled:opacity-50" onClick={save}>{ui("profile.save")}</button>
    </div>}
  </>;
}

/** Use refreshed server entries even while the surrounding detail editor keeps its local draft. */
export function ProjectSeriesHeading({ project, series }: {
  project: Pick<SeriesEntry, "id" | "season_number" | "episode_number" | "episode_title">;
  series?: ProjectSeries | null;
}) {
  const t = useTranslations("ProjectSeries");
  const entry = series?.entries.find(item => item.id === project.id) ?? project;
  const text = [seriesEntryNumbers(entry, t), entry.episode_title].filter(Boolean).join(" · ");
  return text ? <p className="mb-3 text-base text-text-secondary [overflow-wrap:anywhere]">{text}</p> : null;
}

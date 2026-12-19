"use client";
import ProjectPhaseField from "@/components/ProjectPhaseField";

import { useViewState } from "@/lib/use-view-state";
import ProjectSeriesFields from "@/components/ProjectSeriesFields";
import ProjectDuplicateCheck from "@/components/ProjectDuplicateCheck";
import { isSeriesProject } from "@/lib/project-series";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import MediaImage from "@/components/MediaImage";
import { ChevronDown } from "lucide-react";
import type { ProjectReviewDraft } from "@/lib/project-review";
import { uiErrorMessage } from "@/lib/ui-error-message";

const inputClass = "min-h-11 w-full rounded-xl border border-border bg-bg-elevated p-3 text-sm text-text-primary";
const buttonClass = "min-h-11 rounded-xl border border-border px-4 py-2 text-sm disabled:opacity-50";
const editable = ["title", "alt_title", "type", "year", "director", "production_company", "description"] as const;
const textFields = (draft: ProjectReviewDraft) => Object.fromEntries([...editable, "status", "series_parent_id", "season_number", "episode_number", "episode_title"].map(key => [key, String(draft.draft_data[key] ?? "")]));

export default function AdminProjectReviews({ onPublished }: { onPublished: () => void }) {
  const t = useTranslations();
  const [status, setStatus] = useViewState("projectReviewStatus", "pending");
  const [page, setPage] = useViewState("projectReviewPage", 1);
  const [search, setSearch] = useViewState("projectReviewSearch", "");
  const [refresh, setRefresh] = useState(0);
  const [rows, setRows] = useState<ProjectReviewDraft[]>([]);
  const [total, setTotal] = useState(0);
  const [loadedFor, setLoadedFor] = useState("");
  const queryKey = `${status}:${page}:${search}:${refresh}`;
  const loading = loadedFor !== queryKey;
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setError("");
      try {
        const response = await fetch(`/api/admin/project-reviews?${new URLSearchParams({ status, page: String(page), search })}`, { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!controller.signal.aborted) { setRows(data.drafts); setTotal(data.total); }
      } catch (reason) { if (!controller.signal.aborted) setError(uiErrorMessage(reason, t("System.requestFailed"))); }
      finally { if (!controller.signal.aborted) setLoadedFor(queryKey); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, status, search, queryKey, t]);
  return <section className="space-y-4 rounded-2xl border border-border bg-bg-secondary p-4">
    <h2 className="text-lg font-semibold">{t("ProjectReview.queue")}</h2>
    <p className="text-sm text-text-muted">{t("ProjectReview.notice")}</p>
    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
      <label className="min-w-0 flex-1">{t("ProjectReview.search")}<input className={inputClass} value={search} onChange={event => { setPage(1); setSearch(event.target.value); }} /></label>
      <label>{t("ProjectReview.status")}<span className="relative block"><select aria-label={t("ProjectReview.status")} className={`${inputClass} appearance-none pr-10`} value={status} onChange={event => { setPage(1); setStatus(event.target.value); }}>
        {["pending", "changes_requested"].map(value => <option key={value} value={value}>{t(`ProjectReview.${value}`)}</option>)}
      </select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" /></span></label>
    </div>
    {!loading && error && <div role="alert"><p>{error}</p><button className={buttonClass} onClick={() => setRefresh(value => value + 1)}>{t("setup.copy49")}</button></div>}
    {loading ? <p role="status">{t("common.loading")}</p> : !error && <>
      <p className="text-sm text-text-muted">{t("ProjectReview.count", { count: total })}</p>
      {rows.map(draft => <Review key={`${draft.id}:${draft.updated_at}`} draft={draft} onDone={() => { setRefresh(value => value + 1); onPublished(); }} />)}
      <div className="flex gap-3"><button disabled={page === 1} className={buttonClass} onClick={() => setPage(value => value - 1)}>{t("Places.previous")}</button>
        <button disabled={page * 20 >= total} className={buttonClass} onClick={() => setPage(value => value + 1)}>{t("Places.next")}</button></div>
    </>}
  </section>;
}

function Review({ draft, onDone }: { draft: ProjectReviewDraft; onDone: () => void }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState(textFields(draft));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [duplicates, setDuplicates] = useState<{ id: string; title: string; year: number | null }[] | null>(null);
  const [duplicatesError, setDuplicatesError] = useState(false);
  const [checked, setChecked] = useState(false);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const dirty = JSON.stringify(fields) !== JSON.stringify(textFields(draft));
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetch(`/api/projects?${new URLSearchParams({ q: String(draft.draft_data.title ?? ""), limit: "8" })}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok) throw Error(); if (!controller.signal.aborted) setDuplicates(data.projects); })
      .catch(() => { if (!controller.signal.aborted) setDuplicatesError(true); });
    return () => controller.abort();
  }, [open, draft, searchAttempt]);
  async function act(action: string) {
    if (busy || (action === "delete" && !confirm(t("ProjectReview.confirmDelete")))) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/project-reviews/${draft.id}`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason, expectedUpdatedAt: draft.updated_at, draftData: fields.status === textFields(draft).status ? Object.fromEntries(Object.entries(fields).filter(([key]) => key !== "status")) : fields }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      onDone();
    } catch (cause) { setError(uiErrorMessage(cause, t("System.requestFailed"))); }
    finally { setBusy(false); }
  }
  const images = [draft.draft_data.poster_url, ...(Array.isArray(draft.draft_data.images) ? draft.draft_data.images : [])].filter((url): url is string => typeof url === "string" && !!url);
  return <article className="rounded-xl border border-border p-4">
    <button className="flex min-h-11 w-full items-center justify-between gap-3 text-left" aria-expanded={open} onClick={() => { setDuplicates(null); setDuplicatesError(false); setChecked(false); setOpen(value => !value); }}>
      <span className="min-w-0 break-words font-semibold">{String(draft.draft_data.title ?? "")}</span><span className="text-sm text-gold">{t("ProjectReview.review")}</span>
    </button>
    {open && <div className="mt-3 space-y-4">
      {draft.review_feedback && <p className="whitespace-pre-wrap text-sm">{draft.review_feedback}</p>}
      <Link className="inline-flex min-h-11 items-center text-sm text-gold" href={`/admin/review/project_draft/${draft.id}`} target="_blank">{t("ProjectReview.allDetails")}</Link>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">{editable.map(key => <label key={key} className={key === "description" ? "sm:col-span-2" : ""}>
        {t(`ProjectReview.fields.${key}`)}{key === "description" ? <textarea rows={4} className={inputClass} value={fields[key]} onChange={event => setFields(previous => ({ ...previous, [key]: event.target.value }))} /> :
          <input type={key === "year" ? "number" : "text"} className={inputClass} value={fields[key]} onChange={event => setFields(previous => ({ ...previous, [key]: event.target.value, ...(key === "type" && !isSeriesProject(event.target.value) ? { series_parent_id: "", season_number: "", episode_number: "", episode_title: "" } : {}) }))} />}
      </label>)}</fieldset>
      <ProjectPhaseField value={fields.status} disabled={busy} onChange={status => setFields(previous => ({ ...previous, status }))} />
      <ProjectSeriesFields type={fields.type} value={fields} disabled={busy} onChange={patch => setFields(value => ({ ...value, ...patch }))} />
      <ProjectDuplicateCheck candidate={fields} disabled={busy} onUseSeries={project => {
        setFields(previous => ({ ...previous, title: project.title, type: "Serie", series_parent_id: project.id }));
        setChecked(false); setError("");
      }} />
      {images.length > 0 && <div className="flex flex-wrap gap-2">{[...new Set(images)].map(url => <MediaImage key={url} src={url} alt="" width={96} height={96} className="h-24 w-24 rounded-lg object-contain" />)}</div>}
      <section className="rounded-xl border border-border p-3 text-sm">
        <h3 className="font-semibold">{t("ProjectReview.duplicates")}</h3>
        {duplicatesError ? <button className={buttonClass} onClick={() => { setDuplicates(null); setDuplicatesError(false); setChecked(false); setSearchAttempt(value => value + 1); }}>{t("setup.copy49")}</button> : duplicates === null ? <p>{t("common.loading")}</p> : <>
          {duplicates.length ? <ul className="my-3 space-y-2">{duplicates.map(project => <li key={project.id}><Link href={`/projects/${project.id}`} target="_blank" className="text-gold">{project.title} {project.year ?? ""}</Link></li>)}</ul> : <p>{t("ProjectReview.noDuplicates")}</p>}
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} />{t("ProjectReview.checked")}</label>
        </>}
      </section>
      <label className="block">{t("ProjectReview.reason")}<textarea className={inputClass} rows={2} minLength={5} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
      {dirty && <p className="text-sm text-text-muted">{t("ProjectReview.saveFirst")}</p>}
      {error && <p role="alert" className="text-sm text-crimson-light">{error}</p>}
      <div className="flex flex-wrap gap-2">{["edit", "changes_requested", "approve", "delete"].map(action => <button key={action} className={`${buttonClass} ${action === "approve" ? "bg-gold text-bg-primary" : action === "delete" ? "text-crimson-light" : ""}`}
        disabled={busy || reason.trim().length < 5 || (action === "edit" ? !dirty : dirty) || (action === "approve" && (draft.review_status !== "pending" || !checked || !duplicates))}
        onClick={() => act(action)}>{t(`ProjectReview.actions.${action}`)}</button>)}</div>
    </div>}
  </article>;
}

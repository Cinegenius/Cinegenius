"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2, RefreshCw, X } from "lucide-react";
import { useViewState } from "@/lib/use-view-state";
import { REVIEW_SOURCES, type ReviewKind } from "@/lib/admin-review";
import { pendingRow, type QueueKind, type QueueRow } from "@/lib/admin-queue-decision";
import OfferModerationStatus from "@/components/OfferModerationStatus";
import { OFFER_STATUSES } from "@/lib/offer-moderation";
import AdminReviewLink from "./AdminReviewLink";
import AdminOfferReview from "./AdminOfferReview";
import { uiErrorMessage } from "@/lib/ui-error-message";

type Result = { rows: QueueRow[]; total: number; pageSize: number; companyName?: string };
type Snapshot = { key: string; data?: Result; error?: string; filling?: boolean };
const control = "mt-1.5 min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-secondary px-3 text-sm text-text-primary disabled:opacity-60";
const iconButton = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border hover:border-gold disabled:opacity-40";

type Props = { queue?: QueueKind | null; onShowAll?: () => void };

export default function AdminReviewQueue({ queue, onShowAll }: Props) {
  const workspace = useTranslations("AdminWorkspace");
  const t = useTranslations("AdminReview");
  const m = useTranslations("OfferModeration");
  const project = useTranslations("ProjectReview");
  const [selectedStatus, setStatus] = useViewState("reviewStatus", "pending");
  const [selectedKind, setKind] = useViewState<ReviewKind>("reviewKind", "listing");
  // A direct queue always means pending offers, even when the broader review last showed another status.
  const kind = queue ?? selectedKind;
  const status = queue ? "pending" : selectedStatus;
  const [page, setPage] = useViewState("reviewPage", 1);
  const [search, setSearch] = useViewState("reviewSearch", "");
  const [company, setCompany] = useViewState("reviewCompany", "");
  const [focus, setFocus] = useViewState("reviewFocus", "");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [notice, setNotice] = useState("");
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const [lockKey, setLockKey] = useState("");
  const [refill, setRefill] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const offer = kind === "listing" || kind === "company_equipment";
  const quick = offer && status === "pending";
  const filter = quick ? company : "";
  const key = JSON.stringify([kind, page, search, status, filter, refresh]);
  const result = snapshot?.key === key ? snapshot.data : undefined;
  const error = snapshot?.key === key ? snapshot.error : "";
  const filling = snapshot?.key === key && !!snapshot.filling;
  const locked = lockKey === key || filling;

  useEffect(() => {
    if (!notice) return;
    const element = noticeRef.current;
    element?.focus({ preventScroll: true });
    if (element && element.getBoundingClientRect().top < 128) element.scrollIntoView({ block: "start" });
  }, [notice, result?.total]);

  const previousSearch = useRef(search);
  const nextSlot = useRef<{ key: string; index: number } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    if (nextSlot.current?.key !== key) nextSlot.current = null;
    const debounce = search && previousSearch.current !== search;
    previousSearch.current = search;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ kind, page: String(page), q: search, status });
        if (filter) params.set("company", filter);
        const response = await fetch("/api/admin/reviews?" + params, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || t("loadError"));
        if (controller.signal.aborted) return;
        const last = Math.max(1, Math.ceil(data.total / data.pageSize));
        if (page > last) { setPage(last); setFocus(""); return; }
        if (nextSlot.current) {
          setFocus(data.rows[nextSlot.current.index]?.id ?? "");
          nextSlot.current = null;
        }
        setSnapshot({ key, data });
      } catch (cause) {
        if (!controller.signal.aborted) setSnapshot({ key, error: uiErrorMessage(cause, t("loadError")) });
      }
    }, debounce ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, refill, kind, page, search, status, filter, setPage, setFocus, t]);

  function navigate(nextPage = 1) {
    setFocus("");
    setPage(nextPage);
    setNotice("");
    setLockKey("");
  }
  function filterCompany(id: string) {
    navigate();
    setSearch("");
    setCompany(id);
  }
  function reload() {
    setLockKey("");
    setRefresh(value => value + 1);
  }
  function onSaved(id: string, message: string) {
    if (!result) return;
    const index = result.rows.findIndex(row => row.id === id);
    if (index < 0) return;
    const remaining = result.rows.filter(row => row.id !== id);
    const total = result.total - 1;
    setFocus(remaining[index]?.id ?? "");
    setNotice(message);
    setLockKey("");
    if (page > 1 && (page - 1) * result.pageSize >= total) {
      setPage(page - 1);
      return;
    }
    // Removing an item shifts the next page by one, even when there are now exactly 30 left.
    const filling = (page - 1) * result.pageSize + remaining.length < total;
    if (filling && !remaining[index]) {
      // The next item is still on the server. Do not jump back to a skipped item.
      nextSlot.current = { key, index };
      setSnapshot({ key, filling });
    } else {
      setSnapshot({ key, data: { ...result, total, rows: remaining }, filling });
    }
    if (filling) setRefill(value => value + 1);
  }

  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / (result?.pageSize ?? 30)));
  const searchLabel = quick ? t(kind === "company_equipment" ? "quick.search" : "quick.listingSearch") : t("search");
  return <section className="min-w-0 space-y-4">
    {!quick && <p className="text-sm leading-6 text-text-secondary">{t(kind === "project_draft" ? "draftHistoryNotice" : "queueNotice")}</p>}
    <fieldset disabled={locked} className={`grid min-w-0 gap-3 text-sm text-text-secondary ${queue ? "items-end sm:grid-cols-[minmax(0,1fr)_auto]" : offer ? "sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.55fr]" : "sm:grid-cols-2"}`}>
      {!queue && <label className="min-w-0">{t("source")}
        <select value={kind} onChange={event => { setKind(event.target.value as ReviewKind); setCompany(""); navigate(); }} className={control}>
          {Object.keys(REVIEW_SOURCES).map(source => <option key={source} value={source}>{t("types." + source)}</option>)}
        </select>
      </label>}
      {!queue && offer && <label className="min-w-0">{m("statusLabel")}
        <select value={status} onChange={event => { setStatus(event.target.value); setCompany(""); navigate(); }} className={control}>
          <option value="all">{m("allStatuses")}</option>
          {OFFER_STATUSES.map(value => <option key={value} value={value}>{m("statuses." + value)}</option>)}
        </select>
      </label>}
      <label className={!queue && offer ? "min-w-0 sm:col-span-2 lg:col-span-1" : "min-w-0"}>{searchLabel}
        <input type="search" maxLength={80} value={search} onChange={event => { setSearch(event.target.value); navigate(); }} className={control} />
      </label>
      {queue && <button type="button" data-admin-show-all disabled={locked || !onShowAll} onClick={onShowAll}
        className={iconButton + " min-w-0 gap-2 px-3 py-2 text-start [overflow-wrap:anywhere] sm:max-w-64"}>
        <ChevronLeft size={16} className="shrink-0 rtl:rotate-180" aria-hidden />{workspace("allSources")}
      </button>}
    </fieldset>
    {filter && <button type="button" onClick={() => filterCompany("")} disabled={locked} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-gold/30 px-3 text-sm text-gold">
      <span className="truncate">{result?.companyName || t("quick.allCompanies")}</span><X size={16} className="shrink-0" aria-hidden />
    </button>}
    {notice && <p ref={noticeRef} tabIndex={-1} role="status" className="scroll-mt-32 text-sm text-success [overflow-wrap:anywhere]">{notice}</p>}
    {error ? <div role="alert" className="space-y-3"><p className="text-crimson-light">{error}</p><button type="button" className={iconButton + " gap-2 px-3"} onClick={reload}><RefreshCw size={16} />{t("reload")}</button></div>
    : !result ? <p role="status" className="flex items-center gap-2 py-8 text-text-muted"><Loader2 className="animate-spin" size={18} />{notice ? t("quick.loadingNext") : t("loading")}</p>
    : <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-text-secondary">
        <p className="flex items-center gap-2">{t("count", { count: result.total })}
          {filling && <Loader2 className="animate-spin" size={16} aria-label={t("quick.loadingNext")} />}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" aria-label={t("reload")} title={t("reload")} disabled={locked} onClick={reload} className={iconButton}><RefreshCw size={16} /></button>
          {pages > 1 && <>
            <button type="button" disabled={locked || page <= 1} aria-label={t("previous")} onClick={() => navigate(page - 1)} className={iconButton}><ChevronLeft className="rtl:rotate-180" size={18} /></button>
            <span>{page} / {pages}</span>
            <button type="button" disabled={locked || page >= pages} aria-label={t("next")} onClick={() => navigate(page + 1)} className={iconButton}><ChevronRight className="rtl:rotate-180" size={18} /></button>
          </>}
        </div>
      </div>
      {quick && !result.rows.length ? <p className="py-8 text-center text-text-muted">{t("quick.finished")}</p>
        : quick && result.rows.every(pendingRow)
        ? <AdminOfferReview key={key} kind={kind} rows={result.rows} page={page} pageSize={result.pageSize} total={result.total}
            focus={focus} onFocusRow={setFocus} company={filter} onCompany={filterCompany} onNextPage={() => navigate(page === pages ? 1 : page + 1)}
            onSaved={onSaved} locked={locked} filling={filling} onLock={value => setLockKey(value ? key : "")} onReload={reload} />
        : <ul className="space-y-3">{result.rows.map(row => <li key={row.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-border bg-bg-secondary p-4">
          <div className="min-w-0 flex-1 basis-40">
            <p className="break-words text-text-primary [overflow-wrap:anywhere]">{row.title || t("untitled")}</p>
            {row.draftState && <p className="mt-1 text-xs text-text-muted">{["new", "edit", "completed"].includes(row.draftState) ? t("draftStates." + row.draftState) : project(row.draftState)}</p>}
            {row.published !== null && <div className="mt-1 text-xs text-text-muted">{row.moderation_status ? <OfferModerationStatus item={row} /> : t(row.published ? "published" : "draft")}</div>}
          </div>
          <AdminReviewLink kind={kind} id={row.id} />
        </li>)}</ul>}
    </>}
  </section>;
}

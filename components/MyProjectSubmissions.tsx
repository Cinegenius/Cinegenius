"use client";
import { useAuth } from "@/lib/public-session";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ProjectReviewDraft } from "@/lib/project-review";
import { uiErrorMessage } from "@/lib/ui-error-message";

export default function MyProjectSubmissions() {
  const { userId, isLoaded } = useAuth();
  return isLoaded && userId ? <Submissions key={userId} /> : null;
}
function Submissions() {
  const t = useTranslations();
  const [rows, setRows] = useState<ProjectReviewDraft[]>([]);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") setRetry(value => value + 1); };
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh);
    return () => { window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/project-drafts", { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      if (!controller.signal.aborted) { setRows(data.drafts); setError(""); }
    }).catch(cause => { if (!controller.signal.aborted) setError(uiErrorMessage(cause, t("System.requestFailed"))); });
    return () => controller.abort();
  }, [retry, t]);
  if (!rows.length && !error) return null;
  return <details className="browse-card mb-5 p-4" open={rows.some(row => row.review_status === "changes_requested")}>
    <summary className="min-h-11 cursor-pointer font-semibold text-gold">{t("ProjectReview.mySubmissions")}</summary>
    {error && <div role="alert"><p>{error}</p><button className="min-h-11 text-gold" onClick={() => setRetry(value => value + 1)}>{t("setup.copy49")}</button></div>}
    <ul className="divide-y divide-border">{rows.map(row => <li key={row.id} className="py-3">
      <Link className="flex min-h-11 flex-wrap items-center justify-between gap-2" href={`/dashboard/projects/drafts/${row.id}`}>
        <span className="min-w-0 break-words font-semibold">{String(row.draft_data.title ?? "")}</span>
        <span className="text-sm text-gold">{t(`ProjectReview.${row.review_status}`)}</span>
      </Link>{row.review_feedback && <p className="whitespace-pre-wrap text-sm text-text-muted">{row.review_feedback}</p>}
    </li>)}</ul>
  </details>;
}

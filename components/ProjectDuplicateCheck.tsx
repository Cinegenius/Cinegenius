"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { isSeriesProject, seriesEntryName, seriesEntryNumbers } from "@/lib/project-series";
import { projectDuplicateCandidate, type ProjectCandidate, type ProjectMatch } from "@/lib/project-duplicates";
import { projectTypeLabel } from "@/lib/project-type-labels";

export default function ProjectDuplicateCheck({ candidate, disabled = false, onUseSeries }: {
  candidate: ProjectCandidate;
  disabled?: boolean;
  onUseSeries?: (project: ProjectMatch) => void;
}) {
  const t = useTranslations();
  const normalized = projectDuplicateCandidate(candidate);
  const key = normalized ? new URLSearchParams(Object.entries(normalized).map(([key, value]) => [key, value == null ? "" : String(value)])).toString() : "";
  const [result, setResult] = useState<{ key: string; projects: ProjectMatch[]; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/projects/matches?${key}`, { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.projects)) throw new Error();
        if (!controller.signal.aborted) setResult({ key, projects: data.projects, failed: false });
      } catch { if (!controller.signal.aborted) setResult({ key, projects: [], failed: true }); }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, attempt]);
  if (!key || result?.key !== key) return null;
  if (result.failed) return <div role="alert" className="text-sm text-text-secondary">
    <p>{t("System.requestFailed")}</p>
    <button type="button" className="min-h-11 text-gold" disabled={disabled} onClick={() => setAttempt(value => value + 1)}>{t("setup.copy49")}</button>
  </div>;
  if (!result.projects.length) return null;
  return <section aria-label={t("ProjectDuplicate.question")} className="rounded-lg border border-gold/30 bg-gold/5 p-3">
    <h3 className="text-sm font-semibold">{t("ProjectDuplicate.question")}</h3>
    <p className="mt-1 text-xs text-text-secondary">{t("ProjectDuplicate.notice")}</p>
    <ul className="mt-2 divide-y divide-border">
      {result.projects.map(project => <li key={project.id} className="py-2">
        <p className="text-sm font-semibold [overflow-wrap:anywhere]">{project.title}</p>
        <p className="text-xs text-text-muted [overflow-wrap:anywhere]">{[project.year, project.type ? projectTypeLabel(project.type, t) : "", seriesEntryNumbers(project, (key, values) => t(`ProjectSeries.${key}`, values)), seriesEntryName(project, project.title)].filter(Boolean).join(" · ")}</p>
        <div className="flex flex-wrap gap-x-5">
          <Link href={`/projects/${project.id}`} className="inline-flex min-h-11 items-center text-sm text-gold">{t("ProjectDuplicate.open")}</Link>
          {onUseSeries && isSeriesProject(project.type) && !project.series_parent_id && candidate.series_parent_id !== project.id &&
            <button type="button" disabled={disabled} className="min-h-11 text-left text-sm text-gold disabled:opacity-50" onClick={() => onUseSeries(project)}>{t("ProjectSeries.addEntry")}</button>}
        </div>
      </li>)}
    </ul>
  </section>;
}

"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { projectYears, seriesEntryName, seriesEntryNumbers, sortSeriesEntries, type SeriesEntry } from "@/lib/project-series";
import { projectTypeLabel } from "@/lib/project-type-labels";

export type FilmCredit = { id: string; project_id: string; role: string; projects: SeriesEntry | null; series?: SeriesEntry | null };
export function groupFilmCredits(credits: readonly FilmCredit[]) {
  const groups = new Map<string, { root: SeriesEntry; credits: FilmCredit[] }>();
  for (const credit of credits) {
    if (!credit.projects) continue;
    const root = credit.series ?? credit.projects;
    const group = groups.get(root.id) ?? { root, credits: [] };
    group.credits.push(credit); groups.set(root.id, group);
  }
  for (const group of groups.values()) {
    group.credits = sortSeriesEntries(group.credits.map(credit => ({ ...credit.projects!, credit }))).map(entry => entry.credit);
  }
  return [...groups.values()].sort((a, b) => Math.max(...b.credits.map(c => c.projects?.year ?? 0)) - Math.max(...a.credits.map(c => c.projects?.year ?? 0)));
}
function CreditRow({ projectId, years, title, type, detail, nested = false }: {
  projectId: string;
  years: string;
  title: string;
  type?: string;
  detail?: string;
  nested?: boolean;
}) {
  return (
    <Link
      href={`/projects/${projectId}`}
      className="group grid min-h-11 grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-x-2 px-3 py-2 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-x-3 hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
    >
      <span className={`text-xs leading-5 [overflow-wrap:anywhere] ${nested ? "text-text-muted" : "font-semibold text-gold"}`}>{years || "—"}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="flex flex-wrap items-baseline gap-x-3">
          <span className={`${nested ? "text-xs text-text-secondary" : "text-sm font-semibold text-text-primary"} leading-5 group-hover:text-gold`}>{title}</span>
          {type && <span className="text-xs leading-5 text-text-muted">{type}</span>}
        </span>
        {detail && <span className="block text-xs leading-5 text-text-secondary">{detail}</span>}
      </span>
    </Link>
  );
}

export default function ProjectCreditRows({ credits, headingRole }: { credits: readonly FilmCredit[]; headingRole?: string }) {
  const t = useTranslations("ProjectSeries"), ui = useTranslations();
  const groups = groupFilmCredits(credits);
  if (!groups.length) return null;

  function creditDetails(credit: FilmCredit) {
    const parts = credit.role?.split("||").map(part => part.trim()).filter(Boolean) ?? [];
    // Only omit an exact repetition of the occupation heading; retain specialisms and collaborators.
    if (headingRole && parts[0]?.toLowerCase() === headingRole.trim().toLowerCase()) parts.shift();
    return [
      credit.projects ? seriesEntryNumbers(credit.projects, t) : "",
      ...parts,
    ].filter(Boolean).join(" · ");
  }

  return (
    <ul className="overflow-hidden rounded-lg border border-border bg-bg-secondary">
      {groups.map(group => {
        const hasProductions = group.credits.some(credit => credit.project_id !== group.root.id);
        const detail = hasProductions ? "" : [...new Set(group.credits.map(credit => [
          credit.projects ? seriesEntryName(credit.projects, group.root.title) : "",
          creditDetails(credit),
        ].filter(Boolean).join(" · ")))].filter(Boolean).join(" · ");
        return (
          <li key={group.root.id} className="border-b border-border last:border-b-0">
            <CreditRow
              projectId={group.root.id}
              years={projectYears(group.credits.map(credit => credit.projects?.year))}
              title={group.root.title}
              type={group.root.type ? projectTypeLabel(group.root.type, ui) : undefined}
              detail={detail}
            />
            {hasProductions && (
              <ul className="ms-3 border-s border-border">
                {group.credits.map(credit => (
                  <li key={credit.id}>
                    <CreditRow
                      projectId={credit.project_id}
                      years={credit.projects?.year?.toString() ?? ""}
                      title={(credit.projects && seriesEntryName(credit.projects, group.root.title)) || credit.projects?.title || group.root.title}
                      detail={creditDetails(credit)}
                      nested
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

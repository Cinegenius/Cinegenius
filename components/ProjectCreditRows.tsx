"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { projectYears, seriesEntryName, type SeriesEntry } from "@/lib/project-series";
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
  return [...groups.values()].sort((a, b) => Math.max(...b.credits.map(c => c.projects?.year ?? 0)) - Math.max(...a.credits.map(c => c.projects?.year ?? 0)));
}
export default function ProjectCreditRows({ credits }: { credits: readonly FilmCredit[] }) {
  const t = useTranslations("ProjectSeries"), ui = useTranslations();
  return <div className="space-y-2">{groupFilmCredits(credits).map(group => <div key={group.root.id} className="rounded-xl border border-border bg-bg-secondary p-3">
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-xs font-semibold text-gold">{projectYears(group.credits.map(c => c.projects?.year)) || "—"}</span>
      <Link className="min-h-11 inline-flex items-center break-words text-sm font-semibold hover:text-gold" href={`/projects/${group.root.id}`}>{group.root.title}</Link>
      {group.root.type && <span className="text-xs text-text-muted">{projectTypeLabel(group.root.type, ui)}</span>}
    </div>
    <ul>{group.credits.map(credit => <li key={credit.id}><Link href={`/projects/${credit.project_id}`} className="flex min-h-11 flex-wrap items-center gap-x-2 break-words text-xs text-text-secondary hover:text-gold">
      {group.credits.length > 1 && <span>{credit.projects?.year ?? "—"}</span>}
      {credit.projects && seriesEntryName(credit.projects, group.root.title) && <span>{seriesEntryName(credit.projects, group.root.title)} ·</span>}
      {credit.projects?.season_number != null && <span>{t("season", { number: credit.projects.season_number })} ·</span>}
      <span>{credit.role?.split("||").map(part => part.trim()).filter(Boolean).join(" · ")}</span>
    </Link></li>)}</ul>
  </div>)}</div>;
}

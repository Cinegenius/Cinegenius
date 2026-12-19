"use client";
import { useTranslations } from "next-intl";
import { projectPhaseLabel } from "@/lib/project-phase-labels";
import type { BrowseProject } from "@/lib/projects-browse";

export default function ProjectPhaseBadge({ project }: { project: Pick<BrowseProject, "phase" | "matched_phases"> }) {
  const t = useTranslations();
  const phases = project.matched_phases ?? [project.phase ?? null];
  return <span className="mt-1 flex flex-wrap items-center gap-1 text-xs leading-normal" data-project-phase>
    {project.matched_phases && <span className="text-text-muted">{t("ProjectPhase.matches")}: </span>}
    {phases.map(phase => <span key={phase ?? "unknown"} className={`rounded border px-1.5 py-0.5 ${phase ? "border-gold/20 bg-gold/5 text-gold" : "border-border text-text-muted"}`}>
      {!project.matched_phases && <span className="sr-only">{t("ProjectPhase.label")}: </span>}{projectPhaseLabel(phase, t)}
    </span>)}
  </span>;
}

"use client";
import { useTranslations } from "next-intl";
import { PROJECT_PHASE_IDS, readProjectPhase } from "@/lib/project-phase";
import { projectPhaseLabel } from "@/lib/project-phase-labels";

export default function ProjectPhaseField({ value, onChange, disabled = false }: {
  value: string; onChange: (value: string) => void; disabled?: boolean;
}) {
  const t = useTranslations();
  return <label className="block min-w-0 text-sm text-text-secondary">
    {t("ProjectPhase.label")}
    <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}
      className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-elevated px-3 py-2 text-text-primary">
      <option value="">{t("ProjectPhase.unknown")}</option>
      {value && !readProjectPhase(value) && <option value={value}>{t("ProjectPhase.unknown")}</option>}
      {PROJECT_PHASE_IDS.map(phase => <option key={phase} value={phase}>{projectPhaseLabel(phase, t)}</option>)}
    </select>
    <span className="mt-1 block text-xs leading-relaxed text-text-muted">{t("ProjectPhase.hint")}</span>
  </label>;
}

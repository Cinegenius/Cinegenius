import { readProjectPhase, type ProjectPhase } from "./project-phase";

const labels: Record<ProjectPhase, string> = {
  entwicklung: "Ui.text_46c2dec1ce192d", finanzierung: "Ui.text_afac8ce712a623",
  vorbereitung: "Ui.text_c82d8ceed809a7", dreh: "Ui.text_22519303a692d9",
  postproduktion: "Ui.text_ae54002d0d4ac9", fertiggestellt: "Ui.text_aa6e9d4fa8b6b4",
  veroeffentlicht: "Ui.text_e020e3c67bd0c3",
};
export function projectPhaseLabel(value: unknown, t: (key: string) => string): string {
  if (value === "planung") return t("ProjectPhase.planning");
  const phase = readProjectPhase(value);
  return t(phase ? labels[phase] : "ProjectPhase.unknown");
}

/** Old unknown values may survive unrelated edits, but cannot be newly supplied. */
export function validProjectPhasePatch(patch: Record<string, unknown>, previous?: Record<string, unknown>): boolean {
  if (!Object.hasOwn(patch, "status")) return true;
  const value = patch.status;
  return value === null || value === "" || readProjectPhase(value) !== null ||
    (previous !== undefined && Object.hasOwn(previous, "status") && value === previous.status);
}

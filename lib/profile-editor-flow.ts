
import { hasPlaceCity } from "@/lib/places/core";
export const PROFILE_EDITOR_STEPS = [
  { id: 1, title: "Was möchtest du anbieten?", description: "Wähle die Bereiche aus, in denen du gefunden werden möchtest." },
  { id: 2, title: "Welche Tätigkeiten passen zu dir?", description: "Suche nach einem Beruf oder wähle zuerst ein Gewerk. Mehrere Tätigkeiten sind möglich." },
  { id: 3, title: "Wie heißt du und wo arbeitest du?", description: "Name und Standort sind die Pflichtangaben für dein öffentliches Profil." },
  { id: 4, title: "Fotos und kurze Vorstellung", description: "Dieser Schritt ist freiwillig. Du kannst ihn überspringen und später ergänzen." },
  { id: 5, title: "Weitere passende Angaben", description: "Ergänze bei Bedarf Verfügbarkeit, Erfahrungen und weitere Angaben zu deinen Tätigkeiten." },
  { id: 6, title: "Prüfen und speichern", description: "Kontrolliere deine Angaben. Erst der Abschluss übernimmt Änderungen in dein öffentliches Profil." },
] as const;

export type ProfileEditorStep = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type ProfileEditorErrorField = "activity" | "name" | "city";

/** Keep saved settings links usable after moving them out of profile editing. */
export function profileSettingsHref(tab: string): string | null {
  return tab === "security" || tab === "notifications" || tab === "verification" ? `/dashboard?tab=settings&section=${tab}` : null;
}

/** Existing profile edits recover content without treating section navigation as an edit. */
export function profileEditorDraftStep(profileExists: boolean, step: ProfileEditorStep): ProfileEditorStep {
  return profileExists ? 0 : step;
}

/** Older private drafts may still point at the former final review step. */
export function profileEditorResumeStep(profileExists: boolean, savedStep: unknown): ProfileEditorStep {
  const step = Number(savedStep);
  if (profileExists) return [1, 2, 3, 4, 5].includes(step) ? step as ProfileEditorStep : 0;
  return [1, 2, 3, 4, 5, 6].includes(step) ? step as ProfileEditorStep : 1;
}

export function profileEditorAvailabilityConfig(previous: Record<string, unknown>, input: {
  originalTravelReady: boolean;
  travelReady: boolean;
  weekends: boolean;
  nightShoots: boolean;
  shortNotice: boolean;
  workRadius: string;
}) {
  const preserved = { ...previous };
  // Preserve an existing scope on unrelated edits. An explicit change of the
  // editor's travel switch must also update the scope used by public filters.
  if (input.travelReady !== input.originalTravelReady) {
    preserved.travel = input.travelReady
      ? typeof previous.travel === "string" && previous.travel && previous.travel !== "none" ? previous.travel : "national"
      : "none";
  }
  return {
    ...preserved,
    weekends: input.weekends,
    night_shoots: input.nightShoots,
    short_notice: input.shortNotice,
    work_radius_km: input.workRadius ? parseInt(input.workRadius) : null,
  };
}

export function profileEditorStepForErrors(fields: readonly ProfileEditorErrorField[], occupationError = false): ProfileEditorStep {
  if (fields.includes("activity")) return occupationError ? 2 : 1;
  if (fields.includes("name") || fields.includes("city")) return 3;
  return 6;
}

export function profileEditorStepForHint(key: string): ProfileEditorStep {
  if (key === "type" || key === "role") return key === "type" ? 1 : 2;
  if (key === "name" || key === "city") return 3;
  if (key === "avatar" || key === "photos" || key === "video" || key === "bio") return 4;
  return 5;
}

export function profileEditorRequiredMissing(input: {
  name: string;
  city: string;
  positions: readonly string[];
  profileTypes: readonly string[];
}) {
  return [
    ...(input.profileTypes.length || input.positions.length ? [] : ["activity" as const]),
    ...(input.name.trim() ? [] : ["name" as const]),
    ...(hasPlaceCity(input.city) ? [] : ["city" as const]),
  ];
}

export function shouldResumeProfileEditorDraft(input: {
  profileExists: boolean;
  draftUpdatedAt: string | null | undefined;
  profileUpdatedAt: string | null | undefined;
}) {
  if (!input.profileExists) return true;
  const draftTime = Date.parse(input.draftUpdatedAt ?? "");
  const profileTime = Date.parse(input.profileUpdatedAt ?? "");
  return Number.isFinite(draftTime) && Number.isFinite(profileTime) && draftTime > profileTime;
}

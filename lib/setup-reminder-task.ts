import { normalizeQuickStartDraft, validateQuickStartDraft } from "./quick-start-flow";
import { responsiblePersonErrors } from "./responsible-person";
import type { ReminderAccount } from "./setup-reminder-policy";

const areas = ["crew", "talent", "company", "location", "equipment", "search"] as const;
type Area = typeof areas[number];
const validationMessages = [
  "setup.nameRequired", "setup.goalRequired", "setup.cityRequired", "setup.countryRequired",
  "setup.departmentRequired", "setup.roleRequired", "setup.mainRequired",
  "setup.companyNameRequired", "setup.companyPlaceRequired", "setup.companyCategoryRequired", "ProfileLocations.invalid",
  "setup.locationKindRequired", "setup.listingKindRequired", "setup.listingNameRequired", "setup.listingPlaceRequired",
  "occupation.limit", "occupation.mainRequired", "occupation.invalidAdditional", "occupation.invalidSelection",
] as const;
export type ReminderTask = {
  areas: Area[];
  action: "start" | "resume" | "finish" | "complete" | "review" | "unverified" | "restricted" | "unavailable";
  messageKey: typeof validationMessages[number] | "SetupReminders.tasks.price" | "responsiblePerson.required" | null;
};
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/** Read-only admin explanation, never a sending decision or a draft payload.
 * Only current, recognized wizard drafts support field-level statements. Older
 * editors retain their area and a neutral resume hint rather than guessed gaps. */
export function setupReminderTask(user: ReminderAccount, reason: string): ReminderTask {
  const saved = record(user.privateMetadata.cinegeniusOnboarding), raw = record(saved.quickStart);
  const selected = Array.isArray(raw.intents) && raw.intents.some(value => areas.includes(value)) ? raw.intents : [saved.intent];
  const selectedAreas = areas.filter(area => selected.includes(area));
  const result = (action: ReminderTask["action"], messageKey: ReminderTask["messageKey"] = null): ReminderTask => ({ areas: selectedAreas, action, messageKey });
  if (reason === "complete" || reason === "review" || reason === "unverified" || reason === "restricted") return result(reason);
  if (reason !== "incomplete") return result("unavailable");
  if (raw.version !== 2 && raw.version !== 3) return result(selectedAreas.length || Object.keys(raw).length ? "resume" : "start");
  const draft = normalizeQuickStartDraft(raw);
  const missing = validateQuickStartDraft(draft, { translate: key => key });
  if (!missing) {
    if (draft.intents.includes("company") && Object.keys(responsiblePersonErrors(draft.sections.company?.responsible, true)).length) return result("resume", "responsiblePerson.required");
    return result("finish");
  }
  // One field can fail for different reasons (e.g. missing primary occupation
  // versus too many occupations). Preserve the validator's specific safe code.
  const key = missing.message === "setup.priceRequired" ? "SetupReminders.tasks.price" : validationMessages.find(key => key === missing.message) ?? null;
  return result("resume", key);
}

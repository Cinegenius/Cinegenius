import { PROFILE_CATEGORY_MAP, type ProfileType } from "./profile-types";
import { occupationChoices } from "./primary-occupation";
import { DEPARTMENT_TO_PROFILE_TYPES, getProfileTypesForDepartment } from "./departments";

// Some behind-camera jobs use types categorized as talent (e.g. social media).
// Those types alone cannot prove which personal setup goal was completed.
const sharedPersonalTypes = new Set(Object.entries(DEPARTMENT_TO_PROFILE_TYPES)
  .filter(([department]) => department !== "cast")
  .flatMap(([, types]) => types.filter(type => PROFILE_CATEGORY_MAP[type] === "talent")));

type SetupProfile = {
  display_name?: unknown; location?: unknown; positions?: unknown; role?: unknown;
  profile_type?: unknown; profile_types?: unknown;
} | null | undefined;
export type SetupProgress = { setupComplete?: unknown; intent?: unknown; quickStart?: unknown; companyDraft?: unknown; profileDraft?: unknown; listingDraft?: unknown; listingDrafts?: unknown } | null | undefined;

/** A placeholder database row is not a finished personal profile. Optional media/bio are irrelevant. */
export function hasProfileBasics(profile: SetupProfile): boolean {
  const text = (value: unknown) => typeof value === "string" && !!value.trim();
  const values = (value: unknown) => Array.isArray(value) && value.some(text);
  return !!profile && text(profile.display_name) && text(profile.location)
    && (values(profile.positions) || text(profile.role) || text(profile.profile_type) || values(profile.profile_types));
}

/** Searchers and offer-only providers can finish setup without creating a Crew profile. */
export function hasCompletedNonPersonalSetup(saved: SetupProgress): boolean {
  return saved?.setupComplete === true && ["search", "company", "location", "equipment"].includes(String(saved.intent));
}

/** A saved personal profile can outlive the wizard's last progress snapshot.
 * Resolve only an explicit single personal goal from the persisted profile;
 * ambiguous or additional provider goals must retain their resumable draft.
 * This is a read-time status decision, not permission to discard draft data. */
export function hasCompletedPersonalQuickStart(profile: SetupProfile, saved: SetupProgress): boolean {
  if (!hasProfileBasics(profile) || !profile || saved?.setupComplete === true) return false;
  const raw = saved?.quickStart;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const draft = raw as Record<string, unknown>;
  if ((draft.version !== 2 && draft.version !== 3) || !Array.isArray(draft.intents) || draft.intents.length !== 1) return false;
  const intent = draft.intents[0];
  if (intent !== "crew" && intent !== "talent") return false;
  if (saved?.intent != null && saved.intent !== intent) return false;
  if (draft.activeIntent != null && draft.activeIntent !== intent) return false;
  const types = [profile.profile_type, ...(Array.isArray(profile.profile_types) ? profile.profile_types : [])];
  const categories = types.flatMap(type => typeof type === "string" && Object.hasOwn(PROFILE_CATEGORY_MAP, type)
    ? [{type: type as ProfileType, category: PROFILE_CATEGORY_MAP[type as ProfileType]}] : []);
  if (!categories.some(({category}) => category !== "vendor")) return false;
  const positions = [...(Array.isArray(profile.positions) ? profile.positions : []), profile.role]
    .filter((value): value is string => typeof value === "string" && !!value.trim());
  const occupations = occupationChoices(positions);
  const goals = new Set(occupations.map(option => option.departmentId === "cast" ? "talent" : "crew"));
  if (goals.size) return goals.size === 1 && goals.has(intent)
    && occupations.some(option => getProfileTypesForDepartment(option.departmentId, [option.label]).some(type => types.includes(type)));
  return categories.some(({type, category}) => intent === "talent"
    ? category === "talent" && !sharedPersonalTypes.has(type)
    : category === "crew" || category === "creative");
}

export function requiredSetupDestination(profile: SetupProfile, saved: SetupProgress): string | null {
  if (hasCompletedNonPersonalSetup(saved)) return null;
  if (hasCompletedPersonalQuickStart(profile, saved)) return null;
  if (saved?.quickStart && saved.setupComplete !== true) return "/profile-setup?resume=1";
  if (hasProfileBasics(profile)) return null;
  // Preserve older unfinished drafts in their existing editor.
  if (saved?.setupComplete !== true) {
    if (saved?.intent === "company" && saved.companyDraft) return "/company-setup?onboarding=1&resume=1";
    if (saved?.intent === "talent" && saved.profileDraft) return "/guided-profile?resume=1";
    if ((saved?.intent === "location" || saved?.intent === "equipment") && (saved.listingDraft || saved.listingDrafts)) return `/guided-listing?type=${saved.intent}&resume=1`;
  }
  return "/profile-setup?welcome=1";
}

export function shouldSkipProfileSetup(input: {
  hasExistingProfile: boolean;
  hasInProgressDraft: boolean;
  isNewRegistration: boolean;
}): boolean {
  if (input.hasInProgressDraft || input.isNewRegistration) return false;
  return input.hasExistingProfile;
}

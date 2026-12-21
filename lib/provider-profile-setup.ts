import {profileLinksForEdit} from './profile-links';
import {careerStageFromCrew, isCareerStage, isLearningStage} from "./career-stage";
import {getProfileTypesForDepartment} from "./departments";
import { isProfilePresentation, profilePresentationFromCrew } from "./profile-presentation";
import { isOccupationForm, occupationFormFromCrew } from "./occupation-form";
import { normalizeProfileTypes } from "./profile-display";
import { getQuickStartProfileTypesForRoles, type QuickStartDraft, type QuickStartRoleSelection } from "./quick-start-flow";
import { occupationReference, orderPositionsByPrimary, primaryOccupationForPositions } from "./primary-occupation";
import { selectedCrewOccupations } from "./crew-occupations";
import { defaultProfileAvatar } from "./profile-art";

export type SetupProfileIdentity = { updated_at?: string | null; profile_type?: string | null; profile_types?: string[] | null; crew?: Record<string, unknown>; avatar_url?: string | null; cover_image_url?: string | null };

/** Only new personal profiles receive a suggestion. An explicit empty choice is final. */
export function initializeSetupProfileArt(draft: QuickStartDraft, accountId: string, existing: SetupProfileIdentity | null): QuickStartDraft {
  if (existing || !accountId || typeof draft.profileAvatarUrl === "string") return draft;
  const legacy = draft.sections.crew?.imageUrl || draft.sections.talent?.imageUrl || draft.providerImageUrl;
  return { ...draft, profileAvatarUrl: legacy || defaultProfileAvatar(accountId) };
}

export function setupProfileAvatar(draft: QuickStartDraft, existing?: SetupProfileIdentity | null): string {
  return draft.profileAvatarUrl ?? (draft.sections.crew?.imageUrl || draft.sections.talent?.imageUrl || draft.providerImageUrl || existing?.avatar_url || "");
}

export function needsPublicSetupProfile(intents: readonly string[]) {
  return intents.some(intent => ["crew", "talent", "location", "equipment"].includes(intent));
}

/** Keep the review and the eventual profile submission on the same set of links. */
export function setupProfileLinkSection(draft: QuickStartDraft) {
  return draft.intents.filter(intent => intent !== "search" && intent !== "company")
    .map(intent => draft.sections[intent]).find(section => section?.profileLinks !== undefined);
}

/** Build only the fields explicitly changed in this setup. Provider-only setup
 * preserves existing occupations, media, privacy and company memberships. */
export function setupProfilePayload(draft: QuickStartDraft, existing: SetupProfileIdentity | null, roles: QuickStartRoleSelection[]) {
  const linkSection = setupProfileLinkSection(draft);
  const personal = draft.intents.includes("crew") || draft.intents.includes("talent");
  const types = [...new Set([
    ...normalizeProfileTypes(existing?.profile_types, existing?.profile_type),
    ...(personal ? getQuickStartProfileTypesForRoles(roles) : []),
    ...(draft.intents.includes("crew") && isLearningStage(draft.careerStage) ? (draft.sections.crew?.departmentIds ?? []).flatMap(id => getProfileTypesForDepartment(id, [])) : []),
    ...(draft.intents.includes("location") ? ["location"] : []),
    ...(draft.intents.includes("equipment") ? ["equipment"] : []),
  ])];
  const primary = personal ? primaryOccupationForPositions(draft.primaryOccupation, roles.map(role => role.role)) : null;
  const positions = personal ? orderPositionsByPrimary(roles.map(role => role.role), primary) : [];
  const photo = draft.profileAvatarUrl ?? (personal ? draft.sections.crew?.imageUrl || draft.sections.talent?.imageUrl : draft.providerImageUrl);
  return {
    ...(linkSection && {profile_links:profileLinksForEdit(linkSection.profileLinks),website_url:linkSection.profileLinks?.[0]?.url??null}),
    display_name: draft.name.trim(),
    location: [draft.personCity.trim(), draft.personCountry.trim()].filter(Boolean).join(", "),
    selected_place_city_id: draft.personPlaceCityId || undefined,
    profile_types: types, profile_type: types[0] ?? null,
    ...(personal ? { positions, crew: { ...existing?.crew, ...(draft.personLocationSettings ? { location_settings: draft.personLocationSettings } : {}), ...(isCareerStage(draft.careerStage) ? {careerStage: draft.careerStage, ...(isLearningStage(draft.careerStage) ? {careerDepartments: draft.sections.crew?.departmentIds ?? []} : {})} : {}), ...(isProfilePresentation(draft.profilePresentation) ? { profilePresentation: draft.profilePresentation } : {}), ...(isOccupationForm(draft.occupationForm) ? { occupationForm: draft.occupationForm } : {}), primaryOccupation: occupationReference(primary), additionalOccupation: draft.additionalOccupation ?? null, occupations: selectedCrewOccupations(positions, roles.map(item => ({ departmentId: item.departmentId, roleId: `${item.departmentId}/${encodeURIComponent(item.role)}` }))) } } : {}),
    ...(!personal && (isProfilePresentation(draft.profilePresentation) || draft.personLocationSettings) ? { crew: { ...existing?.crew, ...(draft.personLocationSettings ? { location_settings: draft.personLocationSettings } : {}), ...(isProfilePresentation(draft.profilePresentation) ? {profilePresentation: draft.profilePresentation} : {}) } } : {}),
    ...(!existing ? { bio: draft.talentIntro.trim(), avatar_url: photo || null, available: true } : {
      ...(draft.talentIntro.trim() ? { bio: draft.talentIntro.trim() } : {}),
      ...(photo || typeof draft.profileAvatarUrl === "string" ? { avatar_url: photo || null } : {}),
    }),
    ...(typeof draft.profileCoverUrl === "string" ? { cover_image_url: draft.profileCoverUrl || null } : {}),
  };
}

/** An optional self-service entry for existing offer-only accounts. No automatic
 * public profile is created by reading a dashboard or logging in. */
export function providerProfileEntry(hasProfile: boolean, saved: { intent?: unknown; setupComplete?: unknown } | null) {
  return !hasProfile && saved?.setupComplete === true && (saved.intent === "location" || saved.intent === "equipment")
    ? `/profile-setup?provider=${saved.intent}` : null;
}

/** Resume explicit draft choices before using an existing profile presentation. */
export function initializeSetupOccupationForm(draft: QuickStartDraft, existing: SetupProfileIdentity | null): QuickStartDraft {
  if (isOccupationForm(draft.occupationForm) || !existing) return draft;
  const form = occupationFormFromCrew(existing.crew);
  return form === "standard" ? draft : { ...draft, occupationForm: form };
}

export function initializeSetupPresentation(draft: QuickStartDraft, existing: SetupProfileIdentity | null): QuickStartDraft {
  if (isProfilePresentation(draft.profilePresentation) || !existing) return draft;
  return { ...draft, profilePresentation: profilePresentationFromCrew(existing.crew) };
}

/** Existing self-description fills only an unset setup draft. */
export function initializeSetupCareerStage(draft: QuickStartDraft, existing: SetupProfileIdentity | null): QuickStartDraft {
  if (isCareerStage(draft.careerStage) || !existing) return draft;
  const stage = careerStageFromCrew(existing.crew);
  return stage === 'none' ? draft : {...draft, careerStage: stage};
}

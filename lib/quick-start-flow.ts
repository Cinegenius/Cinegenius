import {profileLinksForEdit, validateProfileLinks, PROFILE_LINK_ERROR, type ProfileLink} from './profile-links';
import { readLocationSettings, type LocationSettings } from "./profile-locations";
import {isCareerStage, isLearningStage, type CareerStage} from "./career-stage";
import { LOCATION_CATEGORIES } from "./location-categories";
import { isProfilePresentation, normalizeProfilePresentation, type ProfilePresentation } from "./profile-presentation";
import { storedCurrency } from './currency';
import { isOccupationForm, normalizeOccupationForm, type OccupationForm } from "./occupation-form";

import { additionalCrewOccupation, profileOccupationFocusError, selectedCrewOccupations } from "./crew-occupations";
import { selectedPlaceId } from "./selected-place-id";
import { countryCode, hasPlaceCity, placeKey } from "@/lib/places/core";
import { DEPARTMENTS, deptValues } from "@/lib/marketplaceCategories";
import { ANIMAL_DEPARTMENT_ID, ANIMAL_LEGACY_REFERENCES, normalizeAnimalCompanyDetails, type AnimalCompanyDetails } from "@/lib/animal-taxonomy";
import { responsiblePersonDraft, NEW_RESPONSIBLE_PERSON, type ResponsiblePerson } from "./responsible-person";
import { primaryOccupationForPositions, occupationReference, type PrimaryOccupation } from "./primary-occupation";
import { departments, getDepartmentRoleSearchTerms, getProfileTypesForDepartment } from "@/lib/departments";
import { gripSearchTerms, normalizeOccupation } from "@/lib/gripTaxonomy";
import type { ProfileType } from "@/lib/profile-types";
import { COMPANY_CATEGORIES } from "@/lib/companyCategories";
import { CATERING_COMPANY_CATEGORY, normalizeCateringCompanyDetails, type CateringCompanyDetails } from "@/lib/catering-taxonomy";

export const QUICK_START_NEW_INTENTS = ["crew", "company", "location"] as const;
// Keep the retired identifier readable for existing members and saved drafts.
export const QUICK_START_INTENTS = ["crew", "talent", "location", "equipment", "company", "search"] as const;
export type QuickStartIntent = typeof QUICK_START_INTENTS[number];
export type QuickStartProviderIntent = Exclude<QuickStartIntent, "search">;

// The existing identifiers remain readable for saved drafts, validation and analytics.
const COMPACT_SCREENS = ["goals", "details", "name", "review"] as const;
export const QUICK_START_SCREENS = ["name", "goals", "location", "details", "intro", "review"] as const;
export type QuickStartScreen = typeof QUICK_START_SCREENS[number];

export type QuickStartRoleSelection = { departmentId: string; role: string };
export type QuickStartIntentData = {
  responsible?: ResponsiblePerson;
  offerLater?: boolean;
  category: string;
  title: string;
  city: string;
  selected_place_city_id?: string;
  locationSettings?: LocationSettings;
  description: string;
  imageUrl: string;
  price: string;
  currency: string;
  priceOnRequest: boolean;
  priceNegotiable?: boolean;
  departmentIds: string[];
  roles: QuickStartRoleSelection[];
  categoryIds: string[];
  contactEmail: string;
  contactPhone: string;
  website: string;
  profileLinks?:ProfileLink[];
  services: string[];
  cateringDetails: CateringCompanyDetails;
  animalDetails: AnimalCompanyDetails;
};
export type QuickStartDraft = {
  version: 3;
  compactSetup?: true;
  welcomeAcknowledged?: boolean;
  step: QuickStartScreen;
  intents: QuickStartIntent[];
  name: string;
  accountPerson?: ResponsiblePerson;
  personCity: string;
  personPlaceCityId?: string;
  personLocationSettings?: LocationSettings;
  personCountry: string;
  activeIntent: QuickStartIntent | null;
  talentIntro: string;
  providerImageUrl?: string;
  profileAvatarUrl?: string;
  profileCoverUrl?: string;
  profilePresentation?: ProfilePresentation;
  showInHomeCrew?: boolean;
  shareProfileCity?: boolean;
  // Older setup drafts wrote false automatically, even without a user choice.
  cityAudienceChosen?: true;
  shareProfileMap?: boolean;
  occupationForm?: OccupationForm;
  careerStage?: CareerStage;
  primaryOccupation?: PrimaryOccupation | null;
  additionalOccupation?: PrimaryOccupation | null;
  sections: Partial<Record<QuickStartIntent, QuickStartIntentData>>;
  completed: { profile: boolean; listings: Partial<Record<"location" | "equipment", string>>; company?: string; companySlug?: string };
  requestKeys: Partial<Record<"location" | "equipment" | "company", string>>;
};

export const START_QUICK_START_DRAFT: QuickStartDraft = {
  version: 3,
  welcomeAcknowledged: false,
  step: "name",
  intents: [],
  name: "",
  personCity: "",
  personCountry: "Deutschland",
  activeIntent: null,
  talentIntro: "",
  sections: {},
  completed: { profile: false, listings: {} },
  requestKeys: {},
};

/** The company ID remains the completion/idempotency key. Navigation uses the
 * returned slug; older saved completions can use the permission-checked ID alias. */
export function completedCompanyHref(completed: QuickStartDraft["completed"]): string | null {
  if (!completed.company) return null;
  return `/companies/${encodeURIComponent(completed.companySlug?.trim() || completed.company)}`;
}

export const QUICK_START_INTENT_LABELS: Record<QuickStartIntent, string> = {
  crew: "Als Crewmitglied arbeiten",
  talent: "Vor der Kamera mitmachen: Schauspiel, Model oder Komparserie",
  location: "Eine Location oder ein Studio anbieten",
  equipment: "Etwas im Marktplatz anbieten: Equipment, Fahrzeuge oder Requisiten",
  company: "Eine Firma oder Dienstleistung anbieten, zum Beispiel Catering",
  search: "Für ein Projekt suchen oder Unterstützung finden",
};

export const QUICK_START_CATEGORIES = {
  location: LOCATION_CATEGORIES.map(({value}) => ({label: value, value, example: value})),
  equipment: DEPARTMENTS.flatMap(department=>deptValues(department).map(value=>({value,label:department.groups.find(g=>g.id===value)?.label??department.label,example:department.label}))),
  company: COMPANY_CATEGORIES.map(({ label, id, examples }) => ({ label, value: id, example: examples })),
} as const;

export type QuickStartRole = { departmentId: string; departmentLabel: string; role: string };
const departmentById = new Map(departments.map((department) => [department.id, department]));
const roleRecords: QuickStartRole[] = departments.flatMap((department) =>
  [...new Set(department.roles)].map((role) => ({ departmentId: department.id, departmentLabel: department.label, role })),
);
const validScreenSet = new Set<string>(QUICK_START_SCREENS);
const validIntentSet = new Set<string>(QUICK_START_INTENTS);

export function getQuickStartDepartments() {
  return departments.filter((department) => department.id !== "cast" && department.roles.length > 0);
}

export function createQuickStartIntentData(): QuickStartIntentData {
  return { category: "", title: "", city: "", description: "", imageUrl: "", price: "", currency: "EUR", priceOnRequest: true, departmentIds: [], roles: [], categoryIds: [], contactEmail: "", contactPhone: "", website: "", services: [], animalDetails: normalizeAnimalCompanyDetails(null), cateringDetails: { serviceTypes: [], serviceAreas: "", capacity: null, dietaryOptions: [], mobileEquipment: [] } };
}

function normalizeIntentData(value: unknown): QuickStartIntentData {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value as Partial<QuickStartIntentData> : {};
  const departmentIds = Array.isArray(input.departmentIds)
    ? [...new Set(input.departmentIds.filter((id): id is string => typeof id === "string" && departmentById.has(id)))].slice(0, departments.length)
    : [];
  // Talent roles come from the cast department, but older wizard drafts did
  // not store a department id for them. Preserve valid saved roles and infer
  // their department so review validation does not lose the selection.
  if (Array.isArray(input.roles)) {
    for (const candidate of input.roles) {
      if (!candidate || typeof candidate !== "object") continue;
      const selection = candidate as Partial<QuickStartRoleSelection>;
      const department = typeof selection.departmentId === "string" ? departmentById.get(selection.departmentId) : null;
      if (department && typeof selection.role === "string" && department.roles.includes(selection.role) && !departmentIds.includes(department.id)) {
        departmentIds.push(department.id);
      }
    }
  }
  const roles = Array.isArray(input.roles)
    ? input.roles.flatMap((candidate) => {
      if (!candidate || typeof candidate !== "object") return [];
      let selection = candidate as Partial<QuickStartRoleSelection>;
      const previous = ANIMAL_LEGACY_REFERENCES.find(ref => ref.roleId === `${selection.departmentId}/${encodeURIComponent(String(selection.role))}`);
      if (previous && departmentIds.includes(String(selection.departmentId))) {
        selection = { departmentId: ANIMAL_DEPARTMENT_ID, role: previous.targetLabel };
        if (!departmentIds.includes(ANIMAL_DEPARTMENT_ID)) departmentIds.push(ANIMAL_DEPARTMENT_ID);
      }
      const department = typeof selection.departmentId === "string" ? departmentById.get(selection.departmentId) : null;
      if (!department || !departmentIds.includes(department.id) || typeof selection.role !== "string" || !department.roles.includes(selection.role)) return [];
      return [{ departmentId: department.id, role: selection.role }];
    }).filter((item, index, list) => list.findIndex((other) => other.departmentId === item.departmentId && other.role === item.role) === index).slice(0, 100)
    : [];
  return {
    offerLater: input.offerLater === true,
    responsible: input.responsible ? responsiblePersonDraft(input.responsible) : { ...NEW_RESPONSIBLE_PERSON },
    category: typeof input.category === "string" ? input.category.slice(0, 100) : "",
    title: typeof input.title === "string" ? input.title.slice(0, 200) : "",
    city: typeof input.city === "string" ? input.city.slice(0, 320) : "",
    selected_place_city_id: selectedPlaceId(input.selected_place_city_id),
    ...(input.locationSettings ? { locationSettings: readLocationSettings(input.locationSettings) } : {}),
    description: typeof input.description === "string" ? input.description.slice(0, 3000) : "",
    imageUrl: typeof input.imageUrl === "string" ? input.imageUrl.slice(0, 1200) : "",
    price: typeof input.price === "string" ? input.price.slice(0, 20) : "",
    currency: storedCurrency(input.currency),
    priceOnRequest: input.priceOnRequest !== false,
    priceNegotiable: input.priceNegotiable === true,
    departmentIds,
    roles,
    categoryIds: Array.isArray(input.categoryIds)
      ? [...new Set(input.categoryIds.filter((id): id is string => typeof id === "string" && COMPANY_CATEGORIES.some((category) => category.id === id)))].slice(0, COMPANY_CATEGORIES.length)
      : [],
    contactEmail: typeof input.contactEmail === "string" ? input.contactEmail.slice(0, 200) : "",
    contactPhone: typeof input.contactPhone === "string" ? input.contactPhone.slice(0, 80) : "",
    website: typeof input.website === "string" ? input.website.slice(0, 2000) : "",
    ...(input.profileLinks !== undefined && {profileLinks:profileLinksForEdit(input.profileLinks)}),
    services: Array.isArray(input.services)
      ? [...new Set(input.services
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim()))].slice(0, 20)
      : [],
    cateringDetails: normalizeCateringCompanyDetails(input.cateringDetails),
    animalDetails: normalizeAnimalCompanyDetails(input.animalDetails),
  };
}

function isQuickStartIntent(value: unknown): value is QuickStartIntent {
  return typeof value === "string" && validIntentSet.has(value);
}

/** Use persisted account progress, never the incoming selection, for legacy access.
 * Older clients also wrote intent=search before any goal was selected; that
 * placeholder alone does not make an unfinished account a search member. */
export function hasSavedSearchSetup(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const saved = value as Record<string, unknown>;
  if (saved.setupComplete === true && saved.intent === "search") return true;
  if (saved.quickStart && typeof saved.quickStart === "object") {
    return normalizeQuickStartDraft(saved.quickStart).intents.includes("search");
  }
  return saved.intent === "search";
}

export function normalizeQuickStartDraft(value: unknown): QuickStartDraft {
  if (!value || typeof value !== "object" || Array.isArray(value)) return START_QUICK_START_DRAFT;
  const input = value as Partial<QuickStartDraft> & Record<string, unknown>;
  const inputVersion = (input as Record<string, unknown>).version;

  // Migrate the older single-intent draft without discarding its entries.
  if (inputVersion !== 2 && inputVersion !== 3) {
    const oldIntent = input.intent;
    const intent: QuickStartIntent | null = oldIntent === "talent" ? "talent"
      : oldIntent === "location" || oldIntent === "equipment" || oldIntent === "company" || oldIntent === "search" ? oldIntent : null;
    const legacyData = normalizeIntentData({
      category: input.category,
      title: input.title,
      city: input.city,
      departmentIds: typeof input.departmentId === "string" && departmentById.has(input.departmentId) ? [input.departmentId] : [],
      roles: typeof input.departmentId === "string" && typeof input.role === "string" ? [{ departmentId: input.departmentId, role: input.role }] : [],
    });
    const legacyStep = (input as Record<string, unknown>).step;
    const step: QuickStartScreen = legacyStep === 3 ? "review" : "name";
    return {
      ...START_QUICK_START_DRAFT,
      welcomeAcknowledged: true,
      step,
      intents: intent ? [intent] : [],
      name: typeof input.name === "string" ? input.name.slice(0, 120) : "",
      personCity: intent === "talent" ? legacyData.city : "",
      activeIntent: intent,
      sections: intent ? { [intent]: legacyData } : {},
    };
  }

  const intents = Array.isArray(input.intents) ? [...new Set(input.intents.filter(isQuickStartIntent))].slice(0, QUICK_START_INTENTS.length) : [];
  const rawSections = input.sections && typeof input.sections === "object" && !Array.isArray(input.sections)
    ? input.sections as Partial<Record<QuickStartIntent, unknown>> : {};
  const sections: Partial<Record<QuickStartIntent, QuickStartIntentData>> = {};
  for (const intent of QUICK_START_INTENTS) if (rawSections[intent]) sections[intent] = normalizeIntentData(rawSections[intent]);
  const completedInput: Partial<QuickStartDraft["completed"]> = input.completed && typeof input.completed === "object"
    ? input.completed as Partial<QuickStartDraft["completed"]> : {};
  const listingInput = completedInput.listings && typeof completedInput.listings === "object" ? completedInput.listings : {};
  const rawRequestKeys = input.requestKeys && typeof input.requestKeys === "object" ? input.requestKeys as Record<string, unknown> : {};
  const requestKeys: QuickStartDraft["requestKeys"] = {};
  for (const key of ["location", "equipment", "company"] as const) {
    const value = rawRequestKeys[key];
    if (typeof value === "string" && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) requestKeys[key] = value;
  }
  const rawStep = (input as Record<string, unknown>).step;
  const legacyStep = typeof rawStep === "string" ? rawStep : "name";
  const migratedStep: QuickStartScreen = validScreenSet.has(legacyStep)
    ? legacyStep as QuickStartScreen
    : legacyStep === "goals" ? "goals"
      : legacyStep === "person-city" ? "location"
        : legacyStep === "review" ? "review"
          : ["talent-intro", "location-photo", "location-price", "equipment-photo", "equipment-price", "company-photo", "company-catering"].includes(legacyStep) ? "intro"
            : ["crew-departments", "crew-roles", "talent-roles", "location-category", "location-details", "equipment-category", "equipment-details", "company-details", "company-categories"].includes(legacyStep) ? "details"
              : "name";
  const rawActiveIntent = input.activeIntent;
  const oldStepIntent = legacyStep.startsWith("crew-") ? "crew"
    : legacyStep.startsWith("talent-") ? "talent"
      : legacyStep.startsWith("location-") ? "location"
        : legacyStep.startsWith("equipment-") ? "equipment"
          : legacyStep.startsWith("company-") ? "company" : null;
  const activeIntent = isQuickStartIntent(rawActiveIntent)
    ? rawActiveIntent
    : oldStepIntent && intents.includes(oldStepIntent) ? oldStepIntent
      : intents.find((intent) => intent !== "search") ?? null;
  return {
    ...(input.accountPerson ? { accountPerson: responsiblePersonDraft(input.accountPerson) } : {}),
    version: 3,
    ...(input.compactSetup === true && intents.length <= 1 &&
      intents.every(intent => QUICK_START_NEW_INTENTS.some(id => id === intent)) &&
      COMPACT_SCREENS.some(id => id === migratedStep) ? {compactSetup: true as const} : {}),
    welcomeAcknowledged: input.welcomeAcknowledged !== false,
    step: migratedStep,
    intents,
    name: typeof input.name === "string" ? input.name.slice(0, 120) : "",
    personCity: typeof input.personCity === "string" ? input.personCity.slice(0, 320) : "",
    personPlaceCityId: selectedPlaceId(input.personPlaceCityId),
    ...(input.personLocationSettings ? { personLocationSettings: readLocationSettings(input.personLocationSettings) } : {}),
    personCountry: typeof input.personCountry === "string" ? input.personCountry.slice(0, 100) : "Deutschland",
    activeIntent,
    providerImageUrl: typeof input.providerImageUrl === "string" ? input.providerImageUrl.slice(0, 1200) : "",
    ...(typeof input.profileAvatarUrl === "string" ? { profileAvatarUrl: input.profileAvatarUrl.slice(0, 1200) } : {}),
    ...(typeof input.profileCoverUrl === "string" ? { profileCoverUrl: input.profileCoverUrl.slice(0, 1200) } : {}),
    ...(typeof input.shareProfileCity === "boolean" ? { shareProfileCity: input.shareProfileCity } : {}),
    ...(input.cityAudienceChosen === true && typeof input.shareProfileCity === "boolean" ? { cityAudienceChosen: true as const } : {}),
    ...(typeof input.shareProfileMap === "boolean" ? { shareProfileMap: input.shareProfileMap } : {}),
    ...(typeof input.showInHomeCrew === "boolean" ? { showInHomeCrew: input.showInHomeCrew } : {}),
    ...(isProfilePresentation(input.profilePresentation) ? { profilePresentation: input.profilePresentation } : {}),
    ...(isCareerStage(input.careerStage) ? {careerStage: input.careerStage} : {}),
    ...(isOccupationForm(input.occupationForm) ? { occupationForm: input.occupationForm } : {}),
    talentIntro: typeof input.talentIntro === "string" ? input.talentIntro.slice(0, 1200) : "",
    sections,
    ...occupationFocus(input, activeQuickStartRoles({
      intents: intents.some(intent => intent === "crew" || intent === "talent") ? intents : ["crew", "talent"],
      sections,
    })),
    completed: {
      profile: completedInput.profile === true,
      listings: {
        ...(typeof listingInput.location === "string" ? { location: listingInput.location.slice(0, 80) } : {}),
        ...(typeof listingInput.equipment === "string" ? { equipment: listingInput.equipment.slice(0, 80) } : {}),
      },
      ...(typeof completedInput.company === "string" ? { company: completedInput.company.slice(0, 80) } : {}),
      ...(typeof completedInput.company === "string" && typeof completedInput.companySlug === "string"
        ? { companySlug: completedInput.companySlug.trim().slice(0, 200) } : {}),
    },
    requestKeys,
  };
}

export type QuickStartScreenDefinition = { id: QuickStartScreen; intent?: QuickStartIntent; optional?: boolean };

export function buildQuickStartScreens(draft: QuickStartDraft): QuickStartScreenDefinition[] {
  if (draft.compactSetup) return COMPACT_SCREENS.map(id => ({ id, optional: false }));
  const companyOnly = draft.intents.length === 1 && draft.intents[0] === "company";
  return QUICK_START_SCREENS.filter(id => !companyOnly || id !== "location").map((id) => ({ id, optional: id === "intro" }));
}

/** A person may choose both crew and talent, but their profile photo and short
 * introduction are shared. Keep one personal-profile panel in step five. */
export function getQuickStartIntroIntents(intents: readonly QuickStartIntent[], sections?: QuickStartDraft["sections"]): QuickStartIntent[] {
  const selected = new Set(intents);
  const result: QuickStartIntent[] = [];
  if (selected.has("crew")) result.push("crew");
  else if (selected.has("talent")) result.push("talent");
  const firstProvider = intents.find(intent => intent === "location" || intent === "equipment");
  for (const intent of intents) {
    if (sections && (intent === "location" || intent === "equipment") && sections[intent]?.offerLater && (result.includes("crew") || result.includes("talent") || intent !== firstProvider)) continue;
    if (intent !== "crew" && intent !== "talent" && intent !== "search" && !result.includes(intent)) result.push(intent);
  }
  return result;
}

export function getFirstScreenForIntent(draft: QuickStartDraft, intent: QuickStartIntent): QuickStartScreen {
  return draft.intents.includes(intent) ? "details" : "goals";
}

function termsFor(item: QuickStartRole, displayLabel?: (departmentId: string, role: string) => string | readonly string[]): string[] {
  const department = departmentById.get(item.departmentId);
  const displayed = displayLabel?.(item.departmentId, item.role);
  const localizedForms = typeof displayed === "string" ? [displayed] : displayed ?? [];
  const terms = department ? getDepartmentRoleSearchTerms(department, item.role, localizedForms[0], localizedForms) : [item.role];
  return item.departmentId === "grip" ? [...new Set([...terms, ...gripSearchTerms(item.role)])] : terms;
}

export function findQuickStartRoles(
  query: string, limit = 18, departmentIds?: readonly string[],
  displayLabel?: (departmentId: string, role: string) => string | readonly string[],
  departmentLabel?: (departmentId: string) => string,
): QuickStartRole[] {
  const needle = normalizeOccupation(query.trim());
  if (!needle) return [];
  const allowed = departmentIds ? new Set(departmentIds) : null;
  // A department name opens its roles, without making it an alias of each job.
  const matchedDepartments = new Set<string>();
  for (const dept of departments) {
    if (allowed && !allowed.has(dept.id)) continue;
    const labels = [dept.label, ...Object.values(dept.labels), departmentLabel?.(dept.id)];
    if (labels.some(label => label && normalizeOccupation(label) === needle)) matchedDepartments.add(dept.id);
  }
  if (["catering", "setverpflegung"].includes(needle)) matchedDepartments.add(CATERING_COMPANY_CATEGORY.id);
  const compactNeedle = needle.replaceAll(" ", "");
  return roleRecords
    .filter((item) => !allowed || allowed.has(item.departmentId))
    .map((item) => {
      const terms = termsFor(item, displayLabel).map(normalizeOccupation).filter(Boolean);
      const exact = terms.some((term) => term === needle);
      const starts = terms.some((term) => term.startsWith(needle));
      const matches = matchedDepartments.has(item.departmentId) || exact || starts
        || terms.some((term) => term.includes(needle) || (needle.length >= 4 && needle.includes(term))
          || (compactNeedle.length >= 3 && term.replaceAll(" ", "").includes(compactNeedle)));
      return { item, matches, rank: exact ? 0 : starts ? 1 : 2 };
    })
    .filter((result) => result.matches)
    .sort((a, b) => a.rank - b.rank || a.item.role.localeCompare(b.item.role, "de") || a.item.departmentLabel.localeCompare(b.item.departmentLabel, "de"))
    .slice(0, Math.max(1, limit))
    .map(({ item }) => item);
}

export function getQuickStartProfileTypes(departmentId: string, role: string): ProfileType[] {
  return getProfileTypesForDepartment(departmentId, role ? [role] : []);
}

export function getQuickStartProfileTypesForRoles(roles: readonly QuickStartRoleSelection[]): ProfileType[] {
  const types = new Set<ProfileType>();
  const departmentIds = [...new Set(roles.map((role) => role.departmentId))];
  for (const departmentId of departmentIds) {
    const selectedRoles = roles.filter((role) => role.departmentId === departmentId).map((role) => role.role);
    for (const type of getProfileTypesForDepartment(departmentId, selectedRoles)) types.add(type);
  }
  return [...types];
}

/** Inactive sections are kept for switching back, never for validation or publication. */
export function activeQuickStartRoles({intents, sections}: Pick<QuickStartDraft, "intents" | "sections">) {
  return [
    ...(intents.includes("crew") ? sections.crew?.roles ?? [] : []),
    ...(intents.includes("talent") ? sections.talent?.roles ?? [] : []),
  ].filter((role, index, list) => list.findIndex(other => other.departmentId === role.departmentId && other.role === role.role) === index);
}

function occupationFocus(input: Pick<QuickStartDraft, "primaryOccupation" | "additionalOccupation">, roles: QuickStartRoleSelection[]) {
  const positions = roles.map(item => item.role);
  const occupations = roles.map(item => ({ departmentId: item.departmentId, roleId: `${item.departmentId}/${encodeURIComponent(item.role)}` }));
  return {
    primaryOccupation: occupationReference(primaryOccupationForPositions(input.primaryOccupation, positions)),
    additionalOccupation: additionalCrewOccupation({ positions, crew: { primaryOccupation: input.primaryOccupation, additionalOccupation: input.additionalOccupation, occupations } }),
  };
}

function emptySetupLocation(item: LocationSettings["additional"][number]) {
  return !item.location.replace(/[,\s]/g, "") && !item.label.trim() && !item.selectedCityId && !item.mapVisible;
}

/** Keep an added row editable until the person moves on. A selected country,
 * label or map choice makes it a real entry and must never be discarded. */
export function withoutEmptySetupLocations(draft: QuickStartDraft): QuickStartDraft {
  function clean(settings: LocationSettings) {
    return { ...settings, additional: settings.additional.filter(item => !emptySetupLocation(item)) };
  }
  const company = draft.sections.company;
  return {
    ...draft,
    ...(draft.personLocationSettings && { personLocationSettings: clean(draft.personLocationSettings) }),
    ...(company?.locationSettings && {
      sections: { ...draft.sections, company: { ...company, locationSettings: clean(company.locationSettings) } },
    }),
  };
}

function invalidSetupLocation(owner: "company" | "person", settings?: LocationSettings, translate?: ValidationTranslator) {
  const seen = new Set<string>();
  const issue = (field: string) => ({ field, message: translate ? translate("ProfileLocations.invalid") : "Bitte prüfe die zusätzlichen Orte." });
  for (const [index, item] of (settings?.additional ?? []).entries()) {
    if (emptySetupLocation(item)) continue;
    const parts = item.location.split(",").map(part => part.trim());
    const country = countryCode(parts.at(-1) ?? "");
    const field = `${owner}-locations-${index}`;
    if (!country) return issue(field + "-country");
    if (parts.length < 2 || !hasPlaceCity(item.location)) return issue(field);
    // Leave alias resolution and ambiguous towns to the server catalogue.
    const key = JSON.stringify([country, item.selectedCityId || parts.slice(0, -1).map(placeKey).filter(Boolean), item.kind, placeKey(item.label)]);
    if (seen.has(key)) return issue(field);
    seen.add(key);
  }
  return null;
}

export type QuickStartValidation = { field: string; message: string };
export type ValidationTranslator = (key: string, values?: Record<string, string | number>) => string;

export function quickStartDetailIssues(draft: QuickStartDraft, intent: QuickStartIntent, translate?: ValidationTranslator): QuickStartValidation[] {
  const issues: QuickStartValidation[] = [];
  if (intent === "search") return issues;
  const section = draft.sections[intent];
  if (intent === "crew") {
    if (!section?.departmentIds.length && isLearningStage(draft.careerStage)) issues.push({ field: "crew-departments", message: (translate ? translate("setup.departmentRequired") : "Wähle mindestens ein Gewerk aus.") });
    if (!section?.roles.length && !isLearningStage(draft.careerStage)) issues.push({ field: "crew-roles", message: (translate ? translate("setup.roleRequired") : "Wähle mindestens eine passende Tätigkeit aus.") });
  }
  if (intent === "talent" && !section?.roles.length) issues.push({ field: "talent-roles", message: (translate ? translate("setup.roleRequired") : "Wähle mindestens eine passende Tätigkeit aus.") });
  if (intent === "location" || intent === "equipment") {
    if (section?.offerLater === true) return issues;
    const choices = QUICK_START_CATEGORIES[intent];
    if (!choices.some((item) => item.value === section?.category)) {
      issues.push({ field: `${intent}-category`, message: intent === "location" ? (translate ? translate("setup.locationKindRequired") : "Wähle eine passende Art der Location aus.") : (translate ? translate("setup.listingKindRequired") : "Wähle eine passende Angebotskategorie aus.") });
    }
    if (!section?.title.trim()) issues.push({ field: `${intent}-title`, message: (translate ? translate("setup.listingNameRequired") : "Bitte gib deinem Angebot einen kurzen Namen.") });
    if (!hasPlaceCity(section?.city ?? "")) issues.push({ field: `${intent}-city`, message: (translate ? translate("setup.listingPlaceRequired") : "Bitte gib den Standort des Angebots an.") });
  }
  if (intent === "company") {
    if (!section?.title.trim()) issues.push({ field: "company-title", message: (translate ? translate("setup.companyNameRequired") : "Bitte gib den Namen deiner Firma ein.") });
    if (!hasPlaceCity(section?.city ?? "")) issues.push({ field: "company-city", message: (translate ? translate("setup.companyPlaceRequired") : "Bitte gib den Firmenstandort an.") });
    const invalidLocation = invalidSetupLocation("company", section?.locationSettings, translate);
    if (invalidLocation) issues.push(invalidLocation);
    if (!section?.categoryIds.length) issues.push({ field: "company-categories", message: (translate ? translate("setup.companyCategoryRequired") : "Wähle mindestens eine passende Firmenkategorie aus.") });
  }
  return issues;
}

export function validateQuickStartIntentDetails(draft: QuickStartDraft, intent: QuickStartIntent, translate?: ValidationTranslator): QuickStartValidation | null {
  return quickStartDetailIssues(draft, intent, translate)[0] ?? null;
}

export function validateQuickStartScreen(draft: QuickStartDraft, screen: QuickStartScreen, activeIntent?: QuickStartIntent | null, translate?: ValidationTranslator): QuickStartValidation | null {
  if (screen === "name" && !draft.name.trim()) return { field: "name", message: (translate ? translate("setup.nameRequired") : "Wie dürfen wir dich nennen? Bitte gib deinen Namen ein.") };
  if (screen === "goals" && draft.intents.length === 0) return { field: "goals", message: (translate ? translate("setup.goalRequired") : "Wähle mindestens einen Bereich aus, damit wir dich passend weiterführen können.") };
  if (screen === "location" && (draft.intents.some(intent => ["crew", "talent", "location", "equipment"].includes(intent)))) {
    if (!hasPlaceCity(draft.personCity)) return { field: "personCity", message: (translate ? translate("setup.cityRequired") : "Bitte gib deine Stadt oder Region an.") };
    if (!draft.personCountry.trim()) return { field: "personCountry", message: (translate ? translate("setup.countryRequired") : "Bitte wähle dein Land aus.") };
    const invalidLocation = invalidSetupLocation("person", draft.personLocationSettings, translate);
    if (invalidLocation) return invalidLocation;
  }
  if (screen === "details") {
    const intent = activeIntent && draft.intents.includes(activeIntent)
      ? activeIntent
      : draft.intents.find((item) => item !== "search");
    if (intent) return validateQuickStartIntentDetails(draft, intent, translate);
  }
  if (screen === "intro") {
    for (const intent of activeIntent ? [activeIntent] : draft.intents) {
      if (intent === "search") continue;
      const section = draft.sections[intent];
      if (!validateProfileLinks(profileLinksForEdit(section?.profileLinks, section?.website)).valid) {
        return {field: `${intent}-links`, message: translate ? translate("ProfileLinks.invalid") : PROFILE_LINK_ERROR};
      }
    }
    for (const intent of ["location", "equipment"] as const) {
      const section = draft.sections[intent];
      if (draft.intents.includes(intent) && section && !section.offerLater && !section.priceOnRequest && !(section.priceNegotiable && !section.price.trim()) && (!section.price.trim() || !Number.isFinite(Number(section.price)) || Number(section.price) < 0)) {
        return { field: `${intent}-price`, message: (translate ? translate("setup.priceRequired") : "Gib einen gültigen Preis in Euro an oder wähle ‚Preis auf Anfrage‘.") };
      }
    }
  }
  return null;
}

export function validateSetupOccupation(draft: QuickStartDraft, translate?: ValidationTranslator): QuickStartValidation | null {
  const personalRoles = activeQuickStartRoles(draft);
  if (personalRoles.length && !primaryOccupationForPositions(draft.primaryOccupation, personalRoles.map(item=>item.role))) return {field: "primaryOccupation", message: (translate ? translate("setup.mainRequired") : "Bitte wähle deine Haupttätigkeit aus.")};
  if (personalRoles.length) {
    const positions = personalRoles.map(item => item.role);
    const occupations = personalRoles.map(item => ({departmentId: item.departmentId, roleId: `${item.departmentId}/${encodeURIComponent(item.role)}`}));
    const focusError = profileOccupationFocusError({positions, crew: {primaryOccupation: draft.primaryOccupation, occupations: selectedCrewOccupations(positions, occupations), additionalOccupation: draft.additionalOccupation}});
    if (focusError) return {field: "primaryOccupation", message: translate ? translate(`occupation.${focusError}`) : `occupation.${focusError}`};
  }
  return null;
}

export function isSetupChoice(field: string) {
  return ["company-categories", "location-category", "crew-roles", "crew-departments", "primaryOccupation"].includes(field);
}

export function validateQuickStartDraft(draft: QuickStartDraft, { requirePrimary = true, translate }: { requirePrimary?: boolean; translate?: ValidationTranslator } = {}): QuickStartValidation | null {
  const name = validateQuickStartScreen(draft, "name", undefined, translate);
  if (name) return name;
  const goals = validateQuickStartScreen(draft, "goals", undefined, translate);
  if (goals) return goals;
  const location = validateQuickStartScreen(draft, "location", undefined, translate);
  if (location) return location;
  for (const intent of draft.intents) {
    const details = validateQuickStartIntentDetails(draft, intent, translate);
    if (details) return details;
  }
  const focus = requirePrimary && validateSetupOccupation(draft, translate);
  if (focus) return focus;
  const intro = validateQuickStartScreen(draft, "intro", undefined, translate);
  if (intro) return intro;
  return null;
}

/** A new selection replaces the starting goal, retaining all resumable section data. */
export function selectQuickStartIntent(draft: QuickStartDraft, intent: QuickStartIntent): QuickStartDraft {
  if (draft.intents.length === 1 && draft.intents[0] === intent) return draft;
  return { ...draft, intents: [intent], activeIntent: intent,
    ...((intent === "crew" || intent === "talent") && occupationFocus(draft, draft.sections[intent]?.roles ?? [])),
    completed: { ...draft.completed, profile: false },
    sections: draft.sections[intent] ? draft.sections : { ...draft.sections,
      [intent]: { ...createQuickStartIntentData(), ...((intent === "location" || intent === "equipment") ? { offerLater: !draft.compactSetup } : {}) },
    },
  };
}

/** Only an actual presentation change invalidates a saved personal setup. */
export function selectQuickStartOccupationForm(draft: QuickStartDraft, value: unknown): QuickStartDraft {
  if (!isOccupationForm(value) || value === normalizeOccupationForm(draft.occupationForm)) return draft;
  return { ...draft, occupationForm: value, completed: { ...draft.completed, profile: false } };
}

/** A photo layout change must be saved even after an earlier setup save. */
export function selectQuickStartPresentation(draft: QuickStartDraft, value: unknown): QuickStartDraft {
  if (!isProfilePresentation(value) || value === normalizeProfilePresentation(draft.profilePresentation)) return draft;
  return { ...draft, profilePresentation: value, completed: { ...draft.completed, profile: false } };
}
